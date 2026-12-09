import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import Ionicons from "react-native-vector-icons/Ionicons";
import { RadioChatMessage, RadioStation, RadioTrack, playOnThisPhone, radio, remotePause, searchTracks, toRadioTrack } from "../api";
import { BG, BORDER, CARD, LiveBadge, PURPLE, ScreenHeader, StationArt, formatDuration, useAuth } from "../components/radioUi";

type Tab = "queue" | "chat";

/**
 * The host's live studio (YouTube-Live style): a stream preview, a setup checklist before going live,
 * then a control room with now-playing, a song queue and live chat.
 */
export default function StudioScreen() {
  const navigation = useNavigation<any>();
  const { stationId } = useRoute<any>().params as { stationId: string };
  const auth = useAuth();

  const [station, setStation] = useState<RadioStation | null>(null);
  const [title, setTitle] = useState("");
  const [queue, setQueue] = useState<RadioTrack[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("queue");
  const [now, setNow] = useState(Date.now());

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const searchReq = useRef(0);

  const [chat, setChat] = useState<RadioChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const chatSince = useRef(0);

  const live = !!station?.live;
  const nowPlaying = station?.now_playing || null;

  // ---- load + keep station state fresh (listener count, etc.) ----
  const refresh = useCallback(async () => {
    if (!auth) return;
    try {
      const s = await radio.get(auth, stationId);
      setStation(s);
      setError(null);
      setQueue((q) => (q.length === 0 && s.queue?.length ? s.queue : q));
    } catch (e: any) {
      setError(String(e?.message || e).slice(0, 140));
    }
  }, [auth, stationId]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  // Stream clock.
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [live]);

  // ---- chat polling while live ----
  useEffect(() => {
    if (!auth || !live) return;
    let stop = false;
    const poll = async () => {
      try {
        const { messages } = await radio.chat(auth, stationId, chatSince.current);
        if (stop || messages.length === 0) return;
        chatSince.current = messages[messages.length - 1].at;
        setChat((c) => [...c, ...messages].slice(-200));
      } catch {}
    };
    poll();
    const t = setInterval(poll, 3000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [auth, live, stationId]);

  // ---- queue persistence ----
  const saveQueue = useCallback(
    (next: RadioTrack[]) => {
      setQueue(next);
      if (auth) radio.setQueue(auth, stationId, next).catch(() => {});
    },
    [auth, stationId]
  );

  // ---- playback ----
  const playTrack = useCallback(
    async (track: RadioTrack | null) => {
      if (!auth) return;
      try {
        if (track) {
          await playOnThisPhone(auth, track.track_uri, 0);
        } else {
          await remotePause().catch(() => {});
        }
        const res = await radio.setNowPlaying(auth, stationId, track);
        setStation((s) => (s ? { ...s, now_playing: res.now_playing } : s));
      } catch (e: any) {
        setError(`Playback failed: ${String(e?.message || e).slice(0, 120)}`);
      }
    },
    [auth, stationId]
  );

  const playNext = useCallback(() => {
    if (queue.length === 0) {
      playTrack(null);
      return;
    }
    const [next, ...rest] = queue;
    saveQueue(rest);
    playTrack(next);
  }, [queue, saveQueue, playTrack]);

  // Auto-advance when the current track runs out.
  const playNextRef = useRef(playNext);
  playNextRef.current = playNext;
  const startedAt = nowPlaying?.started_at;
  const duration = nowPlaying?.duration_ms;
  useEffect(() => {
    if (!live || !startedAt || !duration) return;
    const remaining = startedAt * 1000 + duration - Date.now();
    const t = setTimeout(() => playNextRef.current(), Math.max(1000, remaining));
    return () => clearTimeout(t);
  }, [live, startedAt, duration]);

  // ---- go live / end ----
  const goLive = async () => {
    if (!auth || !title.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      chatSince.current = 0;
      setChat([]);
      const s = await radio.goLive(auth, stationId, title.trim());
      setStation(s);
      if (queue.length > 0) {
        const [first, ...rest] = queue;
        saveQueue(rest);
        await playTrack(first);
      } else {
        setTab("queue");
      }
    } catch (e: any) {
      setError(`Couldn't go live: ${String(e?.message || e).slice(0, 120)}`);
    } finally {
      setBusy(false);
    }
  };

  const endStream = () => {
    Alert.alert("End live stream?", "Listeners will be disconnected.", [
      { text: "Keep streaming", style: "cancel" },
      {
        text: "End stream",
        style: "destructive",
        onPress: async () => {
          if (!auth) return;
          setBusy(true);
          try {
            await remotePause().catch(() => {});
            const r = await radio.end(auth, stationId);
            await refresh();
            Alert.alert("Stream ended", `You were live for ${formatDuration(r.duration_s)} with ${r.listeners_at_end} listening at the end.`);
          } catch (e: any) {
            setError(`Couldn't end the stream: ${String(e?.message || e).slice(0, 120)}`);
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const deleteStation = () => {
    Alert.alert("Delete station?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          if (!auth) return;
          try {
            await radio.remove(auth, stationId);
            navigation.goBack();
          } catch (e: any) {
            setError(`Couldn't delete: ${String(e?.message || e).slice(0, 120)}`);
          }
        },
      },
    ]);
  };

  // ---- song search ----
  useEffect(() => {
    const q = query.trim();
    if (!auth || q.length < 2) {
      searchReq.current++; // drop any in-flight search so its result can't reappear
      setResults([]);
      setSearching(false);
      return;
    }
    const req = ++searchReq.current;
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const data: any = await searchTracks(auth, q);
        if (req === searchReq.current) setResults(data?.tracks?.items || []);
      } catch {
        if (req === searchReq.current) setResults([]);
      } finally {
        if (req === searchReq.current) setSearching(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query, auth]);

  const sendChat = async () => {
    const text = draft.trim();
    if (!auth || !text) return;
    setDraft("");
    try {
      await radio.say(auth, stationId, text);
    } catch {}
  };

  // ---- render ----
  if (!station) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Studio" onBack={() => navigation.goBack()} />
        {error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color={PURPLE} style={{ marginTop: 40 }} />}
      </View>
    );
  }

  const elapsed = station.live_started_at ? Math.max(0, now / 1000 - station.live_started_at) : 0;
  const checklist = [
    { ok: !!auth, label: "Spotify connected" },
    { ok: title.trim().length > 0, label: "Stream title set" },
    { ok: queue.length > 0, label: queue.length ? `${queue.length} song${queue.length === 1 ? "" : "s"} queued` : "Add at least one song (recommended)" },
  ];

  const renderSearch = () => (
    <View>
      <View style={styles.searchBox}>
        <Ionicons name="search" size={16} color="rgba(255,255,255,0.5)" />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search songs to add"
          placeholderTextColor="rgba(255,255,255,0.35)"
          style={styles.searchInput}
          testID="studio-search"
        />
        {searching ? <ActivityIndicator size="small" color={PURPLE} /> : null}
      </View>
      {results.slice(0, 6).map((t) => {
        const rt = toRadioTrack(t);
        return (
          <TouchableOpacity
            key={t.id}
            style={styles.trackRow}
            onPress={() => {
              saveQueue([...queue, rt]);
              setQuery("");
              setResults([]);
            }}
            activeOpacity={0.8}
          >
            <TrackArt uri={rt.album_cover} />
            <View style={{ flex: 1 }}>
              <Text style={styles.trackName} numberOfLines={1}>{rt.name}</Text>
              <Text style={styles.trackArtist} numberOfLines={1}>{rt.artist}</Text>
            </View>
            <Ionicons name="add-circle" size={24} color={PURPLE} />
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const renderQueue = () => (
    <View>
      {renderSearch()}
      <Text style={styles.section}>UP NEXT ({queue.length})</Text>
      {queue.length === 0 ? <Text style={styles.empty}>The queue is empty. Search above to add songs.</Text> : null}
      {queue.map((t, i) => (
        <View key={`${t.track_uri}-${i}`} style={styles.trackRow}>
          <Text style={styles.index}>{i + 1}</Text>
          <TrackArt uri={t.album_cover} />
          <View style={{ flex: 1 }}>
            <Text style={styles.trackName} numberOfLines={1}>{t.name}</Text>
            <Text style={styles.trackArtist} numberOfLines={1}>{t.artist}</Text>
          </View>
          {live ? (
            <TouchableOpacity onPress={() => { const rest = queue.filter((_, j) => j !== i); saveQueue(rest); playTrack(t); }} hitSlop={8}>
              <Ionicons name="play-circle" size={24} color="#fff" />
            </TouchableOpacity>
          ) : null}
          {i > 0 ? (
            <TouchableOpacity onPress={() => { const n = [...queue]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; saveQueue(n); }} hitSlop={8}>
              <Ionicons name="arrow-up" size={20} color="rgba(255,255,255,0.6)" />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity onPress={() => saveQueue(queue.filter((_, j) => j !== i))} hitSlop={8}>
            <Ionicons name="close" size={20} color="rgba(255,255,255,0.6)" />
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );

  const renderChat = () => (
    <View>
      {chat.length === 0 ? <Text style={styles.empty}>Chat is quiet. Say hi to your listeners.</Text> : null}
      {chat.map((m) => (
        <Text key={m.msg_id} style={styles.chatLine}>
          <Text style={[styles.chatName, m.is_host && { color: PURPLE }]}>{m.display_name}{m.is_host ? " (host)" : ""}  </Text>
          {m.text}
        </Text>
      ))}
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScreenHeader
        title="Studio"
        onBack={() => navigation.goBack()}
        right={
          !live ? (
            <TouchableOpacity onPress={deleteStation} hitSlop={10}>
              <Ionicons name="trash-outline" size={22} color="rgba(255,255,255,0.6)" />
            </TouchableOpacity>
          ) : null
        }
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {/* Stream preview */}
        <View style={[styles.preview, { borderColor: station.color }]}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: station.color + "22" }]} />
          <View style={styles.previewTop}>
            {live ? <LiveBadge /> : <View style={styles.offBadge}><Text style={styles.offText}>OFFLINE</Text></View>}
            {live ? (
              <View style={styles.stat}>
                <Ionicons name="headset" size={13} color="#fff" />
                <Text style={styles.statText}>{station.listeners}</Text>
              </View>
            ) : null}
            {live ? <Text style={styles.clock}>{formatDuration(elapsed)}</Text> : null}
          </View>
          <View style={styles.previewCenter}>
            <StationArt station={station} size={96} />
            <Text style={styles.stationName} numberOfLines={1}>{station.name}</Text>
            <Text style={styles.stationSub} numberOfLines={1}>{live ? station.live_title : `${station.genre} · ready when you are`}</Text>
          </View>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {!live ? (
          <View>
            <Text style={styles.section}>STREAM SETUP</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Stream title (e.g. Friday night warm-up)"
              placeholderTextColor="rgba(255,255,255,0.35)"
              maxLength={80}
              style={styles.input}
              testID="stream-title"
            />
            <View style={styles.checklist}>
              {checklist.map((c) => (
                <View key={c.label} style={styles.checkRow}>
                  <Ionicons name={c.ok ? "checkmark-circle" : "ellipse-outline"} size={18} color={c.ok ? "#34D399" : "rgba(255,255,255,0.35)"} />
                  <Text style={[styles.checkText, c.ok && { color: "#fff" }]}>{c.label}</Text>
                </View>
              ))}
            </View>
            <TouchableOpacity
              onPress={goLive}
              disabled={!title.trim() || busy}
              style={[styles.goLive, (!title.trim() || busy) && { opacity: 0.4 }]}
              activeOpacity={0.85}
              testID="go-live"
            >
              {busy ? <ActivityIndicator color="#fff" /> : (
                <>
                  <Ionicons name="radio" size={20} color="#fff" />
                  <Text style={styles.goLiveText}>Go live</Text>
                </>
              )}
            </TouchableOpacity>
            <Text style={styles.hint}>Listeners hear the songs through their own Spotify, synced to your station.</Text>
            <Text style={styles.section}>QUEUE</Text>
            {renderQueue()}
          </View>
        ) : (
          <View>
            {/* Now playing + controls */}
            <View style={styles.nowCard}>
              {nowPlaying ? (
                <>
                  <TrackArt uri={nowPlaying.album_cover} size={52} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nowLabel}>NOW PLAYING</Text>
                    <Text style={styles.trackName} numberOfLines={1}>{nowPlaying.name}</Text>
                    <Text style={styles.trackArtist} numberOfLines={1}>{nowPlaying.artist}</Text>
                  </View>
                </>
              ) : (
                <View style={{ flex: 1 }}>
                  <Text style={styles.nowLabel}>ON AIR</Text>
                  <Text style={styles.trackName}>Nothing playing. Start the next song.</Text>
                </View>
              )}
              <TouchableOpacity onPress={playNext} style={styles.ctrl} hitSlop={6} testID="play-next">
                <Ionicons name="play-skip-forward" size={20} color="#fff" />
              </TouchableOpacity>
              {nowPlaying ? (
                <TouchableOpacity onPress={() => playTrack(null)} style={styles.ctrl} hitSlop={6}>
                  <Ionicons name="mic" size={20} color="#fff" />
                </TouchableOpacity>
              ) : null}
            </View>

            <View style={styles.tabs}>
              {(["queue", "chat"] as Tab[]).map((t) => (
                <TouchableOpacity key={t} onPress={() => setTab(t)} style={[styles.tab, tab === t && styles.tabOn]} activeOpacity={0.8}>
                  <Text style={[styles.tabText, tab === t && { color: "#fff" }]}>{t === "queue" ? `Queue (${queue.length})` : `Live chat (${chat.length})`}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {tab === "queue" ? renderQueue() : (
              <View>
                {renderChat()}
                <View style={styles.searchBox}>
                  <TextInput
                    value={draft}
                    onChangeText={setDraft}
                    placeholder="Message your listeners"
                    placeholderTextColor="rgba(255,255,255,0.35)"
                    style={styles.searchInput}
                    onSubmitEditing={sendChat}
                    returnKeyType="send"
                  />
                  <TouchableOpacity onPress={sendChat} hitSlop={8}>
                    <Ionicons name="send" size={18} color={PURPLE} />
                  </TouchableOpacity>
                </View>
              </View>
            )}

            <TouchableOpacity onPress={endStream} disabled={busy} style={styles.endBtn} activeOpacity={0.85} testID="end-stream">
              <Ionicons name="stop-circle" size={20} color="#E5173F" />
              <Text style={styles.endText}>End stream</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function TrackArt({ uri, size = 40 }: { uri?: string | null; size?: number }) {
  return uri ? (
    <Image source={{ uri }} style={{ width: size, height: size, borderRadius: 6 }} />
  ) : (
    <View style={{ width: size, height: size, borderRadius: 6, backgroundColor: CARD, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name="musical-notes" size={size * 0.45} color="rgba(255,255,255,0.4)" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  preview: { borderRadius: 18, borderWidth: 1, overflow: "hidden", minHeight: 210, backgroundColor: "#0B0B14" },
  previewTop: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12 },
  previewCenter: { alignItems: "center", paddingBottom: 20, paddingHorizontal: 16, gap: 6 },
  offBadge: { backgroundColor: "rgba(255,255,255,0.15)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  offText: { color: "rgba(255,255,255,0.8)", fontSize: 11, fontWeight: "900", letterSpacing: 1 },
  stat: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(0,0,0,0.5)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statText: { color: "#fff", fontSize: 12, fontWeight: "800" },
  clock: { color: "#fff", fontSize: 12, fontWeight: "800", marginLeft: "auto", fontVariant: ["tabular-nums"] },
  stationName: { color: "#fff", fontSize: 20, fontWeight: "900", marginTop: 6 },
  stationSub: { color: "rgba(255,255,255,0.65)", fontSize: 13 },
  section: { color: "rgba(255,255,255,0.5)", fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginTop: 22, marginBottom: 10 },
  input: { backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, borderRadius: 12, color: "#fff", paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  checklist: { marginTop: 14, gap: 8 },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  checkText: { color: "rgba(255,255,255,0.5)", fontSize: 13 },
  goLive: { marginTop: 18, backgroundColor: "#E5173F", borderRadius: 14, paddingVertical: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  goLiveText: { color: "#fff", fontSize: 16, fontWeight: "900" },
  hint: { color: "rgba(255,255,255,0.4)", fontSize: 12, textAlign: "center", marginTop: 10 },
  error: { color: "#FF8A00", fontSize: 12, marginTop: 12 },
  nowCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, borderRadius: 16, padding: 12, marginTop: 14 },
  nowLabel: { color: PURPLE, fontSize: 10, fontWeight: "900", letterSpacing: 1.5 },
  ctrl: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center" },
  tabs: { flexDirection: "row", gap: 8, marginTop: 18, marginBottom: 6 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 10, backgroundColor: CARD, alignItems: "center" },
  tabOn: { backgroundColor: "rgba(176,38,255,0.35)" },
  tabText: { color: "rgba(255,255,255,0.55)", fontSize: 13, fontWeight: "800" },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, borderRadius: 12, paddingHorizontal: 12, marginVertical: 8 },
  searchInput: { flex: 1, color: "#fff", fontSize: 14, paddingVertical: 10 },
  trackRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7 },
  trackName: { color: "#fff", fontSize: 14, fontWeight: "700" },
  trackArtist: { color: "rgba(255,255,255,0.55)", fontSize: 12 },
  index: { color: "rgba(255,255,255,0.4)", width: 16, textAlign: "center", fontSize: 12 },
  empty: { color: "rgba(255,255,255,0.4)", fontSize: 13, paddingVertical: 8 },
  chatLine: { color: "rgba(255,255,255,0.85)", fontSize: 13, paddingVertical: 4 },
  chatName: { color: "rgba(255,255,255,0.55)", fontWeight: "800" },
  endBtn: { marginTop: 26, borderWidth: 1, borderColor: "#E5173F", borderRadius: 14, paddingVertical: 13, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  endText: { color: "#E5173F", fontSize: 15, fontWeight: "900" },
});
