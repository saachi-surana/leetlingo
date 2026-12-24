const path = require('path');

const { getDefaultConfig } = require('expo/metro-config');

const { buildIndex } = require('./scripts/content/lib');

// Keep the content index current, so adding a lesson needs no other step.
buildIndex();

const config = getDefaultConfig(__dirname);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
config.resolver.blockList = ['worker', 'practice'].map(
  (dir) => new RegExp(`^${escape(path.resolve(__dirname, dir))}/.*$`),
);

// expo-sqlite on the web needs its wasm file bundled and SharedArrayBuffer,
// which browsers allow only with these two headers.
config.resolver.assetExts.push('wasm');
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
