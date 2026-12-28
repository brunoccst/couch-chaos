package party.couchchaos.host

import android.content.Context
import android.util.Log
import java.io.File
import java.security.PublicKey
import org.json.JSONObject

/*
 * The parts of the game that can be replaced without installing the app again: the shared
 * content (pages and host script) and one package per game. The same rules as in
 * packages/packs/src/index.ts, which the desktop app uses.
 */

/** What this app offers the packages: how it loads and calls them. */
const val SHELL_API = 1

/**
 * The games that the app carried before it came without any. A host who updates from such a
 * version gets them downloaded again, once. The same list as in packages/packs/src/index.ts.
 */
val FIRST_GAMES = listOf("bad-answers", "suspiciously-true", "thats-not-a-horse")

const val CONTENT_ID = "content"
const val PACKAGES = "packages"

/** The names inside a downloaded version's folder. */
const val PACK_FILE = "package.pack"
const val SIGNED_FILE = "list.json"

val PLAIN_ID = Regex("[a-z0-9]+(-[a-z0-9]+)*")

/** One version of one package, either from inside the app or downloaded since. */
class Pack private constructor(
    val id: String,
    val version: Long,
    private val shell: Int,
    private val content: Int,
    val builtIn: Boolean,
    /** A game's name in each language. */
    val names: JSONObject,
    private val load: () -> Map<String, ByteArray>,
) {
    /** Where the pages ask for a game's files. The version keeps an old copy from being reused. */
    val path get() = "/games/$id/$version/"

    /** All files by name, such as `web/index.html`. Throws if they are not what was published. */
    val files: Map<String, ByteArray> by lazy { load() }

    fun text(name: String): String = checkNotNull(files[name]) { "$id has no $name" }.decodeToString()

    companion object {
        private fun builtIn(context: Context, id: String): Pack? =
            runCatching {
                val root = "$PACKAGES/$id"
                fun list(folder: String): List<String> {
                    val children = context.assets.list("$root$folder").orEmpty()
                    if (children.isEmpty()) return listOf(folder.removePrefix("/"))
                    return children.flatMap { list("$folder/$it") }
                }
                val manifest = JSONObject(context.assets.open("$root/manifest.json").use { it.readBytes() }.decodeToString())
                Pack(
                    manifest.getString("id"),
                    manifest.getLong("version"),
                    manifest.getInt("shell"),
                    manifest.getInt("content"),
                    true,
                    manifest.optJSONObject("names") ?: JSONObject(),
                ) { list("").associateWith { name -> context.assets.open("$root/$name").use { it.readBytes() } } }
            }.getOrNull()

        /** A download is listed only if the list beside it is signed and names it. */
        private fun downloaded(folder: File, publicKey: PublicKey): Pack? =
            runCatching {
                val list = checkNotNull(verifyList(File(folder, SIGNED_FILE).readText(), publicKey))
                val entry =
                    list.packages.first {
                        it.id == folder.parentFile?.name && it.version.toString() == folder.name
                    }
                val pack = File(folder, PACK_FILE)
                check(pack.isFile)
                Pack(entry.id, entry.version, entry.shell, entry.content, false, entry.names) {
                    unpack(pack.readBytes(), entry)
                }
            }.getOrNull()

        /** Downloads first, so that among equal versions a download is chosen. */
        fun findAll(context: Context, publicKey: PublicKey): List<Pack> {
            val later =
                File(context.filesDir, PACKAGES).listFiles().orEmpty()
                    .flatMap { it.listFiles().orEmpty().toList() }
                    .mapNotNull { downloaded(it, publicKey) }
            val own = context.assets.list(PACKAGES).orEmpty().mapNotNull { builtIn(context, it) }
            return later + own
        }

        /** The newest shared content this app can load, and the newest games that fit it. */
        private fun select(candidates: List<Pack>): Selection? {
            val usable = candidates.filter { it.shell <= SHELL_API }
            val content = usable.filter { it.id == CONTENT_ID }.maxByOrNull { it.version } ?: return null
            val games =
                usable
                    .filter { it.id != CONTENT_ID && it.content == content.content }
                    .groupBy { it.id }
                    .toSortedMap()
                    .values
                    .map { versions -> versions.maxBy { it.version } }
            return Selection(content, games)
        }

        /**
         * Calls `start` with the newest packages, and if that throws, again without the
         * downloads that were in use, until only what came with the app is left.
         */
        fun <Result> loadNewest(candidates: List<Pack>, start: (Selection) -> Result): Pair<Selection, Result> {
            var remaining = candidates
            while (true) {
                val chosen = checkNotNull(select(remaining)) { "No usable content." }
                try {
                    return chosen to start(chosen)
                } catch (error: Exception) {
                    val downloads = (chosen.games + chosen.content).filter { !it.builtIn }
                    if (downloads.isEmpty()) throw error
                    Log.e("CouchChaos", "A downloaded package did not start", error)
                    remaining = remaining - downloads.toSet()
                }
            }
        }
    }
}

/** The packages that are in use. */
class Selection(val content: Pack, val games: List<Pack>)
