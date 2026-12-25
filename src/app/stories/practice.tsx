import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { SectionTitle } from '@/components/ui/section-title';
import { Button } from '@/components/ui/button';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { Loading } from '@/components/ui/state';
import { Spacing } from '@/constants/theme';
import { logActivity } from '@/db/activity';
import { getStories, type Story } from '@/db/stories';
import { formatClock } from '@/hooks/use-countdown';
import { useLive } from '@/hooks/use-live';
import { ANSWER_CHECKS, ANSWER_MINUTES, pickQuestion, type BehavioralQuestion } from '@/lib/behavioral';

/** One question, two minutes of speaking, then an honest checklist. */
export default function StoryPractice() {
  const { data: stories, failed } = useLive(getStories);
  if (!stories && !failed) return <Screen><Loading /></Screen>;
  return <Practice stories={stories ?? []} />;
}

const next = (stories: readonly Story[], last: string | null) => {
  const count = new Map<string, number>();
  for (const s of stories) for (const t of s.themes) count.set(t, (count.get(t) ?? 0) + 1);
  return pickQuestion(Math.random, last, count);
};

function Practice({ stories }: { stories: readonly Story[] }) {
  const [question, setQuestion] = useState<BehavioralQuestion>(() => next(stories, null));
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [used, setUsed] = useState<number | null>(null);
  const [checks, setChecks] = useState<boolean[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!startedAt || used !== null) return;
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, [startedAt, used]);

  const begin = () => {
    const t = Date.now();
    setStartedAt(t);
    setNow(t);
  };
  const stop = () => {
    const seconds = Math.round((Date.now() - startedAt!) / 1000);
    setUsed(seconds);
    setChecks(ANSWER_CHECKS.map((_, i) => i === ANSWER_CHECKS.length - 1 && seconds <= 150));
    // A few seconds is a mistaken tap, not an answer.
    if (seconds >= 20) logActivity({ kind: 'drill', track: 'behavioral', ref_id: `story-${question.id}`, seconds: Math.min(seconds, 600) }).catch(() => setFailed(true));
  };
  const another = () => {
    setQuestion(next(stories, question.id));
    setStartedAt(null);
    setUsed(null);
  };

  const fitting = stories.filter((s) => s.themes.includes(question.theme));
  const left = startedAt ? ANSWER_MINUTES * 60 - Math.round((now - startedAt) / 1000) : ANSWER_MINUTES * 60;
  return (
    <Screen>
      <SectionTitle>{question.text}</SectionTitle>
      {used === null ? (
        <>
          <ThemedText type="title" accessibilityRole="timer" accessibilityLabel={left >= 0 ? `${formatClock(left)} left` : `${formatClock(-left)} over`} themeColor={left < 0 ? 'danger' : 'text'} style={styles.clock}>
            {formatClock(left)}
          </ThemedText>
          {startedAt ? (
            <Button label="I am done" onPress={stop} />
          ) : (
            <>
              <ThemedText type="body" themeColor="textSecondary">
                Take a few seconds to choose a story. Then say the whole answer aloud, as if someone sat across from you. Nothing is recorded.
              </ThemedText>
              {fitting.length > 0 ? (
                <ThemedText type="small">Could fit: {fitting.map((s) => s.title).join('; ')}</ThemedText>
              ) : stories.length > 0 ? (
                <ThemedText type="small">None of your stories has this theme yet. Which one could you tell from another angle?</ThemedText>
              ) : null}
              <Button label="Start speaking" onPress={begin} />
              <Button label="Another question" variant="plain" onPress={another} />
            </>
          )}
        </>
      ) : (
        <>
          <ThemedText type="body">
            You spoke for {formatClock(used)}. {used < 45 ? 'That is short. What was the reason behind your main choice?' : used > 150 ? 'That is long. Which part of the background could go?' : 'A good length.'}
          </ThemedText>
          <ThemedText type="smallBold">Be honest: which of these were true?</ThemedText>
          {ANSWER_CHECKS.map((c, i) => (
            <Row key={c} title={`${checks[i] ? '✓' : '○'} ${c}`} accessibilityLabel={`${c}. ${checks[i] ? 'Yes' : 'Not yet'}`} onPress={() => setChecks(checks.map((v, j) => (j === i ? !v : v)))} />
          ))}
          <View style={styles.follow}>
            <ThemedText type="smallBold">A likely follow-up</ThemedText>
            <ThemedText type="body">{question.followUp}</ThemedText>
          </View>
          {failed ? <ThemedText type="small" themeColor="danger">This practice could not be saved.</ThemedText> : null}
          <Button
            label="Say it again, better"
            onPress={() => {
              setUsed(null);
              setStartedAt(null);
            }}
          />
          <Button label="Another question" variant="secondary" onPress={another} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  clock: { fontVariant: ['tabular-nums'] },
  follow: { gap: Spacing.one, marginVertical: Spacing.two },
});
