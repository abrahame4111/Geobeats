const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const { FileStore } = require('metro-cache');

// Stable on-disk transform cache; point METRO_CACHE_ROOT elsewhere to relocate it.
const root = process.env.METRO_CACHE_ROOT || path.join(__dirname, '.metro-cache');

module.exports = mergeConfig(getDefaultConfig(__dirname), {
  cacheStores: [new FileStore({ root: path.join(root, 'cache') })],
  maxWorkers: 2,
});
