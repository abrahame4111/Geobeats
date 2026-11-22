package live.geobeats.wear

import android.util.Log
import android.view.animation.LinearInterpolator
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.focusable
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import com.google.gson.JsonPrimitive
import com.mapbox.android.gestures.MoveGestureDetector
import com.mapbox.android.gestures.StandardScaleGestureDetector
import com.mapbox.common.MapboxOptions
import com.mapbox.geojson.Point
import com.mapbox.maps.CameraBoundsOptions
import com.mapbox.maps.CameraChangedCallback
import com.mapbox.maps.CameraOptions
import com.mapbox.maps.EdgeInsets
import com.mapbox.maps.LayerPosition
import com.mapbox.maps.MapIdleCallback
import com.mapbox.maps.MapInitOptions
import com.mapbox.maps.MapView
import com.mapbox.maps.Style
import com.mapbox.maps.plugin.animation.MapAnimationOptions.Companion.mapAnimationOptions
import com.mapbox.maps.plugin.animation.camera
import com.mapbox.maps.plugin.annotation.AnnotationConfig
import com.mapbox.maps.plugin.annotation.annotations
import com.mapbox.maps.plugin.annotation.generated.OnPointAnnotationClickListener
import com.mapbox.maps.plugin.annotation.generated.PointAnnotation
import com.mapbox.maps.plugin.annotation.generated.PointAnnotationOptions
import com.mapbox.maps.plugin.annotation.generated.createPointAnnotationManager
import com.mapbox.maps.plugin.attribution.attribution
import com.mapbox.maps.plugin.compass.compass
import com.mapbox.maps.plugin.gestures.OnMoveListener
import com.mapbox.maps.plugin.gestures.OnScaleListener
import com.mapbox.maps.plugin.gestures.gestures
import com.mapbox.maps.plugin.logo.logo
import com.mapbox.maps.plugin.scalebar.scalebar
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.hypot

private const val GLOBE_ZOOM = 0.9
private const val SPIN_MAX_ZOOM = 3.0
private const val MAX_AVATARS = 60        // keep the watch GPU happy
private const val AVATAR_LAYER = "geobeats-avatars-layer"

/**
 * Zoom levels per crown scroll pixel: the whole range (globe to street) is meant to be one
 * continuous scroll. Each crown event's size is logged under "GBCrown" so this can be calibrated.
 */
private const val CROWN_GAIN = 0.004

/** "Show this person": snap the camera to them and zoom in. [token] changes on every tap so a repeat tap re-snaps. */
data class FocusRequest(val userId: String, val token: Int)

/**
 * The spinning purple Mapbox globe. One MapView serves both screens:
 * - `interactive = false`: connecting screen (ambient spin, touch ignored)
 * - `interactive = true`: the real map (one-finger scroll, pinch zoom, double-tap zoom, crown zoom)
 *
 * All zoom-dependent behaviour (avatar size, the pull towards the nearest person, where they rest)
 * comes from [ZoomDesign], so scrolling the crown from the globe to street level is one continuous
 * motion.
 */
