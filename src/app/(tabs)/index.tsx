import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { getTracks } from '@/content';
import { Spacing } from '@/constants/theme';
import { getActivity, getStreakDates } from '@/db/activity';
import { computeStreak, getAllAttempts, localDateString } from '@/db/attempts';
import { getConfig } from '@/db/config';
import { getProgressMap } from '@/db/lessons';
import { getDueReviews } from '@/db/review';
import { useLive } from '@/hooks/use-live';
import { dailyTotals } from '@/lib/insights';
import { leetcodeUrl, titleFromSlug } from '@/lib/leetcode';
import { getDailyPicks } from '@/lib/picker';
import { syncFromWorker } from '@/lib/sync';
import { activeTracks, DEFAULT_GOAL_MINUTES, suggestLessons } from '@/lib/today';

async function loadHome() {
  const today = localDateString();
  const [config, streakDates, progress, reviews, activity, attempts] = await Promise.all([
    getConfig(),
    getStreakDates(),
    getProgressMap(),
    getDueReviews(today),
    getActivity(today),
    getAllAttempts(),
  ]);
  const goal = config?.daily_goal_minutes ?? DEFAULT_GOAL_MINUTES;
  const totals = dailyTotals(activity, attempts.filter((a) => a.date === today)).get(today);
  return {
    streak: computeStreak(streakDates),
    safeToday: streakDates.includes(today),
    goal,
    minutes: Math.round(totals?.minutes ?? 0),
    reviews: reviews.filter((r) => r.kind === 'exercise').length,
    designAreas: reviews.filter((r) => r.kind === 'rubric').length,
    lessons: suggestLessons(activeTracks(getTracks(), config?.active_tracks ?? null), progress, goal, today),
    hasWorker: Boolean(config?.worker_url),
  };
}

export default function HomeScreen() {
  const router = useRouter();
  const { data, failed, reload } = useLive(loadHome);
  // The catalog can take a while on first load, so picks never hold up the rest.
  const picks = useLive(getDailyPicks as () => ReturnType<typeof getDailyPicks>);

  useEffect(() => {
    syncFromWorker().catch(() => {});
  }, []);

  if (!data) {
    return (
      <Screen tab>
        {failed ? <Message title="Could not load your progress" body="Your data is still on this phone." action="Try again" onAction={reload} /> : <Loading />}
      </Screen>
    );
  }

  const nothingLeft = data.lessons.length === 0 && data.reviews === 0 && data.designAreas === 0 && (picks.data ?? []).every((p) => p.done);
  return (
    <Screen tab>
      <View style={styles.hero}>
        <ThemedText type="title" accessibilityLabel={`${data.streak} day streak`}>
          🔥 {data.streak}
        </ThemedText>
        <ThemedText type="heading">{data.streak === 0 ? 'Start a streak today' : `day${data.streak === 1 ? '' : 's'} in a row`}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {data.safeToday ? 'Today is counted.' : 'Finish one lesson, drill or problem to count today.'}
        </ThemedText>
      </View>

      <View style={styles.goal}>
        <View style={styles.goalText}>
          <ThemedText type="smallBold">Daily goal</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {data.minutes} of {data.goal} min
          </ThemedText>
        </View>
        <ProgressBar value={data.minutes / data.goal} label={`Daily goal, ${data.minutes} of ${data.goal} minutes`} />
      </View>

      <ThemedText type="heading" accessibilityRole="header">
        Today
      </ThemedText>
      {data.reviews > 0 ? (
        <Row
          title={`Review ${data.reviews} missed question${data.reviews === 1 ? '' : 's'}`}
          subtitle={`About ${Math.max(1, Math.round(Math.min(data.reviews, 20) * 0.75))} min`}
          trailing="Start"
          onPress={() => router.push('/review')}
        />
      ) : null}
      {data.designAreas > 0 ? (
        <Row
          title={`Revisit ${data.designAreas} weak design area${data.designAreas === 1 ? '' : 's'}`}
          subtitle="System design"
          trailing="Open"
          onPress={() => router.push('/design')}
        />
      ) : null}
      {data.lessons.map(({ track, lesson, resuming }) => (
        <Row
          key={lesson.id}
          title={lesson.title}
          subtitle={`${track.title} · ${lesson.minutes} min`}
          trailing={resuming ? 'Resume' : 'Start'}
          onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: lesson.id } })}
        />
      ))}
      {(picks.data ?? []).map((p) => (
        <Row
          key={p.problem_slug}
          title={titleFromSlug(p.problem_slug)}
          subtitle={`LeetCode · ${p.difficulty}${p.reason === 'resurface' ? ' · review' : ''}`}
          trailing={p.done ? 'Done ✓' : 'Solve'}
          dimmed={p.done}
          onPress={() => WebBrowser.openBrowserAsync(leetcodeUrl(p.problem_slug)).catch(() => {})}
        />
      ))}
      {data.hasWorker && !picks.data && !picks.failed ? <Loading label="Choosing LeetCode problems" /> : null}
      {data.hasWorker && picks.failed ? (
        <ThemedText type="small" themeColor="textSecondary">
          LeetCode picks could not be loaded. They will be tried again next time.
        </ThemedText>
      ) : null}
      {nothingLeft ? <Message title="All done for today" body="Anything you missed comes back when it is due." /> : null}
      <Button label="Browse all practice" variant="secondary" onPress={() => router.navigate('/practice')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: Spacing.one, paddingVertical: Spacing.three },
  center: { textAlign: 'center' },
  goal: { gap: Spacing.two },
  goalText: { flexDirection: 'row', justifyContent: 'space-between' },
});
