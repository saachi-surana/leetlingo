// A zone with daylight saving, so date math is always tested against it.
process.env.TZ = 'America/New_York';

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // Full-screen tests walk through whole lessons, and the check runs in parallel.
  testTimeout: 20000,
  maxWorkers: '50%',
  // The laptop runner's tests use Node's own test runner.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/worker/', '<rootDir>/practice/'],
  modulePathIgnorePatterns: ['<rootDir>/worker/', '<rootDir>/practice/workspace/'],
  setupFiles: ['<rootDir>/src/test/setup.js'],
  moduleNameMapper: {
    '\\.css$': '<rootDir>/src/test/empty.js',
    '^@/assets/(.*)$': '<rootDir>/assets/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};
