import { ReactNode, useEffect, useState } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "react-native-vector-icons/Ionicons";
import { StoredAuth, loadAuth, RadioStation } from "../api";

export const PURPLE = "#B026FF";
export const BG = "#05050A";
export const CARD = "rgba(255,255,255,0.05)";
export const BORDER = "rgba(255,255,255,0.1)";

export function useAuth(): StoredAuth | null {
  const [auth, setAuth] = useState<StoredAuth | null>(null);
  useEffect(() => {
    loadAuth().then(setAuth);
  }, []);
  return auth;
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  const ss = String(sec).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function ScreenHeader({ title, onBack, right }: { title: string; onBack: () => void; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
      <TouchableOpacity onPress={onBack} hitSlop={12} style={styles.headerBtn} testID="radio-back">
        <Ionicons name="chevron-back" size={22} color="#fff" />
      </TouchableOpacity>
      <Text style={styles.headerTitle} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.headerRight}>{right}</View>
    </View>
  );
}

export function LiveBadge({ small }: { small?: boolean }) {
  return (
    <View style={[styles.liveBadge, small && { paddingHorizontal: 6, paddingVertical: 2 }]}>
      <View style={styles.liveDot} />
      <Text style={[styles.liveText, small && { fontSize: 9 }]}>LIVE</Text>
    </View>
  );
}

export function StationArt({ station, size }: { station: Pick<RadioStation, "color" | "name" | "now_playing">; size: number }) {
  const cover = station.now_playing?.album_cover;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.18,
        backgroundColor: station.color + "55",
        borderWidth: 1,
        borderColor: station.color,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {cover ? (
        <Image source={{ uri: cover }} style={{ width: size, height: size }} />
      ) : (
        <Ionicons name="radio" size={size * 0.45} color={station.color} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 10,
    backgroundColor: BG,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  headerBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, color: "#fff", fontSize: 17, fontWeight: "800", textAlign: "center" },
  headerRight: { minWidth: 36, alignItems: "flex-end" },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#E5173F",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#fff" },
  liveText: { color: "#fff", fontSize: 11, fontWeight: "900", letterSpacing: 1 },
});
