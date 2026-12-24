/* global jest */
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// Screens get a router they can call and params a test can set.
jest.mock('expo-router', () => {
  const React = require('react');
  const router = { push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn(), back: jest.fn(), navigate: jest.fn(), setParams: jest.fn() };
  const params = {};
  const Stack = Object.assign(({ children }) => children ?? null, { Screen: () => null });
  return {
    __esModule: true,
    router,
    useRouter: () => router,
    useLocalSearchParams: () => params,
    useFocusEffect: (effect) => React.useEffect(() => effect(), [effect]),
    Stack,
    Link: ({ children }) => children,
    Redirect: () => null,
    __setParams: (next) => {
      for (const k of Object.keys(params)) delete params[k];
      Object.assign(params, next);
    },
  };
});
