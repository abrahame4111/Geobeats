package live.geobeats.wear

import android.Manifest
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.MotionEvent
import android.view.WindowManager
import androidx.wear.ambient.AmbientLifecycleObserver
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.layout.widthIn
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
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalDensity
import com.mapbox.geojson.Point
import kotlin.math.roundToInt
import androidx.compose.foundation.layout.BoxScope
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

/** The screen stays on while the app is in use and is released after this long without input. */
private const val IDLE_SLEEP_MS = 30_000L

class MainActivity : ComponentActivity() {
    private val handler = Handler(Looper.getMainLooper())
    private val releaseScreen = Runnable {
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    private var ambient by mutableStateOf(false)

    /**
     * Ambient-capable: when the screen times out the system dims this app instead of swapping in the
     * watch face, so waking the watch lands back on GeoBeats.
     */
    private val ambientObserver = AmbientLifecycleObserver(
        this,
        object : AmbientLifecycleObserver.AmbientLifecycleCallback {
            override fun onEnterAmbient(ambientDetails: AmbientLifecycleObserver.AmbientDetails) {
                ambient = true
            }
            override fun onExitAmbient() {
                ambient = false
                keepAwake()
            }
        },
    )

    /** Asks once for permission to show the "Open map" notification; shows it as soon as it's granted. */
    private val notificationPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) MapNotification.post(this)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        lifecycle.addObserver(ambientObserver)
        // As soon as the app is opened, put the "Open map" notification in the notification bar.
        if (MapNotification.hasPermission(this)) MapNotification.post(this)
        else notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        setContent {
            GeoBeatsApp()
            // Low-power, burn-in-safe ambient face: just black.
            if (ambient) Box(Modifier.fillMaxSize().background(Color.Black))
        }
    }

    override fun onResume() {
        super.onResume()
        keepAwake()
    }

    override fun onPause() {
        handler.removeCallbacks(releaseScreen)
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        super.onPause()
    }

    /** Any touch or crown turn counts as activity and restarts the 30 s countdown. */
    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        keepAwake()
        return super.dispatchTouchEvent(ev)
    }

    override fun dispatchGenericMotionEvent(ev: MotionEvent): Boolean {
        keepAwake()
        return super.dispatchGenericMotionEvent(ev)
    }

    private fun keepAwake() {
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        handler.removeCallbacks(releaseScreen)
        handler.postDelayed(releaseScreen, IDLE_SLEEP_MS)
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
    var linked by remember { mutableStateOf(false) }
    var skippedSignIn by remember { mutableStateOf(false) }
    var users by remember { mutableStateOf(emptyList<OnlineUser>()) }
    var loadFailed by remember { mutableStateOf(false) }
    var selectedId by remember { mutableStateOf<String?>(null) }
    var snapToken by remember { mutableStateOf(0) } // changes on every tap so tapping again re-snaps
    val selected = users.firstOrNull { it.id == selectedId }

    // Standalone sign-in: the watch holds its own Spotify session (no GeoBeats phone app needed).
    val store = remember { SessionStore(context) }
    val publisher = remember { Publisher(context, store) }
    var session by remember { mutableStateOf(store.load()) }
    var myTrack by remember { mutableStateOf<MyTrack?>(null) }
    var signInMessage by remember { mutableStateOf<String?>(null) }
    val locationPermission = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { granted ->
        // With location allowed, run as an ongoing activity so the watch keeps GeoBeats open.
        if (granted[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            granted[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        ) OngoingService.start(context)
    }

    // Once signed in, ask for location (needed to appear on the map) and notifications (needed for
    // the ongoing-activity chip).
    LaunchedEffect(session?.userId) {
        if (session != null) {
            locationPermission.launch(
                arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION,
                    Manifest.permission.POST_NOTIFICATIONS,
                )
            )
        }
    }

    // While the app is on screen and signed in: publish location + now-playing every 10 s.
    LaunchedEffect(lifecycleOwner, session?.userId) {
        val current = session ?: return@LaunchedEffect
        lifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
            // The store may hold a fresher token than `current` after an earlier refresh.
            publisher.run(store.load() ?: current, onTrack = { myTrack = it }, onSession = { session = it })
        }
    }

    // Wait for the paired phone (at least 3.6 s so the whole boot sequence plays), then mark it linked.
    LaunchedEffect(Unit) {
        val start = SystemClock.elapsedRealtime()
        while (!link.isPhoneConnected()) {
            if (SystemClock.elapsedRealtime() - start > 12_000) phoneMissing = true
            delay(1_500)
        }
        val wait = 3_600 - (SystemClock.elapsedRealtime() - start)
        if (wait > 0) delay(wait)
        linked = true
    }

    // Open the map once linked and signed in (or the user skipped sign-in).
    LaunchedEffect(linked, session, skippedSignIn) {
        if (linked && (session != null || skippedSignIn)) {
            delay(600) // let the bar fill and "PHONE LINK ACTIVE" show
            phase = Phase.Map
        }
    }

    // Poll who's online. Starts during "connecting" too, which also wakes the backend host.
    LaunchedEffect(lifecycleOwner) {
        lifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                // Locations are only served to signed-in users; signed out, the map stays empty.
                val token = store.load()?.accessToken
                if (token == null) {
                    users = emptyList()
                    loadFailed = false
                } else {
                    runCatching { UsersApi.fetchActive(BuildConfig.BACKEND_URL, token) }
                        .onSuccess { users = it; loadFailed = false }
                        .onFailure { loadFailed = true }
                }
                delay(10_000)
            }
        }
    }

    // The now-playing pill is drawn into the avatar of whoever the map is centred on: the person
    // you tapped, otherwise the one nearest the middle as you zoom in (which can be you: then it's
    // your live Spotify track). It appears once zoomed in far enough (ZoomDesign.Z_PILL).
    var zoom by remember { mutableStateOf(0.0) }
    var snapUserId by remember { mutableStateOf<String?>(null) }
    val pillUser = selected ?: users.firstOrNull { it.id == snapUserId }
    val pill: PillSpec? = when {
        zoom < ZoomDesign.Z_PILL || pillUser == null -> null
        pillUser.id == session?.userId && myTrack != null -> PillSpec(
            userId = pillUser.id,
            track = myTrack!!.name,
            artist = myTrack!!.artist,
            cover = myTrack!!.cover,
            playing = myTrack!!.playing,
        )
        else -> PillSpec(
            userId = pillUser.id,
            track = pillUser.track ?: "Not playing",
            artist = listOfNotNull(pillUser.name, pillUser.artist).joinToString(" · "),
            cover = pillUser.cover ?: pillUser.image.takeIf { it.isNotBlank() },
            playing = pillUser.playing && pillUser.track != null,
        )
    }

    Box(Modifier.fillMaxSize().background(Neon.Void)) {
        GeoBeatsGlobe(
            modifier = Modifier.fillMaxSize(),
            interactive = phase == Phase.Map,
            users = users,
            avatars = avatars,
            // Tap an avatar to snap to them (zoom in, resting place, pill); tap them again to let go.
            onUserTap = {
                if (selectedId == it.id) selectedId = null else { selectedId = it.id; snapToken++ }
            },
            snapTo = selected?.let { FocusRequest(it.id, snapToken) },
            onZoom = { zoom = it },
            onSnapUser = { snapUserId = it },
            pill = pill,
        )

        AnimatedVisibility(
            visible = phase == Phase.Connecting,
            enter = fadeIn(),
            exit = fadeOut(tween(700)),
        ) {
            BootOverlay(
                linked = linked,
                phoneMissing = phoneMissing,
                signedIn = session != null,
                signInMessage = signInMessage,
                onContinueAnyway = { linked = true },
                onSignIn = {
                    signInMessage = "CHECK YOUR PHONE…"
                    SpotifyAuth.signIn(context) { result ->
                        result.onSuccess { store.save(it); session = it; signInMessage = null }
                            .onFailure { signInMessage = "FAILED · TAP TO RETRY" }
                    }
                },
                onSkip = { skippedSignIn = true },
            )
        }

        AnimatedVisibility(
            visible = phase == Phase.Map,
            enter = fadeIn(tween(700)),
            exit = fadeOut(),
        ) {
            MapHud(
                signedIn = session != null,
                signInMessage = signInMessage,
                onSignIn = {
                    signInMessage = "Check your phone…"
                    SpotifyAuth.signIn(context) { result ->
                        result.onSuccess { store.save(it); session = it; signInMessage = null }
                            .onFailure { signInMessage = "Sign-in failed. Tap to retry" }
                    }
                },
            )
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

/**
 * Overlay on the live map: only the sign-in button. The now-playing pill is drawn into each
 * person's avatar image on the map itself, so it can never drift away from the avatar.
 */
@Composable
private fun MapHud(
    signedIn: Boolean,
    signInMessage: String?,
    onSignIn: () -> Unit,
) {
    if (signedIn) return
    Box(Modifier.fillMaxSize()) {
        BasicText(
            text = signInMessage ?: "Sign in with Spotify",
            style = TextStyle(color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.SemiBold),
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 14.dp)
                .clip(RoundedCornerShape(50))
                .background(Neon.Purple.copy(alpha = 0.9f))
                .clickable(onClick = onSignIn)
                .padding(horizontal = 14.dp, vertical = 8.dp),
        )
    }
}

@Composable
private fun MissingToken() {
    Box(Modifier.fillMaxSize().background(Neon.Void).padding(28.dp), contentAlignment = Alignment.Center) {
        BasicText(
            text = "Mapbox token missing.\nSet MAPBOX_TOKEN in wear/local.properties and rebuild.",
            style = TextStyle(color = Neon.Pink, fontSize = 11.sp, textAlign = TextAlign.Center),
        )
    }
}
