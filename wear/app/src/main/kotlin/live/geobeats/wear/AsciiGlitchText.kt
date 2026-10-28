package live.geobeats.wear

import android.graphics.Bitmap
import android.graphics.Canvas as AndroidCanvas
import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.sin

internal const val ASCII_COLS = 64
internal const val ASCII_ROWS = 24
private const val RAMP = " .:-=+*#%@"

/**
 * The glitchy ASCII wordmark from the phone's login screen, drawn natively: the text is rasterised once into a
 * grid of brightness values, then every frame the grid is read through a moving wave and drawn as characters
 * (dim = light characters, bright = heavy ones), with an RGB split and the odd horizontal glitch band.
 */
@Composable
fun AsciiGlitchText(text: String, modifier: Modifier = Modifier) {
    var time by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(Unit) {
        var last = 0L
        while (true) {
            withFrameNanos { now ->
                if (last == 0L || now - last >= 33_000_000L) {
                    time = now / 1_000_000_000f
                    last = now
                }
            }
        }
    }

    val grid = remember(text) { asciiGrid(text) }
    val chars = remember { RAMP.map { it.toString() } }
    val paint = remember {
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            textAlign = Paint.Align.CENTER
        }
    }

    Canvas(modifier) {
        val t = time
        val cellW = size.width / ASCII_COLS
        val cellH = size.height / ASCII_ROWS
        paint.textSize = cellH * 0.95f

        // A short glitch burst about every 2.4 s: a few rows jump sideways.
        val burst = (t % 2.4f) > 2.3f
        val burstSeed = floor(t / 2.4f)

        drawIntoCanvas { canvas ->
            val c = canvas.nativeCanvas
            // pass 0/1: cyan and magenta ghosts, pass 2: the main colour
            for (pass in 0..2) {
                val shift = when (pass) { 0 -> -cellW * 0.25f; 1 -> cellW * 0.25f; else -> 0f }
                val argb = when (pass) {
                    0 -> 0x9900E5FF.toInt()
                    1 -> 0x99FF00AA.toInt()
                    else -> 0
                }
                for (row in 0 until ASCII_ROWS) {
                    val rowShift = if (burst && ((row * 7 + burstSeed.toInt() * 3) % 5 == 0)) cellW * (if (row % 2 == 0) 2f else -2f) else 0f
                    for (col in 0 until ASCII_COLS) {
                        // read the grid through a travelling wave
                        val sx = col + sin(t * 3f + row * 0.7f) * 0.8f
                        val sy = row + cos(t * 3f + col * 0.3f) * 0.3f
                        val b = sample(grid, sx, sy)
                        if (b < 0.18f || (pass < 2 && b < 0.45f)) continue
                        val ch = chars[(b * (chars.size - 1)).toInt().coerceIn(0, chars.size - 1)]
                        if (pass < 2) {
                            paint.color = argb
                        } else {
                            // purple -> near white with brightness
                            val r = (176 + (253 - 176) * b).toInt()
                            val g = (38 + (249 - 38) * b).toInt()
                            val bl = (255 + (243 - 255) * b).toInt()
                            paint.color = (0xFF shl 24) or (r shl 16) or (g shl 8) or bl
                        }
                        c.drawText(ch, (col + 0.5f) * cellW + shift + rowShift, (row + 0.82f) * cellH, paint)
                    }
                }
            }
        }
    }
}

/** Brightness (0..1) of [text] on a ASCII_COLS x ASCII_ROWS grid. */
internal fun asciiGrid(text: String): FloatArray {
    val sx = 4
    val sy = 7 // cells are taller than wide, so sample more rows per cell to keep the letters undistorted
    val w = ASCII_COLS * sx
    val h = ASCII_ROWS * sy
    val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val canvas = AndroidCanvas(bmp)
    val p = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xFFFFFFFF.toInt()
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
        textSize = 100f
    }
    p.textSize = 100f * (w * 0.94f) / p.measureText(text)
    // Centre on the real ink of the text (not the font's line box), so it sits exactly in the middle.
    val b = android.graphics.Rect()
    p.getTextBounds(text, 0, text.length, b)
    canvas.drawText(text, w / 2f - b.exactCenterX(), h / 2f - b.exactCenterY(), p)
    val px = IntArray(w * h)
    bmp.getPixels(px, 0, w, 0, 0, w, h)
    bmp.recycle()
    val out = FloatArray(ASCII_COLS * ASCII_ROWS)
    for (row in 0 until ASCII_ROWS) for (col in 0 until ASCII_COLS) {
        var sum = 0f
        for (y in 0 until sy) for (x in 0 until sx) {
            sum += (px[(row * sy + y) * w + col * sx + x] ushr 24) / 255f
        }
        out[row * ASCII_COLS + col] = (sum / (sx * sy)).coerceIn(0f, 1f)
    }
    return out
}

private fun sample(grid: FloatArray, x: Float, y: Float): Float {
    val col = x.toInt()
    val row = y.toInt()
    if (col < 0 || col >= ASCII_COLS || row < 0 || row >= ASCII_ROWS) return 0f
    return grid[row * ASCII_COLS + col]
}
