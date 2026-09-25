import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { computeStreak, getSolvedDates, subscribeAttempts } from '@/db/attempts';
import { useTheme } from '@/hooks/use-theme';
import { getDailyPicks, type DailyPick } from '@/lib/picker';
import { syncFromWorker } from '@/lib/sync';

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [streak, setStreak] = useState<number | null>(null);
  const [picks, setPicks] = useState<DailyPick[]>([]);
  const mounted = useRef(true);

  const refresh = useCallback(() => {
    getSolvedDates()
      .then((dates) => {
        if (mounted.current) setStreak(computeStreak(dates));
      })
      .catch(() => {
        if (mounted.current) setStreak(0);
      });
    // Candidate pool is empty pre-company-tags, so this is best-effort: due
    // resurface items still surface. Tapping one opens it on LeetCode.
    getDailyPicks([])
      .then((p) => {
        if (mounted.current) setPicks(p);
      })
      .catch(() => {
        if (mounted.current) setPicks([]);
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
  // log screen may not emit a focus event on a persistent native tab.
  useEffect(() => {
    mounted.current = true;
    const unsubscribe = subscribeAttempts(refresh);
    return () => {
      mounted.current = false;
      unsubscribe();
    };
  }, [refresh]);

  const days = streak ?? 0;
  const unit = days === 1 ? 'day' : 'days';

  const openSolve = useCallback(
    (slug: string) => {
      router.push({ pathname: '/solve', params: { slug } });
    },
    [router],
  );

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
            Solve one problem today to keep it going.
          </ThemedText>
        </ThemedView>

        {picks.length > 0 && (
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
        )}

        <Link href="/log" asChild>
          <Pressable
            style={({ pressed }) => [
              styles.logButton,
              { borderColor: theme.text, opacity: pressed ? 0.6 : 1 },
            ]}>
            <ThemedText type="smallBold">Log an attempt</ThemedText>
          </Pressable>
        </Link>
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
  logButton: {
    alignSelf: 'stretch',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
    borderWidth: 1,
  },
});
