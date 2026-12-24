import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

SplashScreen.preventAutoHideAsync().catch(() => {});

const pushed = { headerShown: true, headerBackButtonDisplayMode: 'minimal' } as const;

export default function RootLayout() {
  const colorScheme = useColorScheme();
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      {/* Stack root so the onboarding flow can render full-screen, outside
          the native tab bar (native tabs cannot host a non-tab route). */}
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" />
        {/* Search is a pushed screen (not a tab) so the app keeps 5 tabs and
            never triggers the iOS "More" overflow list — which strips the back
            button. As a pushed Stack screen it gets a standard header + back
            button. Launched from Home's "Find a problem". */}
        <Stack.Screen name="search" options={{ ...pushed, title: 'Search problems' }} />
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
        <Stack.Screen name="round" options={{ ...pushed, title: 'Mock round' }} />
        <Stack.Screen name="design/chat" options={{ ...pushed, title: 'Interview with Claude' }} />
        <Stack.Screen name="track/[id]" options={{ ...pushed, title: 'Track' }} />
        <Stack.Screen name="lesson/[id]" options={{ ...pushed, title: 'Lesson' }} />
      </Stack>
    </ThemeProvider>
  );
}
