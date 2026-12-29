package party.couchchaos.host

import android.content.Context
import android.os.Build
import android.util.Base64
import android.util.JsonReader
import android.util.Log
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.io.OutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.DigestOutputStream
import java.security.KeyFactory
import java.security.MessageDigest
import java.security.PublicKey
import java.security.Signature
import java.security.spec.X509EncodedKeySpec
import java.util.zip.GZIPInputStream
import org.json.JSONArray
import org.json.JSONObject

/*
 * The only part of the app that reaches the internet: it asks this project's releases on GitHub
 * for newer packages. It runs only while nobody has joined, sends nothing about the device, and
 * keeps only what is signed with the project's key. The desktop app does the same, in
 * apps/desktop/src/updates.ts.
 */

private const val UPDATES_URL = "https://github.com/brunoccst/couch-chaos/releases/download/updates/"

private const val LIST_FILE = "updates.json"
private const val STATE_FILE = "state.json"
private const val SAVED_LIST_FILE = "list.json"
/** A test's own source of updates. Read only on emulators and other development systems. */
private const val TEST_SOURCE_FILE = "update-source.json"
private const val MAX_LIST_BYTES = 256 * 1024
private const val MAX_PACK_BYTES = 64 * 1024 * 1024
private const val MAX_APP_BYTES = 256 * 1024 * 1024
private const val TIMEOUT_MILLIS = 60_000
private const val APP_LIST_FILE = "app-android.json"
private const val SAVED_APP_FILE = "app.json"
private const val DAY_MILLIS = 24 * 60 * 60 * 1000L

private val SAFE_PART = Regex("""[\w.-]+""")

/** One package as the signed list names it. */
class Listed(
    val id: String,
    val version: Long,
    val shell: Int,
    val content: Int,
    val size: Long,
    val sha256: String,
    val names: JSONObject,
)

class UpdateList(val issued: Long, val packages: List<Listed>)

class UpdateSource(val url: String, val publicKey: PublicKey)

private fun publicKey(pem: String): PublicKey {
    val body = pem.lines().filterNot { it.startsWith("-----") }.joinToString("")
    val spec = X509EncodedKeySpec(Base64.decode(body, Base64.DEFAULT))
    return KeyFactory.getInstance("RSA").generatePublic(spec)
}

fun updateSource(context: Context): UpdateSource {
    val test = File(context.filesDir, TEST_SOURCE_FILE)
    if (Build.TYPE != "user" && test.isFile) {
        val source = JSONObject(test.readText())
        return UpdateSource(source.getString("url"), publicKey(source.getString("publicKey")))
    }
    val pem = context.assets.open("update-key.pem").use { it.readBytes() }.decodeToString()
    return UpdateSource(UPDATES_URL, publicKey(pem))
}

/** What a signed file holds. Throws if the signature is not ours. */
private fun signedContent(signed: String, publicKey: PublicKey): JSONObject {
    val file = JSONObject(signed)
    val text = file.getString("list")
    val valid =
        Signature.getInstance("SHA256withRSA").run {
            initVerify(publicKey)
            update(text.toByteArray())
            verify(Base64.decode(file.getString("signature"), Base64.DEFAULT))
        }
    check(valid)
    return JSONObject(text)
}

/** A new version of this app, as its signed list names it. */
class AppRelease(val version: Long, val name: String, val size: Long, val sha256: String)

fun verifyAppList(signed: String, publicKey: PublicKey): AppRelease? =
    runCatching {
        val list = signedContent(signed, publicKey)
        val file = list.getJSONObject("files").getJSONObject("android")
        val name = file.getString("name")
        require(SAFE_PART.matches(name) && name != "." && name != "..")
        AppRelease(list.getLong("version"), name, file.getLong("size"), file.getString("sha256"))
    }.getOrNull()

/** The list inside a signed file, or null if the signature is not ours. */
fun verifyList(signed: String, publicKey: PublicKey): UpdateList? =
    runCatching {
        val list = signedContent(signed, publicKey)
        val entries = list.getJSONArray("packages")
        val packages =
            (0 until entries.length()).map { index ->
                val entry = entries.getJSONObject(index)
                val id = entry.getString("id")
                require(PLAIN_ID.matches(id))
                Listed(
                    id,
                    entry.getLong("version"),
                    entry.getInt("shell"),
                    entry.getInt("content"),
                    entry.getLong("size"),
                    entry.getString("sha256"),
                    entry.optJSONObject("names") ?: JSONObject(),
                )
            }
        UpdateList(list.getLong("issued"), packages)
    }.getOrNull()

