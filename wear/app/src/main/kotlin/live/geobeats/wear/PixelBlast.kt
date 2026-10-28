package live.geobeats.wear

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

private const val COLS = 46          // dots across the screen
private const val FPS_NANOS = 33_000_000L
private const val RIPPLE_PERIOD = 3.4f

private val PURPLE = Color(0xFFB026FF)
private val ACCENT = Color(0xFFFF00AA)

private fun hash11(n: Float): Float {
    val s = sin(n) * 43758.5453f
    return s - floor(s)
}

private fun vnoise(x: Float, y: Float, z: Float): Float {
    val ix = floor(x); val iy = floor(y); val iz = floor(z)
    val fx = x - ix; val fy = y - iy; val fz = z - iz
    fun h(dx: Float, dy: Float, dz: Float) = hash11((ix + dx) + (iy + dy) * 57f + (iz + dz) * 113f)
    fun fade(t: Float) = t * t * t * (t * (t * 6f - 15f) + 10f)
    val wx = fade(fx); val wy = fade(fy); val wz = fade(fz)
    fun mix(a: Float, b: Float, t: Float) = a + (b - a) * t
    val x00 = mix(h(0f, 0f, 0f), h(1f, 0f, 0f), wx)
    val x10 = mix(h(0f, 1f, 0f), h(1f, 1f, 0f), wx)
    val x01 = mix(h(0f, 0f, 1f), h(1f, 0f, 1f), wx)
    val x11 = mix(h(0f, 1f, 1f), h(1f, 1f, 1f), wx)
    return mix(mix(x00, x10, wy), mix(x01, x11, wy), wz) * 2f - 1f
}

/** Three octaves of value noise, scaled like the React Bits PixelBlast shader. */
private fun fbm(x: Float, y: Float, t: Float): Float {
    var sum = 1f
    var freq = 1f
    repeat(3) {
        sum += vnoise(x * freq, y * freq, t * freq)
        freq *= 1.25f
    }
    return sum * 0.5f + 0.5f
}

private fun bayer2(x: Float, y: Float): Float =
    ((floor(x) / 2f + floor(y) * floor(y) * 0.75f) % 1f)

private fun bayer8(x: Float, y: Float): Float =
    (bayer2(x / 4f, y / 4f) * 0.25f + bayer2(x / 2f, y / 2f)) * 0.25f + bayer2(x, y)

/**
 * Where the ASCII wordmark sits, as fractions of the screen, plus its brightness grid. The dot field leaves a
 * hole around every character so the text is never drawn on top of dots.
 */
class TextMask(
    private val grid: FloatArray,
    private val left: Float,
    private val top: Float,
    private val width: Float,
    private val height: Float,
    /** How many grid cells around each character to clear as well (the wordmark wobbles). */
    private val margin: Int = 2,
) {
    /** True if the point (fx, fy), as fractions of the screen, is on or near a character. */
    fun covers(fx: Float, fy: Float): Boolean {
        val gx = (fx - left) / width * ASCII_COLS
        val gy = (fy - top) / height * ASCII_ROWS
        if (gx < -margin || gy < -margin || gx > ASCII_COLS + margin || gy > ASCII_ROWS + margin) return false
        val col = floor(gx).toInt()
        val row = floor(gy).toInt()
        for (r in row - margin..row + margin) {
            if (r < 0 || r >= ASCII_ROWS) continue
            for (c in col - margin..col + margin) {
                if (c < 0 || c >= ASCII_COLS) continue
                if (grid[r * ASCII_COLS + c] > 0.18f) return true
            }
        }
        return false
    }
}
/**
 * The look of the React Bits "Pixel Blast" background, drawn natively (the watch has no WebView): a field of
 * purple dots whose size follows slowly moving noise, with ordered dithering, a gentle drift and ripples that
 * spread out every few seconds. Dots fade out toward the edge of the round screen.
 */
@Composable
fun PixelBlastBackground(modifier: Modifier = Modifier, textMask: TextMask? = null) {
    var time by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(Unit) {
        var last = 0L
        while (true) {
            withFrameNanos { now ->
                if (last == 0L || now - last >= FPS_NANOS) {
                    time = now / 1_000_000_000f
                    last = now
                }
            }
        }
    }

    Canvas(modifier.fillMaxSize()) {
        val t = time
        val cell = size.width / COLS
        val rows = (size.height / cell).toInt() + 1
        val cx = size.width / 2f
        val cy = size.height / 2f
        val radius = min(cx, cy)
        val driftX = t * 0.012f
        val driftY = t * 0.007f

        for (row in 0 until rows) {
            for (col in 0 until COLS) {
                val px = (col + 0.5f) * cell
                val py = (row + 0.5f) * cell
                val dist = hypot(px - cx, py - cy)
                if (dist > radius + cell) continue
                if (textMask != null && textMask.covers(px / size.width, py / size.height)) continue

                val u = col * 0.071f * 2.2f
                val v = row * 0.071f * 2.2f
                var feed = fbm(u + driftX * 20f, v + driftY * 20f, t * 0.05f * 0.55f * 6f) * 0.5f - 0.65f
                feed += (0.55f - 0.5f) * 0.3f

                // Ripples: rings spreading from a few places, one new one every RIPPLE_PERIOD seconds.
                for (k in 0 until 2) {
                    val phase = t / RIPPLE_PERIOD + k * 0.5f
                    val n = floor(phase)
                    val age = (phase - n) * RIPPLE_PERIOD
                    val rx = (0.2f + 0.6f * hash11(n * 12.9898f + k * 4.1f)) * size.width
                    val ry = (0.2f + 0.6f * hash11(n * 78.233f + k * 9.7f)) * size.height
                    val r = hypot(px - rx, py - ry) / size.width
                    val waveR = 0.45f * age / RIPPLE_PERIOD * 1.6f
                    val ring = exp(-(((r - waveR) / 0.07f) * ((r - waveR) / 0.07f)))
                    val atten = exp(-1.1f * age / RIPPLE_PERIOD * 2f) * exp(-3f * r)
                    feed = maxOf(feed, ring * atten * 1.6f)
                }

                val margin = feed + bayer8((col % 8).toFloat(), (row % 8).toFloat()) - 0.5f
                if (margin <= -0.08f) continue
                val cover = ((margin + 0.08f) * 3.2f).coerceIn(0.12f, 1f)

                val edge = ((radius - dist) / (radius * 0.28f)).coerceIn(0f, 1f)
                val tone = ((feed + 0.2f) * 1.2f).coerceIn(0f, 1f)
                val color = Color(
                    red = PURPLE.red + (ACCENT.red - PURPLE.red) * tone,
                    green = PURPLE.green + (ACCENT.green - PURPLE.green) * tone,
                    blue = PURPLE.blue + (ACCENT.blue - PURPLE.blue) * tone,
                    alpha = (0.35f + 0.65f * cover) * edge,
                )
                drawCircle(color, radius = cell * 0.46f * sqrt(cover), center = Offset(px, py))
            }
        }
    }
}
