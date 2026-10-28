package live.geobeats.wear

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch

private val CARD_W = 128.dp
private val CARD_H = 176.dp

/**
 * Pops up when you tap someone's icon on the map: a song card in the style of the React Bits "Reflective Card"
 * (a dark metal plate that reflects what is in front of it), drawn natively because the watch has no WebView.
 * The plate reflects the Spotify album art (blurred and desaturated), a highlight slides across it as you touch
 * and drag, and the card tilts towards your finger. Tap outside it (or go back) to close.
 */
@Composable
fun SongCardOverlay(
    title: String?,
    artist: String?,
    cover: String?,
    user: String,
    playing: Boolean,
    avatars: AvatarCache,
    onDismiss: () -> Unit,
) {
    BackHandler(onBack = onDismiss)
    val art by produceState<ImageBitmap?>(null, cover) { value = avatars.fetch(cover)?.asImageBitmap() }
    val density = LocalDensity.current
    val scope = rememberCoroutineScope()

    // Tilt (-1..1 on each axis). Starts off to one side and settles, like the component's intro.
    val tiltX = remember { Animatable(0.6f) }
    val tiltY = remember { Animatable(-0.5f) }
    LaunchedEffect(Unit) {
        launch { tiltX.animateTo(0f, spring(dampingRatio = 0.55f, stiffness = 40f)) }
        launch { tiltY.animateTo(0f, spring(dampingRatio = 0.55f, stiffness = 40f)) }
    }

    Box(
        Modifier
            .fillMaxSize()
            .background(Color(0xE6000000))
            .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null, onClick = onDismiss),
        contentAlignment = Alignment.Center,
    ) {
        val wPx = with(density) { CARD_W.toPx() }
        val hPx = with(density) { CARD_H.toPx() }
        Box(
            Modifier
                .width(CARD_W)
                .height(CARD_H)
                .graphicsLayer {
                    rotationY = -tiltX.value * 14f
                    rotationX = tiltY.value * 14f
                    cameraDistance = 14f * density.density
                }
                .clip(RoundedCornerShape(18.dp))
                .background(Color(0xFF1D1C22))
                .border(1.dp, Color.White.copy(alpha = 0.10f), RoundedCornerShape(18.dp))
                .pointerInput(Unit) {
                    awaitEachGesture {
                        val down = awaitFirstDown()
                        fun aim(p: Offset) {
                            val nx = (p.x / wPx * 2f - 1f).coerceIn(-1f, 1f)
                            val ny = (p.y / hPx * 2f - 1f).coerceIn(-1f, 1f)
                            scope.launch { tiltX.animateTo(nx, spring(stiffness = 220f)) }
                            scope.launch { tiltY.animateTo(ny, spring(stiffness = 220f)) }
                        }
                        aim(down.position)
                        down.consume()
                        do {
                            val event = awaitPointerEvent()
                            event.changes.firstOrNull()?.let { aim(it.position); it.consume() }
                        } while (event.changes.any { it.pressed })
                        scope.launch { tiltX.animateTo(0f, spring(dampingRatio = 0.6f, stiffness = 90f)) }
                        scope.launch { tiltY.animateTo(0f, spring(dampingRatio = 0.6f, stiffness = 90f)) }
                    }
                },
        ) {
            // What the plate reflects: the album art, blurred and mostly grey.
            art?.let {
                Image(
                    bitmap = it,
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    colorFilter = ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(0.35f) }),
                    modifier = Modifier.fillMaxSize().blur(18.dp).alpha(0.55f),
                )
            }
            // The highlight, sliding with the tilt.
            Canvas(Modifier.fillMaxSize()) {
                val light = (tiltX.value * 0.5f + 0.5f)
                val dx = size.width * (light - 0.5f) * 1.6f
                drawRect(
                    Brush.linearGradient(
                        colors = listOf(Color.Transparent, Color.White.copy(alpha = 0.26f), Color.Transparent),
                        start = Offset(dx, 0f),
                        end = Offset(dx + size.width * 0.9f, size.height * 0.6f),
                    )
                )
                drawRect(
                    Brush.verticalGradient(
                        listOf(Color.White.copy(alpha = 0.07f), Color.Transparent, Color.Black.copy(alpha = 0.25f))
                    )
                )
            }

            Column(
                Modifier.fillMaxSize().padding(10.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Row(
                    Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Box(
                        Modifier
                            .size(5.dp)
                            .clip(CircleShape)
                            .background(if (playing && title != null) Color(0xFF1ED760) else Color.White.copy(alpha = 0.4f))
                    )
                    BasicText(
                        text = if (title == null) "QUIET" else if (playing) "NOW PLAYING" else "PAUSED",
                        style = TextStyle(color = Color.White.copy(alpha = 0.65f), fontSize = 7.sp, fontWeight = FontWeight.Medium),
                    )
                }

                Box(
                    Modifier
                        .size(80.dp)
                        .clip(RoundedCornerShape(9.dp))
                        .background(Brush.verticalGradient(listOf(Color(0xFF3A3644), Color(0xFF27242F))))
                        .border(1.dp, Color.White.copy(alpha = 0.10f), RoundedCornerShape(9.dp)),
                ) {
                    art?.let {
                        Image(bitmap = it, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                    }
                }

                BasicText(
                    text = title ?: "Nothing playing",
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    style = TextStyle(color = Color(0xFFF4F4F5), fontSize = 11.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center),
                    modifier = Modifier.fillMaxWidth(),
                )
                if (!artist.isNullOrBlank()) {
                    BasicText(
                        text = artist,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        style = TextStyle(color = Color.White.copy(alpha = 0.6f), fontSize = 9.sp, textAlign = TextAlign.Center),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                BasicText(
                    text = user,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    style = TextStyle(color = Neon.Pink, fontSize = 8.sp, textAlign = TextAlign.Center),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
    }
}
