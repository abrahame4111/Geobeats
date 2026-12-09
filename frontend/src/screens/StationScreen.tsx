import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import Ionicons from "react-native-vector-icons/Ionicons";
import { RadioChatMessage, RadioStation, playOnThisPhone, radio, remotePause } from "../api";
import { BG, BORDER, CARD, LiveBadge, PURPLE, ScreenHeader, StationArt, formatDuration, useAuth } from "../components/radioUi";

/** Listener view of a station: tune in to sync playback with the host, and chat. */
export default function StationScreen() {
  const navigation = useNavigation<any>();
  const { stationId } = useRoute<any>().params as { stationId: string };
  const auth = useAuth();

  const [station, setStation] = useState<RadioStation | null>(null);
  const [tunedIn, setTunedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chat, setChat] = useState<RadioChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [now, setNow] = useState(Date.now());
  const chatSince = useRef(0);
  const playedKey = useRef<string | null>(null);
  const tunedRef = useRef(false);
  tunedRef.current = tunedIn;

  // Poll the station: this is also the listener heartbeat while tuned in.
  const poll = useCallback(async () => {
    if (!auth) return;
    try {
      const s = tunedRef.current ? await radio.tune(auth, stationId) : await radio.get(auth, stationId);
      setStation(s);
      setError(null);
      const np = s.now_playing;
      if (tunedRef.current && s.live && np) {
        const key = `${np.track_uri}@${np.started_at}`;
        if (playedKey.current !== key) {
          playedKey.current = key;
          const serverNow = s.server_time ?? Date.now() / 1000;
          const positionMs = Math.max(0, (serverNow - (np.started_at || serverNow)) * 1000);
          try {
            await playOnThisPhone(auth, np.track_uri, positionMs);
          } catch (e: any) {
            setError(`Couldn't play on this phone: ${String(e?.message || e).slice(0, 100)}`);
          }
        }
      } else if (tunedRef.current && s.live && !np && playedKey.current) {
        playedKey.current = null;
        remotePause().catch(() => {});
      }
      if (tunedRef.current && !s.live) {
        setTunedIn(false);
        playedKey.current = null;
        remotePause().catch(() => {});
      }
    } catch (e: any) {
      setError(String(e?.message || e).slice(0, 140));
    }
  }, [auth, stationId]);

  useEffect(() => {
    poll();
    const t = setInterval(poll, 4000);
    return () => clearInterval(t);
  }, [poll]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Leave cleanly.
  useEffect(
    () => () => {
      if (tunedRef.current && auth) {
        radio.leave(auth, stationId).catch(() => {});
        remotePause().catch(() => {});
      }
    },
    [auth, stationId]
  );

  const live = !!station?.live;
  useEffect(() => {
    if (!auth || !live) return;
    let stop = false;
    const loop = async () => {
      try {
        const { messages } = await radio.chat(auth, stationId, chatSince.current);
        if (stop || messages.length === 0) return;
        chatSince.current = messages[messages.length - 1].at;
        setChat((c) => [...c, ...messages].slice(-200));
      } catch {}
    };
    loop();
    const t = setInterval(loop, 3000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [auth, live, stationId]);

  const toggleTune = async () => {
    if (!auth) return;
    if (tunedIn) {
      setTunedIn(false);
      playedKey.current = null;
      radio.leave(auth, stationId).catch(() => {});
      remotePause().catch(() => {});
    } else {
      setTunedIn(true);
      tunedRef.current = true;
      poll();
    }
  };

  const send = async () => {
    const text = draft.trim();
    if (!auth || !text) return;
    setDraft("");
    try {
      await radio.say(auth, stationId, text);
    } catch {}
  };

  if (!station) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Radio" onBack={() => navigation.goBack()} />
        {error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color={PURPLE} style={{ marginTop: 40 }} />}
      </View>
    );
  }

  const np = station.now_playing;
  const elapsed = station.live_started_at ? Math.max(0, now / 1000 - station.live_started_at) : 0;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScreenHeader title={station.name} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={[styles.hero, { borderColor: station.color }]}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: station.color + "22" }]} />
          <View style={styles.heroTop}>
            {live ? <LiveBadge /> : <Text style={styles.offline}>OFFLINE</Text>}
            {live ? (
              <>
                <View style={styles.stat}>
                  <Ionicons name="headset" size={13} color="#fff" />
                  <Text style={styles.statText}>{station.listeners}</Text>
                </View>
                <Text style={styles.clock}>{formatDuration(elapsed)}</Text>
              </>
            ) : null}
          </View>
          <View style={{ alignItems: "center", paddingBottom: 20, gap: 6 }}>
            <StationArt station={station} size={120} />
            <Text style={styles.title} numberOfLines={2}>{live ? station.live_title : station.name}</Text>
            <Text style={styles.sub}>Hosted by {station.owner_name} · {station.genre}</Text>
          </View>
        </View>

        {station.description ? <Text style={styles.desc}>{station.description}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {live ? (
          <>
            <View style={styles.now}>
              {np?.album_cover ? <Image source={{ uri: np.album_cover }} style={styles.cover} /> : <View style={[styles.cover, styles.coverEmpty]}><Ionicons name="musical-notes" size={20} color="rgba(255,255,255,0.4)" /></View>}
              <View style={{ flex: 1 }}>
                <Text style={styles.nowLabel}>{np ? "NOW PLAYING" : "ON AIR"}</Text>
                <Text style={styles.trackName} numberOfLines={1}>{np ? np.name : "The host is talking"}</Text>
                {np ? <Text style={styles.trackArtist} numberOfLines={1}>{np.artist}</Text> : null}
              </View>
            </View>

            <TouchableOpacity onPress={toggleTune} style={[styles.tune, tunedIn && styles.tuneOn]} activeOpacity={0.85} testID="tune-in">
              <Ionicons name={tunedIn ? "volume-mute" : "headset"} size={20} color="#fff" />
              <Text style={styles.tuneText}>{tunedIn ? "Stop listening" : "Tune in"}</Text>
            </TouchableOpacity>
            <Text style={styles.hint}>Plays through your Spotify, synced to the host.</Text>

            <Text style={styles.section}>LIVE CHAT</Text>
            {chat.length === 0 ? <Text style={styles.empty}>No messages yet.</Text> : null}
            {chat.map((m) => (
              <Text key={m.msg_id} style={styles.chatLine}>
                <Text style={[styles.chatName, m.is_host && { color: PURPLE }]}>{m.display_name}{m.is_host ? " (host)" : ""}  </Text>
                {m.text}
              </Text>
            ))}
            <View style={styles.inputRow}>
              <TextInput value={draft} onChangeText={setDraft} placeholder="Say something" placeholderTextColor="rgba(255,255,255,0.35)" style={styles.input} onSubmitEditing={send} returnKeyType="send" maxLength={300} />
              <TouchableOpacity onPress={send} hitSlop={8}>
                <Ionicons name="send" size={18} color={PURPLE} />
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <Text style={styles.empty}>This station isn't live right now. Check back later.</Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  hero: { borderRadius: 18, borderWidth: 1, overflow: "hidden", backgroundColor: "#0B0B14" },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12 },
  offline: { color: "rgba(255,255,255,0.7)", fontSize: 11, fontWeight: "900", letterSpacing: 1 },
  stat: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(0,0,0,0.5)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statText: { color: "#fff", fontSize: 12, fontWeight: "800" },
  clock: { color: "#fff", fontSize: 12, fontWeight: "800", marginLeft: "auto" },
  title: { color: "#fff", fontSize: 20, fontWeight: "900", marginTop: 6, textAlign: "center", paddingHorizontal: 16 },
  sub: { color: "rgba(255,255,255,0.6)", fontSize: 12 },
  desc: { color: "rgba(255,255,255,0.7)", fontSize: 13, marginTop: 14, lineHeight: 18 },
  error: { color: "#FF8A00", fontSize: 12, marginTop: 12 },
  now: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, borderRadius: 16, padding: 12, marginTop: 16 },
  cover: { width: 52, height: 52, borderRadius: 8 },
  coverEmpty: { backgroundColor: CARD, alignItems: "center", justifyContent: "center" },
  nowLabel: { color: PURPLE, fontSize: 10, fontWeight: "900", letterSpacing: 1.5 },
  trackName: { color: "#fff", fontSize: 15, fontWeight: "700" },
  trackArtist: { color: "rgba(255,255,255,0.55)", fontSize: 12 },
  tune: { marginTop: 16, backgroundColor: PURPLE, borderRadius: 14, paddingVertical: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  tuneOn: { backgroundColor: "rgba(255,255,255,0.15)" },
  tuneText: { color: "#fff", fontSize: 16, fontWeight: "900" },
  hint: { color: "rgba(255,255,255,0.4)", fontSize: 12, textAlign: "center", marginTop: 8 },
  section: { color: "rgba(255,255,255,0.5)", fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginTop: 24, marginBottom: 10 },
  empty: { color: "rgba(255,255,255,0.4)", fontSize: 13, paddingVertical: 12 },
  chatLine: { color: "rgba(255,255,255,0.85)", fontSize: 13, paddingVertical: 4 },
  chatName: { color: "rgba(255,255,255,0.55)", fontWeight: "800" },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, borderRadius: 12, paddingHorizontal: 12, marginTop: 10 },
  input: { flex: 1, color: "#fff", fontSize: 14, paddingVertical: 10 },
});