private fun hex(digest: ByteArray): String = digest.joinToString("") { "%02x".format(it) }

/**
 * The files in a package file, after checking it against its entry in the list. Read one file at
 * a time, because some devices give an app very little memory.
 */
fun unpack(pack: ByteArray, entry: Listed): Map<String, ByteArray> {
    check(hex(MessageDigest.getInstance("SHA-256").digest(pack)) == entry.sha256) {
        "${entry.id} ${entry.version} is not the file that was published."
    }
    val files = LinkedHashMap<String, ByteArray>()
    JsonReader(GZIPInputStream(ByteArrayInputStream(pack)).reader()).use { json ->
        json.beginObject()
        while (json.hasNext()) {
            if (json.nextName() != "files") {
                json.skipValue()
                continue
            }
            json.beginObject()
            while (json.hasNext()) {
                val name = json.nextName()
                val safe = name.split('/').all { SAFE_PART.matches(it) && it != "." && it != ".." }
                check(safe) { "Bad file name in ${entry.id}: $name" }
                files[name] = Base64.decode(json.nextString(), Base64.DEFAULT)
            }
            json.endObject()
        }
        json.endObject()
    }
    return files
}

enum class Outcome { UPDATED, UP_TO_DATE, BUSY, FAILED, NOT_DUE, INSTALLING, CANCELLED }

private class Busy : IOException()

private class Cancelled : IOException()

/** How often the screens hear how far a download has come. */
private const val PROGRESS_MILLIS = 250L

/** One run of downloading games, which can be watched and cancelled, as the desktop app's `Run`. */
class Run(private val changed: () -> Unit) {
    @Volatile var cancelled = false
        private set

    /** The connection being read, which a cancel closes so that a stalled server is left at once. */
    @Volatile private var connection: HttpURLConnection? = null

    private var game: String? = null
    private var done = 0
    private var total = 0
    private var size = 0L
    private var over = 0L
    private var part = 0L
    private var told = 0L
    private val finished = mutableListOf<String>()

    /** How many packages were stored. A cancelled run keeps them. */
    var kept = 0
        private set

    /** The protocol's Download. */
    @Synchronized
    fun current(): JSONObject =
        JSONObject()
            .put("game", game ?: JSONObject.NULL)
            .put("done", done)
            .put("total", total)
            .put("received", minOf(over + part, size))
            .put("size", size)
            .put("finished", JSONArray(finished))

    /** Call it off the main thread: closing a connection is network work. */
    fun cancel() {
        cancelled = true
        connection?.disconnect()
    }

    fun reading(open: HttpURLConnection?) {
        connection = open
        if (cancelled) open?.disconnect()
    }

    /** What the run is going to fetch. */
    fun plan(entries: List<Listed>, games: Int) {
        synchronized(this) {
            size = entries.sumOf { it.size }
            total = games
        }
        tell()
    }

    /** `id` is null for a newer version of what is installed already. */
    fun begin(id: String?) {
        synchronized(this) {
            part = 0
            game = id
            if (id != null) done += 1
        }
        tell()
    }

    fun add(bytes: Int) {
        synchronized(this) { part += bytes }
        if (System.currentTimeMillis() - told >= PROGRESS_MILLIS) tell()
    }

    /** One that failed counts as over too, so that the bar never goes back. */
    fun end(entry: Listed, stored: Boolean) {
        synchronized(this) {
            over += entry.size
            part = 0
            if (stored) {
                kept += 1
                game?.let { finished.add(it) }
            }
        }
        tell()
    }

    private fun tell() {
        told = System.currentTimeMillis()
        changed()
    }
}

/** `idle` is true while nobody has joined. Nothing is asked for otherwise. */
class Updates(private val context: Context, private val idle: () -> Boolean) {
    private val store = File(context.filesDir, PACKAGES)
    private val stateFile = File(store, STATE_FILE)

    private fun state(): JSONObject = runCatching { JSONObject(stateFile.readText()) }.getOrDefault(JSONObject())

    private fun remember(name: String, value: Any) {
        store.mkdirs()
        stateFile.writeText(state().put(name, value).toString())
    }

