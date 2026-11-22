package live.geobeats.wear

import android.graphics.Bitmap
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.zIndex
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.sp
import kotlin.math.abs
import kotlin.math.round
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.roundToInt
import kotlin.math.sqrt

/** People within this many metres of each other count as "at the same spot" (same rule as the phone map). */
private const val CLUSTER_M = 150.0

/** One spot on the map: the person whose avatar is shown (you, if you're in it) and everyone there. */
data class UserGroup(val lead: OnlineUser, val members: List<OnlineUser>)

private fun metersBetween(a: OnlineUser, b: OnlineUser): Double {
    val dLat = (b.lat - a.lat) * 111_000.0
    val dLng = (b.lng - a.lng) * 111_000.0 * cos(Math.toRadians(a.lat))
    return sqrt(dLat * dLat + dLng * dLng)
}

/** Single-link grouping by real-world distance, so it doesn't change with zoom. */
fun groupUsers(users: List<OnlineUser>, selfId: String?): List<UserGroup> {
    val parent = IntArray(users.size) { it }
    fun find(i: Int): Int { var x = i; while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x] }; return x }
    for (i in users.indices) for (j in i + 1 until users.size) {
        if (metersBetween(users[i], users[j]) <= CLUSTER_M) parent[find(i)] = find(j)
    }
    return users.indices.groupBy { find(it) }.values.map { idx ->
        val members = idx.map { users[it] }.let { m -> m.filter { it.id == selfId } + m.filter { it.id != selfId } }
        UserGroup(members.first(), members)
    }
}

// ---- grid: same look and maths as the phone's ClusterGrid.tsx, sized from the screen width ----
private const val PITCH = 108f   // centre-to-centre distance at full size, in "phone dp" (screen width 411)
private const val BASE = 94f     // icon diameter at full size
private const val MIN_SCALE = 0.22f
private const val MIN_ZOOM = 0.35f
private const val MAX_ZOOM = 2.2f
private const val START_MAX_ZOOM = 1.5f

private fun smooth01(x: Float): Float {
    val t = x.coerceIn(0f, 1f)
    return t * t * (3 - 2 * t)
}

private fun lensScale(t: Float): Float =
    maxOf(MIN_SCALE, 1f - 0.16f * smooth01(t / 0.6f) - (1f - 0.16f - MIN_SCALE) * smooth01((t - 0.55f) / 0.5f))

private const val STEP = 0.01f
private const val TMAX = 3f
private val WARP: FloatArray = FloatArray((TMAX / STEP).toInt() + 1).also { w ->
    for (i in 1 until w.size) w[i] = w[i - 1] + lensScale((i - 0.5f) * STEP) * STEP
}

private fun warpIntegral(t: Float): Float {
    val f = minOf(t, TMAX) / STEP
    val i = floor(f).toInt()
    if (i >= WARP.size - 1) return WARP[WARP.size - 1] + (t - TMAX) * MIN_SCALE
    return WARP[i] + (WARP[i + 1] - WARP[i]) * (f - i)
}

/**
 * Honeycomb layout in lattice units (neighbour distance 1): the [n] lattice points closest to a centre, so the cluster is
 * always a round blob. The centre is whichever of the three lattice centres (a point, the middle of an edge, the middle of
 * a triangle) gives the roundest result for [n], so an odd count sits on a middle icon and an even count has none.
 */
private fun hexCells(n: Int): List<Pair<Float, Float>> {
    if (n <= 0) return emptyList()
    val s3 = sqrt(3f) / 2f
    val points = ArrayList<Pair<Float, Float>>()
    for (r in -8..8) for (q in -8..8) points += Pair(q + r / 2f, r * s3)
    val centres = listOf(Pair(0f, 0f), Pair(0.5f, 0f), Pair(0.5f, s3 / 3f))
    var best: List<Pair<Float, Float>> = emptyList()
    var bestCost = Float.MAX_VALUE
    for (c in centres) {
        val pick = points.sortedWith(compareBy({ round((hypot(it.first - c.first, it.second - c.second)) * 1000f) }, { Math.atan2((it.second - c.second).toDouble(), (it.first - c.first).toDouble()) })).take(n)
        val cost = pick.sumOf { ((it.first - c.first) * (it.first - c.first) + (it.second - c.second) * (it.second - c.second)).toDouble() }.toFloat()
        if (cost < bestCost - 0.001f) { bestCost = cost; best = pick }
    }
    // Centre the blob on its own middle.
    val mx = best.map { it.first }.average().toFloat()
    val my = best.map { it.second }.average().toFloat()
    return best.map { Pair(it.first - mx, it.second - my) }.sortedBy { hypot(it.first, it.second) }
}

