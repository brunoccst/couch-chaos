package party.couchchaos.host

import android.content.Context
import android.os.SystemClock
import android.util.Log
import java.net.Inet4Address
import java.net.NetworkInterface
import java.security.SecureRandom
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.channels.Channel
import org.json.JSONArray
import org.json.JSONObject

private const val ADDRESS_CHECK_SECONDS = 3L
/** The most a single event can use: new seats, the prompt draw and the shuffled answers. */
private const val SECRETS_PER_CALL = 64

/** Texts for the app's own dialogs, in the game's language. */
data class DialogTexts(
    val question: String,
    val warning: String,
    val close: String,
    val keepOpen: String,
    val promptsImported: String,
    val promptsRejected: String,
    val builtInPrompts: String,
    val ok: String,
)

/** How an import went. Either `count` prompts are now in use, or `error` says what to fix. */
data class ImportResult(val count: Int = 0, val error: String? = null)

/** The host's own prompts, kept so that they are still there after the app is closed. */
private const val PROMPTS_FILE = "prompts.json"

/**
 * The server, the engine and the game in it. The game's state lives in the engine, and only one
 * thread talks to the engine. Google's engine runs in a process of its own that Android may end,
 * so the latest state is kept here too and a new engine carries on from it.
 */
class GameHost(private val context: Context) {
    private val thread = Executors.newSingleThreadScheduledExecutor()
    private val random = SecureRandom()
    private val outgoing = ConcurrentHashMap<String, Channel<String>>()
    private var engine: ScriptEngine? = null
    private var server: GameServer? = null
    private var alarm: ScheduledFuture<*>? = null
    private var port = 0

    /** The packages the game runs from, chosen at the start and kept until the app closes. */
    private var packages: Selection? = null

    /** The game as of the last event that worked. */
    private var snapshot: String? = null

    /** What is chosen in the lobby, for the host that replaces this one after an update. */
    private var settings: JSONObject? = null

    /** Called with the port once new pages can be loaded. Other games alone do not call it. */
    @Volatile var reloaded: (Int) -> Unit = {}

    @Volatile var playerCount = 0
        private set

    @Volatile var texts = DialogTexts("", "", "", "", "", "", "", "")
        private set

    @Volatile var engineName = ""
        private set

    private val librarian = Librarian(context, { playerCount == 0 }, ::showLibrary, ::reload)

    /** Calls `ready` with the server's port, or `failed` if the game cannot start. */
    fun start(ready: (Int) -> Unit, failed: (Throwable) -> Unit) {
        thread.execute {
            try {
                port = freePort()
                startServer()
                thread.scheduleWithFixedDelay(::checkAddresses, 0, ADDRESS_CHECK_SECONDS, TimeUnit.SECONDS)
                Log.i("CouchChaos", "Hosting on port $port with $engineName")
                ready(port)
                librarian.start()
            } catch (error: Throwable) {
                Log.e("CouchChaos", "The game could not start", error)
                failed(error)
            }
        }
    }

    /** Must run on [thread]. Chooses the newest packages that work and serves them. */
    private fun startServer() {
        val found = Pack.findAll(context, updateSource(context).publicKey)
        val (chosen, output) = Pack.loadNewest(found, ::launchEngine)
        packages = chosen
        server = GameServer(chosen, this, port, output.getLong("maxFrameSize"))
    }

    private fun showLibrary(library: JSONObject) {
        dispatch(JSONObject().put("type", "library").put("library", library))
    }

    /**
     * Moves to the newest packages, if nobody has joined. Otherwise they are used from the next
     * start. The game in the old engine holds nothing worth keeping then.
     */
    private fun reload() {
        if (thread.isShutdown) return
        thread.execute {
            if (playerCount > 0) return@execute
            try {
                server?.stop()
                server = null
                runCatching { engine?.close() }
                engine = null
                snapshot = null
                val pages = packages?.content?.version
                startServer()
                checkAddresses()
                // A screen that is open finds the new server by itself, on the same port.
                if (packages?.content?.version != pages) reloaded(port)
            } catch (error: Throwable) {
                Log.e("CouchChaos", "The update could not be loaded", error)
            }
        }
    }

    /** Starts an engine with the game in it, from the kept state if there is one. */
    private fun launchEngine(chosen: Selection): JSONObject {
        val started = startEngine(context)
        try {
            engine = started
            engineName = started.name
            started.evaluate(chosen.content.text("host.js") + ";'loaded'")
            val games = JSONArray()
            val builtIn = context.assets.list(PACKAGES).orEmpty().toSet()
            for (game in chosen.games) {
                started.evaluate(game.text("rules.js") + ";'loaded'")
                games.put(
                    JSONObject()
                        .put("id", game.id)
                        .put("path", game.path)
                        .put("content", game.text("content.json"))
                        .put("names", game.names)
                        .put("removable", game.id !in builtIn),
                )
            }
            val start = JSONObject().put("type", "start").put("port", port).put("games", games)
            settings?.let { start.put("settings", it) }
            start.put("library", librarian.current())
            snapshot?.let { start.put("snapshot", it) }
            // The prompts of the host's own go in after the start, which creates the game.
            val output = send(start)
            // Only one game takes them, and it may not be installed.
            if (chosen.games.any { it.id == "bad-answers" }) loadPrompts()
            return output
        } catch (error: Exception) {
            engine = null
            runCatching { started.close() }
            throw error
        }
    }

    private fun restartEngine() {
        runCatching { engine?.close() }
        engine = null
        launchEngine(checkNotNull(packages))
        Log.i("CouchChaos", "The game goes on in a new $engineName engine")
    }

