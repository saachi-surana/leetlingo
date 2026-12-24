import { useFocusEffect, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { getStreakDates, subscribeActivity } from '@/db/activity';
import { computeStreak, subscribeAttempts } from '@/db/attempts';
import { getConfig, subscribeConfig } from '@/db/config';
import { useTheme } from '@/hooks/use-theme';
import { leetcodeUrl } from '@/lib/leetcode';
import { getDailyPicks, type DailyPick } from '@/lib/picker';
import { syncFromWorker } from '@/lib/sync';

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [streak, setStreak] = useState<number | null>(null);
  const [picks, setPicks] = useState<DailyPick[]>([]);
  // Distinguish "still fetching/syncing the catalog" from "synced but empty" so
  // Home never leaves the user staring at a blank picks area with no reason.
  const [picksLoading, setPicksLoading] = useState(true);
  const [hasWorkerUrl, setHasWorkerUrl] = useState<boolean | null>(null);
  const mounted = useRef(true);

  const refresh = useCallback(() => {
    getStreakDates()
      .then((dates) => {
        if (mounted.current) setStreak(computeStreak(dates));
      })
      .catch(() => {
        if (mounted.current) setStreak(0);
      });
    // Whether a Worker URL is configured decides the empty-state message: no URL
    // means picks can never populate until the user sets one.
    getConfig()
      .then((config) => {
        if (mounted.current) setHasWorkerUrl(Boolean(config?.worker_url));
      })
      .catch(() => {
        if (mounted.current) setHasWorkerUrl(false);
      });
    // Picks are drawn from the local catalog (getDailyPicks pulls it from the
    // Worker on demand); resurface items surface even before it loads. Tapping
    // one opens it in the system in-app browser. Flag loading so the UI can show
    // a spinner while the first catalog sync runs.
    setPicksLoading(true);
    getDailyPicks()
      .then((p) => {
        if (mounted.current) setPicks(p);
      })
      .catch(() => {
        if (mounted.current) setPicks([]);
      })
      .finally(() => {
        if (mounted.current) setPicksLoading(false);
      });
  }, []);

  // Recompute when the tab regains focus (tab-tap path), and opportunistically
  // pull new auto attempts from the Worker — debounced, so frequent focus
  // events do not hammer it. subscribeAttempts refreshes the streak after any
  // rows the sync inserts.
  useFocusEffect(
    useCallback(() => {
      refresh();
      syncFromWorker().catch(() => {});
    }, [refresh]),
  );

  // ...and whenever an attempt is logged, since a programmatic return from the
  // log screen may not emit a focus event on a persistent native tab. Same for
  // config changes (e.g. skill_level retuned in the Settings tab) — the picks
  // depend on skill_level, and native-tab focus is unreliable on tab return.
  useEffect(() => {
    mounted.current = true;
    const unsubscribeAttempts = subscribeAttempts(refresh);
    const unsubscribeActivity = subscribeActivity(refresh);
    const unsubscribeConfig = subscribeConfig(refresh);
    return () => {
      mounted.current = false;
      unsubscribeAttempts();
      unsubscribeActivity();
      unsubscribeConfig();
    };
  }, [refresh]);

  const days = streak ?? 0;
  const unit = days === 1 ? 'day' : 'days';

  // Open the problem in the system in-app browser (SFSafariViewController on
  // iOS / Chrome Custom Tabs on Android). It shares the system cookie jar, so a
  // logged-in LeetCode session and Cloudflare's Turnstile check work normally —
  // unlike an embedded WebView, which Cloudflare refuses.
  const openSolve = useCallback((slug: string) => {
    WebBrowser.openBrowserAsync(leetcodeUrl(slug)).catch(() => {});
  }, []);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedView style={styles.heroSection}>
          <ThemedText type="title" style={styles.streak}>
            🔥 {streak === null ? '—' : days}
          </ThemedText>
          <ThemedText type="subtitle" style={styles.subtitle}>
            {days === 0 ? 'No streak yet' : `${days} ${unit} streak`}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.caption}>
            Finish one lesson or problem today to keep it going.
          </ThemedText>
        </ThemedView>

        {picks.length > 0 ? (
          <ThemedView style={styles.picksSection}>
            <ThemedText type="smallBold" style={styles.picksHeading}>
              Today’s picks
            </ThemedText>
            {picks.map((p) => (
              <Pressable
                key={p.problem_slug}
                onPress={() => openSolve(p.problem_slug)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.pickRow,
                  { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.6 : 1 },
                ]}>
                <ThemedView style={styles.pickText}>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {p.problem_slug}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {p.difficulty}
                    {p.reason === 'resurface' ? ' · review' : ''}
                  </ThemedText>
                </ThemedView>
                <ThemedText type="small" themeColor="textSecondary">
                  Solve ›
                </ThemedText>
              </Pressable>
            ))}
          </ThemedView>
        ) : (
          // Empty picks: say why. Syncing (spinner), no Worker URL (actionable
          // hint), or synced-but-nothing-due — never a silent blank.
          <ThemedView style={styles.picksSection}>
            <ThemedText type="smallBold" style={styles.picksHeading}>
              Today’s picks
            </ThemedText>
            {picksLoading ? (
              <ThemedView style={styles.picksStatus}>
                <ActivityIndicator color={theme.accent} />
                <ThemedText type="small" themeColor="textSecondary">
                  Loading your problem catalog…
                </ThemedText>
              </ThemedView>
            ) : hasWorkerUrl === false ? (
              <ThemedText type="small" themeColor="textSecondary">
                Set your Worker URL in Settings to load the problem catalog and
                get daily picks.
              </ThemedText>
            ) : (
              <ThemedText type="small" themeColor="textSecondary">
                No picks due right now. Find a problem below to start one.
              </ThemedText>
            )}
          </ThemedView>
        )}

        <Pressable
          onPress={() => router.push('/search')}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.primaryButton,
            { backgroundColor: theme.text, opacity: pressed ? 0.6 : 1 },
          ]}>
          <ThemedText type="smallBold" style={{ color: theme.background }}>
            Find a problem
          </ThemedText>
        </Pressable>

        <Pressable
          onPress={() => router.push('/learn')}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.logButton,
            { borderColor: theme.text, opacity: pressed ? 0.6 : 1 },
          ]}>
          <ThemedText type="smallBold">Learn a concept</ThemedText>
        </Pressable>

        <Pressable
          onPress={() => router.push('/log')}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.logButton,
            { borderColor: theme.text, opacity: pressed ? 0.6 : 1 },
          ]}>
          <ThemedText type="smallBold">Log an attempt</ThemedText>
        </Pressable>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    gap: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.three,
    maxWidth: MaxContentWidth,
  },
  heroSection: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    gap: Spacing.two,
  },
  streak: {
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
  },
  caption: {
    textAlign: 'center',
  },
  picksSection: {
    alignSelf: 'stretch',
    gap: Spacing.two,
  },
  picksHeading: {
    marginBottom: Spacing.one,
  },
  picksStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
  },
  pickText: {
    flex: 1,
    backgroundColor: 'transparent',
    gap: Spacing.half,
  },
  primaryButton: {
    alignSelf: 'stretch',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
  },
  logButton: {
    alignSelf: 'stretch',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
    borderWidth: 1,
  },
});
