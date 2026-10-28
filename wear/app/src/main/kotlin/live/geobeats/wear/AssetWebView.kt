package live.geobeats.wear

import android.annotation.SuppressLint
import android.view.View
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import androidx.webkit.WebViewAssetLoader

private const val ASSET_HOST = "appassets.androidplatform.net"

/**
 * A transparent WebView showing one of the pages bundled in assets/boot (served over
 * https://appassets.androidplatform.net/ so they can use ES modules and work offline).
 * [interactive] lets it receive touches (the song card tilts under your finger); the boot screen's
 * background effects stay non-interactive.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun AssetWebView(page: String, query: String, modifier: Modifier, interactive: Boolean = false) {
    AndroidView(
        modifier = modifier,
        factory = { ctx ->
            val assets = WebViewAssetLoader.Builder()
                .setDomain(ASSET_HOST)
                .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(ctx))
                .build()
            WebView(ctx).apply {
                setBackgroundColor(android.graphics.Color.TRANSPARENT)
                isVerticalScrollBarEnabled = false
                isHorizontalScrollBarEnabled = false
                overScrollMode = View.OVER_SCROLL_NEVER
                isClickable = interactive
                isFocusable = interactive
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