    /** Whether the app looks for updates by itself. */
    var auto: Boolean
        get() = state().optBoolean("auto", true)
        set(value) = remember("auto", value)

    private fun installed(): List<Pack> = Pack.findAll(context, updateSource(context).publicKey)

    /** Fetches the list of updates, and keeps it if it is ours and not older than the last. */
    private fun fetchList(source: UpdateSource, run: Run? = null): Pair<String, UpdateList> {
        val signed = download(source.url + LIST_FILE, MAX_LIST_BYTES, run).decodeToString()
        val list = checkNotNull(verifyList(signed, source.publicKey)) { "The list is not signed with the right key." }
        check(list.issued >= state().optLong("issued")) { "The list is older than the last one." }
        remember("issued", list.issued)
        File(store, SAVED_LIST_FILE).writeText(signed)
        return signed to list
    }

    /** The installed packages that the list has something newer for. */
    private fun wanted(list: UpdateList): List<Listed> {
        val installed = installed()
        return list.packages.filter { entry ->
            val newest = installed.filter { it.id == entry.id }.maxOfOrNull { it.version }
            newest != null && entry.shell <= SHELL_API && entry.version > newest
        }
    }

    private fun attempt(task: () -> Outcome): Outcome =
        try {
            task()
        } catch (error: Busy) {
            Outcome.BUSY
        } catch (error: Cancelled) {
            Outcome.CANCELLED
        } catch (error: Exception) {
            Log.w("CouchChaos", "Looking for updates failed", error)
            Outcome.FAILED
        }

    /** True if the app was installed over an earlier version of itself. */
    private val upgraded: Boolean
        get() =
            context.packageManager.getPackageInfo(context.packageName, 0).let { it.lastUpdateTime > it.firstInstallTime }

    /**
     * The games this host is still to get back, after updating from an app that carried them.
     * The first call decides which those are, so it comes before anything else is downloaded.
     */
    fun restorable(): List<String> {
        val saved = state().optJSONArray("restore")
        val wantedBack =
            if (saved != null) {
                (0 until saved.length()).map { saved.getString(it) }
            } else if (upgraded) {
                FIRST_GAMES
            } else {
                emptyList()
            }
        val installed = installed().map { it.id }.toSet()
        val missing = wantedBack.filter { it !in installed }
        if (saved == null || missing.size != saved.length()) remember("restore", JSONArray(missing))
        return missing
    }

    /**
     * Downloads each of these packages, going on past one that fails. Returns how many did.
     * Someone who joins ends it, and so does Cancel.
     */
    private fun keepEach(
        source: UpdateSource,
        signed: String,
        entries: List<Listed>,
        run: Run? = null,
        starting: (Int, String) -> Unit = { _, _ -> },
    ): Int {
        var failed = 0
        for ((index, entry) in entries.withIndex()) {
            starting(index + 1, entry.id)
            try {
                keep(source, signed, entry, run)
                run?.end(entry, true)
            } catch (error: Busy) {
                throw error
            } catch (error: Cancelled) {
                throw error
            } catch (error: Exception) {
                Log.w("CouchChaos", "${entry.id} could not be downloaded", error)
                failed += 1
                run?.end(entry, false)
            }
        }
        return failed
    }

    /** The listed games that are not installed and that this app can run. */
    private fun missingGames(list: UpdateList): List<Listed> {
        val installed = installed().map { it.id }.toSet()
        return list.packages.filter { it.id != CONTENT_ID && it.id !in installed && it.shell <= SHELL_API }
    }

    /**
     * Downloads every game that is not installed, along with anything newer that is. `progress`
     * is told which of how many games is being fetched. Returns how many could not be fetched.
     */
    fun installAll(run: Run, progress: (Int, Int) -> Unit): Pair<Outcome, Int> {
        var failed = 0
        val outcome =
            attempt {
                val source = updateSource(context)
                val (signed, list) = fetchList(source, run)
                val newer = wanted(list)
                val games = missingGames(list)
                run.plan(newer + games, games.size)
                val failedUpdates = keepEach(source, signed, newer, run) { _, _ -> run.begin(null) }
                val failedGames =
                    keepEach(source, signed, games, run) { number, id ->
                        progress(number, games.size)
                        run.begin(id)
                    }
                restorable()
                failed = failedUpdates + failedGames
                if (newer.size + games.size == failed) {
                    if (failed > 0) Outcome.FAILED else Outcome.UP_TO_DATE
                } else {
                    prune()
                    Outcome.UPDATED
                }
            }
        keepAfterCancel(outcome, run)
        return outcome to failed
    }