    fun connect(id: String, local: Boolean, messages: Channel<String>) {
        outgoing[id] = messages
        dispatch(JSONObject().put("type", "connect").put("id", id).put("local", local))
    }

    fun receive(id: String, raw: String) {
        dispatch(JSONObject().put("type", "receive").put("id", id).put("raw", raw))
    }

    fun disconnect(id: String) {
        outgoing.remove(id)
        dispatch(JSONObject().put("type", "disconnect").put("id", id))
    }

    /** Takes a prompt file, or null for the built-in prompts. A file that works is kept. */
    fun importPrompts(json: String?, done: (ImportResult) -> Unit) {
        thread.execute {
            val result =
                try {
                    val outcome = usePrompts(json, ::call)
                    if (outcome.error == null) {
                        val file = context.filesDir.resolve(PROMPTS_FILE)
                        if (json == null) file.delete() else file.writeText(json)
                    }
                    outcome
                } catch (error: Exception) {
                    Log.e("CouchChaos", "The prompts could not be imported", error)
                    ImportResult(error = error.toString())
                }
            done(result)
        }
    }

    private fun loadPrompts() {
        val file = context.filesDir.resolve(PROMPTS_FILE)
        if (!file.exists()) return
        val result = usePrompts(file.readText(), ::send)
        if (result.error == null) {
            Log.i("CouchChaos", "Using ${result.count} prompts of the host's own")
        } else {
            Log.w("CouchChaos", "Using the built-in prompts: ${result.error}")
        }
    }

    private fun usePrompts(json: String?, run: (JSONObject) -> JSONObject): ImportResult {
        val event = JSONObject().put("type", "prompts").put("json", json ?: JSONObject.NULL)
        val outcome = run(event).getJSONObject("prompts")
        return if (outcome.has("error")) {
            ImportResult(error = outcome.getString("error"))
        } else {
            ImportResult(count = outcome.getInt("count"))
        }
    }

    fun stop() {
        librarian.stop()
        thread.execute {
            server?.stop()
            engine?.close()
        }
        thread.shutdown()
    }

    private fun dispatch(event: JSONObject) {
        if (thread.isShutdown) return
        thread.execute {
            try {
                call(event)
            } catch (error: Exception) {
                Log.e("CouchChaos", "The engine failed on ${event.optString("type")}", error)
            }
        }
    }

    /** Like [send], and starts a new engine first if this one is gone. */
    private fun call(event: JSONObject): JSONObject {
        try {
            return send(event)
        } catch (error: Exception) {
            if (engine?.isLost(error) == false) throw error
            Log.w("CouchChaos", "The JavaScript engine is gone, starting a new one", error)
            restartEngine()
            return send(event)
        }
    }

    /** Must run on [thread]. Passes an event to the game and does what it answers. */
    private fun send(event: JSONObject): JSONObject {
        val secrets = JSONArray()
        repeat(SECRETS_PER_CALL) { secrets.put(newSecret()) }
        val input =
            JSONObject()
                .put("event", event)
                .put("now", SystemClock.elapsedRealtime())
                .put("secrets", secrets)
                .toString()
        val output = JSONObject(checkNotNull(engine).evaluate("couchChaos(${JSONObject.quote(input)})"))

        // The prompts are loaded before the game is restored, and must not replace what is kept.
        if (event.getString("type") != "prompts") snapshot = output.getString("snapshot")
        playerCount = output.getInt("playerCount")
        settings = output.getJSONObject("settings")
        val requests = output.getJSONArray("requests")
        for (index in 0 until requests.length()) librarian.handle(requests.getJSONObject(index))
        val texts = output.getJSONObject("texts")
        this.texts =
            DialogTexts(
                texts.getString("closeQuestion"),
                texts.getString("closeWarning"),
                texts.getString("close"),
                texts.getString("keepOpen"),
                texts.getString("promptsImported"),
                texts.getString("promptsRejected"),
                texts.getString("builtInPrompts"),
                texts.getString("ok"),
            )

        if (output.has("wakeAt")) setAlarm(output)

        val actions = output.getJSONArray("actions")
        for (index in 0 until actions.length()) {
            val action = actions.getJSONObject(index)
            val messages = outgoing[action.getString("id")] ?: continue
            if (action.has("message")) messages.trySend(action.getString("message")) else messages.close()
        }
        return output
    }

    /** Replaces the pending wake-up with the one the game asks for. */
    private fun setAlarm(output: JSONObject) {
        alarm?.cancel(false)
        alarm = null
        if (output.isNull("wakeAt")) return
        // One millisecond late rather than early, so that the deadline has passed.
        val delay = (output.getDouble("wakeAt") - SystemClock.elapsedRealtime()).toLong() + 1
        alarm =
            thread.schedule(
                { dispatch(JSONObject().put("type", "wake")) },
                delay.coerceAtLeast(0),
                TimeUnit.MILLISECONDS,
            )
    }

    private fun newSecret(): String {
        val bytes = ByteArray(16)
        random.nextBytes(bytes)
        return bytes.joinToString("") { "%02x".format(it) }
    }

    private fun checkAddresses() {
        try {
            val found = JSONArray()
            for (network in NetworkInterface.getNetworkInterfaces().toList()) {
                if (!network.isUp || network.isLoopback) continue
                for (address in network.inetAddresses.toList().filterIsInstance<Inet4Address>()) {
                    found.put(JSONObject().put("name", network.name).put("address", address.hostAddress))
                }
            }
            call(JSONObject().put("type", "interfaces").put("found", found))
        } catch (error: Exception) {
            // An adapter can disappear while it is being read. The next check tries again.
            Log.w("CouchChaos", "Could not read the network addresses", error)
        }
    }

}
