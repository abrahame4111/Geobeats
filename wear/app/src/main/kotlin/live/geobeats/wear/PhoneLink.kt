package live.geobeats.wear

import android.content.Context
import android.net.Uri
import com.google.android.gms.wearable.DataClient
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataItem
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.PutDataRequest
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

/**
 * What the phone app publishes to the watch.
 *
 * Data Layer contract (the phone side writes this, the watch only reads it):
 *   DataItem path  /geobeats/state
 *   keys           user_id, display_name, track_name, artist, album_cover (String),
 *                  is_playing (Boolean), lat, lng (Double, optional)
 */
data class PhoneState(
    val userId: String?,
    val displayName: String?,
    val trackName: String?,
    val artist: String?,
    val albumCover: String?,
    val isPlaying: Boolean,
    val lat: Double?,
    val lng: Double?,
)

class PhoneLink(context: Context) {
    private val nodes = Wearable.getNodeClient(context)
    private val data = Wearable.getDataClient(context)

    /** True when a paired phone is currently reachable. */
    suspend fun isPhoneConnected(): Boolean = try {
        nodes.connectedNodes.await().isNotEmpty()
    } catch (e: Exception) {
        false
    }

    /** Latest state from the phone, then every change. Emits null if the phone clears it. */
    fun state(): Flow<PhoneState?> = callbackFlow {
        try {
            val uri = Uri.Builder().scheme(PutDataRequest.WEAR_URI_SCHEME).path(PATH).build()
            val buffer = data.getDataItems(uri).await()
            try {
                for (item in buffer) trySend(parse(item))
            } finally {
                buffer.release()
            }
        } catch (_: Exception) {
            // Play services not ready yet - the listener below still delivers later updates.
        }

        val listener = DataClient.OnDataChangedListener { events ->
            for (event in events) {
                if (event.dataItem.uri.path != PATH) continue
                when (event.type) {
                    DataEvent.TYPE_CHANGED -> trySend(parse(event.dataItem))
                    DataEvent.TYPE_DELETED -> trySend(null)
                }
            }
        }
        data.addListener(listener)
        awaitClose { data.removeListener(listener) }
    }

    private fun parse(item: DataItem): PhoneState {
        val m = DataMapItem.fromDataItem(item).dataMap
        fun str(k: String): String? = if (m.containsKey(k)) m.getString(k)?.takeIf { it.isNotBlank() } else null
        fun dbl(k: String): Double? = if (m.containsKey(k)) m.getDouble(k) else null
        return PhoneState(
            userId = str("user_id"),
            displayName = str("display_name"),
            trackName = str("track_name"),
            artist = str("artist"),
            albumCover = str("album_cover"),
            isPlaying = m.getBoolean("is_playing", false),
            lat = dbl("lat"),
            lng = dbl("lng"),
        )
    }

    companion object {
        const val PATH = "/geobeats/state"
    }
}
