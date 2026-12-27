package party.couchchaos.host

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.ComponentName
import android.content.pm.ApplicationInfo
import android.content.ServiceConnection
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.window.OnBackInvokedDispatcher
import android.view.WindowInsets
import android.view.WindowManager
import java.io.ByteArrayInputStream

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
            webViewClient = OnlyThisDevice()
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
            ) { confirmClose() }
        }

        startForegroundService(HostService.intent(this))
        bindService(HostService.intent(this), connection, BIND_AUTO_CREATE)
    }

    override fun onDestroy() {
        unbindService(connection)
        web.destroy()
        super.onDestroy()
    }

    @Deprecated("Used up to Android 12")
    @SuppressLint("GestureBackNavigation")
    override fun onBackPressed() = confirmClose()

    private fun show(result: Result<Int>) {
        if (isDestroyed) return
        result.fold(
            onSuccess = { port -> web.loadUrl("http://127.0.0.1:$port/screen.html") },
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
        val texts = game.closeTexts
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

/** Blocks every request that would leave this device. */
private class OnlyThisDevice : WebViewClient() {
    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
        val url = request.url
        if (url.scheme == "data" || url.host == "127.0.0.1") return null
        return WebResourceResponse("text/plain", "utf-8", 403, "Blocked", emptyMap(), ByteArrayInputStream(ByteArray(0)))
    }

    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) =
        request.url.host != "127.0.0.1"
}
