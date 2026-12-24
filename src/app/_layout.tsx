import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';
import { showAlertsInForeground } from '@/notifications/schedule';

SplashScreen.preventAutoHideAsync().catch(() => {});
showAlertsInForeground();

/** Headers and the space behind pages use the same paper as the pages. */
const navigationTheme = (scheme: 'light' | 'dark') => {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const c = Colors[scheme];
  return { ...base, colors: { ...base.colors, primary: c.pen, background: c.background, card: c.background, text: c.text, border: c.border } };
};
const THEMES = { light: navigationTheme('light'), dark: navigationTheme('dark') };

const pushed = { headerShown: true, headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false } as const;

export default function RootLayout() {
  const colorScheme = useColorScheme();
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <ThemeProvider value={colorScheme === 'dark' ? THEMES.dark : THEMES.light}>
      {/* Stack root so the onboarding flow can render full-screen, outside
          the native tab bar (native tabs cannot host a non-tab route). */}
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" />
        {/* Pushed screens, not tabs: a sixth tab would bring up the iOS "More" list. */}
        <Stack.Screen name="search" options={{ ...pushed, title: 'Search' }} />
        <Stack.Screen name="stories/index" options={{ ...pushed, title: 'Your stories' }} />
        <Stack.Screen name="stories/[id]" options={{ ...pushed, title: 'Story' }} />
        <Stack.Screen name="stories/practice" options={{ ...pushed, title: 'Answer aloud' }} />
        <Stack.Screen name="week" options={{ ...pushed, title: 'This week' }} />
        <Stack.Screen name="plan" options={{ ...pushed, title: 'Interview plan' }} />
        <Stack.Screen name="mock" options={{ ...pushed, title: 'Mock interview' }} />
        <Stack.Screen name="log" options={{ ...pushed, title: 'Log an attempt' }} />
        <Stack.Screen name="interview" options={{ ...pushed, title: 'Interview timer' }} />
        <Stack.Screen name="review" options={{ ...pushed, title: 'Review' }} />
        <Stack.Screen name="oa/index" options={{ ...pushed, title: 'OA practice' }} />
        <Stack.Screen name="oa/[id]" options={{ ...pushed, title: 'Project' }} />
        <Stack.Screen name="oa/code" options={{ ...pushed, title: 'Enter a result code' }} />
        <Stack.Screen name="design/index" options={{ ...pushed, title: 'Design interviews' }} />
        <Stack.Screen name="design/[id]" options={{ ...pushed, title: 'Design interview' }} />
        <Stack.Screen name="design/session/[id]" options={{ ...pushed, title: 'Finished session' }} />
        <Stack.Screen name="design/area/[item]" options={{ ...pushed, title: 'Weak area' }} />
        <Stack.Screen name="quant/index" options={{ ...pushed, title: 'Quant practice' }} />
        <Stack.Screen name="quant/math" options={{ ...pushed, title: 'Mental math' }} />
        <Stack.Screen name="quant/market" options={{ ...pushed, title: 'Make a market' }} />
        <Stack.Screen name="quant/betting" options={{ ...pushed, title: 'Size your bets' }} />
        <Stack.Screen name="quant/estimate" options={{ ...pushed, title: 'How sure are you?' }} />
        <Stack.Screen name="quant/poker" options={{ ...pushed, title: 'Pot odds' }} />
        <Stack.Screen name="quant/trader" options={{ ...pushed, title: 'Trader mock' }} />
        <Stack.Screen name="round" options={{ ...pushed, title: 'Mock round' }} />
        <Stack.Screen name="design/chat" options={{ ...pushed, title: 'Interview with Claude' }} />
        <Stack.Screen name="track/[id]" options={{ ...pushed, title: 'Track' }} />
        <Stack.Screen name="lesson/[id]" options={{ ...pushed, title: 'Lesson' }} />
      </Stack>
    </ThemeProvider>
  );
}
