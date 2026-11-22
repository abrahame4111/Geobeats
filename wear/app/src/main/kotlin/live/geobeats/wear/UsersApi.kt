package live.geobeats.wear

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

data class OnlineUser(
    val id: String,
    val name: String,
    val image: String,
    val lat: Double,
    val lng: Double,
    val track: String?,
    val artist: String?,
    val cover: String?,
    val playing: Boolean,
)

/** Reads the same endpoint the phone map uses: GET /api/users/active (needs the user's Spotify bearer token). */
object UsersApi {
    suspend fun fetchActive(baseUrl: String, accessToken: String): List<OnlineUser> = withContext(Dispatchers.IO) {
        val conn = URL("${baseUrl.trimEnd('/')}/api/users/active").openConnection() as HttpURLConnection
        try {
            conn.connectTimeout = 15_000
            conn.readTimeout = 30_000 // Render free tier can take a while to wake up
            conn.setRequestProperty("Accept", "application/json")
            conn.setRequestProperty("Authorization", "Bearer $accessToken")
            if (conn.responseCode !in 200..299) error("HTTP ${conn.responseCode}")
            parse(conn.inputStream.bufferedReader().use { it.readText() })
        } finally {
            conn.disconnect()
        }
    }

    private fun str(o: JSONObject?, key: String): String? =
        if (o == null || o.isNull(key)) null else o.optString(key).takeIf { it.isNotBlank() }

    internal fun parse(body: String): List<OnlineUser> {
        val arr = JSONObject(body).optJSONArray("users") ?: return emptyList()
        val out = ArrayList<OnlineUser>(arr.length())
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            if (o.isNull("lat") || o.isNull("lng")) continue
            val lat = o.optDouble("lat", Double.NaN)
            val lng = o.optDouble("lng", Double.NaN)
            if (lat.isNaN() || lng.isNaN()) continue
            val item = o.optJSONObject("current_track")?.optJSONObject("item")
            out += OnlineUser(
                id = str(o, "user_id") ?: continue,
                name = str(o, "display_name") ?: "?",
                image = str(o, "profile_image") ?: "",
                lat = lat,
                lng = lng,
                track = str(item, "name"),
                artist = str(item?.optJSONArray("artists")?.optJSONObject(0), "name"),
                cover = str(item?.optJSONObject("album")?.optJSONArray("images")?.optJSONObject(0), "url"),
                playing = o.optBoolean("is_playing", false),
            )
        }
        // The same person can be registered under two ids (e.g. a stale entry from another device): with the same
        // name and the same profile photo they are one person, so show them once.
        return out.distinctBy { if (it.image.isBlank()) it.id else "${it.name}|${it.image}" }
    }
}
