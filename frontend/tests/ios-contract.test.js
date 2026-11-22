#!/usr/bin/env node

/**
 * Low-cost guardrails for the iOS cross-platform baseline. This deliberately
 * reads source instead of importing React Native so it can run before a native
 * development environment is installed.
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const api = fs.readFileSync(path.join(root, "src", "api.ts"), "utf8");
const map = fs.readFileSync(path.join(root, "app", "map.tsx"), "utf8");
const remote = fs.readFileSync(path.join(root, "src", "spotifyRemote.ts"), "utf8");
const config = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8"));

const assertions = [
  [api.includes("https://geobeats-api-0zag.onrender.com"), "production backend is configured"],
  [api.includes("https://geobeats-api.onrender.com"), "retired backend is redirected to production"],
  [api.includes("/api/auth/login"), "current OAuth login route is used"],
  [api.includes('params.set("redirect", "1")'), "mobile OAuth requests a browser redirect"],
  [map.includes("Authorization: `Bearer ${token}`"), "authenticated WebSocket/REST presence is configured"],
  [Boolean(config.expo?.ios?.infoPlist?.NSLocationWhenInUseUsageDescription), "iOS location permission text is configured"],
  [config.expo?.plugins?.some((plugin) => Array.isArray(plugin) && plugin[0] === "@wwdrew/expo-spotify-sdk"), "iOS Spotify App Remote plugin is configured"],
  [remote.includes("app-remote-control"), "iOS App Remote authorization requests playback-control scope"],
  [map.includes("playOnIOSSpotifyRemote"), "listen-along sync uses iOS App Remote playback"],
];

const failed = assertions.filter(([ok]) => !ok).map(([, message]) => message);
if (failed.length > 0) {
  console.error(`iOS contract check failed: ${failed.join("; ")}`);
  process.exit(1);
}

console.log("iOS cross-platform contract checks passed");
