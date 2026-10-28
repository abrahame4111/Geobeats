import { PermissionsAndroid } from "react-native";
import Geolocation from "@react-native-community/geolocation";

Geolocation.setRNConfiguration({
  skipPermissionRequests: true, // we ask ourselves, below
  authorizationLevel: "whenInUse",
  locationProvider: "auto",
});

export type Position = { coords: { latitude: number; longitude: number; accuracy?: number } };

export const Accuracy = { Low: 2, Balanced: 3, High: 4 } as const;

export async function requestForegroundPermissionsAsync(): Promise<{ status: "granted" | "denied" }> {
  const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
  return { status: result === PermissionsAndroid.RESULTS.GRANTED ? "granted" : "denied" };
}

function getPosition(options: Parameters<typeof Geolocation.getCurrentPosition>[2]): Promise<Position> {
  return new Promise((resolve, reject) => Geolocation.getCurrentPosition(resolve, reject, options));
}

export async function getCurrentPositionAsync(opts: { accuracy?: number } = {}): Promise<Position> {
  return getPosition({
    enableHighAccuracy: (opts.accuracy ?? Accuracy.Balanced) >= Accuracy.High,
    timeout: 20_000,
    maximumAge: 0,
  });
}

/** A recent cached fix if there is one, otherwise null. */
export async function getLastKnownPositionAsync(opts: { maxAge?: number; requiredAccuracy?: number } = {}): Promise<Position | null> {
  try {
    return await getPosition({ enableHighAccuracy: false, timeout: 3_000, maximumAge: opts.maxAge ?? 60_000 });
  } catch {
    return null;
  }
}
