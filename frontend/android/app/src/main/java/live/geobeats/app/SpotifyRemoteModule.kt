package live.geobeats.app

import android.app.Activity
import android.content.Intent
import android.os.Handler
import android.os.Looper
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.spotify.android.appremote.api.ConnectionParams
import com.spotify.android.appremote.api.Connector
import com.spotify.android.appremote.api.SpotifyAppRemote
import com.spotify.sdk.android.auth.AuthorizationClient
import com.spotify.sdk.android.auth.AuthorizationRequest
import com.spotify.sdk.android.auth.AuthorizationResponse
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Plays a Spotify track on THIS phone through the Spotify app itself (Spotify App Remote SDK), so listen-along does
 * not depend on the phone showing up in Spotify's Web API device list. JS: NativeModules.GeoBeatsSpotify.play(...).
 * Needs the app registered in the Spotify dashboard (package + signing SHA-1 + redirect URI below).
 */
class SpotifyRemoteModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), ActivityEventListener {

  private var remote: SpotifyAppRemote? = null
  private var authPromise: Promise? = null
  private val main = Handler(Looper.getMainLooper())

  init {
    reactContext.addActivityEventListener(this)
  }

  override fun getName() = "GeoBeatsSpotify"

  /** Settles a JS promise at most once, and gives up after [timeoutMs] so a stuck Spotify call can never hang the app. */
  private class Once(private val promise: Promise, main: Handler, timeoutMs: Long) {
    private val done = AtomicBoolean(false)

    init {
      main.postDelayed({ reject("spotify_remote_timeout", "Spotify did not respond") }, timeoutMs)
    }

    fun resolve(v: Any?) { if (done.compareAndSet(false, true)) promise.resolve(v) }
    fun reject(code: String, msg: String) { if (done.compareAndSet(false, true)) promise.reject(code, msg) }
  }

  /**
   * One-time "allow GeoBeats to control Spotify" step (Spotify auth library, scope app-remote-control). Spotify only
   * lets the App Remote play after the user has agreed once; the result is remembered by the Spotify app. It has to be
   * started from GeoBeats while it is on screen: Android blocks Spotify from opening that screen by itself.
   */
  @ReactMethod
  fun authorize(clientId: String, promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("spotify_auth", "No foreground activity")
      return
    }
    authPromise?.reject("spotify_auth", "Superseded")
    authPromise = promise
    val request =
        AuthorizationRequest.Builder(clientId, AuthorizationResponse.Type.TOKEN, REDIRECT_URI)
            .setScopes(arrayOf("app-remote-control"))
            .build()
    AuthorizationClient.openLoginActivity(activity, AUTH_REQUEST_CODE, request)
  }

  override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
    if (requestCode != AUTH_REQUEST_CODE) return
    val p = authPromise ?: return
    authPromise = null
    val response = AuthorizationClient.getResponse(resultCode, data)
    if (response.type == AuthorizationResponse.Type.TOKEN) p.resolve(true)
    else p.reject("spotify_auth", response.error ?: "Spotify authorization ${response.type}")
  }

  override fun onNewIntent(intent: Intent) {}

  private fun withRemote(clientId: String, once: Once, block: (SpotifyAppRemote) -> Unit) {
    val existing = remote
    if (existing != null && existing.isConnected) {
      block(existing)
      return
    }
    // showAuthView(false): if the user has not agreed yet this fails fast with "authorization required" and JS runs
    // authorize() from the foreground; Spotify's own auth screen is blocked by Android when opened from the background.
    val params = ConnectionParams.Builder(clientId)
        .setRedirectUri(REDIRECT_URI)
        .showAuthView(false)
        .build()
    SpotifyAppRemote.connect(
        reactContext,
        params,
        object : Connector.ConnectionListener {
          override fun onConnected(r: SpotifyAppRemote) {
            remote = r
            block(r)
          }

          override fun onFailure(t: Throwable) {
            remote = null
            once.reject("spotify_remote_connect", t.message ?: t.javaClass.simpleName)
          }
        })
  }

  /** Start [uri] on this phone, then seek to [positionMs] (when it is more than a couple of seconds in). */
  @ReactMethod
  fun play(clientId: String, uri: String, positionMs: Double, promise: Promise) {
    val once = Once(promise, main, 10_000)
    withRemote(clientId, once) { r ->
      r.playerApi.play(uri)
          .setResultCallback {
            val pos = positionMs.toLong()
            if (pos > 2000) {
              main.postDelayed({
                r.playerApi.seekTo(pos + 1000)
                    .setResultCallback { once.resolve(true) }
                    .setErrorCallback { once.resolve(true) } // playing, just not seeked
              }, 1000)
            } else {
              once.resolve(true)
            }
          }
          .setErrorCallback { t -> once.reject("spotify_remote_play", t.message ?: "play failed") }
    }
  }

  @ReactMethod
  fun pause(clientId: String, promise: Promise) {
    val once = Once(promise, main, 10_000)
    withRemote(clientId, once) { r ->
      r.playerApi.pause()
          .setResultCallback { once.resolve(true) }
          .setErrorCallback { t -> once.reject("spotify_remote_pause", t.message ?: "pause failed") }
    }
  }

  @ReactMethod
  fun disconnect() {
    remote?.let { SpotifyAppRemote.disconnect(it) }
    remote = null
  }

  companion object {
    const val REDIRECT_URI = "geobeats://spotify-remote"
    const val AUTH_REQUEST_CODE = 7421
  }
}
