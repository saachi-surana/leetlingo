// Web variant of the solve flow. react-native-webview renders an <iframe> on
// web, but leetcode.com sets X-Frame-Options / frame-ancestors and refuses to
// load framed — so on web we open the problem in a new tab instead and show a
// small launcher. Native (solve.tsx) uses a real in-app WebView.

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Linking, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function leetcodeUrl(slug: string): string {
  const clean = slug.trim().replace(/^\/+|\/+$/g, '');
  return `https://leetcode.com/problems/${encodeURIComponent(clean)}/`;
}

export default function SolveScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const target = slug ? leetcodeUrl(slug) : null;

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  function open() {
    if (target) Linking.openURL(target);
  }

  // Auto-open once on mount so the tap lands on LeetCode without a second click.
  useEffect(() => {
    if (target) Linking.openURL(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ThemedView style={styles.center}>
          <ThemedText type="subtitle">{slug ?? 'No problem selected'}</ThemedText>
          {target ? (
            <>
              <ThemedText type="small" themeColor="textSecondary" style={styles.caption}>
                Opened on leetcode.com in a new tab. Solve and submit there — your
                solve auto-syncs back within a few hours.
              </ThemedText>
              <Pressable
                onPress={open}
                style={({ pressed }) => [
                  styles.button,
                  { backgroundColor: theme.text, opacity: pressed ? 0.6 : 1 },
                ]}>
                <ThemedText type="smallBold" style={{ color: theme.background }}>
                  Open again
                </ThemedText>
              </Pressable>
            </>
          ) : null}
          <Pressable
            onPress={close}
            style={({ pressed }) => [
              styles.button,
              styles.outline,
              { borderColor: theme.text, opacity: pressed ? 0.6 : 1 },
            ]}>
            <ThemedText type="smallBold">Back to app</ThemedText>
          </Pressable>
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
  caption: {
    textAlign: 'center',
  },
  button: {
    alignSelf: 'stretch',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
  },
});
