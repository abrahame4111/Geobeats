import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeModules, Platform } from "react-native";

const BACKEND_URL = process.env.BACKEND_URL as string;

export const STORAGE_KEYS = {
  ACCESS: "sm_access_token",
  REFRESH: "sm_refresh_token",
  EXPIRES_AT: "sm_expires_at",
  USER_ID: "sm_user_id",
  DISPLAY_NAME: "sm_display_name",
  PROFILE_IMAGE: "sm_profile_image",
  PRODUCT: "sm_product",
};

export type StoredAuth = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user_id: string;
  display_name: string;
  profile_image: string;
  product: string;
};

export async function saveAuth(a: StoredAuth) {
  await Promise.all([
    AsyncStorage.setItem(STORAGE_KEYS.ACCESS, a.access_token),
    AsyncStorage.setItem(STORAGE_KEYS.REFRESH, a.refresh_token),
    AsyncStorage.setItem(STORAGE_KEYS.EXPIRES_AT, String(a.expires_at)),
    AsyncStorage.setItem(STORAGE_KEYS.USER_ID, a.user_id),
    AsyncStorage.setItem(STORAGE_KEYS.DISPLAY_NAME, a.display_name),
    AsyncStorage.setItem(STORAGE_KEYS.PROFILE_IMAGE, a.profile_image),
    AsyncStorage.setItem(STORAGE_KEYS.PRODUCT, a.product),
  ]);
}

export async function loadAuth(): Promise<StoredAuth | null> {
  const [access, refresh, expires, uid, name, img, product] = await Promise.all([
    AsyncStorage.getItem(STORAGE_KEYS.ACCESS),
    AsyncStorage.getItem(STORAGE_KEYS.REFRESH),
    AsyncStorage.getItem(STORAGE_KEYS.EXPIRES_AT),
    AsyncStorage.getItem(STORAGE_KEYS.USER_ID),
    AsyncStorage.getItem(STORAGE_KEYS.DISPLAY_NAME),
    AsyncStorage.getItem(STORAGE_KEYS.PROFILE_IMAGE),
    AsyncStorage.getItem(STORAGE_KEYS.PRODUCT),
  ]);
  if (!access || !refresh || !uid) return null;
  return {
    access_token: access,
    refresh_token: refresh,
    expires_at: Number(expires || "0"),
    user_id: uid,
    display_name: name || uid,
    profile_image: img || "",
    product: product || "free",
  };
}

export async function clearAuth() {
  await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS));
}

