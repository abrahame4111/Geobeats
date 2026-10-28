export type PageParams = Record<string, string | number | boolean | undefined>;

/**
 * URL of one of the effect pages bundled in the app (android/app/src/main/assets/boot), so they run offline.
 * Booleans become 1/0; undefined values are left out.
 */
export function bootPageUrl(
  page: "pixelblast.html" | "asciitext.html" | "reflectivecard.html" | "login.html",
  params: PageParams
): string {
  const qs = Object.entries(params)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(typeof v === "boolean" ? (v ? "1" : "0") : String(v))}`)
    .join("&");
  return `file:///android_asset/boot/${page}${qs ? `?${qs}` : ""}`;
}

/** WebView props that let the bundled pages load their ES-module scripts from file://. */
export const localPageWebViewProps = {
  originWhitelist: ["*"],
  javaScriptEnabled: true,
  domStorageEnabled: true,
  allowFileAccess: true,
  allowFileAccessFromFileURLs: true,
  allowUniversalAccessFromFileURLs: true,
  mixedContentMode: "always" as const,
  scrollEnabled: false,
  bounces: false,
  overScrollMode: "never" as const,
  androidLayerType: "hardware" as const,
};
