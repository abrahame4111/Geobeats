package live.geobeats.wear

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.BiasAlignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

/**
 * Loading screen: a Pixel Blast style dot background with the glitching ASCII "GeoBeats" wordmark in the
 * middle, and nothing else. Both are drawn natively (PixelBlast.kt, AsciiGlitchText.kt): the watch has no WebView.
 *
 * The only thing on top is one black "LINK" button (Spotify sign-in through the paired phone) until the
 * user is signed in. Tapping the screen still continues when no phone can be found. [onSkip] is unused now.
 */
/** Height of the wordmark box as a fraction of the screen (the glyph grid assumes this shape). */
private const val WORDMARK_H = 0.573f

/** Nudges the wordmark up from dead centre (-1 = top of the free space, 0 = centred); -0.075 is about 6 px on the watch. */
private const val WORDMARK_BIAS = -0.075f

@Composable
fun BootOverlay(
    linked: Boolean,
    phoneMissing: Boolean,
    signedIn: Boolean,
    signInMessage: String?,
    onContinueAnyway: () -> Unit,
    onSignIn: () -> Unit,
    onSkip: () -> Unit,
) {
    // Give the effects a moment before any button shows up.
    var buttonsAllowed by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { delay(2_500); buttonsAllowed = true }

    Box(
        Modifier
            .fillMaxSize()
            .background(Neon.Void)
            // Tapping anywhere only matters when the phone can't be reached.
            .clickable(enabled = phoneMissing && !linked, onClick = onContinueAnyway),
        contentAlignment = Alignment.Center,
    ) {
        // The wordmark is centred on the screen; its box is the same fractions in the dot field's hole.
        val mask = remember { TextMask(asciiGrid("GeoBeats"), left = 0.05f, top = (1f - WORDMARK_H) / 2f * (1f + WORDMARK_BIAS), width = 0.9f, height = WORDMARK_H) }
        PixelBlastBackground(Modifier.fillMaxSize(), textMask = mask)
        AsciiGlitchText("GeoBeats", Modifier.align(BiasAlignment(0f, WORDMARK_BIAS)).fillMaxWidth(0.9f).fillMaxHeight(WORDMARK_H))

        // The only button: signs in through the paired phone (Spotify); shown until signed in.
        AnimatedVisibility(
            buttonsAllowed && !signedIn,
            modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 22.dp),
            enter = fadeIn(tween(250)) + slideInVertically(tween(250)) { it / 2 },
        ) { BlackButton(signInMessage ?: "LINK", onClick = onSignIn) }
    }
}

/** Black pill with white text: the only button on the loading screen. */
@Composable
private fun BlackButton(text: String, onClick: () -> Unit) {
    BasicText(
        text = text,
        style = TextStyle(
            color = Color.White,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            textAlign = TextAlign.Center,
        ),
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(Color.Black)
            .border(1.dp, SolidColor(Color.White.copy(alpha = 0.35f)), RoundedCornerShape(50))
            .clickable(onClick = onClick)
            .padding(horizontal = 26.dp, vertical = 8.dp),
    )
}
@Composable
private fun NeonButton(text: String, primary: Boolean, onClick: () -> Unit) {
    val line = if (primary) Neon.Purple else Neon.Cyan.copy(alpha = 0.5f)
    BasicText(
        text = text,
        style = TextStyle(
            color = if (primary) Color.White else Neon.Cyan,
            fontSize = if (primary) 11.sp else 9.sp,
            fontWeight = FontWeight.SemiBold,
            fontFamily = FontFamily.Monospace,
            textAlign = TextAlign.Center,
        ),
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(if (primary) Neon.Purple.copy(alpha = 0.35f) else Color.Transparent)
            .border(1.dp, SolidColor(line), RoundedCornerShape(50))
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = if (primary) 7.dp else 4.dp),
    )
}