    /** After a cancel, what was stored before it stays. */
    private fun keepAfterCancel(outcome: Outcome, run: Run) {
        if (outcome != Outcome.CANCELLED || run.kept == 0) return
        restorable()
        prune()
    }

    /** Looks for newer versions of the installed packages and downloads them. */
    fun run(force: Boolean = false): Outcome {
        val now = System.currentTimeMillis()
        val back = restorable()
        val due = auto && now - state().optLong("checkedAt") !in 0 until DAY_MILLIS
        // Games that are to come back are tried at every start, until they are there.
        if (!force && !due && back.isEmpty()) return Outcome.NOT_DUE
        return attempt {
            val source = updateSource(context)
            val (signed, list) = fetchList(source)
            val missing = wanted(list)
            for (entry in missing) keep(source, signed, entry)
            val returning = missingGames(list).filter { it.id in back }
            val failed = keepEach(source, signed, returning)
            val returned = returning.size - failed
            restorable()
            // Its own list, and the packages are in place whether or not it can be read.
            attempt {
                fetchAppList(source)
                Outcome.UP_TO_DATE
            }
            remember("checkedAt", now)
            if (missing.isEmpty() && returned == 0) {
                if (failed > 0) Outcome.FAILED else Outcome.UP_TO_DATE
            } else {
                prune()
                Outcome.UPDATED
            }
        }
    }

    private val installedBuild: Long
        get() = context.packageManager.getPackageInfo(context.packageName, 0).longVersionCode

    /** Fetches the list of app versions, and keeps it if it is ours. */
    private fun fetchAppList(source: UpdateSource): AppRelease {
        val signed = download(source.url + APP_LIST_FILE, MAX_LIST_BYTES).decodeToString()
        val release = checkNotNull(verifyAppList(signed, source.publicKey)) { "The list of app versions is not ours." }
        store.mkdirs()
        File(store, SAVED_APP_FILE).writeText(signed)
        return release
    }

    /** The newer app that the last list offered, if any, as the protocol's Library has it. */
    fun appUpdate(): JSONObject? {
        val release =
            runCatching { File(store, SAVED_APP_FILE).readText() }.getOrNull()
                ?.let { verifyAppList(it, updateSource(context).publicKey) }
                ?: return null
        if (release.version <= installedBuild) return null
        return JSONObject()
            .put("version", "0.1.${release.version}")
            .put("size", release.size)
            .put("canInstall", true)
    }

    /** Asks only whether there is a newer app, and downloads nothing else. */
    fun checkApp(): Outcome =
        attempt {
            fetchAppList(updateSource(context))
            if (appUpdate() == null) Outcome.UP_TO_DATE else Outcome.UPDATED
        }

    /** Downloads the newer app and hands the file to `install`. */
    fun updateApp(install: (File) -> Unit): Outcome =
        attempt {
            val source = updateSource(context)
            val release = fetchAppList(source)
            if (release.version <= installedBuild) return@attempt Outcome.UP_TO_DATE
            // Straight to a file: it is larger than the memory some devices give an app.
            val file = File(context.cacheDir, "app-update.apk")
            val digest = MessageDigest.getInstance("SHA-256")
            DigestOutputStream(file.outputStream(), digest).use {
                download(source.url + release.name, MAX_APP_BYTES, it)
            }
            check(file.length() == release.size && hex(digest.digest()) == release.sha256) {
                "${release.name} is not the file that was published."
            }
            install(file)
            Outcome.INSTALLING
        }

    /** Downloads a game that is not installed, along with anything newer that is. */
    fun install(id: String, run: Run): Outcome =
        attempt {
            val source = updateSource(context)
            val (signed, list) = fetchList(source, run)
            val entry = list.packages.firstOrNull { it.id == id }
            check(entry != null && id != CONTENT_ID && entry.shell <= SHELL_API) { "$id cannot be downloaded." }
            val newer = wanted(list)
            run.plan(newer + entry, 1)
            for (update in newer) {
                run.begin(null)
                keep(source, signed, update, run)
                run.end(update, true)
            }
            run.begin(id)
            keep(source, signed, entry, run)
            run.end(entry, true)
            prune()
            Outcome.UPDATED
        }.also { keepAfterCancel(it, run) }

