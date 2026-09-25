import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { computeStreak, getSolvedDates, subscribeAttempts } from '@/db/attempts';
import { useTheme } from '@/hooks/use-theme';
import { syncFromWorker } from '@/lib/sync';

export default function HomeScreen() {
  const theme = useTheme();
  const [streak, setStreak] = useState<number | null>(null);
  const mounted = useRef(true);

  const refresh = useCallback(() => {
    getSolvedDates()
      .then((dates) => {
        if (mounted.current) setStreak(computeStreak(dates));
      })
      .catch(() => {
        if (mounted.current) setStreak(0);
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

        <Link href="/log" asChild>
          <Pressable
            style={({ pressed }) => [
              styles.logButton,
              { backgroundColor: theme.text, opacity: pressed ? 0.6 : 1 },
            ]}>
            <ThemedText type="smallBold" style={{ color: theme.background }}>
              Log an attempt
            </ThemedText>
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
  logButton: {
    alignSelf: 'stretch',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
  },
});