/**
 * Black full-screen grid of everyone at a spot: only round profile pictures, a round honeycomb that fills the screen, with a lens
 * that magnifies the middle and shrinks the edges. One finger scrolls, two fingers or the crown zoom,
 * tapping an icon opens that person's song card, tapping the black closes the grid.
 */
@Composable
fun ClusterGrid(
    users: List<OnlineUser>,
    selfId: String?,
    avatars: AvatarCache,
    onSelect: (OnlineUser) -> Unit,
    onClose: () -> Unit,
) {
    BackHandler(onBack = onClose)
    val ordered = remember(users, selfId) { users.filter { it.id == selfId } + users.filter { it.id != selfId } }
    val cells = remember(ordered.size) { hexCells(ordered.size) }
    val maxR = remember(cells) { cells.maxOfOrNull { hypot(it.first, it.second) * PITCH } ?: 0f }

    BoxWithConstraints(Modifier.fillMaxSize().background(Color.Black)) {
        val density = LocalDensity.current
        val wPx = with(density) { maxWidth.toPx() }
        val hPx = with(density) { maxHeight.toPx() }
        val unit = wPx / 411f          // everything below is in phone-dp, scaled to this screen
        var ox by remember { mutableFloatStateOf(0f) }
        var oy by remember { mutableFloatStateOf(0f) }
        // Start zoomed so the whole blob fills the round screen; the cluster stays round and re-spaces as the zoom changes.
        var zoom by remember(cells) { mutableFloatStateOf((205f / (maxR + 0.5f * BASE * 0.8f)).coerceIn(MIN_ZOOM, START_MAX_ZOOM)) }
        val focus = remember { FocusRequester() }
        LaunchedEffect(Unit) { runCatching { focus.requestFocus() } }

        fun clampOffset() {
            val exX = (cells.maxOfOrNull { abs(it.first) } ?: 0f) * PITCH * unit * zoom + 30f * unit
            val exY = (cells.maxOfOrNull { abs(it.second) } ?: 0f) * PITCH * unit * zoom + 30f * unit
            ox = ox.coerceIn(-exX, exX)
            oy = oy.coerceIn(-exY, exY)
        }

        Box(
            Modifier
                .fillMaxSize()
                .pointerInput(Unit) { detectTapGestures { onClose() } }
                .pointerInput(Unit) {
                    detectTransformGestures { _, pan, gestureZoom, _ ->
                        zoom = (zoom * gestureZoom).coerceIn(MIN_ZOOM, MAX_ZOOM)
                        ox += pan.x
                        oy += pan.y
                        clampOffset()
                    }
                }
                .onRotaryScrollEvent { e ->
                    zoom = (zoom * (1f + e.verticalScrollPixels * 0.002f)).coerceIn(MIN_ZOOM, MAX_ZOOM)
                    clampOffset()
                    true
                }
                .focusRequester(focus)
                .focusable()
        ) {
            val ax = wPx * 0.7f
            val ay = hPx * 0.44f
            ordered.forEachIndexed { i, u ->
                val cellX = cells[i].first * PITCH * unit
                val cellY = cells[i].second * PITCH * unit
                val rx = cellX * zoom + ox
                val ry = cellY * zoom + oy
                val t = hypot(rx / ax, ry / ay)
                val scale = lensScale(t)
                val k = if (t > 0f) warpIntegral(t) / t else 1f
                val size = BASE * unit * zoom * scale
                val left = wPx / 2f + rx * k - size / 2f
                val top = hPx / 2f + ry * k - size / 2f
                val bitmap by produceState<Bitmap?>(null, u.id, u.image) { value = avatars.fetch(u.image) }
                Box(
                    Modifier
                        .offset { IntOffset(left.roundToInt(), top.roundToInt()) }
                        .zIndex(scale)
                        .size(with(density) { size.toDp() })
                        .clip(CircleShape)
                        .background(Color(0xFF1A0A24))
                        .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { onSelect(u) },
                    contentAlignment = Alignment.Center,
                ) {
                    val b = bitmap
                    if (b != null) {
                        Image(b.asImageBitmap(), u.name, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
                    } else {
                        BasicText(
                            (u.name.firstOrNull()?.uppercase() ?: "?"),
                            style = TextStyle(color = Color(0xFFB026FF), fontWeight = FontWeight.Black, fontSize = (size * 0.42f / density.fontScale / density.density).sp),
                        )
                    }
                }
            }
        }
    }
}
