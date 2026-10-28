import React from "react";
import { StyleSheet, View, ViewStyle } from "react-native";
import { WebView } from "react-native-webview";
import { bootPageUrl, localPageWebViewProps } from "./bootPage";

type Props = {
  text?: string;
  asciiFontSize?: number;
  textFontSize?: number;
  textColor?: string;
  planeBaseHeight?: number;
  enableWaves?: boolean;
  style?: ViewStyle;
};

/**
 * Glitchy ASCII text effect (three.js shader) rendered by a page bundled with the app
 * (android/app/src/main/assets/boot/asciitext.html, with three.module.min.js next to it).
 */
export default function ASCIIText({
  text = "GeoBeats",
  asciiFontSize = 8,
  textFontSize = 200,
  textColor = "#fdf9f3",
  planeBaseHeight = 8,
  enableWaves = true,
  style,
}: Props) {
  const url = bootPageUrl("asciitext.html", {
    text,
    asciiFontSize,
    textFontSize,
    textColor,
    planeBaseHeight,
    enableWaves,
  });

  return (
    <View style={[styles.wrap, style]} pointerEvents="none">
      <WebView
        {...localPageWebViewProps}
        source={{ uri: url }}
        style={styles.webview}
        // @ts-ignore — RN WebView prop
        backgroundColor="transparent"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", height: 140, backgroundColor: "transparent" },
  webview: { flex: 1, width: "100%", height: "100%", backgroundColor: "transparent" },
});
