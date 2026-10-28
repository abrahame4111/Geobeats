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
    <View style={styles.root}>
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
      <SafeAreaView style={styles.container}>
        <View style={styles.center} testID="login-hero">
          <ASCIIText
            text="GeoBeats"
            asciiFontSize={8}
            textFontSize={200}
            textColor="#fdf9f3"
            planeBaseHeight={8}
            enableWaves
            style={styles.brandAscii}
          />
          <TouchableOpacity
            style={[styles.button, busy && styles.buttonBusy]}
            onPress={handleLogin}
            disabled={busy}
            activeOpacity={0.8}
            testID="login-spotify-button"
          >
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Login</Text>}
          </TouchableOpacity>
          {err && (
            <Text style={styles.err} testID="login-error">
              {err}
            </Text>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  loading: { flex: 1, backgroundColor: "#000", alignItems: "center", justifyContent: "center" },
  container: { flex: 1, backgroundColor: "transparent", justifyContent: "center", alignItems: "center" },
  center: { width: "100%", alignItems: "center", paddingHorizontal: 28 },
  brandAscii: { width: "100%", height: 140, marginBottom: 20 },
  button: {
    minWidth: 180,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#000",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  buttonBusy: { opacity: 0.7 },
  buttonText: { color: "#fff", fontSize: 17, fontWeight: "700", letterSpacing: 0.5 },
  err: { color: "#FF4500", textAlign: "center", fontSize: 13, marginTop: 14 },
});
