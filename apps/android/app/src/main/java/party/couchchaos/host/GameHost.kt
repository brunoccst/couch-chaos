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
 * thread talks to the engine.
 */
class GameHost(private val context: Context) {
    private val thread = Executors.newSingleThreadScheduledExecutor()
    private val random = SecureRandom()
    private val outgoing = ConcurrentHashMap<String, Channel<String>>()
    private var engine: ScriptEngine? = null
    private var server: GameServer? = null
    private var alarm: ScheduledFuture<*>? = null

    @Volatile var playerCount = 0
        private set

    @Volatile var texts = DialogTexts("", "", "", "", "", "", "", "")
        private set

    @Volatile var engineName = ""
        private set

    /** Calls `ready` with the server's port, or `failed` if the game cannot start. */
    fun start(ready: (Int) -> Unit, failed: (Throwable) -> Unit) {
        thread.execute {
            try {
                val started = startEngine(context)
                engine = started
                engineName = started.name
                started.evaluate(readAsset("host.js") + ";'loaded'")
                val port = freePort()
                val output = call(JSONObject().put("type", "start").put("port", port))
                loadPrompts()
                server = GameServer(context.assets, this, port, output.getLong("maxFrameSize"))
                thread.scheduleWithFixedDelay(::checkAddresses, 0, ADDRESS_CHECK_SECONDS, TimeUnit.SECONDS)
                Log.i("CouchChaos", "Hosting on port $port with ${started.name}")
                ready(port)
            } catch (error: Throwable) {
                Log.e("CouchChaos", "The game could not start", error)
                failed(error)
            }
        }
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
                    val outcome = usePrompts(json)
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
        val result = usePrompts(file.readText())
        if (result.error == null) {
            Log.i("CouchChaos", "Using ${result.count} prompts of the host's own")
        } else {
            Log.w("CouchChaos", "Using the built-in prompts: ${result.error}")
        }
    }

    private fun usePrompts(json: String?): ImportResult {
        val event = JSONObject().put("type", "prompts").put("json", json ?: JSONObject.NULL)
        val outcome = call(event).getJSONObject("prompts")
        return if (outcome.has("error")) {
            ImportResult(error = outcome.getString("error"))
        } else {
            ImportResult(count = outcome.getInt("count"))
        }
    }

    fun stop() {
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

    /** Must run on [thread]. Passes an event to the game and does what it answers. */
    private fun call(event: JSONObject): JSONObject {
        val secrets = JSONArray()
        repeat(SECRETS_PER_CALL) { secrets.put(newSecret()) }
        val input =
            JSONObject()
                .put("event", event)
                .put("now", SystemClock.elapsedRealtime())
                .put("secrets", secrets)
                .toString()
        val output = JSONObject(checkNotNull(engine).evaluate("couchChaos(${JSONObject.quote(input)})"))

        playerCount = output.getInt("playerCount")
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

    private fun readAsset(path: String): String =
        context.assets.open(path).bufferedReader().use { it.readText() }
}
