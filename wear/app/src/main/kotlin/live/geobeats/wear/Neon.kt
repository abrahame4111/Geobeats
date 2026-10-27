package live.geobeats.wear

import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

/** GeoBeats neon palette, copied from the phone app (frontend/app/index.tsx + backend map page). */
object Neon {
    val Void = Color(0xFF05050A)
    val Purple = Color(0xFFB026FF)
    val Cyan = Color(0xFF00E5FF)
    val Magenta = Color(0xFFFF00AA)
    val Pink = Color(0xFFFF66E0)
    val Card = Color(0xFF120A24)

    /** The magenta -> blue -> cyan "GeoBeats" wordmark gradient from the login/map headers. */
    val Wordmark: Brush = Brush.horizontalGradient(
        listOf(Color(0xFFE020D0), Color(0xFF4F8BFF), Color(0xFF22F0FF))
    )
}
