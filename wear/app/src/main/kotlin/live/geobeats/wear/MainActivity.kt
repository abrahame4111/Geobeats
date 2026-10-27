package live.geobeats.wear

import android.os.Bundle
import android.os.SystemClock
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.border
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.delay

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { GeoBeatsApp() }
    }
}

private enum class Phase { Connecting, Map }

/**
 * No login screen: the watch rides on the phone's session. It shows the purple globe with a short
 * "Connecting" overlay, and opens the map by itself once the paired phone is reachable.
 */
@Composable
fun GeoBeatsApp() {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current

    if (BuildConfig.MAPBOX_TOKEN.isBlank()) {
        MissingToken()
        return
    }

    val link = remember { PhoneLink(context) }
    val avatars = remember { AvatarCache(context) }
    val phone by remember { link.state() }.collectAsStateWithLifecycle(initialValue = null)

    var phase by remember { mutableStateOf(Phase.Connecting) }
    var phoneMissing by remember { mutableStateOf(false) }
    var users by remember { mutableStateOf(emptyList<OnlineUser>()) }
    var loadFailed by remember { mutableStateOf(false) }

    // Wait for the paired phone (at least 2.5 s so the globe gets its moment), then open the map.
    LaunchedEffect(Unit) {
        val start = SystemClock.elapsedRealtime()
        while (!link.isPhoneConnected()) {
            if (SystemClock.elapsedRealtime() - start > 12_000) phoneMissing = true
            delay(1_500)
        }
        val wait = 2_500 - (SystemClock.elapsedRealtime() - start)
        if (wait > 0) delay(wait)
        phase = Phase.Map
    }

    // Poll who's online. Starts during "connecting" too, which also wakes the backend host.
    LaunchedEffect(lifecycleOwner) {
        lifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                runCatching { UsersApi.fetchActive(BuildConfig.BACKEND_URL) }
                    .onSuccess { users = it; loadFailed = false }
                    .onFailure { loadFailed = true }
                delay(10_000)
            }
        }
    }

    Box(Modifier.fillMaxSize().background(Neon.Void)) {
        GeoBeatsGlobe(
            modifier = Modifier.fillMaxSize(),
            interactive = phase == Phase.Map,
            users = users,
            avatars = avatars,
        )

        AnimatedVisibility(
            visible = phase == Phase.Connecting,
            enter = fadeIn(),
            exit = fadeOut(tween(700)),
        ) {
            ConnectingOverlay(
                phoneMissing = phoneMissing,
                onContinueAnyway = { phase = Phase.Map },
            )
        }

        AnimatedVisibility(
            visible = phase == Phase.Map,
            enter = fadeIn(tween(700)),
            exit = fadeOut(),
        ) {
            MapHud(users = users, loadFailed = loadFailed, phone = phone, avatars = avatars)
        }
    }
}

@Composable
private fun Wordmark(size: Int) {
    BasicText(
        text = "GeoBeats",
        style = TextStyle(brush = Neon.Wordmark, fontSize = size.sp, fontWeight = FontWeight.Bold),
    )
}

@Composable
private fun ConnectingOverlay(phoneMissing: Boolean, onContinueAnyway: () -> Unit) {
    val pulse by rememberInfiniteTransition(label = "pulse").animateFloat(
        initialValue = 0.4f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(900), RepeatMode.Reverse),
        label = "pulseAlpha",
    )
    Box(
        Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    0f to Color(0xCC05050A),
                    0.35f to Color.Transparent,
                    0.7f to Color.Transparent,
                    1f to Color(0xDD05050A),
                )
            )
            .clickable(
                enabled = phoneMissing,
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onContinueAnyway,
            ),
    ) {
        Box(Modifier.align(Alignment.TopCenter).padding(top = 26.dp)) { Wordmark(22) }
        Column(
            Modifier.align(Alignment.BottomCenter).padding(bottom = 26.dp, start = 28.dp, end = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            BasicText(
                text = if (phoneMissing) "Can't reach your phone" else "Connecting to phone…",
                style = TextStyle(
                    color = Color.White.copy(alpha = if (phoneMissing) 0.9f else 0.85f * pulse),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                    textAlign = TextAlign.Center,
                ),
            )
            if (phoneMissing) {
                BasicText(
                    text = "Tap to open the map anyway",
                    style = TextStyle(color = Neon.Cyan, fontSize = 10.sp, textAlign = TextAlign.Center),
                    modifier = Modifier.padding(top = 2.dp),
                )
            }
        }
    }
}

/** Light overlay on the live map: wordmark + online count at the top, now-playing pill at the bottom. */
@Composable
private fun MapHud(
    users: List<OnlineUser>,
    loadFailed: Boolean,
    phone: PhoneState?,
    avatars: AvatarCache,
) {
    Box(Modifier.fillMaxSize()) {
        Column(
            Modifier.align(Alignment.TopCenter).padding(top = 14.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Wordmark(14)
            BasicText(
                text = if (loadFailed && users.isEmpty()) "offline" else "${users.size} online",
                style = TextStyle(color = Neon.Cyan, fontSize = 10.sp, fontWeight = FontWeight.Medium),
            )
        }

        val track = phone?.trackName
        if (phone != null && track != null) {
            NowPlayingPill(
                track = track,
                artist = phone.artist,
                cover = phone.albumCover,
                playing = phone.isPlaying,
                avatars = avatars,
                modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 14.dp),
            )
        }
    }
}

@Composable
private fun NowPlayingPill(
    track: String,
    artist: String?,
    cover: String?,
    playing: Boolean,
    avatars: AvatarCache,
    modifier: Modifier = Modifier,
) {
    val art by produceState<androidx.compose.ui.graphics.ImageBitmap?>(null, cover) {
        value = avatars.fetch(cover)?.asImageBitmap()
    }
    Row(
        modifier
            .clip(RoundedCornerShape(50))
            .background(Neon.Card.copy(alpha = 0.92f))
            .border(1.dp, SolidColor(Neon.Purple.copy(alpha = if (playing) 0.8f else 0.35f)), RoundedCornerShape(50))
            .padding(start = 4.dp, end = 14.dp, top = 4.dp, bottom = 4.dp)
            .alpha(if (playing) 1f else 0.7f),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(Modifier.size(26.dp).clip(CircleShape).background(Neon.Purple.copy(alpha = 0.3f))) {
            art?.let { Image(it, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()) }
        }
        Column(Modifier.padding(end = 2.dp)) {
            BasicText(
                text = track,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                style = TextStyle(color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.SemiBold),
                modifier = Modifier.padding(0.dp),
            )
            if (!artist.isNullOrBlank()) {
                BasicText(
                    text = artist,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    style = TextStyle(color = Neon.Pink, fontSize = 9.sp),
                )
            }
        }
    }
}

@Composable
private fun MissingToken() {
    Box(Modifier.fillMaxSize().background(Neon.Void).padding(28.dp), contentAlignment = Alignment.Center) {
        BasicText(
            text = "Mapbox token missing.\nSet EXPO_PUBLIC_MAPBOX_TOKEN in wear/local.properties and rebuild.",
            style = TextStyle(color = Neon.Pink, fontSize = 11.sp, textAlign = TextAlign.Center),
        )
    }
}
