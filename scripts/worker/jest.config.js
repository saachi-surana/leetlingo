// For `npm run worker:e2e` only. `npm test` does not pick these files up.
const base = require('../../jest.config.js');

/** @type {import('jest').Config} */
module.exports = {
  ...base,
  rootDir: '../..',
  testMatch: ['<rootDir>/scripts/worker/*.e2e.ts'],
  testEnvironment: '<rootDir>/scripts/worker/environment.js',
};
