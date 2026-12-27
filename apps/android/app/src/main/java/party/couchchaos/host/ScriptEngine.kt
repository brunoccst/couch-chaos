package party.couchchaos.host

import android.content.Context
import android.util.Log
import androidx.javascriptengine.EvaluationFailedException
import androidx.javascriptengine.JavaScriptIsolate
import androidx.javascriptengine.JavaScriptSandbox
import com.dokar.quickjs.QuickJs
import com.dokar.quickjs.evaluate
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.runBlocking

private const val TIMEOUT_SECONDS = 20L

/** Runs the game script and keeps its state between calls. Every call blocks. */
interface ScriptEngine : AutoCloseable {
    val name: String

    /** Returns the value of the last expression, which must be a string. */
    fun evaluate(code: String): String

    /** Whether a failed [evaluate] means that the engine, and the state in it, is gone. */
    fun isLost(error: Exception): Boolean
}

/** Google's engine, which runs apart from the app and is updated with Android's WebView. */
private class GoogleEngine(context: Context) : ScriptEngine {
    override val name = "Google JavaScriptEngine"
    private val sandbox: JavaScriptSandbox =
        JavaScriptSandbox.createConnectedInstanceAsync(context).get(TIMEOUT_SECONDS, TimeUnit.SECONDS)
    private val isolate: JavaScriptIsolate = sandbox.createIsolate()

    override fun evaluate(code: String): String =
        isolate.evaluateJavaScriptAsync(code).get(TIMEOUT_SECONDS, TimeUnit.SECONDS)

    /** Anything but an error in the script: the engine's process died, or it hangs. */
    override fun isLost(error: Exception) = error.cause !is EvaluationFailedException

    override fun close() {
        isolate.close()
        sandbox.close()
    }
}

/** The fallback engine, bundled with the app, for tablets whose WebView is too old. */
private class BundledEngine : ScriptEngine {
    override val name = "QuickJS"
    private val js = QuickJs.create(Dispatchers.Default)

    override fun evaluate(code: String): String = runBlocking { js.evaluate<String>(code) }

    /** It runs inside the app, so it cannot go away on its own. */
    override fun isLost(error: Exception) = false

    override fun close() = js.close()
}

fun startEngine(context: Context): ScriptEngine {
    if (JavaScriptSandbox.isSupported()) {
        try {
            return GoogleEngine(context)
        } catch (error: Exception) {
            Log.w("CouchChaos", "Google's JavaScript engine did not start", error)
        }
    }
    return BundledEngine()
}
