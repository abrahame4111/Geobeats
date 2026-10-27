package live.geobeats.wear

/**
 * The one zoom design. Everything that changes with zoom is derived from the zoom level here, and
 * nothing else in the app invents its own sizes, so the whole range from the globe to street level
 * is one continuous scroll with no pops or jumps:
 *
 *  - the avatar grows smoothly from small (when avatars first appear) to its full size,
 *  - the person nearest the centre is pulled to the avatar's resting place as you zoom in,
 *  - the pill (their now-playing) appears once the avatar is close to full size.
 *
 * Layout comes from the sketch: an avatar high on the round screen, a wide pill beneath it.
 * All fractions are of the screen width (the watch screen is square in pixels).
 */
object ZoomDesign {
    const val Z_MIN = 0.9
    const val Z_MAX = 17.0

    /** Individual avatars appear (below this only the heat glow shows). */
    const val Z_AVATARS = 3.5

    /** The magnet starts pulling the nearest person towards the middle. */
    const val Z_SNAP_START = 6.0


    /** The pill (now-playing) appears from here in. */
    const val Z_PILL = 11.0

    /** Avatars are at full size, and the person is fully snapped to their resting place. */
    const val Z_FULL = 14.0

    // ---- layout, from the sketch (fractions of the screen width) ----
    const val AVATAR = 0.46f
    const val PILL_W = 0.87f
    const val PILL_H = 0.24f
    /**
     * Space between the avatar image and the pill. Slightly negative on purpose: the avatar image has a
     * soft glow ~12 px wide around its ring, so a -6 px gap leaves ~6 px of clear space between the
     * visible ring and the pill: close, but not touching.
     */
    const val GAP = -0.015f

    /**
     * Where the avatar's centre rests, measured from the top of the screen. The person's real
     * location (the heat glow's centre) snaps to the middle of the screen; the avatar is drawn above
     * it and the pill below it, so the glow is centred between them and the pair fits the screen.
     */
    const val REST_Y = 0.33f

    /** Avatar size at the moment avatars first appear, as a fraction of their full size. */
    private const val MIN_FRACTION = 0.30

    /** Smooth 0..1 ease, so growth and snapping start and end gently. */
    fun smooth(t: Double): Double {
        val x = t.coerceIn(0.0, 1.0)
        return x * x * (3 - 2 * x)
    }

    /** Icon size at [zoom] as a fraction of its full (drawn) size. */
    fun iconFraction(zoom: Double): Double =
        MIN_FRACTION + (1 - MIN_FRACTION) * smooth((zoom - Z_AVATARS) / (Z_FULL - Z_AVATARS))

    /** How strongly the nearest person is pulled to the middle at [zoom] (0 = not at all, 1 = fully). */
    fun snapStrength(zoom: Double): Double = smooth((zoom - Z_SNAP_START) / (Z_FULL - Z_SNAP_START))


}
