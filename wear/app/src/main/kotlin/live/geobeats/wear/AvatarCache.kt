package live.geobeats.wear

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Typeface
import android.text.TextPaint
import android.text.TextUtils
import androidx.core.graphics.drawable.toBitmap
import coil.ImageLoader
import coil.request.ImageRequest
import coil.request.SuccessResult


/**
 * Draws the avatar bubble (profile photo in a dark disc with a purple neon ring, dimmer when the
 * person isn't playing anything). The song shows in the card that opens when the icon is tapped.
 *
 * There is exactly one size: the full size from [ZoomDesign] (the sketch). Bitmaps are drawn in
 * real device pixels at that size, and the map shrinks them with the zoom (icon-size), so nothing
 * is ever redrawn at a different size. Mapbox draws one bitmap pixel as one screen pixel, so
 * [iconScale] is 1 and the full-size bitmaps below are exactly as big as the sketch on the real screen.
 */
class AvatarCache(private val context: Context) {
    private val loader = ImageLoader.Builder(context).crossfade(false).build()
    private val cache = HashMap<String, Bitmap>()

    private val metrics = context.resources.displayMetrics
    private val screen = minOf(metrics.widthPixels, metrics.heightPixels)

    private val avatarPx = (screen * ZoomDesign.AVATAR).toInt()

    /** Mapbox draws an icon bitmap pixel as one screen pixel at icon-size 1 (measured on the watch), so no density scaling. */
    val iconScale: Double = 1.0

    suspend fun bubbleFor(u: OnlineUser): Bitmap {
        val key = "${u.id}|${u.image}|${u.playing}"
        cache[key]?.let { return it }
        val photo = fetch(u.image)
        val bubble = drawAvatar(photo, u.name.firstOrNull()?.uppercase() ?: "?", u.playing, avatarPx)
        cache[key] = bubble
        return bubble
    }

    suspend fun fetch(url: String?): Bitmap? {
        if (url.isNullOrBlank()) return null
        return try {
            val req = ImageRequest.Builder(context).data(url).allowHardware(false).size(256).build()
            (loader.execute(req) as? SuccessResult)?.drawable?.toBitmap()
        } catch (_: Exception) {
            null
        }
    }

    /** All the original 88 px proportions, scaled to [s] pixels. */
    private fun drawAvatar(photo: Bitmap?, initial: String, playing: Boolean, s: Int): Bitmap {
        val f = s / 88f
        val bmp = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val mid = s / 2f
        val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

        p.color = if (playing) 0x66B026FF else 0x226A3A8A // soft glow
        c.drawCircle(mid, mid, mid, p)
        p.color = 0xFF1A0A24.toInt() // dark disc
        c.drawCircle(mid, mid, mid - 6f * f, p)

        if (photo != null) {
            val clip = Path().apply { addCircle(mid, mid, mid - 10f * f, Path.Direction.CW) }
            c.save()
            c.clipPath(clip)
            val side = minOf(photo.width, photo.height)
            val src = Rect(
                (photo.width - side) / 2, (photo.height - side) / 2,
                (photo.width + side) / 2, (photo.height + side) / 2,
            )
            c.drawBitmap(photo, src, RectF(10f * f, 10f * f, s - 10f * f, s - 10f * f), p)
            c.restore()
        } else {
            p.color = 0xFFB026FF.toInt()
            p.textSize = 38f * f
            p.textAlign = Paint.Align.CENTER
            c.drawText(initial, mid, mid + 13f * f, p)
        }

        p.style = Paint.Style.STROKE
        p.strokeWidth = 4f * f
        p.color = if (playing) 0xFFB026FF.toInt() else 0xFF6A3A8A.toInt()
        c.drawCircle(mid, mid, mid - 6f * f, p)
        return bmp
    }
}
