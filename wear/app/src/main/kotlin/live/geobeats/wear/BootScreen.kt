package live.geobeats.wear

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.Canvas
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
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

/**
 * Cyberpunk boot sequence shown over the spinning globe. Everything is centred and reveals one
 * piece after another: HUD frame + scanline -> glitching wordmark -> typed status lines ->
 * progress bar -> buttons (only when the user has to act).
 */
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
    // stage: 1 frame, 2 wordmark, 3 line 1, 4 line 2, 5 progress bar, 6 buttons allowed
    var stage by remember { mutableIntStateOf(0) }
    LaunchedEffect(Unit) {
        val steps = longArrayOf(150, 600, 650, 550, 550, 900)
        for (ms in steps) { delay(ms); stage++ }
    }

    val infinite = rememberInfiniteTransition(label = "boot")
    val sweep by infinite.animateFloat(0f, 1f, infiniteRepeatable(tween(2200, easing = LinearEasing)), label = "sweep")
    val glitch by infinite.animateFloat(0f, 1f, infiniteRepeatable(tween(1700, easing = LinearEasing)), label = "glitch")
    val blink by infinite.animateFloat(0.35f, 1f, infiniteRepeatable(tween(650), RepeatMode.Reverse), label = "blink")

    val frameAlpha by animateFloatAsState(if (stage >= 1) 1f else 0f, tween(500), label = "frame")

    Box(
        Modifier
            .fillMaxSize()
            .background(Color(0xCC05050A))
            // Tapping anywhere only matters when the phone can't be reached.
            .clickable(enabled = phoneMissing && !linked, onClick = onContinueAnyway),
        contentAlignment = Alignment.Center,
    ) {
        // HUD frame, scanlines and the moving scan beam
        Canvas(Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val cyan = Neon.Cyan.copy(alpha = 0.75f * frameAlpha)
            val arm = w * 0.09f
            val l = w * 0.17f
            val r = w * 0.83f
            val t = h * 0.17f
            val b = h * 0.83f
            val stroke = Stroke(width = 2.5f)
            fun corner(x: Float, y: Float, dx: Float, dy: Float) {
                drawLine(cyan, Offset(x, y), Offset(x + dx * arm, y), strokeWidth = stroke.width)
                drawLine(cyan, Offset(x, y), Offset(x, y + dy * arm), strokeWidth = stroke.width)
            }
            corner(l, t, 1f, 1f); corner(r, t, -1f, 1f); corner(l, b, 1f, -1f); corner(r, b, -1f, -1f)

            var y = 0f
            while (y < h) {
                drawLine(Color.White.copy(alpha = 0.035f * frameAlpha), Offset(0f, y), Offset(w, y), strokeWidth = 1f)
                y += 6f
            }
            val beamY = h * sweep
            drawRect(
                Brush.verticalGradient(
                    listOf(Color.Transparent, Neon.Cyan.copy(alpha = 0.22f * frameAlpha), Color.Transparent),
                    startY = beamY - 26f, endY = beamY + 26f,
                ),
                topLeft = Offset(0f, beamY - 26f),
                size = androidx.compose.ui.geometry.Size(w, 52f),
            )
        }

        Column(
            Modifier.fillMaxWidth().padding(horizontal = 40.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            // Wordmark with an RGB-split glitch every ~1.7 s
            AnimatedVisibility(stage >= 2, enter = fadeIn(tween(250)) + slideInVertically(tween(250)) { -it / 2 }) {
                val glitching = glitch in 0.88f..0.95f
                val split = if (glitching) 4.dp else 1.dp
                Box(contentAlignment = Alignment.Center) {
                    BasicText(
                        "GeoBeats",
                        style = TextStyle(color = Neon.Magenta.copy(alpha = 0.7f), fontSize = 22.sp, fontWeight = FontWeight.Bold),
                        modifier = Modifier.offset(x = -split),
                    )
                    BasicText(
                        "GeoBeats",
                        style = TextStyle(color = Neon.Cyan.copy(alpha = 0.7f), fontSize = 22.sp, fontWeight = FontWeight.Bold),
                        modifier = Modifier.offset(x = split),
                    )
                    BasicText(
                        "GeoBeats",
                        style = TextStyle(brush = Neon.Wordmark, fontSize = 22.sp, fontWeight = FontWeight.Bold),
                        modifier = Modifier.offset(x = if (glitching) 2.dp else 0.dp),
                    )
                }
            }

            Column(Modifier.padding(top = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                if (stage >= 3) Typed("> BOOT SEQUENCE", Neon.Cyan)
                if (stage >= 4) {
                    Typed(
                        when {
                            linked -> "> PHONE LINK ACTIVE"
                            phoneMissing -> "> NO PHONE LINK"
                            else -> "> LINKING PHONE…"
                        },
                        if (phoneMissing && !linked) Neon.Pink else Neon.Purple,
                        alpha = if (linked) 1f else blink,
                    )
                }
            }

            AnimatedVisibility(stage >= 5, enter = fadeIn(tween(200))) {
                val bar = remember { Animatable(0f) }
                LaunchedEffect(linked) {
                    // Crawls to 85% while waiting for the phone, then snaps to full.
                    bar.animateTo(if (linked) 1f else 0.85f, tween(if (linked) 350 else 4000, easing = LinearEasing))
                }
                Box(
                    Modifier
                        .padding(top = 8.dp)
                        .width(84.dp)
                        .height(4.dp)
                        .clip(RoundedCornerShape(50))
                        .background(Color.White.copy(alpha = 0.12f)),
                ) {
                    Box(
                        Modifier
                            .fillMaxHeight()
                            .fillMaxWidth(bar.value.coerceIn(0.001f, 1f))
                            .background(Neon.Wordmark),
                    )
                }
            }

            // Buttons, one after another, only when the user has something to decide.
            Column(
                Modifier.padding(top = 10.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(5.dp),
            ) {
                AnimatedVisibility(
                    stage >= 6 && phoneMissing && !linked,
                    enter = fadeIn(tween(250)) + slideInVertically(tween(250)) { it / 2 },
                ) { NeonButton("CONTINUE ANYWAY", primary = true, onClick = onContinueAnyway) }

                AnimatedVisibility(
                    stage >= 6 && linked && !signedIn,
                    enter = fadeIn(tween(250)) + slideInVertically(tween(250)) { it / 2 },
                ) { NeonButton(signInMessage ?: "SIGN IN WITH SPOTIFY", primary = true, onClick = onSignIn) }

                AnimatedVisibility(
                    stage >= 6 && linked && !signedIn,
                    enter = fadeIn(tween(250, delayMillis = 250)),
                ) { NeonButton("SKIP", primary = false, onClick = onSkip) }
            }
        }
    }
}

/** Types [text] out one character at a time, terminal style. */
@Composable
private fun Typed(text: String, color: Color, alpha: Float = 1f) {
    val progress = remember(text) { Animatable(0f) }
    LaunchedEffect(text) { progress.animateTo(1f, tween(text.length * 28, easing = LinearEasing)) }
    val shown = (text.length * progress.value).toInt().coerceIn(0, text.length)
    BasicText(
        text = text.take(shown) + if (progress.value < 1f) "▌" else "",
        style = TextStyle(
            color = color.copy(alpha = alpha),
            fontSize = 10.sp,
            fontFamily = FontFamily.Monospace,
            fontWeight = FontWeight.Medium,
            textAlign = TextAlign.Center,
        ),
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

