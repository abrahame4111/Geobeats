package live.geobeats.wear

import android.content.Context
import android.net.Uri
import androidx.core.content.ContextCompat
import androidx.wear.phone.interactions.authentication.CodeChallenge
import androidx.wear.phone.interactions.authentication.CodeVerifier
import androidx.wear.phone.interactions.authentication.OAuthRequest
import androidx.wear.phone.interactions.authentication.OAuthResponse
import androidx.wear.phone.interactions.authentication.RemoteAuthClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject

/**
 * Spotify sign-in without the GeoBeats phone app: Wear OS Remote Auth opens the login page in the
 * phone's browser. The backend finishes the Spotify OAuth exchange (it holds the client secret)
 * and redirects to the watch's `wear.googleapis.com/3p_auth/<package>` URL, which Google's relay
 * hands back to this app.
 */
object SpotifyAuth {
    private const val WATCH_REDIRECT = "https://wear.googleapis.com/3p_auth/live.geobeats.app"

    fun signIn(context: Context, onResult: (Result<Session>) -> Unit) {
        val login = Uri.parse("${BuildConfig.BACKEND_URL.trimEnd('/')}/api/auth/login")
            .buildUpon()
            .appendQueryParameter("mobile_redirect", WATCH_REDIRECT)
            .appendQueryParameter("redirect", "1")
            .build()
        // Remote Auth insists on a PKCE challenge. Our backend does the real token exchange itself,
        // so the challenge is only there to satisfy the library.
        val request = runCatching {
            OAuthRequest.Builder(context)
                .setAuthProviderUrl(login)
                .setClientId("geobeats-watch")
                .setCodeChallenge(CodeChallenge(CodeVerifier()))
                .build()
        }.getOrElse { onResult(Result.failure(it)); return }
        RemoteAuthClient.create(context).sendAuthorizationRequest(
            request,
            ContextCompat.getMainExecutor(context),
            object : RemoteAuthClient.Callback() {
                override fun onAuthorizationResponse(request: OAuthRequest, response: OAuthResponse) {
                    val session = response.responseUrl?.let { parse(it.toString()) }
                    onResult(
                        if (session != null) Result.success(session)
                        else Result.failure(IllegalStateException("Sign-in returned no session"))
                    )
                }

                override fun onAuthorizationError(request: OAuthRequest, errorCode: Int) {
                    onResult(Result.failure(IllegalStateException("Sign-in failed ($errorCode)")))
                }
            },
        )
    }

    /** The backend appends access_token, refresh_token, expires_in, user_id... to the redirect URL. */
    internal fun parse(url: String): Session? {
        val uri = Uri.parse(url)
        val access = uri.getQueryParameter("access_token") ?: return null
        val refresh = uri.getQueryParameter("refresh_token") ?: return null
        val userId = uri.getQueryParameter("user_id") ?: return null
        val expiresIn = uri.getQueryParameter("expires_in")?.toLongOrNull() ?: 3600L
        return Session(
            accessToken = access,
            refreshToken = refresh,
            expiresAtMs = System.currentTimeMillis() + expiresIn * 1000,
            userId = userId,
            displayName = uri.getQueryParameter("display_name")?.takeIf { it.isNotBlank() } ?: userId,
            profileImage = uri.getQueryParameter("profile_image") ?: "",
            product = uri.getQueryParameter("product") ?: "free",
        )
    }

    /** Trades the refresh token for a new access token via the backend (it holds the client secret). */
    suspend fun refresh(http: OkHttpClient, session: Session): Session = withContext(Dispatchers.IO) {
        val body = JSONObject().put("refresh_token", session.refreshToken).toString()
            .toRequestBody("application/json".toMediaType())
        val req = Request.Builder()
            .url("${BuildConfig.BACKEND_URL.trimEnd('/')}/api/auth/refresh")
            .post(body)
            .build()
        http.newCall(req).execute().use { res ->
            if (!res.isSuccessful) error("Token refresh failed: HTTP ${res.code}")
            val json = JSONObject(res.body!!.string())
            session.copy(
                accessToken = json.getString("access_token"),
                expiresAtMs = System.currentTimeMillis() + json.optLong("expires_in", 3600L) * 1000,
            )
        }
    }
}
