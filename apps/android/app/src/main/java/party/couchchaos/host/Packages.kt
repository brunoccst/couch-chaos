package party.couchchaos.host

import android.content.Context
import android.util.Log
import java.io.File
import org.json.JSONObject

/*
 * The parts of the game that can be replaced without installing the app again: the shared
 * content (pages and host script) and one package per game. The same rules as in
 * packages/packs/src/index.ts, which the desktop app uses.
 */

/** What this app offers the packages: how it loads and calls them. */
private const val SHELL_API = 1

private const val CONTENT_ID = "content"
private const val PACKAGES = "packages"

private val PLAIN_ID = Regex("[a-z0-9]+(-[a-z0-9]+)*")

/** One version of one package, either from inside the app or downloaded since. */
class Pack private constructor(
    val id: String,
    val version: Long,
    private val shell: Int,
    private val content: Int,
    val builtIn: Boolean,
    /** The names of all files, such as `web/index.html`. */
    val files: List<String>,
    private val open: (String) -> ByteArray,
) {
    /** Where the pages ask for a game's files. The version keeps an old copy from being reused. */
    val path get() = "/games/$id/$version/"

    fun read(name: String): ByteArray = open(name)

    fun text(name: String): String = read(name).decodeToString()

    companion object {
        private fun of(builtIn: Boolean, files: () -> List<String>, open: (String) -> ByteArray): Pack? =
            runCatching {
                val manifest = JSONObject(open("manifest.json").decodeToString())
                val id = manifest.getString("id")
                require(PLAIN_ID.matches(id))
                Pack(
                    id,
                    manifest.getLong("version"),
                    manifest.getInt("shell"),
                    manifest.getInt("content"),
                    builtIn,
                    files(),
                    open,
                )
            }.getOrNull()

        private fun asset(context: Context, id: String): Pack? {
            val root = "$PACKAGES/$id"
            fun list(folder: String): List<String> {
                val children = context.assets.list("$root$folder").orEmpty()
                if (children.isEmpty()) return listOf(folder.removePrefix("/"))
                return children.flatMap { list("$folder/$it") }
            }
            return of(true, { list("") }) { name -> context.assets.open("$root/$name").use { it.readBytes() } }
        }

        private fun folder(root: File): Pack? =
            of(
                false,
                { root.walkTopDown().filter { it.isFile }.map { it.relativeTo(root).invariantSeparatorsPath }.toList() },
            ) { name -> File(root, name).readBytes() }

        /** Downloads first, so that among equal versions a download is chosen. */
        fun findAll(context: Context): List<Pack> {
            val downloaded =
                File(context.filesDir, PACKAGES).listFiles().orEmpty()
                    .flatMap { it.listFiles().orEmpty().toList() }
                    .mapNotNull(::folder)
            val builtIn = context.assets.list(PACKAGES).orEmpty().mapNotNull { asset(context, it) }
            return downloaded + builtIn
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
                val chosen = checkNotNull(select(remaining)?.takeIf { it.games.isNotEmpty() }) { "No usable game." }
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
