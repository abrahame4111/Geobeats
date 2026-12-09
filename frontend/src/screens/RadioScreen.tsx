import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import Ionicons from "react-native-vector-icons/Ionicons";
import { RadioStation, radio } from "../api";
import { BG, BORDER, CARD, LiveBadge, PURPLE, ScreenHeader, StationArt, useAuth } from "../components/radioUi";

export default function RadioScreen() {
  const navigation = useNavigation<any>();
  const auth = useAuth();
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [mine, setMine] = useState<RadioStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!auth) return;
    try {
      const [all, own] = await Promise.all([radio.list(auth), radio.mine(auth)]);
      setStations(all.stations.filter((s) => s.owner_id !== auth.user_id));
      setMine(own.stations);
      setError(null);
    } catch (e: any) {
      setError(String(e?.message || e).slice(0, 140));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [auth]);

  useFocusEffect(
    useCallback(() => {
      load();
      const t = setInterval(load, 15000);
      return () => clearInterval(t);
    }, [load])
  );

  const renderStation = (s: RadioStation, isMine: boolean) => (
    <TouchableOpacity
      key={s.station_id}
      style={styles.row}
      activeOpacity={0.85}
      onPress={() => navigation.navigate(isMine ? "Studio" : "Station", { stationId: s.station_id })}
      testID={`station-${s.station_id}`}
    >
      <StationArt station={s} size={56} />
      <View style={{ flex: 1 }}>
        <View style={styles.rowTop}>
          <Text style={styles.rowName} numberOfLines={1}>
            {s.name}
          </Text>
          {s.live ? <LiveBadge small /> : null}
        </View>
        <Text style={styles.rowSub} numberOfLines={1}>
          {s.live
            ? s.now_playing
              ? `${s.now_playing.name} · ${s.now_playing.artist || ""}`
              : s.live_title
            : `${s.genre} · by ${s.owner_name}`}
        </Text>
        {s.live ? (
          <Text style={styles.rowMeta}>
            <Ionicons name="headset" size={11} /> {s.listeners} listening · {s.genre}
          </Text>
        ) : null}
      </View>
      <Ionicons name={isMine ? "videocam" : "chevron-forward"} size={isMine ? 20 : 18} color={isMine ? PURPLE : "rgba(255,255,255,0.4)"} />
    </TouchableOpacity>
  );

  const live = stations.filter((s) => s.live);
  const offline = stations.filter((s) => !s.live);

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Radio"
        onBack={() => navigation.goBack()}
        right={
          <TouchableOpacity onPress={() => navigation.navigate("CreateStation")} hitSlop={10} testID="create-station-btn">
            <Ionicons name="add-circle" size={28} color={PURPLE} />
          </TouchableOpacity>
        }
      />
      {loading ? (
        <ActivityIndicator color={PURPLE} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={[1]}
          keyExtractor={() => "x"}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={PURPLE} onRefresh={() => { setRefreshing(true); load(); }} />}
          contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
          renderItem={() => (
            <View>
              {error ? <Text style={styles.error}>Couldn't load stations: {error}</Text> : null}

              <Text style={styles.section}>YOUR STATIONS</Text>
              {mine.length === 0 ? (
                <TouchableOpacity style={styles.createCard} onPress={() => navigation.navigate("CreateStation")} activeOpacity={0.85}>
                  <Ionicons name="mic" size={26} color={PURPLE} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.createTitle}>Start your own station</Text>
                    <Text style={styles.rowSub}>Name it, pick a vibe, then go live from your studio.</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.4)" />
                </TouchableOpacity>
              ) : (
                mine.map((s) => renderStation(s, true))
              )}

              <Text style={styles.section}>LIVE NOW</Text>
              {live.length === 0 ? <Text style={styles.empty}>Nobody is live right now. Be the first.</Text> : live.map((s) => renderStation(s, false))}

              {offline.length > 0 ? (
                <>
                  <Text style={styles.section}>STATIONS</Text>
                  {offline.map((s) => renderStation(s, false))}
                </>
              ) : null}
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  section: { color: "rgba(255,255,255,0.5)", fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginTop: 20, marginBottom: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, borderRadius: 16, padding: 10, marginBottom: 10 },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowName: { color: "#fff", fontSize: 15, fontWeight: "800", flexShrink: 1 },
  rowSub: { color: "rgba(255,255,255,0.6)", fontSize: 12, marginTop: 2 },
  rowMeta: { color: "rgba(255,255,255,0.45)", fontSize: 11, marginTop: 3 },
  empty: { color: "rgba(255,255,255,0.4)", fontSize: 13, paddingVertical: 8 },
  error: { color: "#FF8A00", fontSize: 12, marginBottom: 8 },
  createCard: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "rgba(176,38,255,0.5)", backgroundColor: "rgba(176,38,255,0.08)" },
  createTitle: { color: "#fff", fontSize: 15, fontWeight: "800" },
});