async function ensureFreshToken(auth: StoredAuth): Promise<string> {
  if (auth.expires_at - Date.now() > 60_000) return auth.access_token;
  const res = await fetch(`${BACKEND_URL}/api/spotify/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: auth.refresh_token }),
  });
  if (!res.ok) throw new Error("refresh failed");
  const data = await res.json();
  auth.access_token = data.access_token;
  auth.refresh_token = data.refresh_token || auth.refresh_token;
  auth.expires_at = Date.now() + (data.expires_in || 3600) * 1000;
  await saveAuth(auth);
  return auth.access_token;
}

export async function api<T = any>(path: string, options: RequestInit = {}, auth?: StoredAuth | null): Promise<T> {
  const url = `${BACKEND_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(options.headers as any) };
  if (auth) {
    await ensureFreshToken(auth);
  }
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status}: ${text}`);
  }
  if (res.status === 204) return undefined as T;
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) return (await res.json()) as T;
  return (await res.text()) as unknown as T;
}

export async function getLoginUrl(opts: { mobile_redirect?: string; popup?: boolean } = {}): Promise<string> {
  const params = new URLSearchParams();
  if (opts.mobile_redirect) params.set("mobile_redirect", opts.mobile_redirect);
  if (opts.popup) params.set("popup", "1");
  const qs = params.toString();
  const data = await api<{ auth_url: string }>(`/api/spotify/login${qs ? `?${qs}` : ""}`);
  return data.auth_url;
}

export async function getCurrentlyPlaying(auth: StoredAuth) {
  const t = await ensureFreshToken(auth);
  return api(`/api/spotify/currently-playing?access_token=${encodeURIComponent(t)}`);
}

export async function getDevices(auth: StoredAuth) {
  const t = await ensureFreshToken(auth);
  return api(`/api/spotify/devices?access_token=${encodeURIComponent(t)}`);
}

export async function playerAction(
  action: "play" | "pause" | "next" | "previous" | "seek",
  auth: StoredAuth,
  extra: { track_uri?: string; position_ms?: number; device_id?: string } = {}
) {
  const t = await ensureFreshToken(auth);
  console.log("[player]", action, extra.track_uri || "-", "pos=" + (extra.position_ms ?? "-"), "dev=" + (extra.device_id ? "yes" : "no"));
  return api(`/api/spotify/${action}`, {
    method: "POST",
    body: JSON.stringify({ access_token: t, ...extra }),
  });
}

/** A valid Spotify bearer token for backend calls that identify the user (locations, WebSocket). */
export async function getAccessToken(auth: StoredAuth): Promise<string> {
  return ensureFreshToken(auth);
}

export async function getActiveUsers(auth: StoredAuth) {
  const t = await ensureFreshToken(auth);
  return api<{ users: any[] }>("/api/users/active", { headers: { Authorization: `Bearer ${t}` } });
}

export async function searchTracks(auth: StoredAuth, q: string): Promise<any> {
  const t = await ensureFreshToken(auth);
  return api(`/api/spotify/search?q=${encodeURIComponent(q)}&access_token=${encodeURIComponent(t)}`);
}

export async function addToQueue(auth: StoredAuth, trackUri: string, deviceId?: string) {
  const t = await ensureFreshToken(auth);
  return api(`/api/spotify/queue`, {
    method: "POST",
    body: JSON.stringify({ access_token: t, track_uri: trackUri, device_id: deviceId }),
  });
}

export async function getQueue(auth: StoredAuth): Promise<any> {
  const t = await ensureFreshToken(auth);
  return api(`/api/spotify/queue?access_token=${encodeURIComponent(t)}`);
}

export async function setRepeat(auth: StoredAuth, state: "off" | "track" | "context") {
  const t = await ensureFreshToken(auth);
  return api(`/api/spotify/repeat`, {
    method: "POST",
    body: JSON.stringify({ access_token: t, state }),
  });
}

/**
 * The Spotify Connect id of THIS phone, so playback can be forced onto the device the app is being used on
 * (otherwise Spotify plays on whatever device was last active, e.g. a speaker at home).
 * Null when this phone isn't in Spotify's device list (Spotify asleep in the background).
 */
export async function getThisDeviceId(auth: StoredAuth): Promise<string | null> {
  try {
    const res: any = await getDevices(auth);
    const devices: any[] = res?.devices || [];
    console.log("[devices]", JSON.stringify(devices.map((d) => ({ name: d.name, type: d.type, active: d.is_active, restricted: d.is_restricted }))));
    const phones = devices.filter((d) => d?.id && String(d.type).toLowerCase() === "smartphone");
    if (phones.length === 0) return null;
    if (phones.length === 1) return phones[0].id;
    // Several phones on the account: the one whose name matches this handset, else the active one.
    const c: any = (Platform as any).constants || {};
    const needles = [c.Model, c.Brand, c.Manufacturer].filter(Boolean).map((s: string) => String(s).toLowerCase());
    const named = phones.find((d) => needles.some((n) => String(d.name || "").toLowerCase().includes(n)));
    return (named || phones.find((d) => d.is_active) || phones[0]).id;
  } catch {
    return null;
  }
}
/**
 * Play a track on THIS phone through the Spotify app (App Remote SDK) - works without the phone being in the Web API
 * device list. Throws when Spotify isn't installed, the app isn't registered in the Spotify dashboard, or the user
 * denies the one-time "allow" prompt; callers then fall back to the Web API.
 */
export async function remotePlay(trackUri: string, positionMs: number): Promise<void> {
  const mod: any = (NativeModules as any).GeoBeatsSpotify;
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  if (!mod || !clientId) throw new Error("Spotify remote not available");
  console.log("[remote] play", trackUri, "pos=" + positionMs);
  try {
    await mod.play(clientId, trackUri, positionMs);
  } catch (e: any) {
    // First use on this phone: Spotify needs the user to allow GeoBeats once, then the play is retried.
    if (!/authoriz/i.test(String(e?.message || e))) throw e;
    console.log("[remote] needs one-time Spotify authorization");
    await mod.authorize(clientId);
    await mod.play(clientId, trackUri, positionMs);
  }
}

export async function remotePause(): Promise<void> {
  const mod: any = (NativeModules as any).GeoBeatsSpotify;
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  if (!mod || !clientId) throw new Error("Spotify remote not available");
  await mod.pause(clientId);
}

export async function playNow(auth: StoredAuth, trackUri: string, deviceId?: string) {
  const t = await ensureFreshToken(auth);
  return api(`/api/spotify/play-now`, {
    method: "POST",
    body: JSON.stringify({ access_token: t, track_uri: trackUri, device_id: deviceId }),
  });
}

// ---- Friends ----
export type PersonLookup = {
  user_id: string;
  display_name: string;
  profile_image: string;
  on_geobeats: boolean;
  relation: "self" | "friends" | "pending_out" | "pending_in" | "none";
};

export type PeopleLookupResult = { exact: PersonLookup; matches: PersonLookup[] };

export type Friend = {
  user_id: string;
  display_name: string;
  profile_image: string;
  online: boolean;
  hidden: boolean;
  lat: number | null;
  lng: number | null;
  last_seen_at: number | null;
  last_song: { name: string; artist?: string | null; album_cover?: string | null; track_uri?: string | null; at: number } | null;
};

export type FriendPerson = { user_id: string; display_name: string; profile_image: string; created_at?: string };

export type FriendsData = { friends: Friend[]; incoming: FriendPerson[]; outgoing: FriendPerson[] };

async function authed(auth: StoredAuth) {
  const t = await ensureFreshToken(auth);
  return { Authorization: `Bearer ${t}` };
}

export async function lookupPerson(auth: StoredAuth, q: string): Promise<PeopleLookupResult> {
  return api(`/api/people/lookup?q=${encodeURIComponent(q)}`, { headers: await authed(auth) });
}

export async function getFriends(auth: StoredAuth): Promise<FriendsData> {
  return api(`/api/friends`, { headers: await authed(auth) });
}

export async function sendFriendRequest(auth: StoredAuth, person: { user_id: string; display_name?: string; profile_image?: string }) {
  return api<{ relation: PersonLookup["relation"] }>(`/api/friends/request`, {
    method: "POST",
    headers: await authed(auth),
    body: JSON.stringify({ target_user_id: person.user_id, display_name: person.display_name, profile_image: person.profile_image }),
  });
}

export async function respondFriendRequest(auth: StoredAuth, fromUserId: string, accept: boolean) {
  return api<{ relation: PersonLookup["relation"] }>(`/api/friends/respond`, {
    method: "POST",
    headers: await authed(auth),
    body: JSON.stringify({ from_user_id: fromUserId, accept }),
  });
}

export async function removeFriend(auth: StoredAuth, otherId: string) {
  return api<{ relation: PersonLookup["relation"] }>(`/api/friends/${encodeURIComponent(otherId)}`, {
    method: "DELETE",
    headers: await authed(auth),
  });
}

// ---- Radio ----
export const RADIO_GENRES = ["Pop", "Hip-Hop", "Rock", "Electronic", "R&B", "Latin", "Jazz", "Chill", "Indie", "Talk", "Other"];
export const RADIO_COLORS = ["#B026FF", "#FF2D87", "#FF8A00", "#22D3EE", "#34D399", "#6366F1"];

export type RadioTrack = {
  track_uri: string;
  name: string;
  artist?: string | null;
  album_cover?: string | null;
  duration_ms?: number | null;
  started_at?: number;
};

export type RadioStation = {
  station_id: string;
  owner_id: string;
  owner_name: string;
  owner_image: string;
  name: string;
  description: string;
  genre: string;
  color: string;
  live: boolean;
  live_title: string;
  live_started_at: number | null;
  now_playing: RadioTrack | null;
  queue: RadioTrack[];
  listeners: number;
  server_time?: number;
};

export type RadioChatMessage = {
  msg_id: string;
  user_id: string;
  display_name: string;
  is_host: boolean;
  text: string;
  at: number;
};

async function radioCall<T>(auth: StoredAuth, path: string, method = "GET", body?: unknown): Promise<T> {
  return api<T>(`/api/radio${path}`, {
    method,
    headers: await authed(auth),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export const radio = {
  list: (auth: StoredAuth) => radioCall<{ stations: RadioStation[] }>(auth, "/stations"),
  mine: (auth: StoredAuth) => radioCall<{ stations: RadioStation[] }>(auth, "/stations/mine"),
  get: (auth: StoredAuth, id: string) => radioCall<RadioStation>(auth, `/stations/${id}`),
  create: (
    auth: StoredAuth,
    s: { name: string; description: string; genre: string; color: string }
  ) =>
    radioCall<RadioStation>(auth, "/stations", "POST", {
      ...s,
      display_name: auth.display_name,
      profile_image: auth.profile_image,
    }),
  remove: (auth: StoredAuth, id: string) => radioCall<{ ok: boolean }>(auth, `/stations/${id}`, "DELETE"),
  goLive: (auth: StoredAuth, id: string, title: string) => radioCall<RadioStation>(auth, `/stations/${id}/go-live`, "POST", { title }),
  end: (auth: StoredAuth, id: string) =>
    radioCall<{ ok: boolean; duration_s: number; listeners_at_end: number }>(auth, `/stations/${id}/end`, "POST"),
  setNowPlaying: (auth: StoredAuth, id: string, track: RadioTrack | null) =>
    radioCall<{ now_playing: RadioTrack | null }>(auth, `/stations/${id}/now-playing`, "POST", { track }),
  setQueue: (auth: StoredAuth, id: string, queue: RadioTrack[]) => radioCall<{ ok: boolean }>(auth, `/stations/${id}/queue`, "PUT", { queue }),
  tune: (auth: StoredAuth, id: string) => radioCall<RadioStation>(auth, `/stations/${id}/tune`, "POST"),
  leave: (auth: StoredAuth, id: string) => radioCall<{ ok: boolean }>(auth, `/stations/${id}/leave`, "POST"),
  chat: (auth: StoredAuth, id: string, since: number) =>
    radioCall<{ messages: RadioChatMessage[] }>(auth, `/stations/${id}/chat?since=${since}`),
  say: (auth: StoredAuth, id: string, text: string) =>
    radioCall<RadioChatMessage>(auth, `/stations/${id}/chat`, "POST", { text, display_name: auth.display_name }),
};

/** Play a track on this phone: Spotify App Remote first, Web API (this phone's device id) as fallback. */
export async function playOnThisPhone(auth: StoredAuth, trackUri: string, positionMs = 0): Promise<void> {
  try {
    await remotePlay(trackUri, positionMs);
    return;
  } catch (e: any) {
    console.log("[radio] remote play failed, falling back to Web API:", String(e?.message || e));
  }
  const deviceId = await getThisDeviceId(auth);
  await playNow(auth, trackUri, deviceId || undefined);
  if (positionMs > 1500) await playerAction("seek", auth, { position_ms: positionMs, device_id: deviceId || undefined });
}

/** Map a Spotify search result item to a radio track. */
export function toRadioTrack(t: any): RadioTrack {
  return {
    track_uri: t.uri,
    name: t.name,
    artist: (t.artists || []).map((a: any) => a.name).join(", "),
    album_cover: t.album?.images?.[1]?.url || t.album?.images?.[0]?.url || null,
    duration_ms: t.duration_ms,
  };
}

export { BACKEND_URL };
