import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { InlineText } from '@/components/rich-text';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { getLesson } from '@/content';
import { Spacing } from '@/constants/theme';
import { getActivity } from '@/db/activity';
import { getAllAttempts, localDateString } from '@/db/attempts';
import { getExerciseAttempts } from '@/db/lessons';
import { getAllReviewItems } from '@/db/review';
import { useLive } from '@/hooks/use-live';
import { formatMinutes } from '@/lib/insights';
import { advice, weeklyReview } from '@/lib/weeklyReview';

const SHOWN = 8;

async function loadWeek() {
  const [activity, attempts, answers, reviews] = await Promise.all([getActivity(), getAllAttempts(), getExerciseAttempts(), getAllReviewItems()]);
  const review = weeklyReview({ activity, attempts, answers, reviews }, localDateString());
  // Only the lessons of the few questions shown are loaded.
  const missed = review.open.slice(0, SHOWN).flatMap((o) => {
    const lesson = getLesson(o.lesson_id);
    const exercise = lesson?.exercises.find((e) => e.id === o.exercise_id);
    return lesson && exercise ? [{ ...o, title: lesson.title, prompt: exercise.prompt }] : [];
  });
  return { review, missed };
}

const percent = (v: number | null) => (v === null ? '–' : `${Math.round(v * 100)}%`);

const rightOf = (t: { accuracy: number | null; answered: number }) => (t.accuracy === null ? '–' : `${percent(t.accuracy)} of ${t.answered}`);

export default function WeekScreen() {
  const router = useRouter();
  const { data, failed, reload } = useLive(loadWeek);
  if (!data) return <Screen>{failed ? <Message title="Could not load this week" action="Try again" onAction={reload} /> : <Loading />}</Screen>;
  const { review: r, missed } = data;
  return (
    <Screen>
      {advice(r).map((line) => (
        <ThemedText key={line} type="body">
          {line}
        </ThemedText>
      ))}

      <ThemedText type="heading" accessibilityRole="header">
        Since Monday
      </ThemedText>
      <Compare label="Time" now={formatMinutes(r.current.minutes)} before={formatMinutes(r.previous.minutes)} />
      <Compare label="Things finished" now={String(r.current.finished)} before={String(r.previous.finished)} />
      <Compare label="Days practiced" now={String(r.current.daysActive)} before={String(r.previous.daysActive)} />
      <Compare label="Questions right" now={rightOf(r.current)} before={rightOf(r.previous)} />
      <ThemedText type="small" themeColor="textSecondary">
        Compared with the same days of last week.
      </ThemedText>

      {r.skills.length > 0 ? (
        <>
          <ThemedText type="heading" accessibilityRole="header">
            Skills this week
          </ThemedText>
          {r.skills.slice(0, SHOWN).map((s) => (
            <Compare key={`${s.track}-${s.skill}`} label={s.skill} now={percent(s.accuracy)} before={s.before === null ? 'new' : percent(s.before)} />
          ))}
        </>
      ) : null}

      {missed.length > 0 ? (
        <>
          <ThemedText type="heading" accessibilityRole="header">
            Still open
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Missed this week, and not answered correctly since.
          </ThemedText>
          {missed.map((m) => (
            <Row
              key={m.exercise_id}
              title={m.title}
              trailing={m.misses > 1 ? `${m.misses}×` : undefined}
              accessibilityLabel={`${m.title}. Missed ${m.misses} time${m.misses === 1 ? '' : 's'}. Opens the lesson.`}
              onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: m.lesson_id } })}>
              <InlineText type="small" themeColor="textSecondary" numberOfLines={3} text={m.prompt} />
            </Row>
          ))}
        </>
      ) : null}

      {r.dueSoon > 0 ? (
        <ThemedText type="body">
          {r.dueSoon} review{r.dueSoon === 1 ? '' : 's'} due in the next 7 days.
        </ThemedText>
      ) : null}
      <Button label="Review now" onPress={() => router.push('/review')} />
      <Button label="Interview plan" variant="secondary" onPress={() => router.push('/plan')} />
    </Screen>
  );
}

function Compare({ label, now, before }: { label: string; now: string; before: string }) {
  return (
    <View style={styles.compare} accessible accessibilityLabel={`${label}: ${now}, before: ${before}`}>
      <ThemedText type="small" style={styles.label}>
        {label}
      </ThemedText>
      <ThemedText type="smallBold">{now}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.before}>
        {before}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  compare: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.three },
  label: { flex: 1 },
  before: { minWidth: 72, textAlign: 'right' },
});
