import React from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { bootPageUrl, localPageWebViewProps } from "./bootPage";

/**
 * The login screen's whole look, in one page bundled with the app (android/app/src/main/assets/boot/login.html):
 * the React Bits "Pixel Blast" dots with a hole cut around every character of the glitching ASCII "GeoBeats"
 * wordmark, same layout as the watch's loading screen.
 */
export default function LoginEffect({ text = "GeoBeats" }: { text?: string }) {
  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
      <WebView
        {...localPageWebViewProps}
        source={{ uri: bootPageUrl("login.html", { text }) }}
        style={styles.webview}
        // @ts-ignore — RN WebView prop
        backgroundColor="#000000"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  webview: { flex: 1, width: "100%", height: "100%", backgroundColor: "#000" },
});
