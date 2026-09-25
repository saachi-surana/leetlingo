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
        {/* Full-screen modal so the LeetCode WebView sits over the tabs and the
            timer/interview state behind it survives until the user returns. */}
        <Stack.Screen name="solve" options={{ presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}
