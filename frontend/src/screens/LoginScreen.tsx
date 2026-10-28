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
import LoginEffect from "../components/LoginEffect";

// Same as the watch's loading screen: the glitching ASCII wordmark in the middle (a touch above dead centre) with
// the dots cleared around its characters, and one black LINK button near the bottom. Nothing else.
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
      <LoginEffect text="GeoBeats" />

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
