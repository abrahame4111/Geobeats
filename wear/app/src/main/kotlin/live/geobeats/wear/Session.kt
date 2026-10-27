package live.geobeats.wear

import android.content.Context

/** Who the watch is signed in as. Same fields the phone app keeps after Spotify login. */
data class Session(
    val accessToken: String,
    val refreshToken: String,
    val expiresAtMs: Long,
    val userId: String,
    val displayName: String,
    val profileImage: String,
    val product: String,
) {
    fun needsRefresh(now: Long = System.currentTimeMillis()) = now > expiresAtMs - 60_000
}

/** App-private storage for the session (not synced, not backed up: allowBackup is off). */
class SessionStore(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("geobeats_session", Context.MODE_PRIVATE)

    fun load(): Session? {
        val access = prefs.getString("access", null) ?: return null
        val refresh = prefs.getString("refresh", null) ?: return null
        val userId = prefs.getString("user_id", null) ?: return null
        return Session(
            accessToken = access,
            refreshToken = refresh,
            expiresAtMs = prefs.getLong("expires_at", 0L),
            userId = userId,
            displayName = prefs.getString("name", null) ?: userId,
            profileImage = prefs.getString("image", null) ?: "",
            product = prefs.getString("product", null) ?: "free",
        )
    }

    fun save(s: Session) {
        prefs.edit()
            .putString("access", s.accessToken)
            .putString("refresh", s.refreshToken)
            .putLong("expires_at", s.expiresAtMs)
            .putString("user_id", s.userId)
            .putString("name", s.displayName)
            .putString("image", s.profileImage)
            .putString("product", s.product)
            .apply()
    }

    fun clear() = prefs.edit().clear().apply()
}
