// In-app problem solver. Opens the real LeetCode problem page in a WebView so
// the user solves and submits on leetcode.com without leaving the app; the
// Worker's auto-sync picks up the accepted submission within a few hours, so
// logging afterward is optional. Presented as a modal over the tabs; the header
// Close/Back returns to wherever it was launched from (Home picks, interview,
// or the Solve action).

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';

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

  const webRef = useRef<WebView>(null);
  const [loading, setLoading] = useState(true);
  const [canGoBack, setCanGoBack] = useState(false);

  const target = leetcodeUrl(slug ?? '');

  function close() {
    // Launched via push over the tabs; back() returns to the launcher. If the
    // stack somehow can't pop, fall back to Home.
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  // In-page Back walks the WebView history; the header Close exits the flow.
  function onPageBack() {
    if (canGoBack) webRef.current?.goBack();
    else close();
  }

  function onNavStateChange(nav: WebViewNavigation) {
    setCanGoBack(nav.canGoBack);
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ThemedView type="backgroundElement" style={styles.header}>
          <Pressable
            onPress={onPageBack}
            hitSlop={8}
            accessibilityRole="button"
            style={({ pressed }) => [styles.headerBtn, { opacity: pressed ? 0.6 : 1 }]}>
            <ThemedText type="smallBold">{canGoBack ? '‹ Back' : 'Close'}</ThemedText>
          </Pressable>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.headerTitle}>
            {slug ? slug : 'LeetCode'}
          </ThemedText>
          <Pressable
            onPress={close}
            hitSlop={8}
            accessibilityRole="button"
            style={({ pressed }) => [styles.headerBtn, { opacity: pressed ? 0.6 : 1 }]}>
            <ThemedText type="smallBold" style={{ color: theme.accent }}>
              Done
            </ThemedText>
          </Pressable>
        </ThemedView>

        <ThemedView style={styles.webWrap}>
          {!slug ? (
            <ThemedView style={styles.center}>
              <ThemedText type="small" themeColor="textSecondary">
                No problem selected.
              </ThemedText>
            </ThemedView>
          ) : (
            <>
              <WebView
                ref={webRef}
                source={{ uri: target }}
                originWhitelist={['https://*']}
                onNavigationStateChange={onNavStateChange}
                onLoadStart={() => setLoading(true)}
                onLoadEnd={() => setLoading(false)}
                startInLoadingState
                style={styles.web}
              />
              {loading && (
                <ThemedView style={styles.loadingOverlay} pointerEvents="none">
                  <ActivityIndicator color={theme.accent} />
                </ThemedView>
              )}
            </>
          )}
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
  headerBtn: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
  },
  webWrap: {
    flex: 1,
  },
  web: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
});
