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
import { getTrack, getTracks } from '@/content';
import { Spacing } from '@/constants/theme';
import { getActivity, getStreakDates } from '@/db/activity';
import { getAllAttempts, localDateString } from '@/db/attempts';
import { getConfig } from '@/db/config';
import { getProgressMap } from '@/db/lessons';
import { getPlan } from '@/db/plan';
import { getDueReviews } from '@/db/review';
import { useLive } from '@/hooks/use-live';
import { dailyTotals } from '@/lib/insights';
import { leetcodeUrl, titleFromSlug } from '@/lib/leetcode';
import { lessonState } from '@/lib/lessonProgress';
import { getDailyPicks } from '@/lib/picker';
import { buildPlan, getPreset, planLessons } from '@/lib/plan';
import { computeStreak } from '@/lib/streak';
import { addDays } from '@/lib/spacedRepetition';
import { syncFromWorker } from '@/lib/sync';
import { activeTracks, DEFAULT_GOAL_MINUTES, suggestLessons } from '@/lib/today';

const pickStreak = (s: ReturnType<typeof computeStreak>, today: string) => ({
  streak: s.days,
  freezesLeft: s.freezesLeft,
  /** A freeze covered the day before today. */
  savedYesterday: s.frozen.includes(addDays(today, -1)),
});

async function loadHome() {
  const today = localDateString();
  const [config, streakDates, progress, reviews, activity, attempts, plan] = await Promise.all([
    getConfig(),
    getStreakDates(),
    getProgressMap(),
    getDueReviews(today),
    getActivity(today),
    getAllAttempts(),
    getPlan(),
  ]);
  // While an interview is ahead, its plan sets the goal and the lessons.
  const ahead = plan && plan.date > today ? plan : null;
  const goal = ahead?.minutes_per_day ?? config?.daily_goal_minutes ?? DEFAULT_GOAL_MINUTES;
  const built = ahead ? buildPlan({ preset: ahead.preset, date: ahead.date, minutesPerDay: goal }, getTracks(), progress, today) : null;
  const totals = dailyTotals(activity, attempts.filter((a) => a.date === today)).get(today);
  return {
    ...pickStreak(computeStreak(streakDates, today), today),
    plan: ahead && built ? { title: ahead.company ?? getPreset(ahead.preset).title, daysLeft: built.daysLeft } : null,
    safeToday: streakDates.includes(today),
    goal,
    minutes: Math.round(totals?.minutes ?? 0),
    reviews: reviews.filter((r) => r.kind === 'exercise').length,
    designAreas: reviews.filter((r) => r.kind === 'rubric').length,
    lessons: built
      ? planLessons(built, progress, goal / 2).map(({ track, lesson }) => ({ track: getTrack(track)!, lesson, resuming: lessonState(lesson, progress) === 'in-progress' }))
      : suggestLessons(activeTracks(getTracks(), config?.active_tracks ?? null), progress, goal, today),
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
        {data.streak > 0 ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {data.savedYesterday ? 'A freeze covered yesterday. ' : ''}
            {data.freezesLeft === 0 ? 'No freezes left this month.' : `${data.freezesLeft} freeze${data.freezesLeft === 1 ? '' : 's'} left this month.`}
          </ThemedText>
        ) : null}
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

      {data.plan ? (
        <Row title={data.plan.title} subtitle={`Interview in ${data.plan.daysLeft} day${data.plan.daysLeft === 1 ? '' : 's'}`} trailing="Plan" onPress={() => router.push('/plan')} />
      ) : null}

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
