package party.couchchaos.host

import android.content.Context
import android.util.Log
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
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

    fun current(): JSONObject {
        val library =
            JSONObject()
                .put("auto", updates.auto)
                .put("state", state)
                .put("appCheck", appCheck)
                .put("available", updates.available())
        updates.appUpdate()?.let { library.put("app", it) }
        return library
    }

    /** Looks for updates if that is on and due. */
    fun start() = work("idle") { updates.run() }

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
            "remove" ->
                if (idle()) {
                    work("idle") { if (updates.remove(request.getString("game"))) Outcome.UPDATED else Outcome.FAILED }
                }
        }
    }

    fun stop() {
        thread.shutdown()
    }

    /** Its outcome is kept apart, so that it is not mistaken for the games' own. */
    private fun lookForApp() {
        if (thread.isShutdown || !working.compareAndSet(false, true)) return
        thread.execute {
            try {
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
                changed(current())
            } catch (error: Exception) {
                Log.e("CouchChaos", "The library failed", error)
            } finally {
                working.set(false)
            }
        }
    }

    private fun work(during: String, task: () -> Outcome) {
        if (thread.isShutdown || !working.compareAndSet(false, true)) return
        thread.execute {
            try {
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
                if (outcome == Outcome.UPDATED) installed() else changed(current())
            } catch (error: Exception) {
                Log.e("CouchChaos", "The library failed", error)
            } finally {
                working.set(false)
            }
        }
    }
}
