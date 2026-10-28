import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Linking,
  TouchableOpacity,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "../router";
import { getLoginUrl, loadAuth } from "../api";
import PixelBlastBackground from "../components/PixelBlastBackground";
import ASCIIText from "../components/ASCIIText";

// Same layout as the watch's loading screen: the wordmark in the middle (a touch above dead centre) with a blank
// band behind it, and one black LINK button near the bottom. Nothing else.
const WORDMARK_H = 130;
const WORDMARK_UP = 12;

export default function Login() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const a = await loadAuth();
      if (a?.access_token && a.expires_at > Date.now()) {
        router.replace("/map");
      } else {
        setLoading(false);
      }
    })();
  }, []);

  const handleLogin = async () => {
    setBusy(true);
    setErr(null);
    try {
      // Sign in in the system browser. The backend redirects back to geobeats://auth-success?...,
      // which App.tsx routes to the AuthSuccess screen.
      const url = await getLoginUrl({ mobile_redirect: "geobeats://auth-success" });
      await Linking.openURL(url);
    } catch (e: any) {
      setErr(e?.message || "Login failed");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loading}>
        <ActivityIndicator color="#B026FF" />
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root} testID="login-hero">
      <PixelBlastBackground
        variant="circle"
        pixelSize={4}
        color="#B026FF"
        accentColor="#FF00AA"
        patternScale={2.5}
        patternDensity={1.3}
        pixelSizeJitter={0.5}
        enableRipples
        autoRipple={3}
        rippleSpeed={0.4}
        rippleThickness={0.12}
        rippleIntensityScale={1.5}
        speed={0.5}
        edgeFade={0.1}
        glow={0.4}
        twinkle={0.25}
        hoverEffect="none"
      />

      {/* The space behind the wordmark is blank: no pixels there. */}
      <View style={styles.wordmark} pointerEvents="none">
        <View style={styles.band} />
        <ASCIIText
          text="GeoBeats"
          asciiFontSize={8}
          textFontSize={200}
          textColor="#fdf9f3"
          planeBaseHeight={8}
          enableWaves
          style={styles.ascii}
        />
      </View>

      <View style={styles.buttonWrap} pointerEvents="box-none">
        <TouchableOpacity
          style={[styles.button, busy && styles.buttonBusy]}
          onPress={handleLogin}
          disabled={busy}
          activeOpacity={0.8}
          testID="login-spotify-button"
        >
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>LINK</Text>}
        </TouchableOpacity>
        {err && (
          <Text style={styles.err} testID="login-error">
            {err}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  loading: { flex: 1, backgroundColor: "#000", alignItems: "center", justifyContent: "center" },
  // Vertically centred (a little above), full width.
  wordmark: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "50%",
    height: WORDMARK_H,
    marginTop: -WORDMARK_H / 2 - WORDMARK_UP,
  },
  band: { ...StyleSheet.absoluteFillObject, backgroundColor: "#000" },
  ascii: { width: "100%", height: WORDMARK_H },
  buttonWrap: { position: "absolute", left: 0, right: 0, bottom: "14%", alignItems: "center" },
  button: {
    minWidth: 150,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#000",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  buttonBusy: { opacity: 0.7 },
  buttonText: { color: "#fff", fontSize: 17, fontWeight: "700", letterSpacing: 1 },
  err: { color: "#FF4500", textAlign: "center", fontSize: 13, marginTop: 14 },
});
