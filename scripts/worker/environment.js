// React Native's test environment replaces fetch. These tests need a real one.
const Base = require('jest-expo/src/preset/nativeEnvironment.js');

module.exports = class extends Base {
  async setup() {
    await super.setup();
    this.global.realFetch = fetch;
  }
};
