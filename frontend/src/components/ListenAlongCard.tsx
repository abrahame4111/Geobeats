import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Image,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { WebView } from "react-native-webview";
import Ionicons from "react-native-vector-icons/Ionicons";
import { bootPageUrl, localPageWebViewProps } from "./bootPage";

export type UserCardData = {
  user_id: string;
  display_name: string;
  profile_image?: string;
  current_track?: any;
  is_playing?: boolean;
  host_session?: boolean;
  /** Offline friend — show last-seen instead of live playback state. */
  offline?: boolean;
  last_seen_label?: string;
  last_song_label?: string;
};

type Props = {
  user: UserCardData;
  onClose: () => void;
  onListenAlong: () => void;
  onReact?: (emoji: string) => void;
  busy?: boolean;
  isActiveSession?: boolean;
  isSelf?: boolean;
};

const REACTIONS = ["🔥", "❤️", "💀"] as const;

function extractTrack(ct: any) {
  if (!ct) return null;
  const item = ct.item || ct;
  const name = item?.name || "";
  const artists = (item?.artists || []).map((a: any) => a.name).join(", ");
  const art = item?.album?.images?.[0]?.url || "";
  const isRadar = !!ct.is_radar;
  if (!name) return null;
  return { name, artists, art, isRadar };
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/**
 * Song card shown when you tap a person's icon on the map: the React Bits "Reflective Card" (a metal plate that
 * reflects the album art, bundled as assets/boot/reflectivecard.html) with the Spotify track, artist and cover, plus
 * the listener's name and picture. Reactions and "Listen along" sit under the card.
 *
 * Atomic track swaps: when a track changes, the *displayed* track is a derived snapshot that only commits once the
 * new artwork has been prefetched (or after a 1.2s timeout), so the card never shows a new title with old art.
 */
export default function ListenAlongCard({ user, onClose, onListenAlong, onReact, busy, isActiveSession, isSelf }: Props) {
  const { width: screenW } = useWindowDimensions();
  const incoming = useMemo(() => extractTrack(user.current_track), [user.current_track]);
  const [displayed, setDisplayed] = useState(incoming);
  const [artLoading, setArtLoading] = useState(false);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const sameName = (displayed?.name || "") === (incoming?.name || "");
    const sameArt = (displayed?.art || "") === (incoming?.art || "");
    if (sameName && sameArt) return;

    if (!incoming) {
      setDisplayed(null);
      setArtLoading(false);
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      return;
    }

    if (!incoming.art) {
      setDisplayed(incoming);
      setArtLoading(false);
      return;
    }

    setArtLoading(true);
    let cancelled = false;
    Image.prefetch(incoming.art)
      .catch(() => {})
      .finally(() => {
        if (cancelled) return;
        setDisplayed(incoming);
        setArtLoading(false);
        if (fallbackTimerRef.current) {
          clearTimeout(fallbackTimerRef.current);
          fallbackTimerRef.current = null;
        }
      });

    if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    fallbackTimerRef.current = setTimeout(() => {
      if (cancelled) return;
      setDisplayed(incoming);
      setArtLoading(false);
    }, 1200);

    return () => {
      cancelled = true;
    };
  }, [incoming, displayed]);

  const t = displayed;
  const offline = !!user.offline;
  const isPlaying = !!user.is_playing && !!t && !offline;
  const isRadar = !!t?.isRadar;
  // The JOIN button sits on the card for any other person who is online. It is enabled while they are playing a
  // synced track (radar broadcasts have no synced playback, so it stays disabled for those).
  const showJoin = !isSelf && !offline && !isActiveSession;
  const canJoin = isPlaying && !isRadar;
  const showReactions = isPlaying && !isSelf && !!onReact;
  const statusLabel = offline
    ? `Last seen ${user.last_seen_label || "offline"}`
    : !t ? "Not playing"
    : isPlaying ? (isActiveSession ? "Listening along" : isRadar ? "Radar" : "Now playing") : "Paused";

  const cardW = Math.min(screenW - 24, 360);
  const cardH = Math.round((cardW * 464) / 324); // the page designs the card at 300x440 plus a 12px margin

  const url = bootPageUrl("reflectivecard.html", {
    title: t?.name,
    artist: t?.artists,
    cover: t?.art,
    user: user.display_name,
    avatar: user.profile_image,
    playing: isPlaying,
    badge: capitalize(statusLabel),
  });

  return (
    <View style={styles.overlay} testID="listen-along-card">
      <Pressable style={styles.backdrop} onPress={onClose} testID="card-backdrop" />

      <View style={styles.column} pointerEvents="box-none">
        <View style={{ width: cardW, height: cardH }}>
          <WebView
            {...localPageWebViewProps}
            key={`${t?.name || ""}|${t?.art || ""}|${statusLabel}`}
            source={{ uri: url }}
            style={styles.webview}
            // @ts-ignore — RN WebView prop
            backgroundColor="transparent"
          />
          {artLoading ? (
            <View style={styles.loading} pointerEvents="none">
              <ActivityIndicator size="small" color="rgba(176,38,255,0.8)" />
            </View>
          ) : null}

        </View>

        {/* JOIN / LEAVE: on the card, overlapping its bottom edge */}
        {showJoin ? (
          <TouchableOpacity
            style={[styles.join, (!canJoin || busy) && styles.joinDisabled]}
            onPress={onListenAlong}
            disabled={!canJoin || busy}
            testID="listen-along-cta"
            activeOpacity={0.85}
          >
            {busy ? (
              <ActivityIndicator color="#000" />
            ) : (
              <>
                <Ionicons name="headset" size={18} color="#05050A" />
                <Text style={styles.joinText}>JOIN</Text>
              </>
            )}
          </TouchableOpacity>
        ) : null}
        {isActiveSession ? (
          <TouchableOpacity style={[styles.join, styles.leave]} onPress={onClose} testID="leave-session-cta" activeOpacity={0.85}>
            <Ionicons name="stop-circle" size={18} color="#fff" />
            <Text style={[styles.joinText, { color: "#fff" }]}>LEAVE</Text>
          </TouchableOpacity>
        ) : null}

        {showReactions ? (
          <View style={styles.reactionRow} testID="reaction-row">
            {REACTIONS.map((e) => (
              <TouchableOpacity
                key={e}
                style={styles.reactionBtn}
                onPress={() => onReact!(e)}
                activeOpacity={0.65}
                testID={`react-${e}`}
                hitSlop={6}
              >
                <Text style={styles.reactionEmoji}>{e}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

      </View>

      <TouchableOpacity style={styles.close} onPress={onClose} testID="close-card-button" hitSlop={12}>
        <Ionicons
          name={isActiveSession ? "exit-outline" : "close"}
          size={26}
          color={isActiveSession ? "#FF66E0" : "rgba(255,255,255,0.75)"}
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    // Above the group grid (zIndex/elevation 40), otherwise the card opens hidden behind it.
    zIndex: 60,
    elevation: 60,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.72)",
  },
  column: { alignItems: "center", gap: 12 },
  webview: { flex: 1, backgroundColor: "transparent" },
  loading: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  close: { position: "absolute", top: 48, right: 20 },
  reactionRow: { flexDirection: "row", justifyContent: "center", gap: 14 },
  reactionBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(176,38,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(176,38,255,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  reactionEmoji: { fontSize: 22 },
  // Centred under the card and pulled up so it overlaps the card's bottom edge.
  join: {
    marginTop: -40,
    zIndex: 2,
    minWidth: 128,
    height: 44,
    backgroundColor: "#B026FF",
    borderRadius: 22,
    paddingHorizontal: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: "#B026FF",
    shadowOpacity: 0.6,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  joinDisabled: { opacity: 0.45 },
  leave: { backgroundColor: "#FF1493" },
  joinText: { color: "#05050A", fontWeight: "900", fontSize: 15, letterSpacing: 1 },
});
