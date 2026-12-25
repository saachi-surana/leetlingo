import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { InterviewLink } from '@/components/exercise/ai-help';
import { DesignComparison } from '@/components/design-comparison';
import { ChipGroup, SelectChip } from '@/components/onboarding-ui';
import { InlineText } from '@/components/rich-text';
import { ThemedText } from '@/components/themed-text';
import { SectionTitle } from '@/components/ui/section-title';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { GrowingInput } from '@/components/ui/growing-input';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { DESIGN_STEPS, getScenario, interviewerPrompt, RUBRIC_AREAS, RUBRIC_SCALE, type Scenario } from '@/content/design';
import { Radius, Spacing } from '@/constants/theme';
import { completeDesignSession, openDesignSession, saveDesignSession, type DesignSession } from '@/db/design';
import { formatClock } from '@/hooks/use-countdown';
import { useTheme } from '@/hooks/use-theme';

type Update = (change: (s: DesignSession) => Partial<DesignSession>) => void;

export default function DesignScenarioScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const scenario = getScenario(id);
  if (!scenario) {
    return (
      <Screen>
        <Message title="Scenario not found" action="Go back" onAction={() => router.back()} />
      </Screen>
    );
  }
  return <Player key={id} scenario={scenario} />;
}

function Player({ scenario }: { scenario: Scenario }) {
  const router = useRouter();
  const [session, setSession] = useState<DesignSession | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef<DesignSession | null>(null);
  const finishing = useRef(false);

  useEffect(() => {
    let active = true;
    openDesignSession(scenario.id).then(
      (s) => {
        if (!active) return;
        latest.current = s;
        setSession(s);
      },
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [scenario.id]);

  /** Change the session on screen and save it. */
  const update: Update = (change) => {
    // A tap after "Save session" must not reopen the finished session.
    if (!latest.current || finishing.current) return;
    // From the latest state, so that two quick taps both count.
    const next = { ...latest.current, ...change(latest.current) };
    latest.current = next;
    setSession(next);
    saveDesignSession(next).then(
      () => setFailed(false),
      () => setFailed(true),
    );
  };

  const stepIndex = session?.step ?? 0;
  const step = DESIGN_STEPS[stepIndex] as (typeof DESIGN_STEPS)[number] | undefined;

  // Count time on the current step while the app is in front.
  const stepId = session ? step?.id : undefined;
  useEffect(() => {
    if (!stepId) return;
    const interval = setInterval(() => {
      const s = latest.current;
      if (!s || AppState.currentState === 'background') return;
      const next = { ...s, seconds: { ...s.seconds, [stepId]: (s.seconds[stepId] ?? 0) + 1 } };
      latest.current = next;
      setSession(next);
      if (next.seconds[stepId]! % 10 === 0) saveDesignSession(next).catch(() => {});
    }, 1000);
    return () => {
      clearInterval(interval);
      if (latest.current) saveDesignSession(latest.current).catch(() => {});
    };
  }, [stepId]);

  if (!session) return <Screen>{failed ? <Message title="Could not open this session" action="Go back" onAction={() => router.back()} /> : <Loading />}</Screen>;

  const finish = () => {
    if (finishing.current || !latest.current) return;
    finishing.current = true;
    completeDesignSession(latest.current).then(
      (done) => router.replace({ pathname: '/design/session/[id]', params: { id: done.id } }),
      () => {
        finishing.current = false;
        setFailed(true);
      },
    );
  };

  return (
    <Screen key={stepIndex}>
      <Stack.Screen options={{ title: scenario.title }} />
      {failed ? (
        <ThemedText type="small" themeColor="danger">
          Your notes could not be saved just now. They are still here; the next change tries again.
        </ThemedText>
      ) : null}
      <ProgressBar value={stepIndex / DESIGN_STEPS.length} label="Design progress" />
      {step ? (
        <Step scenario={scenario} session={session} step={step} update={update} last={stepIndex === DESIGN_STEPS.length - 1} />
      ) : (
        <Review scenario={scenario} session={session} update={update} onFinish={finish} />
      )}
    </Screen>
  );
}

type StepProps = {
  scenario: Scenario;
  session: DesignSession;
  step: (typeof DESIGN_STEPS)[number];
  last: boolean;
  update: Update;
};

function Step({ scenario, session, step, last, update }: StepProps) {
  const theme = useTheme();
  const index = session.step;
  const hints = scenario.steps[step.id].hints;
  const shown = session.hints[step.id] ?? 0;
  const spent = session.seconds[step.id] ?? 0;
  const over = spent > step.minutes * 60;
  return (
    <>
      {index === 0 ? (
        <View style={[styles.panel, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">The interviewer says</ThemedText>
          <InlineText text={scenario.prompt} />
          <CopyButton label="Copy interviewer prompt" variant="plain" text={() => interviewerPrompt(scenario)} />
          <InterviewLink id={scenario.id} />
        </View>
      ) : null}
      <View style={styles.head}>
        <ThemedText type="heading" accessibilityRole="header" style={styles.flex}>
          {index + 1}. {step.title}
        </ThemedText>
        <ThemedText
          type="smallBold"
          themeColor={over ? 'danger' : 'textSecondary'}
          accessibilityLabel={`${formatClock(spent)} spent, ${step.minutes} minutes suggested`}
          style={styles.clock}>
          {formatClock(spent)} / {step.minutes}:00
        </ThemedText>
      </View>
      <InlineText text={step.ask} />
      <GrowingInput
        value={session.notes[step.id] ?? ''}
        onChangeText={(t) => update((s) => ({ notes: { ...s.notes, [step.id]: t } }))}
        multiline
        placeholder="Your notes. Short is fine; say the full version aloud."
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel={`Notes for ${step.title}`}
        style={[styles.notes, { color: theme.text, borderColor: theme.border }]}
      />
      {hints.slice(0, shown).map((h, i) => (
        <View key={i} style={[styles.panel, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Hint {i + 1}</ThemedText>
          <InlineText text={h} />
        </View>
      ))}
      {shown < hints.length ? (
        <Button label={shown === 0 ? 'Show a hint' : 'Show another hint'} variant="plain" onPress={() => update((s) => ({ hints: { ...s.hints, [step.id]: shown + 1 } }))} />
      ) : null}
      <Button label={last ? 'Compare with the model answer' : `Next: ${DESIGN_STEPS[index + 1].title}`} onPress={() => update(() => ({ step: index + 1 }))} />
      {index > 0 ? <Button label="Back a step" variant="plain" onPress={() => update(() => ({ step: index - 1 }))} /> : null}
    </>
  );
}

function Review({ scenario, session, update, onFinish }: { scenario: Scenario; session: DesignSession; update: Update; onFinish: () => void }) {
  const scored = RUBRIC_AREAS.filter((a) => session.scores[a.id] !== undefined).length;
  return (
    <>
      <ThemedText type="body" themeColor="textSecondary">
        One good answer, not the only one. Look for what you left out.
      </ThemedText>
      <DesignComparison scenario={scenario} session={session} />
      <SectionTitle>Score yourself</SectionTitle>
      <ThemedText type="small" themeColor="textSecondary">
        Areas you mark Missed or Partly come back in 3 days.
      </ThemedText>
      {RUBRIC_AREAS.map((a) => (
        <View key={a.id} style={styles.area}>
          <ThemedText type="smallBold">{a.title}</ThemedText>
          <InlineText type="small" text={scenario.rubric[a.id]} />
          <ChipGroup>
            {RUBRIC_SCALE.map((r) => (
              <SelectChip key={r.score} label={r.label} selected={session.scores[a.id] === r.score} onPress={() => update((s) => ({ scores: { ...s.scores, [a.id]: r.score } }))} />
            ))}
          </ChipGroup>
        </View>
      ))}
      <Button label={scored < RUBRIC_AREAS.length ? `Score ${RUBRIC_AREAS.length - scored} more` : 'Save session'} disabled={scored < RUBRIC_AREAS.length} onPress={onFinish} />
      <Button label="Back to my notes" variant="plain" onPress={() => update(() => ({ step: DESIGN_STEPS.length - 1 }))} />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  clock: { fontVariant: ['tabular-nums'] },
  panel: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius },
  area: { gap: Spacing.two, marginTop: Spacing.two },
  notes: { minHeight: 160, borderWidth: 1, borderRadius: Radius, padding: Spacing.three, fontSize: 16, lineHeight: 23, textAlignVertical: 'top' },
});
