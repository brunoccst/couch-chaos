package party.couchchaos.host

import android.content.Context
import android.util.Log
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import org.json.JSONArray
import org.json.JSONObject

/**
 * Does what the screens ask about updates and games, one thing at a time. The desktop app does
 * the same, in apps/desktop/src/librarian.ts.
 *
 * `changed` is told what to show, and `installed` that other packages are there than before.
 */
class Librarian(
    private val context: Context,
    private val idle: () -> Boolean,
    private val changed: (JSONObject) -> Unit,
    private val installed: () -> Unit,
) {
    private val updates = Updates(context, idle)
    private val thread = Executors.newSingleThreadExecutor()
    private val working = AtomicBoolean()

    @Volatile private var state = "idle"

    @Volatile private var appCheck = "idle"

    @Volatile private var batch: JSONObject? = null

    /** The offers as "Download all" found them, so that they stay until the games appear. */
    @Volatile private var offered: JSONArray? = null

    fun current(): JSONObject {
        val library =
            JSONObject()
                .put("auto", updates.auto)
                .put("state", state)
                .put("appCheck", appCheck)
                .put("batch", batch ?: JSONObject.NULL)
                .put("available", offered ?: updates.available())
        updates.appUpdate()?.let { library.put("app", it) }
        return library
    }

    /** Looks for updates if that is on and due. */
    fun start() {
        // Decided now, so that screens see games on their way back.
        val during = if (updates.restorable().isEmpty()) "idle" else "downloading"
        work(during) { updates.run() }
    }

    /** `request` is a LibraryRequest of the protocol. */
    fun handle(request: JSONObject) {
        when (request.optString("do")) {
            "set-auto" ->
                thread.execute {
                    updates.auto = request.getBoolean("on")
                    changed(current())
                }
            "check" -> work("checking") { updates.run(force = true) }
            "check-app" -> lookForApp()
            "update-app" ->
                if (idle()) work("downloading") { updates.updateApp { installApp(context, it) } }
            "download" -> work("downloading") { updates.install(request.getString("game")) }
            "download-all" -> downloadAll()
            "remove" ->
                if (idle()) {
                    work("idle") { if (updates.remove(request.getString("game"))) Outcome.UPDATED else Outcome.FAILED }
                }
        }
    }

    fun stop() {
        thread.shutdown()
    }

    private fun downloadAll() =
        work("downloading") {
            offered = updates.available()
            try {
                val (outcome, failed) =
                    updates.installAll { done, total ->
                        batch = batchOf(done, total, 0)
                        changed(current())
                    }
                batch = if (failed > 0) batchOf(0, 0, failed) else null
                outcome
            } finally {
                offered = null
            }
        }

    private fun batchOf(done: Int, total: Int, failed: Int) =
        JSONObject().put("done", done).put("total", total).put("failed", failed)

    /** Its outcome is kept apart, so that it is not mistaken for the games' own. */
    private fun lookForApp() =
        alone {
            appCheck = "checking"
            changed(current())
            val outcome = updates.checkApp()
            Log.i("CouchChaos", "Looked for a newer app: $outcome")
            appCheck =
                when (outcome) {
                    Outcome.FAILED -> "failed"
                    Outcome.UP_TO_DATE -> "up-to-date"
                    else -> "idle"
                }
            return@alone { changed(current()) }
        }

    private fun work(during: String, task: () -> Outcome) =
        alone {
            batch = null
            state = during
            changed(current())
            val outcome = task()
            Log.i("CouchChaos", "Looked for updates: $outcome")
            state =
                when (outcome) {
                    Outcome.FAILED -> "failed"
                    Outcome.UP_TO_DATE -> "up-to-date"
                    else -> "idle"
                }
            return@alone { if (outcome == Outcome.UPDATED) installed() else changed(current()) }
        }

    /**
     * Runs one task at a time. It is over before the screens hear how it ended, which `task`
     * returns, so that a button which this enables is not ignored when it is pressed at once.
     */
    private fun alone(task: () -> () -> Unit) {
        if (thread.isShutdown || !working.compareAndSet(false, true)) return
        thread.execute {
            try {
                val report =
                    try {
                        task()
                    } finally {
                        working.set(false)
                    }
                report()
            } catch (error: Exception) {
                Log.e("CouchChaos", "The library failed", error)
            }
        }
    }
}