@Composable
fun GeoBeatsGlobe(
    modifier: Modifier = Modifier,
    interactive: Boolean,
    users: List<OnlineUser>,
    avatars: AvatarCache,
    onUserTap: (OnlineUser) -> Unit = {},
    onZoom: (Double) -> Unit = {},
    /** Told which person the map is currently centred on (null = nobody close enough). */
    onSnapUser: (String?) -> Unit = {},
    /** A tapped person to snap to; null when nobody is selected. */
    snapTo: FocusRequest? = null,
    /** The signed-in user: leads the group they're in. */
    selfId: String? = null,
    /** A spot with several people was tapped. */
    onClusterTap: (List<OnlineUser>) -> Unit = {},
) {
    val currentSelfId by rememberUpdatedState(selfId)
    val currentOnCluster by rememberUpdatedState(onClusterTap)
    val groups = remember { arrayOf<List<UserGroup>>(emptyList()) }
    val context = LocalContext.current
    val currentOnZoom by rememberUpdatedState(onZoom)
    val currentOnSnapUser by rememberUpdatedState(onSnapUser)
    val currentUsers by rememberUpdatedState(users)
    val currentOnTap by rememberUpdatedState(onUserTap)
    val scope = rememberCoroutineScope()

    val mapView = remember {
        MapboxOptions.accessToken = BuildConfig.MAPBOX_TOKEN
        MapView(
            context,
            MapInitOptions(
                context = context,
                cameraOptions = CameraOptions.Builder()
                    .center(Point.fromLngLat(20.0, 20.0))
                    .zoom(GLOBE_ZOOM)
                    .build(),
                textureView = true,
            )
        ).apply {
            // Off before the first frame, so no Mapbox logo or info button flashes while loading.
            scalebar.enabled = false
            compass.enabled = false
            logo.enabled = false
            attribution.enabled = false
        }
    }

    var styleReady by remember { mutableStateOf(false) }
    var spinning by remember { mutableStateOf(true) }
    var showAvatars by remember { mutableStateOf(false) }

    val annotations = remember(mapView) {
        mapView.annotations.createPointAnnotationManager(AnnotationConfig(layerId = AVATAR_LAYER)).apply {
            iconAllowOverlap = true
            iconIgnorePlacement = true
        }
    }
    // The avatars currently on the map, and the icon fraction they were last sized to.
    val live = remember { object { var list: List<PointAnnotation> = emptyList(); var fraction = -1.0; var settledZoom = -1.0 } }
    val settleJob = remember { arrayOfNulls<Job>(1) }

    // ---- the zoom design: one set of helpers, used by crown, pinch and tap alike ----

    // The person snaps to the exact middle of the screen; the avatar is lifted above that point by
    // the image offset (see AvatarCache), so no camera padding is needed.
    val noPadding = EdgeInsets(0.0, 0.0, 0.0, 0.0)

    /** The person closest to where the avatar rests on screen (null if nobody is on, or near, the screen). */
    fun nearestUser(zoom: Double): OnlineUser? {
        val map = mapView.mapboxMap
        val cx = mapView.width / 2.0
        val cy = mapView.height / 2.0
        var best: OnlineUser? = null
        var bestD = Double.MAX_VALUE
        for (u in currentUsers) {
            val px = map.pixelForCoordinate(Point.fromLngLat(u.lng, u.lat))
            val d = hypot(px.x - cx, px.y - cy)
            if (d < bestD) { bestD = d; best = u }
        }
        return if (best != null && bestD < mapView.width * 0.8) best else null
    }

    fun lerpPoint(a: Point, b: Point, t: Double): Point {
        var dLng = b.longitude() - a.longitude()
        if (dLng > 180) dLng -= 360
        if (dLng < -180) dLng += 360
        var lng = a.longitude() + dLng * t
        if (lng > 180) lng -= 360
        if (lng < -180) lng += 360
        return Point.fromLngLat(lng, a.latitude() + (b.latitude() - a.latitude()) * t)
    }

    /** Sets [zoom] and pulls the nearest person a little further to the middle (stronger the closer in). */
    fun applyCamera(zoom: Double, pull: Double) {
        val map = mapView.mapboxMap
        var center = map.cameraState.center
        val strength = ZoomDesign.snapStrength(zoom)
        var target: OnlineUser? = null
        if (strength > 0.0) {
            target = nearestUser(zoom)
            if (target != null) center = lerpPoint(center, Point.fromLngLat(target.lng, target.lat), pull * strength)
        }
        currentOnSnapUser(target?.id)
        map.setCamera(CameraOptions.Builder().zoom(zoom).center(center).padding(noPadding).build())
    }

    /**
     * When zooming stops (from any source: crown, pinch, double-tap), finish the snap: ease the
     * nearest person fully to their resting place. The padding always follows the zoom, so the
     * resting place is right even when nobody is close enough to snap to.
     */
    fun settle() {
        val map = mapView.mapboxMap
        val zoom = map.cameraState.zoom
        val camera = CameraOptions.Builder().padding(noPadding)
        var target: OnlineUser? = null
        if (ZoomDesign.snapStrength(zoom) >= 0.5) {
            target = nearestUser(zoom)
            if (target != null) camera.center(Point.fromLngLat(target.lng, target.lat))
        }
        currentOnSnapUser(target?.id)
        mapView.camera.easeTo(camera.build(), mapAnimationOptions { duration(450) })
    }

    fun scheduleSettle() {
        settleJob[0]?.cancel()
        settleJob[0] = scope.launch { delay(250); settle() }
    }

    /** Resize the avatars on the map to match the zoom (no redraw: only their icon size changes). */
    fun resizeIcons(fraction: Double) {
        if (abs(fraction - live.fraction) < 0.004) return
        live.fraction = fraction
        if (live.list.isEmpty()) return
        live.list.forEach { it.iconSize = avatars.iconScale * fraction }
        annotations.update(live.list)
    }

    // ---- one-time setup: style, zoom limits, gesture listeners, zoom tracking ----
    LaunchedEffect(mapView) {
        val map = mapView.mapboxMap
        map.setBounds(CameraBoundsOptions.Builder().minZoom(ZoomDesign.Z_MIN).maxZoom(ZoomDesign.Z_MAX).build())
        map.loadStyle(MapStyle.content(), Style.OnStyleLoaded { style ->
            MapStyle.paint(style)
            styleReady = true
        })
        mapView.gestures.addOnMoveListener(object : OnMoveListener {
            override fun onMoveBegin(detector: MoveGestureDetector) { spinning = false }
            override fun onMove(detector: MoveGestureDetector): Boolean = false
            override fun onMoveEnd(detector: MoveGestureDetector) {}
        })
        mapView.gestures.addOnScaleListener(object : OnScaleListener {
            override fun onScaleBegin(detector: StandardScaleGestureDetector) { spinning = false }
            override fun onScale(detector: StandardScaleGestureDetector) {
                // Pinch zoom gets the same pull towards the nearest person as the crown.
                applyCamera(map.cameraState.zoom, 0.15)
            }
            override fun onScaleEnd(detector: StandardScaleGestureDetector) { scheduleSettle() }
        })
        // Whatever moved the zoom, once the map goes still at a new zoom level, finish the snap.
        map.subscribeMapIdle(MapIdleCallback {
            val zoom = map.cameraState.zoom
            if (abs(zoom - live.settledZoom) > 0.05) { live.settledZoom = zoom; settle() }
        })
        map.subscribeCameraChanged(CameraChangedCallback { _ ->
            val zoom = map.cameraState.zoom
            val show = zoom >= ZoomDesign.Z_AVATARS
            if (show != showAvatars) showAvatars = show
            resizeIcons(ZoomDesign.iconFraction(zoom))
            currentOnZoom(zoom)
        })
    }

    // ---- touch only when the real map is showing ----
    LaunchedEffect(mapView, interactive) {
        mapView.gestures.updateSettings {
            scrollEnabled = interactive
            pinchToZoomEnabled = interactive
            doubleTapToZoomInEnabled = interactive
            doubleTouchToZoomOutEnabled = interactive
            rotateEnabled = false
            pitchEnabled = false
            quickZoomEnabled = false
        }
    }

    // ---- ambient spin (phone: step -6 deg lng every 1.5 s while idle and zoomed out) ----
    LaunchedEffect(mapView, spinning, styleReady) {
        if (!styleReady) return@LaunchedEffect
        while (spinning) {
            val camera = mapView.mapboxMap.cameraState
            if (camera.zoom <= SPIN_MAX_ZOOM) {
                var lng = camera.center.longitude() - 6.0
                lng = ((lng + 540.0) % 360.0) - 180.0
                mapView.camera.easeTo(
                    CameraOptions.Builder().center(Point.fromLngLat(lng, camera.center.latitude())).build(),
                    mapAnimationOptions {
                        duration(1500)
                        interpolator(LinearInterpolator())
                    }
                )
            }
            delay(1500)
        }
    }

    // ---- online people: heatmap (always) + avatar bubbles (zoomed in) ----
    LaunchedEffect(users, styleReady) {
        if (!styleReady) return@LaunchedEffect
        mapView.mapboxMap.getStyle { MapStyle.setUsers(it, users) }
    }
    LaunchedEffect(annotations) {
        annotations.addClickListener(OnPointAnnotationClickListener { ann ->
            val id = ann.getData()?.asString
            val group = groups[0].firstOrNull { it.lead.id == id }
            if (group != null && group.members.size > 1) currentOnCluster(group.members)
            else currentUsers.firstOrNull { it.id == id }?.let(currentOnTap)
            true
        })
    }
    LaunchedEffect(users, showAvatars, selfId) {
        if (!showAvatars) {
            annotations.deleteAll(); live.list = emptyList(); live.fraction = -1.0
            return@LaunchedEffect
        }
        // One avatar per spot: people within 150 m share one, with a "+N" badge.
        val spots = groupUsers(users, selfId).take(MAX_AVATARS)
        groups[0] = spots
        val bubbles = coroutineScope {
            spots.map { g -> async { g.lead to avatars.bubbleFor(g.lead, g.members.size - 1) } }.awaitAll()
        }
        val fraction = ZoomDesign.iconFraction(mapView.mapboxMap.cameraState.zoom)
        // Built before the old markers are removed, so nothing blinks while the images load.
        annotations.deleteAll()
        live.list = annotations.create(
            bubbles.map { (u, bitmap) ->
                // Just the person's icon, centred on them. Drawn once at full size; the map scales it with the zoom.
                PointAnnotationOptions()
                    .withPoint(Point.fromLngLat(u.lng, u.lat))
                    .withIconImage(bitmap)
                    .withIconSize(avatars.iconScale * fraction)
                    .withData(JsonPrimitive(u.id))
            }
        )
        live.fraction = fraction
        // Heat highlight must sit UNDER the avatars, or it tints the profile photos purple.
        mapView.mapboxMap.getStyle { s ->
            runCatching { s.moveStyleLayer(MapStyle.HEAT_LAYER, LayerPosition(null, AVATAR_LAYER, null)) }
        }
    }

    // Tapping a person flies the camera to them, zooms to full size and puts them at their resting place.
    LaunchedEffect(snapTo?.token) {
        val target = snapTo ?: return@LaunchedEffect
        val u = currentUsers.firstOrNull { it.id == target.userId } ?: return@LaunchedEffect
        val zoom = maxOf(mapView.mapboxMap.cameraState.zoom, ZoomDesign.Z_FULL)
        spinning = false
        currentOnSnapUser(u.id)
        mapView.camera.easeTo(
            CameraOptions.Builder()
                .center(Point.fromLngLat(u.lng, u.lat))
                .zoom(zoom)
                .padding(noPadding)
                .build(),
            mapAnimationOptions { duration(900) },
        )
    }

    // ---- digital crown zooms the map: one continuous scroll from the globe to street level ----
    val crownFocus = remember { FocusRequester() }
    LaunchedEffect(interactive) { if (interactive) runCatching { crownFocus.requestFocus() } }

    // Blank screen until the style has loaded, then fade the map in.
    val mapAlpha by animateFloatAsState(if (styleReady) 1f else 0f, tween(450), label = "mapAlpha")

    AndroidView(
        factory = { mapView },
        modifier = modifier
            .alpha(mapAlpha)
            .onRotaryScrollEvent { e ->
                if (!interactive) return@onRotaryScrollEvent false
                spinning = false
                Log.d("GBCrown", "px=${e.verticalScrollPixels}")
                val zoom = (mapView.mapboxMap.cameraState.zoom + e.verticalScrollPixels * CROWN_GAIN)
                    .coerceIn(ZoomDesign.Z_MIN, ZoomDesign.Z_MAX)
                applyCamera(zoom, 0.30)
                scheduleSettle()
                true
            }
            .focusRequester(crownFocus)
            .focusable()
    )
}
