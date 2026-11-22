import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppRemote, Auth, Player, SpotifyURI } from "@wwdrew/expo-spotify-sdk";
import { Platform } from "react-native";

type RemoteSession = { accessToken: string; expirationDate: number };

const ACCESS_KEY = "geobeats_spotify_remote_access";
const EXPIRES_KEY = "geobeats_spotify_remote_expires";
const EXPIRY_SKEW_MS = 60_000;

/**
 * The iOS App Remote token is intentionally separate from the backend OAuth
 * session. It grants the installed Spotify app permission to accept native
 * playback commands; the backend token continues to own API/WebSocket auth.
 */
async function loadRemoteSession(): Promise<RemoteSession | null> {
  const [accessToken, expiresAt] = await Promise.all([
    AsyncStorage.getItem(ACCESS_KEY),
    AsyncStorage.getItem(EXPIRES_KEY),
  ]);
  const expirationDate = Number(expiresAt || "0");
  if (!accessToken || expirationDate <= Date.now() + EXPIRY_SKEW_MS) return null;
  return { accessToken, expirationDate };
}

async function saveRemoteSession(session: RemoteSession) {
  await Promise.all([
    AsyncStorage.setItem(ACCESS_KEY, session.accessToken),
    AsyncStorage.setItem(EXPIRES_KEY, String(session.expirationDate)),
  ]);
}

async function getRemoteSession(): Promise<RemoteSession> {
  const cached = await loadRemoteSession();
  if (cached) return cached;

  // The iOS SDK can retain a cancelled authorization continuation. Clearing it
  // first keeps a retry from becoming permanently stuck after an app switch.
  await Auth.cancelPending();
  const session = await Auth.authenticate({
    scopes: [
      "app-remote-control",
      "user-read-playback-state",
      "user-modify-playback-state",
      "user-read-currently-playing",
      "streaming",
    ],
  });
  const remoteSession = {
    accessToken: session.accessToken,
    expirationDate: session.expirationDate,
  };
  await saveRemoteSession(remoteSession);
  return remoteSession;
}

/**
 * Connect to the locally installed Spotify app. This is intentionally iOS
 * only: Android already uses its own native App Remote bridge.
 */
export async function ensureIOSSpotifyRemote() {
  if (Platform.OS !== "ios") return false;
  if (AppRemote.isConnected()) return true;
  if (!Auth.isAvailable()) {
    throw new Error("Install Spotify on this iPhone, sign in, then try again.");
  }
  const session = await getRemoteSession();
  await AppRemote.connect(session.accessToken);
  return true;
}

export async function playOnIOSSpotifyRemote(uri: string, positionMs = 0) {
  if (!(await ensureIOSSpotifyRemote())) return false;
  await Player.play(SpotifyURI.from(uri));
  if (positionMs > 2_000) {
    // Spotify accepts the play command before the track is seekable. A short
    // delay prevents an otherwise harmless first-sync seek race.
    await new Promise<void>((resolve) => setTimeout(resolve, 650));
    try {
      await Player.seekTo(Math.max(0, Math.floor(positionMs)));
    } catch {
      // Playback did start. The regular session sync will correct position.
    }
  }
  return true;
}

export async function pauseIOSSpotifyRemote() {
  if (!(await ensureIOSSpotifyRemote())) return false;
  await Player.pause();
  return true;
}

export async function clearIOSSpotifyRemote() {
  if (Platform.OS !== "ios") return;
  try {
    await AppRemote.disconnect();
  } finally {
    await AsyncStorage.multiRemove([ACCESS_KEY, EXPIRES_KEY]);
  }
}
