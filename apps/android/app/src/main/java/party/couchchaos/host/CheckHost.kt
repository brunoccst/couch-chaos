package party.couchchaos.host

import android.app.ActivityManager
import android.content.Context
import android.os.Build
import android.util.Log
import android.webkit.WebView
import androidx.javascriptengine.JavaScriptSandbox
import io.ktor.server.engine.EmbeddedServer
import java.util.concurrent.Executors
import kotlin.math.roundToInt
import org.json.JSONObject

/**
 * Holds the engine and the server once for the whole app. Android allows only one connection to
 * its JavaScript engine per app, and may create the screen more than once.
 */
object CheckHost {
    private val worker = Executors.newSingleThreadExecutor()
    private var report: String? = null
    private var engine: Engine? = null
    private var server: EmbeddedServer<*, *>? = null

    /** Runs the check the first time, then hands out the same report. */
    fun report(context: Context, show: (String) -> Unit) {
        worker.execute {
            val text =
                report
                    ?: buildReport(context).also { built ->
                        report = built
                        // The emulator test reads the report from the system log.
                        (built.trimEnd() + "\nEND OF REPORT").lines().forEach {
                            Log.i("CouchChaosCheck", it)
                        }
                    }
            show(text)
        }
    }

    fun stop() {
        worker.execute {
            server?.stop()
            engine?.close()
            server = null
            engine = null
            report = null
        }
    }

    private fun buildReport(context: Context): String = buildString {
        val script = context.assets.open("engine-check.js").bufferedReader().use { it.readText() }

        appendLine("COUCH CHAOS TABLET CHECK")
        appendLine()
        appendLine(deviceInfo(context))

        appendLine("GOOGLE JAVASCRIPT ENGINE (recommended)")
        section {
            check(JavaScriptSandbox.isSupported()) { "Not supported by this WebView" }
            val started = System.nanoTime()
            val google = Engine(context).also { engine = it }
            appendLine("Started in ${(System.nanoTime() - started) / 1_000_000} ms")
            appendResults(google.evaluate(script))
            google.features().forEach { (label, supported) ->
                appendLine("$label: ${if (supported) "yes" else "no"}")
            }
            google.startReplying()
            val roundTrips = 100
            val before = System.nanoTime()
            repeat(roundTrips) { google.reply("speed test") }
            val millis = (System.nanoTime() - before) / 1_000_000.0 / roundTrips
            appendLine("One message takes about ${(millis * 10).roundToInt() / 10.0} ms")
            google.startReplying()
        }
        appendLine()

        appendLine("QUICKJS ENGINE (fallback)")
        section { appendResults(runQuickJs(script)) }
        appendLine()

        appendLine("PHONE TEST")
        section {
            server = startServer { text -> reply(text) }
            val addresses = localAddresses()
            if (addresses.isEmpty()) {
                appendLine("No network. Join the Wi-Fi, then close and reopen this app.")
            } else {
                appendLine("On a phone on the same Wi-Fi, open:")
                addresses.forEach { appendLine("    http://$it:$PORT") }
                appendLine("Keep this app open while you test.")
            }
        }
    }

    private fun reply(text: String): String =
        try {
            engine?.reply(text) ?: "The tablet got your message, but its engine did not start."
        } catch (error: Exception) {
            "The tablet got your message, but its engine failed: $error"
        }

    /** A failing part is written into the report instead of closing the app. */
    private fun StringBuilder.section(run: StringBuilder.() -> Unit) {
        try {
            run()
        } catch (error: Throwable) {
            appendLine("FAILED: $error")
        }
    }

    private fun StringBuilder.appendResults(json: String) {
        val report = JSONObject(json)
        val results = report.getJSONArray("results")
        for (index in 0 until results.length()) {
            val result = results.getJSONObject(index)
            val mark = if (result.getBoolean("ok")) "OK  " else "FAIL"
            appendLine("$mark ${result.getString("name")} ${result.optString("error")}".trimEnd())
        }
        appendLine("Updates took ${report.getInt("millis")} ms")
        appendLine("Date and number formatting (Intl): ${if (report.getBoolean("intl")) "yes" else "no"}")
    }

    private fun deviceInfo(context: Context): String {
        val memory = ActivityManager.MemoryInfo()
        context.getSystemService(ActivityManager::class.java).getMemoryInfo(memory)
        val screen = context.resources.displayMetrics
        val webView = WebView.getCurrentWebViewPackage()?.versionName ?: "unknown"
        return """
            Model: ${Build.MANUFACTURER} ${Build.MODEL}
            Android: ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})
            WebView: $webView
            Memory: ${(memory.totalMem / 1e9 * 10).roundToInt() / 10.0} GB
            Screen: ${screen.widthPixels} x ${screen.heightPixels}
            App: ${context.packageManager.getPackageInfo(context.packageName, 0).versionName}
        """.trimIndent() + "\n"
    }
}