    /** Removes a downloaded game. One that came with the app stays. */
    fun remove(id: String): Boolean {
        val found = installed().filter { it.id == id }
        if (found.isEmpty() || id == CONTENT_ID || found.any { it.builtIn }) return false
        if (!File(store, id).deleteRecursively()) return false
        // A removed game stays removed.
        state().optJSONArray("restore")?.let { saved ->
            val others = (0 until saved.length()).map { saved.getString(it) }.filter { it != id }
            remember("restore", JSONArray(others))
        }
        return true
    }

    /**
     * Removes every downloaded game at once, so that the server restarts only once. Games that
     * came with the app stay. True if any was removed.
     */
    fun removeAll(): Boolean {
        var removed = false
        for (id in installed().map { it.id }.toSet()) removed = remove(id) || removed
        // Nothing is to come back by itself either.
        if (state().has("restore")) remember("restore", JSONArray())
        return removed
    }

    /** The published games that are not installed, as the last list had them. */
    fun available(): JSONArray {
        val list =
            runCatching { File(store, SAVED_LIST_FILE).readText() }.getOrNull()
                ?.let { verifyList(it, updateSource(context).publicKey) }
        val installed = installed().map { it.id }.toSet()
        val games = JSONArray()
        for (entry in list?.packages.orEmpty()) {
            if (entry.id == CONTENT_ID || entry.id in installed) continue
            games.put(
                JSONObject()
                    .put("id", entry.id)
                    .put("names", entry.names)
                    .put("size", entry.size)
                    .put("needsNewApp", entry.shell > SHELL_API),
            )
        }
        return games
    }

    /** Written aside and moved, so that a version is either complete or not there. */
    private fun keep(source: UpdateSource, signed: String, entry: Listed, run: Run? = null) {
        val data = download(source.url + "${entry.id}-${entry.version}.pack", MAX_PACK_BYTES, run)
        check(data.size.toLong() == entry.size) { "${entry.id} is incomplete." }
        unpack(data, entry)
        val target = File(store, "${entry.id}/${entry.version}")
        val partial = File(store, "${entry.id}/${entry.version}.partial")
        partial.deleteRecursively()
        check(partial.mkdirs())
        File(partial, PACK_FILE).writeBytes(data)
        File(partial, SIGNED_FILE).writeText(signed)
        target.deleteRecursively()
        check(partial.renameTo(target))
    }

    /** Keeps the newest two downloads of each package: the one in use and the one before it. */
    private fun prune() {
        for (id in store.listFiles().orEmpty().filter { it.isDirectory }) {
            id.listFiles().orEmpty()
                .sortedByDescending { it.name.toLongOrNull() ?: 0 }
                .drop(2)
                .forEach { it.deleteRecursively() }
        }
    }

    private fun download(address: String, limit: Int, run: Run? = null): ByteArray =
        ByteArrayOutputStream().also { download(address, limit, it, run) }.toByteArray()

    private fun download(address: String, limit: Int, out: OutputStream, run: Run? = null) {
        if (run?.cancelled == true) throw Cancelled()
        if (!idle()) throw Busy()
        val connection = URL(address).openConnection() as HttpURLConnection
        try {
            run?.reading(connection)
            connection.connectTimeout = TIMEOUT_MILLIS
            connection.readTimeout = TIMEOUT_MILLIS
            connection.useCaches = false
            check(connection.responseCode == 200) { "$address: status ${connection.responseCode}" }
            var size = 0
            val buffer = ByteArray(64 * 1024)
            connection.inputStream.use { input ->
                while (true) {
                    val read = input.read(buffer)
                    if (read < 0) break
                    // Someone who joins stops the download.
                    if (!idle()) throw Busy()
                    if (run?.cancelled == true) throw Cancelled()
                    out.write(buffer, 0, read)
                    run?.add(read)
                    size += read
                    check(size <= limit) { "$address is too large." }
                }
            }
        } catch (error: Exception) {
            // Whatever a closed connection threw, it was asked for.
            if (run?.cancelled == true) throw Cancelled()
            throw error
        } finally {
            run?.reading(null)
            connection.disconnect()
        }
        // A closed connection can also look like the end of the file.
        if (run?.cancelled == true && out is ByteArrayOutputStream) throw Cancelled()
    }
}
