import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { SectionTitle } from '@/components/ui/section-title';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { TrackMark } from '@/components/ui/track-mark';
import { WeekStrip } from '@/components/week-strip';
import { getTrack, getTracks } from '@/content';
import { Spacing } from '@/constants/theme';
import { topicForTag } from '@/constants/topics';
import { getActivity, getStreakDates } from '@/db/activity';
import { getAllAttempts, localDateString } from '@/db/attempts';
import { getConfig } from '@/db/config';
import { getProgressMap } from '@/db/lessons';
import { doneThisWeek, getPlan } from '@/db/plan';
import { getDueReviews } from '@/db/review';
import { useLive } from '@/hooks/use-live';
import { dailyTotals } from '@/lib/insights';
import { titleFromSlug } from '@/lib/leetcode';
import { openProblem } from '@/lib/openProblem';
import { lessonState } from '@/lib/lessonProgress';
import { getDailyPicks } from '@/lib/picker';
import { buildPlan, getPreset, planLessons } from '@/lib/plan';
import { computeStreak } from '@/lib/streak';
import { addDays } from '@/lib/spacedRepetition';
import { syncFromWorker } from '@/lib/sync';
import { getWeaknessMap } from '@/lib/weakness';
import { WHY_DESIGN, WHY_REVIEW, whyLesson, whyPick } from '@/lib/why';
import { activeTracks, DEFAULT_GOAL_MINUTES, suggestLessons } from '@/lib/today';

const pickStreak = (s: ReturnType<typeof computeStreak>, today: string) => ({
  streak: s.days,
  freezesLeft: s.freezesLeft,
  /** A freeze covered the day before today. */
  savedYesterday: s.frozen.includes(addDays(today, -1)),
  frozen: new Set(s.frozen),
});

async function loadHome() {
  const today = localDateString();
  const [config, streakDates, progress, reviews, activity, attempts, plan, weakness] = await Promise.all([
    getConfig(),
    getStreakDates(),
    getProgressMap(),
    getDueReviews(today),
    getActivity(today),
    getAllAttempts(),
    getPlan(),
    getWeaknessMap(),
  ]);
  // While an interview is ahead, its plan sets the goal and the lessons.
  const ahead = plan && plan.date > today ? plan : null;
  const goal = ahead?.minutes_per_day ?? config?.daily_goal_minutes ?? DEFAULT_GOAL_MINUTES;
  const built = ahead ? buildPlan({ preset: ahead.preset, date: ahead.date, minutesPerDay: goal, from: localDateString(new Date(ahead.created_at)), done: (await doneThisWeek(today)).practice }, getTracks(), progress, today) : null;
  const totals = dailyTotals(activity, attempts.filter((a) => a.date === today)).get(today);
  const lessons = built
    ? planLessons(built, progress, goal / 2).map(({ track, lesson }) => ({ track: getTrack(track)!, lesson, resuming: lessonState(lesson, progress) === 'in-progress', planned: true }))
    : suggestLessons(activeTracks(getTracks(), config?.active_tracks ?? null), progress, goal, today).map((l) => ({ ...l, planned: false }));
  return {
    today,
    weakness,
    counted: new Set(streakDates),
    ...pickStreak(computeStreak(streakDates, today), today),
    plan: ahead && built ? { title: ahead.company ?? getPreset(ahead.preset).title, daysLeft: built.daysLeft } : null,
    safeToday: streakDates.includes(today),
    goal,
    minutes: Math.round(totals?.minutes ?? 0),
    reviews: reviews.filter((r) => r.kind === 'exercise').length,
    designAreas: reviews.filter((r) => r.kind === 'rubric').length,
    lessons: lessons.map((l) => ({ ...l, why: whyLesson(l, progress) })),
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

  const picksDone = !picks.failed && (picks.data?.every((p) => p.done) ?? false);
  const nothingLeft = data.lessons.length === 0 && data.reviews === 0 && data.designAreas === 0 && picksDone;
  // The highlighter marks one thing only: what to do next.
  const first = data.reviews > 0 ? 'review' : data.designAreas > 0 ? 'design' : data.lessons[0]?.lesson.id;
  return (
    <Screen tab>
      <View style={styles.hero}>
        <View style={styles.streak} accessible accessibilityLabel={`${data.streak} day streak`}>
          <ThemedText type="title">{data.streak}</ThemedText>
          <ThemedText type="heading" style={styles.flex}>
            {data.streak === 0 ? 'Start a streak today' : `day${data.streak === 1 ? '' : 's'} in a row`}
          </ThemedText>
        </View>
        <WeekStrip today={data.today} counted={data.counted} frozen={data.frozen} />
        <ThemedText type="small" themeColor="textSecondary">
          {data.safeToday ? 'Today is counted.' : 'Finish one lesson, drill or problem to count today.'}
          {data.savedYesterday ? ' A freeze covered yesterday.' : ''}
          {data.streak > 0 ? (data.freezesLeft === 0 ? ' No freezes left this month.' : ` ${data.freezesLeft} freeze${data.freezesLeft === 1 ? '' : 's'} left this month.`) : ''}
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

      {data.plan ? (
        <Row title={data.plan.title} subtitle={`Interview in ${data.plan.daysLeft} day${data.plan.daysLeft === 1 ? '' : 's'}`} trailing="Plan" onPress={() => router.push('/plan')} />
      ) : null}

      <SectionTitle>Today</SectionTitle>
      {data.reviews > 0 ? (
        <Row
          title={`Review ${data.reviews} missed question${data.reviews === 1 ? '' : 's'}`}
          subtitle={`About ${Math.max(1, Math.round(Math.min(data.reviews, 20) * 0.75))} min`}
          why={WHY_REVIEW}
          highlight={first === 'review'}
          leading={<TrackMark id="review" />}
          trailing="Start"
          onPress={() => router.push('/review')}
        />
      ) : null}
      {data.designAreas > 0 ? (
        <Row
          title={`Revisit ${data.designAreas} weak design area${data.designAreas === 1 ? '' : 's'}`}
          subtitle="System design"
          why={WHY_DESIGN}
          highlight={first === 'design'}
          leading={<TrackMark id="system-design" />}
          trailing="Open"
          onPress={() => router.push('/design')}
        />
      ) : null}
      {data.lessons.map(({ track, lesson, resuming, why }) => (
        <Row
          key={lesson.id}
          title={lesson.title}
          subtitle={`${track.title} · ${lesson.minutes} min`}
          why={why}
          highlight={first === lesson.id}
          leading={<TrackMark id={track.id} />}
          trailing={resuming ? 'Resume' : first === lesson.id ? 'Start' : '›'}
          onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: lesson.id } })}
        />
      ))}
      {(picks.data ?? []).map((p) => (
        <Row
          key={p.problem_slug}
          title={titleFromSlug(p.problem_slug)}
          subtitle={`LeetCode · ${p.difficulty}`}
          why={p.done ? undefined : whyPick(p, data.weakness, topicForTag)}
          leading={<TrackMark id="leetcode" />}
          trailing={p.done ? 'Done ✓' : '›'}
          dimmed={p.done}
          onPress={() => openProblem(p.problem_slug)}
        />
      ))}
      {!picks.data && !picks.failed ? <Loading label="Choosing LeetCode problems" /> : null}
      {picks.failed ? (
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
  flex: { flex: 1 },
  hero: { gap: Spacing.gap },
  streak: { flexDirection: 'row', alignItems: 'center', gap: Spacing.gap },
  goal: { gap: Spacing.two, marginTop: Spacing.one },
  goalText: { flexDirection: 'row', justifyContent: 'space-between' },
});
