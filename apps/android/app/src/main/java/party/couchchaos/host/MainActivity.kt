package party.couchchaos.host

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.webkit.JavascriptInterface
import android.content.ComponentName
import android.content.pm.ApplicationInfo
import android.content.ServiceConnection
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.util.Log
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.window.OnBackInvokedDispatcher
import android.view.WindowInsets
import android.view.WindowManager
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.InputStream

private const val PICK_PROMPTS = 1

/** Far more than the prompts need, and small enough to hand to the engine. */
private const val MAX_PROMPT_FILE_BYTES = 256 * 1024

/** Shows the shared screen, which is the same web page that the desktop app shows. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private var service: HostService? = null

    private val connection =
        object : ServiceConnection {
            override fun onServiceConnected(name: ComponentName, binder: IBinder) {
                val connected = (binder as HostService.Connection).service
                service = connected
                connected.whenReady { result -> runOnUiThread { show(result) } }
            }

            override fun onServiceDisconnected(name: ComponentName) {
                service = null
            }
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        // Lets the emulator tests look into the page. Only test builds are debuggable.
        WebView.setWebContentsDebuggingEnabled(applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)

        web = WebView(this).apply {
            setBackgroundColor(Color.BLACK)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            webViewClient = LoadsAgain()
            // Only our own pages load here, so no one else can call this.
            addJavascriptInterface(Shell(), "CouchChaosShell")
        }
        setContentView(web)
        web.setOnApplyWindowInsetsListener { view, insets ->
            val bars = insets.getInsets(WindowInsets.Type.systemBars())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        // From Android 13, "back" arrives here instead of in onBackPressed.
        if (Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT,
            ) { goBack() }
        }

        startForegroundService(HostService.intent(this))
        bindService(HostService.intent(this), connection, BIND_AUTO_CREATE)
    }

    /**
     * The server is away for a moment while new games or pages are taken in. A page that was
     * loading just then stays empty or shows an error for good, so it is loaded again.
     */
    private inner class LoadsAgain : OnlyThisDevice() {
        private var waiting = false

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            val url = request.url
            val part = url.path.orEmpty().let { it.endsWith(".js") || it.endsWith(".css") }
            if (waiting || url.host != "127.0.0.1" || !(request.isForMainFrame || part)) return
            waiting = true
            Log.w("CouchChaos", "The screen did not load: ${error.description}. Loading it again.")
            view.postDelayed({
                waiting = false
                if (!isDestroyed) view.reload()
            }, LOAD_AGAIN_MILLIS)
        }
    }

    /** What the shared screen can ask of the app. */
    private inner class Shell {
        @JavascriptInterface
        fun importPrompts() = runOnUiThread { pickPrompts() }
    }

    private fun pickPrompts() {
        val intent =
            Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                // Tablets disagree about the type of a .json file.
                .setType("*/*")
        startActivityForResult(intent, PICK_PROMPTS)
    }

    @Deprecated("The replacement needs a library that this app does not have")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        val file = data?.data
        if (requestCode != PICK_PROMPTS || resultCode != RESULT_OK || file == null) return
        val bytes =
            runCatching {
                contentResolver.openInputStream(file)?.use { it.readNBytesCompat(MAX_PROMPT_FILE_BYTES + 1) }
            }.getOrNull()
        if (bytes == null || bytes.size > MAX_PROMPT_FILE_BYTES) {
            showImport(ImportResult(error = if (bytes == null) "Could not read it." else "It is too large."))
        } else {
            usePrompts(bytes.decodeToString())
        }
    }

    private fun usePrompts(json: String?) {
        service?.game?.importPrompts(json) { result -> runOnUiThread { showImport(result) } }
    }

    private fun showImport(result: ImportResult) {
        val texts = service?.game?.texts ?: return
        if (isDestroyed) return
        val message =
            if (result.error == null) {
                texts.promptsImported.replace("{count}", result.count.toString())
            } else {
                "${texts.promptsRejected}\n\n${result.error}"
            }
        AlertDialog.Builder(this)
            .setMessage(message)
            .setPositiveButton(texts.ok, null)
            .setNeutralButton(texts.builtInPrompts) { _, _ -> usePrompts(null) }
            .show()
    }

    override fun onDestroy() {
        unbindService(connection)
        web.destroy()
        super.onDestroy()
    }

    @Deprecated("Used up to Android 12")
    @SuppressLint("GestureBackNavigation")
    override fun onBackPressed() = goBack()

    /** "Back" closes an open card of the page. With none open it offers to close the app. */
    private fun goBack() {
        // Written for the old WebView of Android 10, which does not know `?.`.
        web.evaluateJavascript("!!window.CouchChaosBack && window.CouchChaosBack()") { handled ->
            if (handled != "true" && !isDestroyed) confirmClose()
        }
    }

    private fun show(result: Result<Int>) {
        if (isDestroyed) return
        result.fold(
            onSuccess = { port ->
                // The emulator tests count these, to see that the screen stays as it is.
                Log.i("CouchChaos", "Loading the screen")
                web.loadUrl("http://127.0.0.1:$port/screen.html")
            },
            onFailure = { error ->
                AlertDialog.Builder(this)
                    .setTitle("Couch Chaos could not start")
                    .setMessage(error.toString())
                    .setPositiveButton("Close") { _, _ -> close() }
                    .setCancelable(false)
                    .show()
            },
        )
    }

    private fun confirmClose() {
        val game = service?.game
        if (game == null || game.playerCount == 0) {
            close()
            return
        }
        val texts = game.texts
        val webView = WebView.getCurrentWebViewPackage()?.versionName ?: "?"
        // The last line helps when something goes wrong on a particular tablet.
        val device =
            "${Build.MODEL} · Android ${Build.VERSION.RELEASE} · ${game.engineName} · WebView $webView"
        AlertDialog.Builder(this)
            .setTitle(texts.question)
            .setMessage("${texts.warning}\n\n$device")
            .setPositiveButton(texts.close) { _, _ -> close() }
            .setNegativeButton(texts.keepOpen, null)
            .show()
    }

    private fun close() {
        stopService(HostService.intent(this))
        finishAndRemoveTask()
    }
}

private const val LOAD_AGAIN_MILLIS = 1000L

/** Blocks every request that would leave this device. */
private open class OnlyThisDevice : WebViewClient() {
    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
        val url = request.url
        if (url.scheme == "data" || url.host == "127.0.0.1") return null
        return WebResourceResponse("text/plain", "utf-8", 403, "Blocked", emptyMap(), ByteArrayInputStream(ByteArray(0)))
    }

    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) =
        request.url.host != "127.0.0.1"
}

/** InputStream.readNBytes only exists from Android 13. */
private fun InputStream.readNBytesCompat(limit: Int): ByteArray {
    val out = ByteArrayOutputStream()
    val buffer = ByteArray(8192)
    while (out.size() < limit) {
        val read = read(buffer, 0, minOf(buffer.size, limit - out.size()))
        if (read < 0) break
        out.write(buffer, 0, read)
    }
    return out.toByteArray()
}
