package live.geobeats.wear

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import androidx.core.graphics.drawable.toBitmap
import coil.ImageLoader
import coil.request.ImageRequest
import coil.request.SuccessResult

/**
 * Draws the phone map's avatar bubble: profile photo in a dark disc with a purple neon ring
 * (dimmer ring when the person isn't playing anything right now).
 */
class AvatarCache(private val context: Context) {
    private val loader = ImageLoader.Builder(context).crossfade(false).build()
    private val cache = HashMap<String, Bitmap>()

    suspend fun bubbleFor(u: OnlineUser): Bitmap {
        val key = "${u.id}|${u.image}|${u.playing}"
        cache[key]?.let { return it }
        val photo = fetch(u.image)
        val bubble = draw(photo, u.name.firstOrNull()?.uppercase() ?: "?", u.playing)
        cache[key] = bubble
        return bubble
    }

    suspend fun fetch(url: String?): Bitmap? {
        if (url.isNullOrBlank()) return null
        return try {
            val req = ImageRequest.Builder(context).data(url).allowHardware(false).size(128).build()
            (loader.execute(req) as? SuccessResult)?.drawable?.toBitmap()
        } catch (_: Exception) {
            null
        }
    }

    private fun draw(photo: Bitmap?, initial: String, playing: Boolean): Bitmap {
        val s = 88
        val bmp = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val mid = s / 2f
        val p = Paint(Paint.ANTI_ALIAS_FLAG)

        p.color = if (playing) 0x66B026FF else 0x226A3A8A // soft glow
        c.drawCircle(mid, mid, mid, p)
        p.color = 0xFF1A0A24.toInt() // dark disc
        c.drawCircle(mid, mid, mid - 6f, p)

        if (photo != null) {
            val clip = Path().apply { addCircle(mid, mid, mid - 10f, Path.Direction.CW) }
            c.save()
            c.clipPath(clip)
            val side = minOf(photo.width, photo.height)
            val src = Rect(
                (photo.width - side) / 2, (photo.height - side) / 2,
                (photo.width + side) / 2, (photo.height + side) / 2,
            )
            c.drawBitmap(photo, src, RectF(10f, 10f, s - 10f, s - 10f), p)
            c.restore()
        } else {
            p.color = 0xFFB026FF.toInt()
            p.textSize = 38f
            p.textAlign = Paint.Align.CENTER
            c.drawText(initial, mid, mid + 13f, p)
        }

        p.style = Paint.Style.STROKE
        p.strokeWidth = 4f
        p.color = if (playing) 0xFFB026FF.toInt() else 0xFF6A3A8A.toInt()
        c.drawCircle(mid, mid, mid - 6f, p)
        return bmp
    }
}
