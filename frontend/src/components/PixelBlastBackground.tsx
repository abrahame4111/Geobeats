import React from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { bootPageUrl, localPageWebViewProps, PageParams } from "./bootPage";

type Props = {
  variant?: "square" | "circle" | "triangle" | "diamond" | "cross" | "ring";
  pixelSize?: number;
  color?: string;
  accentColor?: string;
  patternScale?: number;
  patternDensity?: number;
  pixelSizeJitter?: number;
  enableRipples?: boolean;
  rippleSpeed?: number;
  rippleThickness?: number;
  rippleIntensityScale?: number;
  autoRipple?: number;
  speed?: number;
  edgeFade?: number;
  noiseAmount?: number;
  softness?: number;
  smoothing?: number;
  glow?: number;
  twinkle?: number;
  drift?: number;
  driftAngle?: number;
  hoverEffect?: "none" | "grow" | "reveal";
  intro?: boolean;
  transparent?: boolean;
};

/**
 * The React Bits "Pixel Blast" background (https://reactbits.dev/backgrounds/pixel-blast), ported to a standalone
 * page bundled with the app (android/app/src/main/assets/boot/pixelblast.html) and shown in a WebView.
 * Props are the component's own props and go to the page as query parameters.
 */
export default function PixelBlastBackground(props: Props) {
  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
      <WebView
        {...localPageWebViewProps}
        source={{ uri: bootPageUrl("pixelblast.html", props as PageParams) }}
        style={styles.webview}
        // @ts-ignore — RN WebView prop
        backgroundColor="transparent"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  webview: { flex: 1, width: "100%", height: "100%", backgroundColor: "transparent" },
});
