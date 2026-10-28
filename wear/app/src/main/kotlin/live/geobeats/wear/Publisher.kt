package live.geobeats.wear

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import androidx.core.content.ContextCompat
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/** What the signed-in user is playing on Spotify (any device). */
data class MyTrack(
    val name: String,
    val artist: String?,
    val cover: String?,
    val uri: String?,
    val playing: Boolean,
)

private const val PUBLISH_EVERY_MS = 10_000L

/**
 * Makes the watch a standalone GeoBeats client: every few seconds it reads the user's Spotify
 * playback and the watch's location and sends them over the same WebSocket the phone app uses
 * (`location_update`), so the user shows up on everyone's map, including this watch's.
 */
class Publisher(private val context: Context, private val store: SessionStore) {
    private val http = OkHttpClient.Builder()
        .pingInterval(25, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .build()
    private var socket: WebSocket? = null

    /** Runs until cancelled (screen off / app closed). Calls [onTrack] and [onSession] as things change. */
    suspend fun run(initial: Session, onTrack: (MyTrack?) -> Unit, onSession: (Session?) -> Unit) {
        var session = initial
        try {
            while (true) {
                if (session.needsRefresh()) {
                    session = runCatching { SpotifyAuth.refresh(http, session) }
                        .onSuccess { store.save(it); onSession(it) }
                        .getOrElse {
                            // A rejected refresh token means the user must sign in again.
                            if (it.message?.contains("HTTP 4") == true) {
                                store.clear(); onSession(null); return
                            }
                            session
                        }
                }
                val track = runCatching { currentTrack(session) }.getOrNull()
                onTrack(track)
                val loc = runCatching { location() }.getOrNull()
                if (loc != null) runCatching { send(session, loc, track) }
                delay(PUBLISH_EVERY_MS)
            }
        } finally {
            // Leave quietly so the user doesn't linger on the map after the app closes.
            socket?.let { it.send("""{"type":"user_disconnect"}"""); it.close(1000, null) }
            socket = null
        }
    }

    private suspend fun currentTrack(session: Session): MyTrack? = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url("${BuildConfig.BACKEND_URL.trimEnd('/')}/api/spotify/currently-playing")
            .header("Authorization", "Bearer ${session.accessToken}")
            .build()
        http.newCall(req).execute().use { res ->
            if (!res.isSuccessful) return@use null
            val json = JSONObject(res.body!!.string())
            val item = json.optJSONObject("item") ?: return@use null
            MyTrack(
                name = item.optString("name").takeIf { it.isNotBlank() } ?: return@use null,
                artist = item.optJSONArray("artists")?.optJSONObject(0)?.optString("name"),
                cover = item.optJSONObject("album")?.optJSONArray("images")?.optJSONObject(0)?.optString("url"),
                uri = item.optString("uri").takeIf { it.isNotBlank() },
                playing = json.optBoolean("is_playing", false),
            )
        }
    }

    private suspend fun location(): Location? {
        val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED ||
            ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED
        if (!granted) return null
        val client = LocationServices.getFusedLocationProviderClient(context)
        return withTimeoutOrNull(15_000) {
            client.getCurrentLocation(Priority.PRIORITY_BALANCED_POWER_ACCURACY, null).await()
        } ?: client.lastLocation.await()
    }

    private suspend fun send(session: Session, loc: Location, track: MyTrack?) {
        val ws = openSocket(session) ?: return
        val msg = JSONObject()
            .put("type", "location_update")
            .put("latitude", loc.latitude)
            .put("longitude", loc.longitude)
            .put("user_name", session.displayName)
            .put("profile_image", session.profileImage)
            .put("current_song", track?.name ?: JSONObject.NULL)
            .put("artist", track?.artist ?: JSONObject.NULL)
            .put("album_cover", track?.cover ?: JSONObject.NULL)
            .put("track_uri", track?.uri ?: JSONObject.NULL)
            .put("is_playing", track?.playing == true)
            .put("is_premium", session.product == "premium")
        if (!ws.send(msg.toString())) socket = null // dead socket: reconnect next round
    }

    private suspend fun openSocket(session: Session): WebSocket? {
        socket?.let { return it }
        val url = BuildConfig.BACKEND_URL.trimEnd('/').replaceFirst("http", "ws") +
            "/api/ws/" + java.net.URLEncoder.encode(session.userId, "UTF-8")
        val opened = CompletableDeferred<Boolean>()
        val request = Request.Builder().url(url)
            .header("Authorization", "Bearer ${session.accessToken}")
            .build()
        val ws = http.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) { opened.complete(true) }
            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                opened.complete(false)
                if (socket === webSocket) socket = null
            }
            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                if (socket === webSocket) socket = null
            }
        })
        // Render can take a while to wake up.
        if (withTimeoutOrNull(30_000) { opened.await() } != true) {
            ws.cancel()
            return null
        }
        socket = ws
        return ws
    }
}
