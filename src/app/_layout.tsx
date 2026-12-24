import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      {/* Stack root so the onboarding flow can render full-screen, outside
          the native tab bar (native tabs cannot host a non-tab route). */}
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" />
        {/* Search is a pushed screen (not a tab) so the app keeps 5 tabs and
            never triggers the iOS "More" overflow list — which strips the back
            button. As a pushed Stack screen it gets a standard header + back
            button. Launched from Home's "Find a problem". */}
        <Stack.Screen name="search" options={{ headerShown: true, title: 'Search problems' }} />
        {/* Learn (concept quizzes) is also a pushed screen, not a tab, for the
            same 5-tab / no-"More"-overflow reason. Launched from Home's
            "Learn a concept". */}
        <Stack.Screen name="learn" options={{ headerShown: true, title: 'Learn' }} />
        <Stack.Screen name="lesson/[id]" options={{ headerShown: true, title: 'Lesson' }} />
      </Stack>
    </ThemeProvider>
  );
}
