package party.couchchaos.host

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.Binder
import android.os.IBinder
import android.os.PowerManager
import android.util.Log
import kotlin.concurrent.thread

private const val CHANNEL = "hosting"
private const val NOTIFICATION = 1

/**
 * Keeps the game hosted while the screen with the shared page is rebuilt or in the background.
 * Android keeps a foreground service running and shows a notification for it.
 */
class HostService : Service() {
    lateinit var game: GameHost
        private set

    /** The server's port once the game runs, or the reason why it does not. */
    private var result: Result<Int>? = null
    private var listener: ((Result<Int>) -> Unit)? = null
    private lateinit var wifiLock: WifiManager.WifiLock
    private lateinit var wakeLock: PowerManager.WakeLock

    inner class Connection : Binder() {
        val service get() = this@HostService
    }

    override fun onBind(intent: Intent): IBinder = Connection()

    override fun onCreate() {
        super.onCreate()
        getSystemService(NotificationManager::class.java)
            .createNotificationChannel(
                NotificationChannel(CHANNEL, "Hosting", NotificationManager.IMPORTANCE_LOW),
            )
        startForeground(NOTIFICATION, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)

        wifiLock =
            getSystemService(WifiManager::class.java)
                .createWifiLock(WifiManager.WIFI_MODE_FULL_LOW_LATENCY, "couchchaos:hosting")
                .apply { acquire() }
        wakeLock =
            getSystemService(PowerManager::class.java)
                .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "couchchaos:hosting")
                .apply { acquire() }

        game = GameHost(applicationContext)
        game.start(
            ready = { port ->
                report(Result.success(port))
                lookForUpdates()
            },
            failed = { error -> report(Result.failure(error)) },
        )
    }

    /** Downloads newer packages and, if nobody has joined by then, carries on with them. */
    private fun lookForUpdates() {
        thread(name = "updates") {
            val outcome = Updates(applicationContext) { game.playerCount == 0 }.run()
            Log.i("CouchChaos", "Looked for updates: $outcome")
            if (outcome == Outcome.UPDATED) game.reload { port -> report(Result.success(port)) }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int) = START_NOT_STICKY

    /** Swiping the app away ends the game. */
    override fun onTaskRemoved(rootIntent: Intent?) = stopSelf()

    override fun onDestroy() {
        game.stop()
        wifiLock.release()
        wakeLock.release()
        super.onDestroy()
    }

    @Synchronized
    fun whenReady(run: (Result<Int>) -> Unit) {
        listener = run
        result?.let(run)
    }

    @Synchronized
    private fun report(value: Result<Int>) {
        result = value
        listener?.invoke(value)
    }

    private fun notification(): Notification {
        val open =
            PendingIntent.getActivity(
                this,
                0,
                Intent(this, MainActivity::class.java),
                PendingIntent.FLAG_IMMUTABLE,
            )
        return Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.icon)
            .setContentTitle("Couch Chaos is hosting a game")
            .setContentIntent(open)
            .setOngoing(true)
            .build()
    }

    companion object {
        fun intent(context: Context) = Intent(context, HostService::class.java)
    }
}
