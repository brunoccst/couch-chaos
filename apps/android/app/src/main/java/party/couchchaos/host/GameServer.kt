package party.couchchaos.host

import android.util.Log
import io.ktor.http.ContentType
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.server.application.install
import io.ktor.server.cio.CIO
import io.ktor.server.engine.embeddedServer
import io.ktor.server.request.header
import io.ktor.server.request.path
import io.ktor.server.response.header
import io.ktor.server.response.respond
import io.ktor.server.response.respondBytes
import io.ktor.server.routing.get
import io.ktor.server.routing.routing
import io.ktor.server.websocket.WebSockets
import io.ktor.server.websocket.webSocket
import io.ktor.websocket.CloseReason
import io.ktor.websocket.Frame
import io.ktor.websocket.close
import io.ktor.websocket.readText
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.util.UUID
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.launch

/** The same ports as on the desktop. 0 lets the system pick a free one. */
private val PREFERRED_PORTS = listOf(8321, 8322, 8323, 8324, 8325, 0)

/** A phone that does not answer within this time counts as disconnected. */
private const val HEARTBEAT_MILLIS = 5000L

private val CONTENT_TYPES =
    mapOf(
        "css" to "text/css; charset=utf-8",
        "html" to "text/html; charset=utf-8",
        "js" to "text/javascript; charset=utf-8",
        "mp3" to "audio/mpeg",
        "png" to "image/png",
        "svg" to "image/svg+xml",
        "woff2" to "font/woff2",
    )

fun freePort(): Int =
    PREFERRED_PORTS.firstNotNullOf { port ->
        runCatching {
            ServerSocket().use { socket ->
                socket.reuseAddress = true
                socket.bind(InetSocketAddress("0.0.0.0", port))
                socket.localPort
            }
        }.getOrNull()
    }

/** All files are read at start, so a request can never reach anything else. */
private fun readPages(packages: Selection): Map<String, Pair<ContentType, ByteArray>> {
    val pages = mutableMapOf<String, Pair<ContentType, ByteArray>>()

    fun add(path: String, bytes: ByteArray) {
        val type = CONTENT_TYPES[path.substringAfterLast('.')] ?: "application/octet-stream"
        pages[path] = ContentType.parse(type) to bytes
    }

    val content = packages.content
    for ((name, bytes) in content.files) {
        if (name.startsWith("web/")) add(name.removePrefix("web"), bytes)
    }
    for (game in packages.games) {
        for ((name, bytes) in game.files) add(game.path + name, bytes)
    }
    pages["/"] = checkNotNull(pages["/index.html"]) { "No index.html in the app" }
    return pages
}

/** Rejects web pages from elsewhere that try to talk to the game. */
private fun isOwnPage(host: String?, origin: String?): Boolean =
    host != null &&
        // A name instead of an address could be another site pointing its name at this device.
        Regex("""(localhost|\d+\.\d+\.\d+\.\d+|\[::1])(:\d+)?""").matches(host) &&
        origin == "http://$host"

/** Serves the pages and carries the messages between them and the game. */
class GameServer(
    packages: Selection,
    private val game: GameHost,
    port: Int,
    maxMessageSize: Long,
) {
    private val pages = readPages(packages)

    private val server =
        embeddedServer(CIO, port = port, host = "0.0.0.0") {
            install(WebSockets) {
                pingPeriodMillis = HEARTBEAT_MILLIS
                timeoutMillis = HEARTBEAT_MILLIS
                maxFrameSize = maxMessageSize
            }
            routing {
                webSocket("/ws") {
                    val request = call.request
                    if (!isOwnPage(request.header(HttpHeaders.Host), request.header(HttpHeaders.Origin))) {
                        close(CloseReason(CloseReason.Codes.VIOLATED_POLICY, "Not our page"))
                        return@webSocket
                    }
                    val remote = request.local.remoteAddress
                    val local = remote.startsWith("127.") || remote == "::1" || remote == "0:0:0:0:0:0:0:1"
                    val id = UUID.randomUUID().toString()
                    val messages = Channel<String>(Channel.UNLIMITED)
                    game.connect(id, local, messages)
                    Log.i("CouchChaos", "Connection $id opened")
                    val sender =
                        launch {
                            for (message in messages) send(Frame.Text(message))
                            // The game closed this connection.
                            close()
                        }
                    try {
                        for (frame in incoming) {
                            if (frame is Frame.Text) game.receive(id, frame.readText())
                        }
                    } finally {
                        Log.i("CouchChaos", "Connection $id closed: ${if (closeReason.isCompleted) closeReason.getCompleted() else "no reason"}")
                        sender.cancel()
                        game.disconnect(id)
                    }
                }
                get("{path...}") {
                    val page = pages[call.request.path()]
                    if (page == null) {
                        call.respond(HttpStatusCode.NotFound)
                    } else {
                        call.response.header(HttpHeaders.CacheControl, "no-cache")
                        call.response.header("X-Content-Type-Options", "nosniff")
                        call.respondBytes(page.second, page.first)
                    }
                }
            }
        }.start(wait = false)

    fun stop() {
        server.stop(gracePeriodMillis = 200, timeoutMillis = 1000)
    }
}
