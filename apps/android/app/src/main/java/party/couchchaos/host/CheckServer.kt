package party.couchchaos.host

import io.ktor.http.ContentType
import io.ktor.server.application.install
import io.ktor.server.cio.CIO
import io.ktor.server.engine.embeddedServer
import io.ktor.server.response.respondText
import io.ktor.server.routing.get
import io.ktor.server.routing.routing
import io.ktor.server.websocket.WebSockets
import io.ktor.server.websocket.webSocket
import io.ktor.websocket.Frame
import io.ktor.websocket.readText
import java.net.Inet4Address
import java.net.NetworkInterface

const val PORT = 8080

private val PAGE =
    """
    <!doctype html>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Couch Chaos check</title>
    <body style="font: 1.3rem sans-serif; margin: 1.5rem">
    <h1>Connected to the tablet</h1>
    <p id="status">Opening the live connection...</p>
    <button id="send" style="font: inherit; padding: 1rem 2rem">Send a message</button>
    <script>
      const status = document.getElementById('status');
      const socket = new WebSocket('ws://' + location.host + '/ws');
      socket.onopen = () => (status.textContent = 'Live connection open.');
      socket.onmessage = (event) => (status.textContent = event.data);
      socket.onclose = () => (status.textContent = 'Connection lost. Reload the page.');
      document.getElementById('send').onclick = () => socket.send('hello from this device');
    </script>
    """.trimIndent()

/** Serves one page and a WebSocket whose answers come out of [reply]. */
fun startServer(reply: (String) -> String) =
    embeddedServer(CIO, port = PORT, host = "0.0.0.0") {
        install(WebSockets)
        routing {
            get("/") { call.respondText(PAGE, ContentType.Text.Html) }
            webSocket("/ws") {
                for (frame in incoming) {
                    if (frame is Frame.Text) send(Frame.Text(reply(frame.readText())))
                }
            }
        }
    }.start(wait = false)

/** Local IPv4 addresses, Wi-Fi first. */
fun localAddresses(): List<String> =
    NetworkInterface.getNetworkInterfaces()
        .toList()
        .filter { it.isUp && !it.isLoopback }
        .sortedByDescending { it.name.startsWith("wlan") }
        .flatMap { network -> network.inetAddresses.toList().filterIsInstance<Inet4Address>() }
        .mapNotNull { it.hostAddress }
