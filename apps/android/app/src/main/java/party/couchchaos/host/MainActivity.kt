package party.couchchaos.host

import android.app.Activity
import android.app.ActivityManager
import android.content.ClipData
import android.content.ClipboardManager
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.WindowInsets
import android.view.WindowManager
import android.webkit.WebView
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.javascriptengine.JavaScriptSandbox
import io.ktor.server.engine.EmbeddedServer
import java.util.concurrent.Executors
import org.json.JSONObject
import kotlin.math.roundToInt

/** Shows whether this tablet can host the game, and serves a test page to phones. */
class MainActivity : Activity() {
    private val worker = Executors.newSingleThreadExecutor()
    private lateinit var output: TextView
    private var engine: Engine? = null
    private var server: EmbeddedServer<*, *>? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        output = TextView(this).apply {
            textSize = 20f
            setTextIsSelectable(true)
            text = "Checking this tablet..."
        }
        val copy = Button(this).apply {
            text = "Copy the report"
            setOnClickListener {
                getSystemService(ClipboardManager::class.java)
                    .setPrimaryClip(ClipData.newPlainText("Couch Chaos check", output.text))
            }
        }
        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 48, 48, 48)
            addView(copy)
            addView(output)
        }
        setContentView(
            ScrollView(this).apply {
                addView(column)
                setOnApplyWindowInsetsListener { view, insets ->
                    val bars = insets.getInsets(WindowInsets.Type.systemBars())
                    view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
                    insets
                }
            },
        )

        worker.execute {
            val report = buildReport()
            // The emulator test reads the report from the system log.
            (report.trimEnd() + "\nEND OF REPORT").lines().forEach { Log.i("CouchChaosCheck", it) }
            runOnUiThread { output.text = report }
        }
    }

    override fun onDestroy() {
        server?.stop()
        engine?.close()
        worker.shutdown()
        super.onDestroy()
    }

    private fun buildReport(): String = buildString {
        val script = assets.open("engine-check.js").bufferedReader().use { it.readText() }

        appendLine("COUCH CHAOS TABLET CHECK")
        appendLine()
        appendLine(deviceInfo())

        appendLine("GOOGLE JAVASCRIPT ENGINE (recommended)")
        section {
            check(JavaScriptSandbox.isSupported()) { "Not supported by this WebView" }
            val started = System.nanoTime()
            val google = Engine(this@MainActivity).also { engine = it }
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

    private fun deviceInfo(): String {
        val memory = ActivityManager.MemoryInfo()
        getSystemService(ActivityManager::class.java).getMemoryInfo(memory)
        val screen = resources.displayMetrics
        val webView = WebView.getCurrentWebViewPackage()?.versionName ?: "unknown"
        return """
            Model: ${Build.MANUFACTURER} ${Build.MODEL}
            Android: ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})
            WebView: $webView
            Memory: ${(memory.totalMem / 1e9 * 10).roundToInt() / 10.0} GB
            Screen: ${screen.widthPixels} x ${screen.heightPixels}
            App: ${packageManager.getPackageInfo(packageName, 0).versionName}
        """.trimIndent() + "\n"
    }
}
