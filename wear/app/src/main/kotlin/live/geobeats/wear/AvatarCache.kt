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

/** What the pill under an avatar says. */
data class PillSpec(
    val userId: String,
    val track: String,
    val artist: String?,
    val cover: String?,
    val playing: Boolean,
)

/**
 * Avatar + pill in one bitmap. [offsetY] (screen px) places it relative to the person's point: the
 * avatar rests above the point and the pill below it, so the point (the heat glow's centre) sits
 * between them. Null for a plain avatar, which is centred on the point.
 */
class PillBubble(val bitmap: Bitmap, val offsetY: Double?)

/**
 * Draws the avatar bubble (profile photo in a dark disc with a purple neon ring, dimmer when the
 * person isn't playing anything) and the avatar + now-playing pill pair.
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
    private val gapPx = (screen * ZoomDesign.GAP).toInt()
    private val pillH = (screen * ZoomDesign.PILL_H).toInt()
    private val pillW = (screen * ZoomDesign.PILL_W).toInt()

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

    /**
     * The avatar and its now-playing pill drawn into ONE image, so the map moves them as a single
     * object and they can never drift apart: the avatar on top, a small gap, then a wide pill.
     */
    suspend fun bubbleWithPill(u: OnlineUser, pill: PillSpec): PillBubble {
        val avatar = bubbleFor(u)
        val cover = fetch(pill.cover)

        val pad = pillH * 0.12f
        val coverD = pillH * 0.56f
        val gap = pillH * 0.12f
        val trackPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE; textSize = pillH * 0.33f; typeface = Typeface.DEFAULT_BOLD
        }
        val artistPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = 0xFFFF66E0.toInt(); textSize = pillH * 0.25f
        }
        val avail = pillW - (pad + coverD + gap + pad * 2f)
        // Whatever the next song is called, the text stays inside the pill (see fitText).
        val track = fitText(pill.track, trackPaint, avail)
        val artist = pill.artist?.takeIf { it.isNotBlank() }?.let { fitText(it, artistPaint, avail) }

        // Room around the pill for its soft glow; the bottom margin never moves the avatar.
        val m = (pillH * 0.16f).toInt()
        val w = pillW + 2 * m
        val h = avatarPx + gapPx + pillH + m
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)

        c.drawBitmap(avatar, (w - avatarPx) / 2f, 0f, null)

        val left = m.toFloat()
        val top = (avatarPx + gapPx).toFloat()
        val rect = RectF(left, top, left + pillW, top + pillH)
        val alpha = if (pill.playing) 255 else 178
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        p.color = 0xEB120A24.toInt(); p.alpha = (alpha * 0.92f).toInt()
        p.setShadowLayer(m * 0.8f, 0f, m * 0.3f, 0x99B026FF.toInt()) // soft neon glow under the pill
        c.drawRoundRect(rect, pillH / 2f, pillH / 2f, p)
        p.clearShadowLayer()
        p.style = Paint.Style.STROKE; p.strokeWidth = pillH * 0.045f
        p.color = 0xFFB026FF.toInt(); p.alpha = if (pill.playing) 204 else 90
        c.drawRoundRect(rect, pillH / 2f, pillH / 2f, p)

        val cx = left + pad + coverD / 2f
        val cy = top + pillH / 2f
        p.style = Paint.Style.FILL; p.color = 0x4DB026FF; p.alpha = alpha
        c.drawCircle(cx, cy, coverD / 2f, p)
        if (cover != null) {
            c.save()
            c.clipPath(Path().apply { addCircle(cx, cy, coverD / 2f, Path.Direction.CW) })
            val side = minOf(cover.width, cover.height)
            val src = Rect((cover.width - side) / 2, (cover.height - side) / 2, (cover.width + side) / 2, (cover.height + side) / 2)
            c.drawBitmap(cover, src, RectF(cx - coverD / 2f, cy - coverD / 2f, cx + coverD / 2f, cy + coverD / 2f), Paint(Paint.FILTER_BITMAP_FLAG))
            c.restore()
        }

        val tx = left + pad + coverD + gap
        trackPaint.alpha = alpha; artistPaint.alpha = alpha
        if (artist != null) {
            c.drawText(track, tx, top + pillH * 0.45f, trackPaint)
            c.drawText(artist, tx, top + pillH * 0.80f, artistPaint)
        } else {
            c.drawText(track, tx, top + pillH * 0.64f, trackPaint)
        }
        // The image centre sits (h - avatar) / 2 below the avatar centre. Moving the image down by that
        // would put the avatar ON the point; instead lift the avatar to its resting place above it.
        val rise = screen * (0.5f - ZoomDesign.REST_Y)
        return PillBubble(bmp, (h - avatarPx) / 2.0 - rise)
    }

    /**
     * Makes [text] fit in [avail] px: a long title first shrinks a little (down to 70% of the paint's
     * size), and if it still doesn't fit it is cut with "…". So it can never overflow the pill.
     * The paint keeps the shrunken size, so drawing and measuring agree.
     */
    private fun fitText(text: String, paint: TextPaint, avail: Float): String {
        val full = paint.measureText(text)
        if (full > avail) paint.textSize = maxOf(paint.textSize * 0.70f, paint.textSize * avail / full)
        return TextUtils.ellipsize(text, paint, avail, TextUtils.TruncateAt.END).toString()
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
