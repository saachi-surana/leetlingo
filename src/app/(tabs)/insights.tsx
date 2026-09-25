import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import {
  getAllAttempts,
  subscribeAttempts,
  type Attempt,
  type AttemptResult,
} from '@/db/attempts';
import { useTheme } from '@/hooks/use-theme';

type TagCount = { tag: string; count: number };
type ResultCount = { result: AttemptResult; label: string; count: number };

/** Count attempts per tag across all attempts, most frequent first. Pure. */
export function tagBreakdown(attempts: readonly Attempt[]): TagCount[] {
  const counts = new Map<string, number>();
  for (const attempt of attempts) {
    for (const tag of attempt.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

// Fixed display order + labels for every result value, so the outcome
// breakdown lists all buckets (including zero-count ones) in a stable order.
const RESULT_LABELS: { result: AttemptResult; label: string }[] = [
  { result: 'optimal', label: 'Optimal' },
  { result: 'solved', label: 'Solved' },
  { result: 'needed_hints', label: 'Needed Hints' },
  { result: 'couldnt_solve', label: "Couldn't Solve" },
];

const RESULT_LABEL: Record<AttemptResult, string> = Object.fromEntries(
  RESULT_LABELS.map(({ result, label }) => [result, label]),
) as Record<AttemptResult, string>;

/** Count attempts per result value, in fixed order. Pure. */
export function resultBreakdown(attempts: readonly Attempt[]): ResultCount[] {
  const counts = new Map<AttemptResult, number>();
  for (const attempt of attempts) {
    counts.set(attempt.result, (counts.get(attempt.result) ?? 0) + 1);
  }
  return RESULT_LABELS.map(({ result, label }) => ({
    result,
    label,
    count: counts.get(result) ?? 0,
  }));
}

type ProblemGroup = {
  slug: string;
  attempts: Attempt[]; // oldest -> newest
  count: number;
  latestResult: AttemptResult;
  latestDate: string;
};

/**
 * Group attempts by problem slug. Within each group, attempts are ordered
 * oldest -> newest (so history reads top-to-bottom chronologically); groups are
 * ordered by most-recent attempt first. Pure. getAllAttempts returns rows
 * newest-first, but this sorts explicitly so it is order-independent.
 */
export function problemBreakdown(attempts: readonly Attempt[]): ProblemGroup[] {
  const bySlug = new Map<string, Attempt[]>();
  for (const attempt of attempts) {
    const list = bySlug.get(attempt.problem_slug);
    if (list) list.push(attempt);
    else bySlug.set(attempt.problem_slug, [attempt]);
  }

  const groups: ProblemGroup[] = [];
  for (const [slug, list] of bySlug) {
    const ordered = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const latest = ordered[ordered.length - 1];
    groups.push({
      slug,
      attempts: ordered,
      count: ordered.length,
      latestResult: latest.result,
      latestDate: latest.date,
    });
  }

  return groups.sort(
    (a, b) => b.latestDate.localeCompare(a.latestDate) || a.slug.localeCompare(b.slug),
  );
}

function formatDuration(sec: number): string {
  if (sec <= 0) return '0m';
  const m = Math.round(sec / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

export default function InsightsScreen() {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const mounted = useRef(true);

  const toggleProblem = useCallback((slug: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }, []);

  const refresh = useCallback(() => {
    getAllAttempts()
      .then((rows) => {
        if (mounted.current) setAttempts(rows);
      })
      .catch(() => {
        if (mounted.current) setAttempts([]);
      });
  }, []);

  useFocusEffect(refresh);

  useEffect(() => {
    mounted.current = true;
    const unsubscribe = subscribeAttempts(refresh);
    return () => {
      mounted.current = false;
      unsubscribe();
    };
  }, [refresh]);

  const topics = attempts ? tagBreakdown(attempts) : [];
  const results = attempts ? resultBreakdown(attempts) : [];
  const problems = attempts ? problemBreakdown(attempts) : [];
  const topicMax = topics.length > 0 ? topics[0].count : 0;
  const resultMax = results.reduce((m, r) => Math.max(m, r.count), 0);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}>
          <ThemedText type="subtitle">Insights</ThemedText>

          {attempts === null ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>
              Loading…
            </ThemedText>
          ) : attempts.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>
              No attempts yet. Log a problem to see your breakdown.
            </ThemedText>
          ) : (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                Attempts by outcome
              </ThemedText>
              <View style={styles.list}>
                {results.map((row) => (
                  <Bar key={row.result} label={row.label} count={row.count} max={resultMax} />
                ))}
              </View>

              <ThemedText type="small" themeColor="textSecondary" style={styles.sectionGap}>
                Attempts by topic
              </ThemedText>
              <View style={styles.list}>
                {topics.map((row) => (
                  <Bar key={row.tag} label={row.tag} count={row.count} max={topicMax} />
                ))}
              </View>

              <ThemedText type="small" themeColor="textSecondary" style={styles.sectionGap}>
                By problem
              </ThemedText>
              <View style={styles.list}>
                {problems.map((group) => (
                  <ProblemRow
                    key={group.slug}
                    group={group}
                    expanded={expanded.has(group.slug)}
                    onToggle={() => toggleProblem(group.slug)}
                  />
                ))}
              </View>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function ProblemRow({
  group,
  expanded,
  onToggle,
}: {
  group: ProblemGroup;
  expanded: boolean;
  onToggle: () => void;
}) {
  const theme = useTheme();
  const attemptLabel = group.count === 1 ? 'attempt' : 'attempts';
  return (
    <ThemedView type="backgroundElement" style={styles.problemCard}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={({ pressed }) => [styles.problemHeader, { opacity: pressed ? 0.7 : 1 }]}>
        <View style={styles.problemHeaderText}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {group.slug}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {group.count} {attemptLabel} · latest: {RESULT_LABEL[group.latestResult]}
          </ThemedText>
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {expanded ? '▲' : '▼'}
        </ThemedText>
      </Pressable>

      {expanded && (
        <View style={[styles.historyList, { borderTopColor: theme.backgroundSelected }]}>
          {group.attempts.map((attempt) => (
            <View key={attempt.id} style={styles.historyRow}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.historyDate}>
                {attempt.date}
              </ThemedText>
              <ThemedText type="small" style={styles.historyResult}>
                {RESULT_LABEL[attempt.result]}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.historyMeta}>
                {formatDuration(attempt.time_spent_sec)}
                {attempt.hints_used > 0 ? ` · ${attempt.hints_used}h` : ''}
              </ThemedText>
            </View>
          ))}
        </View>
      )}
    </ThemedView>
  );
}

function Bar({ label, count, max }: { label: string; count: number; max: number }) {
  const theme = useTheme();
  const fraction = max > 0 ? count / max : 0;
  return (
    <ThemedView style={styles.row}>
      <View style={styles.rowHeader}>
        <ThemedText type="smallBold" numberOfLines={1} style={styles.rowTag}>
          {label}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {count}
        </ThemedText>
      </View>
      <View style={[styles.track, { backgroundColor: theme.backgroundElement }]}>
        <View
          style={[
            styles.fill,
            { backgroundColor: theme.accent, width: `${Math.max(4, fraction * 100)}%` },
          ]}
        />
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    alignSelf: 'stretch',
  },
  scroll: {
    flex: 1,
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingBottom: BottomTabInset + Spacing.four,
  },
  empty: {
    marginTop: Spacing.four,
    textAlign: 'center',
  },
  sectionGap: {
    marginTop: Spacing.four,
  },
  list: {
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  row: {
    gap: Spacing.two,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  rowTag: {
    flexShrink: 1,
  },
  track: {
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 6,
  },
  problemCard: {
    borderRadius: Spacing.two,
    overflow: 'hidden',
  },
  problemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    padding: Spacing.three,
    minHeight: 44,
  },
  problemHeaderText: {
    flexShrink: 1,
    gap: Spacing.half,
  },
  historyList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  historyDate: {
    width: 96,
  },
  historyResult: {
    flex: 1,
  },
  historyMeta: {
    textAlign: 'right',
  },
});
