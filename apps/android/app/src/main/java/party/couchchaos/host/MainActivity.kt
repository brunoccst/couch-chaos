package party.couchchaos.host

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.os.Bundle
import android.view.WindowInsets
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/** Shows whether this tablet can host the game, and serves a test page to phones. */
class MainActivity : Activity() {
    private lateinit var output: TextView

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

        CheckHost.report(applicationContext) { report -> runOnUiThread { output.text = report } }
    }

    override fun onDestroy() {
        // Android may rebuild the screen while the app stays open. Only closing it stops the host.
        if (isFinishing) CheckHost.stop()
        super.onDestroy()
    }
}
