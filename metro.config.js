const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

config.resolver.blockList = [
  new RegExp(`^${path.resolve(__dirname, 'worker').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/.*$`),
];

module.exports = config;
