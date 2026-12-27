package party.couchchaos.host

import android.content.Context
import androidx.javascriptengine.JavaScriptIsolate
import androidx.javascriptengine.JavaScriptSandbox
import com.dokar.quickjs.evaluate
import com.dokar.quickjs.quickJs
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.runBlocking
import org.json.JSONObject

private const val TIMEOUT_SECONDS = 20L

/** Counts the messages it gets, to show that the engine keeps state between calls. */
private const val REPLY_SCRIPT =
    "globalThis.count = 0;" +
        "globalThis.reply = (text) => 'Message ' + (++count) + ' handled by JavaScript: ' + text;" +
        "'ready';"

/** Google's engine, the one the plan recommends. All calls block, so use a background thread. */
class Engine(context: Context) : AutoCloseable {
    private val sandbox: JavaScriptSandbox =
        JavaScriptSandbox.createConnectedInstanceAsync(context).get(TIMEOUT_SECONDS, TimeUnit.SECONDS)
    private val isolate: JavaScriptIsolate = sandbox.createIsolate()

    fun evaluate(code: String): String =
        isolate.evaluateJavaScriptAsync(code).get(TIMEOUT_SECONDS, TimeUnit.SECONDS)

    fun startReplying() {
        evaluate(REPLY_SCRIPT)
    }

    fun reply(text: String): String = evaluate("reply(${JSONObject.quote(text.take(200))})")

    fun features(): List<Pair<String, Boolean>> =
        listOf(
            "Message ports" to JavaScriptSandbox.JS_FEATURE_MESSAGE_PORTS,
            "Promise results" to JavaScriptSandbox.JS_FEATURE_PROMISE_RETURN,
            "Stopping a script" to JavaScriptSandbox.JS_FEATURE_ISOLATE_TERMINATION,
            "Memory limit" to JavaScriptSandbox.JS_FEATURE_ISOLATE_MAX_HEAP_SIZE,
            "Large results" to JavaScriptSandbox.JS_FEATURE_EVALUATE_WITHOUT_TRANSACTION_LIMIT,
        ).map { (label, feature) -> label to sandbox.isFeatureSupported(feature) }

    override fun close() {
        isolate.close()
        sandbox.close()
    }
}

/** The fallback engine, bundled with the app. */
fun runQuickJs(code: String): String = runBlocking {
    quickJs(Dispatchers.Default) { evaluate<String>(code) }
}
