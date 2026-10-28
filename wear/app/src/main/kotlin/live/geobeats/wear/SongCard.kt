package live.geobeats.wear

import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/**
 * Pops up when you tap someone's icon on the map: the React Bits "Reflective Card" (a metal plate that reflects the
 * album art, bundled as assets/boot/reflectivecard.html) with the Spotify track, artist and cover. Touch the card to
 * tilt it; tap anywhere outside it (or go back) to close.
 */
@Composable
fun SongCardOverlay(
    title: String?,
    artist: String?,
    cover: String?,
    user: String,
    playing: Boolean,
    onDismiss: () -> Unit,
) {
    BackHandler(onBack = onDismiss)
    val query = remember(title, artist, cover, user, playing) {
        buildString {
            fun add(key: String, value: String?) {
                if (value.isNullOrBlank()) return
                if (isNotEmpty()) append('&')
                append(key).append('=').append(Uri.encode(value))
            }
            add("title", title)
            add("artist", artist)
            add("cover", cover)
            add("user", user)
            add("playing", if (playing) "1" else "0")
            add("compact", "1") // the small-screen layout: cover, title, artist, name
        }
    }
    Box(
        Modifier
            .fillMaxSize()
            .background(Color(0xE6000000))
            .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null, onClick = onDismiss),
        contentAlignment = Alignment.Center,
    ) {
        AssetWebView(
            page = "reflectivecard.html",
            query = query,
            modifier = Modifier.width(128.dp).height(184.dp),
            interactive = true,
        )
    }
}
