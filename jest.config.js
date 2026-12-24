// A zone with daylight saving, so date math is always tested against it.
process.env.TZ = 'America/New_York';

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/worker/', '<rootDir>/practice/workspace/'],
  modulePathIgnorePatterns: ['<rootDir>/worker/', '<rootDir>/practice/workspace/'],
  setupFiles: ['<rootDir>/src/test/setup.js'],
  moduleNameMapper: {
    '\\.css$': '<rootDir>/src/test/empty.js',
    '^@/assets/(.*)$': '<rootDir>/assets/$1',
    '^@/content/(.*)$': '<rootDir>/content/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};
