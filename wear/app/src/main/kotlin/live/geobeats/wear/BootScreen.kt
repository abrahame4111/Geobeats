package live.geobeats.wear

import android.annotation.SuppressLint
import android.view.View
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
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
import androidx.compose.ui.viewinterop.AndroidView
import androidx.webkit.WebViewAssetLoader
import kotlinx.coroutines.delay

private const val ASSET_HOST = "appassets.androidplatform.net"

// Same PixelBlast settings as the phone app's login screen (frontend/src/screens/LoginScreen.tsx).
private const val PIXEL_BLAST_QUERY =
    "variant=circle&pixelSize=4&color=%23B026FF&patternScale=2.5&patternDensity=1.6&pixelSizeJitter=0.6" +
        "&enableRipples=1&rippleSpeed=0.5&rippleThickness=0.14&rippleIntensityScale=2" +
        "&liquid=1&liquidStrength=0.15&liquidRadius=1.4&liquidWobbleSpeed=5.5&speed=0.55&edgeFade=0"

// Same glitchy ASCII "GeoBeats" as the phone app's login screen, with a smaller glyph size for the watch.
private const val ASCII_TEXT_QUERY =
    "text=GeoBeats&asciiFontSize=5&textFontSize=200&textColor=%23fdf9f3&planeBaseHeight=8&enableWaves=1"

/**
 * Loading screen: the phone app's PixelBlast background with the glitching ASCII "GeoBeats" wordmark in the
 * middle, and nothing else. Both effects are the phone app's own web pages (same code as
 * backend /api/pixelblast.html and /api/asciitext.html), bundled in assets/boot so they also run offline.
 *
 * The only thing on top is one "LINK TO PHONE" button (Spotify sign-in through the paired phone) until the
 * user is signed in. Tapping the screen still continues when no phone can be found. [onSkip] is unused now.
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
        BootWebView("pixelblast.html", PIXEL_BLAST_QUERY, Modifier.fillMaxSize())
        BootWebView("asciitext.html", ASCII_TEXT_QUERY, Modifier.fillMaxWidth(0.9f).height(96.dp))

        // The only button: signs in through the paired phone (Spotify); shown until signed in.
        AnimatedVisibility(
            buttonsAllowed && !signedIn,
            modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 22.dp),
            enter = fadeIn(tween(250)) + slideInVertically(tween(250)) { it / 2 },
        ) { NeonButton(signInMessage ?: "LINK TO PHONE", primary = true, onClick = onSignIn) }
    }
}

/** A transparent, non-interactive WebView showing one of the bundled effect pages. */
@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun BootWebView(page: String, query: String, modifier: Modifier) {
    AndroidView(
        modifier = modifier,
        factory = { ctx ->
            // Serves assets/ over https://appassets.androidplatform.net/ so the pages can use ES modules.
            val assets = WebViewAssetLoader.Builder()
                .setDomain(ASSET_HOST)
                .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(ctx))
                .build()
            WebView(ctx).apply {
                setBackgroundColor(android.graphics.Color.TRANSPARENT)
                isVerticalScrollBarEnabled = false
                isHorizontalScrollBarEnabled = false
                overScrollMode = View.OVER_SCROLL_NEVER
                isClickable = false
                isFocusable = false
                settings.javaScriptEnabled = true
                settings.allowFileAccess = false
                settings.allowContentAccess = false
                webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                        assets.shouldInterceptRequest(request.url)
                }
                loadUrl("https://$ASSET_HOST/assets/boot/$page?$query")
            }
        },
        onRelease = { it.destroy() },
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
