package party.couchchaos.host

import android.content.Context
import android.os.Build
import android.util.Base64
import android.util.Log
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.KeyFactory
import java.security.MessageDigest
import java.security.PublicKey
import java.security.Signature
import java.security.spec.X509EncodedKeySpec
import java.util.zip.GZIPInputStream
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
/** A test's own source of updates. Read only on emulators and other development systems. */
private const val TEST_SOURCE_FILE = "update-source.json"
private const val MAX_LIST_BYTES = 256 * 1024
private const val MAX_PACK_BYTES = 64 * 1024 * 1024
private const val TIMEOUT_MILLIS = 60_000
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

/** The list inside a signed file, or null if the signature is not ours. */
fun verifyList(signed: String, publicKey: PublicKey): UpdateList? =
    runCatching {
        val file = JSONObject(signed)
        val text = file.getString("list")
        val valid =
            Signature.getInstance("SHA256withRSA").run {
                initVerify(publicKey)
                update(text.toByteArray())
                verify(Base64.decode(file.getString("signature"), Base64.DEFAULT))
            }
        check(valid)
        val list = JSONObject(text)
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
                )
            }
        UpdateList(list.getLong("issued"), packages)
    }.getOrNull()

/** The files in a package file, after checking it against its entry in the list. */
fun unpack(pack: ByteArray, entry: Listed): Map<String, ByteArray> {
    val hash = MessageDigest.getInstance("SHA-256").digest(pack).joinToString("") { "%02x".format(it) }
    check(hash == entry.sha256) { "${entry.id} ${entry.version} is not the file that was published." }
    val text = GZIPInputStream(ByteArrayInputStream(pack)).use { it.readBytes() }.decodeToString()
    val files = JSONObject(text).getJSONObject("files")
    return files.keys().asSequence().associateWith { name ->
        val safe = name.split('/').all { SAFE_PART.matches(it) && it != "." && it != ".." }
        check(safe) { "Bad file name in ${entry.id}: $name" }
        Base64.decode(files.getString(name), Base64.DEFAULT)
    }
}

enum class Outcome { UPDATED, UP_TO_DATE, BUSY, FAILED, NOT_DUE }

private class Busy : IOException()

/** `idle` is true while nobody has joined. Nothing is asked for otherwise. */
class Updates(private val context: Context, private val idle: () -> Boolean) {
    private val store = File(context.filesDir, PACKAGES)
    private val state = File(store, STATE_FILE)

    /** Looks for newer versions of the installed packages and downloads them. */
    fun run(force: Boolean = false): Outcome {
        val now = System.currentTimeMillis()
        val last = runCatching { JSONObject(state.readText()) }.getOrNull()
        val checkedAt = last?.optLong("checkedAt") ?: 0
        if (!force && now - checkedAt in 0 until DAY_MILLIS) return Outcome.NOT_DUE
        return try {
            val source = updateSource(context)
            val signed = download(source.url + LIST_FILE, MAX_LIST_BYTES).decodeToString()
            val list = checkNotNull(verifyList(signed, source.publicKey)) { "The list is not signed with the right key." }
            check(list.issued >= (last?.optLong("issued") ?: 0)) { "The list is older than the last one." }

            val installed = Pack.findAll(context, source.publicKey)
            val missing =
                list.packages.filter { entry ->
                    val newest = installed.filter { it.id == entry.id }.maxOfOrNull { it.version }
                    newest != null && entry.shell <= SHELL_API && entry.version > newest
                }
            for (entry in missing) keep(source, signed, entry)
            store.mkdirs()
            state.writeText(JSONObject().put("issued", list.issued).put("checkedAt", now).toString())
            if (missing.isEmpty()) {
                Outcome.UP_TO_DATE
            } else {
                prune()
                Outcome.UPDATED
            }
        } catch (error: Busy) {
            Outcome.BUSY
        } catch (error: Exception) {
            Log.w("CouchChaos", "Looking for updates failed", error)
            Outcome.FAILED
        }
    }

    /** Written aside and moved, so that a version is either complete or not there. */
    private fun keep(source: UpdateSource, signed: String, entry: Listed) {
        val data = download(source.url + "${entry.id}-${entry.version}.pack", MAX_PACK_BYTES)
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

    private fun download(address: String, limit: Int): ByteArray {
        if (!idle()) throw Busy()
        val connection = URL(address).openConnection() as HttpURLConnection
        try {
            connection.connectTimeout = TIMEOUT_MILLIS
            connection.readTimeout = TIMEOUT_MILLIS
            connection.useCaches = false
            check(connection.responseCode == 200) { "$address: status ${connection.responseCode}" }
            val out = ByteArrayOutputStream()
            val buffer = ByteArray(64 * 1024)
            connection.inputStream.use { input ->
                while (true) {
                    val read = input.read(buffer)
                    if (read < 0) break
                    // Someone who joins stops the download.
                    if (!idle()) throw Busy()
                    out.write(buffer, 0, read)
                    check(out.size() <= limit) { "$address is too large." }
                }
            }
            return out.toByteArray()
        } finally {
            connection.disconnect()
        }
    }
}
