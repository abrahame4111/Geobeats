import { NativeModules, Platform } from "react-native";

export type PageParams = Record<string, string | number | boolean | undefined>;

const iosBootPageBaseUrl: string | undefined = NativeModules.GeoBeatsBootAssets?.bootPageBaseUrl;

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
  // Android exposes these files at file:///android_asset. On iOS they are copied
  // into the installed app bundle and resolved by a tiny native module; hardcoding
  // Android's path makes WKWebView reject the resource as outside its sandbox.
  const baseUrl = Platform.OS === "ios" ? iosBootPageBaseUrl : "file:///android_asset/boot";
  return `${baseUrl || "about:blank"}/${page}${qs ? `?${qs}` : ""}`;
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
