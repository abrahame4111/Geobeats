import React, { useEffect, useImperativeHandle, useMemo, useRef, useState, forwardRef } from "react";
import { Platform, StyleSheet, View, Text, ActivityIndicator } from "react-native";
import { WebView, WebViewMessageEvent } from "react-native-webview";

export type MapMarker = {
  user_id: string;
  display_name: string;
  profile_image?: string;
  lat?: number;
  lng?: number;
  current_track?: any;
  is_playing?: boolean;
  host_session?: boolean;
  isSelf?: boolean;
  /** Offline friend: rendered as a dimmed grey bubble at their last-known spot. */
  offline?: boolean;
  /** e.g. "5 min ago" — shown in the song card for offline friends. */
  last_seen_label?: string;
};

export type SoundMapHandle = {
  centerOn: (lat: number, lng: number, zoom?: number) => void;
};

type Props = {
  apiKey: string;
  markers: MapMarker[];
  myLocation?: { lat: number; lng: number } | null;
  onMarkerPress?: (userId: string) => void;
  /** Fired when a Life360-style shared bubble (2+ people) is tapped. */
  onClusterPress?: (userIds: string[]) => void;
  /** Mapbox base style: "geobeats" (NFS neon overrides) or "satellite" (photo terrain). */
  mapStyle?: "geobeats" | "satellite";
};

function SoundMapViewInner({ apiKey, markers, myLocation, onMarkerPress, onClusterPress, mapStyle = "geobeats" }: Props, ref: React.Ref<SoundMapHandle>) {
  const mapUrl = useMemo(() => {
    const base = (process.env.BACKEND_URL as string) || "";
    const mbxToken = (process.env.MAPBOX_TOKEN as string) || "";
    // Cache-buster + style key in the URL so when the user toggles theme the
    // WebView remounts to a fresh /api/mapbox.html with the new base style.
    const cacheBust = `&_v=${Date.now()}`;
    if (mbxToken) {
      return `${base}/api/mapbox.html?token=${encodeURIComponent(mbxToken)}&style=${encodeURIComponent(mapStyle)}${cacheBust}`;
    }
    return `${base}/api/map.html?key=${encodeURIComponent(apiKey)}${cacheBust}`;
  }, [apiKey, mapStyle]);
  const iframeRef = useRef<any>(null);
  const webViewRef = useRef<WebView>(null);
  const readyRef = useRef(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const postToMap = (msg: any) => {
    const json = JSON.stringify(msg);
    if (Platform.OS === "web") {
      const el = iframeRef.current;
      if (el && el.contentWindow) el.contentWindow.postMessage(json, "*");
    } else {
      webViewRef.current?.postMessage(json);
      webViewRef.current?.injectJavaScript(`window.__handle && window.__handle(${json}); true;`);
    }
  };

  useImperativeHandle(ref, () => ({
    centerOn: (lat: number, lng: number, zoom?: number) => {
      postToMap({ type: "center", lat, lng, zoom: zoom ?? 15 });
    },
  }));

  useEffect(() => {
    if (!readyRef.current) return;
    postToMap({ type: "set_markers", markers });
  }, [markers]);

  useEffect(() => {
    if (!readyRef.current) return;
    if (myLocation) postToMap({ type: "center", lat: myLocation.lat, lng: myLocation.lng });
  }, [myLocation?.lat, myLocation?.lng]);

  const handleMessage = (dataRaw: string) => {
    try {
      const d = JSON.parse(dataRaw);
      if (d.type === "map:ready") {
        readyRef.current = true;
        setMapError(null);
        postToMap({ type: "set_markers", markers });
        if (myLocation) postToMap({ type: "center", ...myLocation });
      } else if (d.type === "marker:click" && onMarkerPress) {
        onMarkerPress(d.user_id);
      } else if (d.type === "cluster:click" && onClusterPress) {
        onClusterPress(Array.isArray(d.user_ids) ? d.user_ids : []);
      } else if (d.type === "map:auth_failure") {
        setMapError("Google Maps key restrictions are blocking this domain. Open the Google Cloud Console → Credentials → your API key, and either remove HTTP referrer restrictions or add the deployment hostname (e.g. https://*.your-domain.com/*) and exp://* as allowed referrers.");
      } else if (d.type === "map:timeout") {
        setMapError("Google Maps script did not load in 10s. Most likely your API key has restrictions blocking this WebView. In Google Cloud Console set Application restrictions to 'None' for testing, and make sure the Maps JavaScript API is enabled.");
      } else if (d.type === "map:script_error") {
        setMapError("Map script error: " + (d.message || "unknown"));
      } else if (d.type === "map:html_loaded") {
        // helpful trace; do nothing
        console.log("[map] html loaded inside webview");
      }
    } catch (_) {}
  };

  if (Platform.OS === "web") {
    useEffect(() => {
      const onMsg = (e: MessageEvent) => {
        if (typeof e.data === "string") handleMessage(e.data);
      };
      window.addEventListener("message", onMsg);
      return () => window.removeEventListener("message", onMsg);
    }, []);
    return (
      <View style={styles.container}>
        {React.createElement("iframe", {
          ref: iframeRef,
          src: mapUrl,
          style: {
            border: "none",
            width: "100%",
            height: "100%",
            display: "block",
          },
          title: "soundmap",
          "data-testid": "soundmap-iframe",
        })}
        {mapError && <ErrorOverlay message={mapError} />}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.fallback} pointerEvents="none">
        <ActivityIndicator color="#B026FF" />
        <Text style={styles.fallbackText}>Loading map…</Text>
      </View>
      <WebView
        ref={webViewRef}
        originWhitelist={["*"]}
        source={{ uri: mapUrl }}
        onMessage={(e: WebViewMessageEvent) => handleMessage(e.nativeEvent.data)}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="always"
        allowsInlineMediaPlayback
        setSupportMultipleWindows={false}
        style={styles.webview}
        containerStyle={styles.webviewContainer}
        testID="soundmap-webview"
        onError={(e) => setMapError("WebView error: " + (e?.nativeEvent?.description || "unknown"))}
        onHttpError={(e) => setMapError("Network error: HTTP " + (e?.nativeEvent?.statusCode || "?"))}
      />
      {mapError && <ErrorOverlay message={mapError} />}
    </View>
  );
}

const SoundMapView = forwardRef<SoundMapHandle, Props>(SoundMapViewInner);
export default SoundMapView;

function ErrorOverlay({ message }: { message: string }) {
  return (
    <View style={styles.errorOverlay} pointerEvents="box-none">
      <View style={styles.errorBox}>
        <Text style={styles.errorTitle}>Map can&apos;t load</Text>
        <Text style={styles.errorBody}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#05050A" },
  webview: { flex: 1, backgroundColor: "#05050A" },
  webviewContainer: { flex: 1, backgroundColor: "#05050A" },
  fallback: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: "#05050A",
  },
  fallbackText: { color: "rgba(255,255,255,0.5)", fontSize: 13, fontWeight: "600", letterSpacing: 1 },
  errorOverlay: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    backgroundColor: "rgba(5,5,10,0.92)",
  },
  errorBox: {
    backgroundColor: "#12121A",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(255,69,0,0.4)",
    maxWidth: 360,
    gap: 8,
  },
  errorTitle: { color: "#FF4500", fontWeight: "900", fontSize: 14, letterSpacing: 1 },
  errorBody: { color: "rgba(255,255,255,0.75)", fontSize: 13, lineHeight: 19 },
});
