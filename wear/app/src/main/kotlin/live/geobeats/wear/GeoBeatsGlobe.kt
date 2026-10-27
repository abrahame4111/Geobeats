package live.geobeats.wear

import android.view.animation.LinearInterpolator
import androidx.compose.foundation.focusable
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import com.mapbox.android.gestures.MoveGestureDetector
import com.mapbox.android.gestures.StandardScaleGestureDetector
import com.mapbox.common.MapboxOptions
import com.mapbox.geojson.Point
import com.mapbox.maps.CameraBoundsOptions
import com.mapbox.maps.CameraOptions
import com.mapbox.maps.MapInitOptions
import com.mapbox.maps.MapView
import com.mapbox.maps.Style
import com.mapbox.maps.plugin.animation.MapAnimationOptions.Companion.mapAnimationOptions
import com.mapbox.maps.plugin.animation.camera
import com.mapbox.maps.plugin.annotation.annotations
import com.google.gson.JsonPrimitive
import com.mapbox.maps.plugin.annotation.generated.OnPointAnnotationClickListener
import com.mapbox.maps.plugin.annotation.generated.PointAnnotationOptions
import com.mapbox.maps.plugin.annotation.generated.createPointAnnotationManager
import com.mapbox.maps.plugin.attribution.attribution
import com.mapbox.maps.plugin.compass.compass
import com.mapbox.maps.plugin.logo.logo
import com.mapbox.maps.plugin.scalebar.scalebar
import com.mapbox.maps.plugin.gestures.OnMoveListener
import com.mapbox.maps.plugin.gestures.OnScaleListener
import com.mapbox.maps.plugin.gestures.gestures
import com.mapbox.maps.CameraChangedCallback
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay

private const val GLOBE_ZOOM = 0.9
private const val SPIN_MAX_ZOOM = 3.0
private const val AVATAR_MIN_ZOOM = 3.5   // phone hides individual avatars below this; heatmap takes over
private const val MAX_AVATARS = 60        // keep the watch GPU happy

/**
 * The spinning purple Mapbox globe. One MapView serves both screens:
 * - `interactive = false`: connecting screen (ambient spin, touch ignored)
 * - `interactive = true`: the real map (one-finger scroll, pinch zoom, double-tap zoom, crown zoom)
 */
@Composable
fun GeoBeatsGlobe(
    modifier: Modifier = Modifier,
    interactive: Boolean,
    users: List<OnlineUser>,
    avatars: AvatarCache,
    onUserTap: (OnlineUser) -> Unit = {},
) {
    val context = LocalContext.current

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
        )
    }

    var styleReady by remember { mutableStateOf(false) }
    var spinning by remember { mutableStateOf(true) }
    var showAvatars by remember { mutableStateOf(false) }

    // ---- one-time setup: style, zoom limits, gesture listeners, zoom tracking ----
    LaunchedEffect(mapView) {
        val map = mapView.mapboxMap
        // Bare map: the avatars are the only UI on it.
        mapView.scalebar.enabled = false
        mapView.compass.enabled = false
        mapView.logo.enabled = false
        mapView.attribution.enabled = false
        map.setBounds(CameraBoundsOptions.Builder().minZoom(0.5).maxZoom(19.0).build())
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
            override fun onScale(detector: StandardScaleGestureDetector) {}
            override fun onScaleEnd(detector: StandardScaleGestureDetector) {}
        })
        map.subscribeCameraChanged(CameraChangedCallback { _ ->
            val show = map.cameraState.zoom >= AVATAR_MIN_ZOOM
            if (show != showAvatars) showAvatars = show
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
    val annotations = remember(mapView) {
        mapView.annotations.createPointAnnotationManager().apply {
            iconAllowOverlap = true
            iconIgnorePlacement = true
        }
    }
    LaunchedEffect(users, styleReady) {
        if (!styleReady) return@LaunchedEffect
        mapView.mapboxMap.getStyle { MapStyle.setUsers(it, users) }
    }
    val currentUsers by rememberUpdatedState(users)
    val currentOnTap by rememberUpdatedState(onUserTap)
    LaunchedEffect(annotations) {
        annotations.addClickListener(OnPointAnnotationClickListener { ann ->
            val id = ann.getData()?.asString
            currentUsers.firstOrNull { it.id == id }?.let(currentOnTap)
            true
        })
    }
    LaunchedEffect(users, showAvatars) {
        annotations.deleteAll()
        if (!showAvatars) return@LaunchedEffect
        val bubbles = coroutineScope {
            users.take(MAX_AVATARS).map { u -> async { u to avatars.bubbleFor(u) } }.awaitAll()
        }
        annotations.create(
            bubbles.map { (u, bmp) ->
                PointAnnotationOptions()
                    .withPoint(Point.fromLngLat(u.lng, u.lat))
                    .withIconImage(bmp)
                    .withData(JsonPrimitive(u.id))
            }
        )
    }

    // ---- digital crown zooms the map ----
    val focus = remember { FocusRequester() }
    LaunchedEffect(interactive) { if (interactive) runCatching { focus.requestFocus() } }

    AndroidView(
        factory = { mapView },
        modifier = modifier
            .onRotaryScrollEvent { e ->
                if (!interactive) return@onRotaryScrollEvent false
                spinning = false
                val z = (mapView.mapboxMap.cameraState.zoom + e.verticalScrollPixels * 0.004)
                    .coerceIn(0.5, 19.0)
                mapView.mapboxMap.setCamera(CameraOptions.Builder().zoom(z).build())
                true
            }
            .focusRequester(focus)
            .focusable()
    )
}
