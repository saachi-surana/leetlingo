import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Appear } from '@/components/ui/appear';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { Message } from '@/components/ui/state';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { saveDrill } from '@/db/drills';
import { useTheme } from '@/hooks/use-theme';
import { parseNumber } from '@/lib/grading';
import { feel } from '@/lib/haptics';
import { TRADER_MOCKS, type TraderMock, type TraderStep } from '@/lib/traderMocks';

const round2 = (n: number) => n.toFixed(2).replace(/\.00$/, '').replace('-', '−');
const shown = (s: TraderStep) => (s.kind === 'choice' ? s.options[s.answer] : s.unit === '$' ? `${s.answer < 0 ? '−' : ''}$${round2(Math.abs(s.answer))}` : `${round2(s.answer)}${s.unit ?? ''}`);
const isRight = (s: TraderStep, given: number) => (s.kind === 'choice' ? given === s.answer : Math.abs(given - s.answer) <= s.tolerance + 1e-9);
/** People type $12.60 and 44%, and mean 12.6 and 44. */
const readAnswer = (text: string) => parseNumber(text.replace(/[$%]/g, '').replace('−', '-').trim());

export default function TraderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const mock = TRADER_MOCKS.find((m) => m.id === id);
  if (!mock) return <Screen><Message title="Not found" action="Go back" onAction={() => router.back()} /></Screen>;
  return <Play key={mock.id} mock={mock} />;
}

function Play({ mock }: { mock: TraderMock }) {
  const router = useRouter();
  const theme = useTheme();
  /** -1 is the introduction, steps.length the result. */
  const [index, setIndex] = useState(-1);
  const [answers, setAnswers] = useState<number[]>([]);
  const [draft, setDraft] = useState('');
  const [failed, setFailed] = useState(false);
  const startedAt = useRef(0);
  /** Read by handlers, so that a double tap counts once. */
  const at = useRef({ index: -1, answered: 0 });

  const begin = () => {
    startedAt.current = Date.now();
    at.current = { index: 0, answered: 0 };
    setAnswers([]);
    setDraft('');
    setIndex(0);
  };
  const right = answers.filter((a, i) => isRight(mock.steps[i], a)).length;
  const step = mock.steps[index] as TraderStep | undefined;
  const given = answers[index] as number | undefined;

  const answer = (value: number) => {
    if (!step || at.current.answered !== index) return;
    at.current.answered = index + 1;
    const correct = isRight(step, value);
    feel(correct ? 'right' : 'wrong');
    AccessibilityInfo.announceForAccessibility(correct ? 'Correct' : `Not quite. ${shown(step)}`);
    setAnswers([...answers, value]);
  };
  const next = () => {
    if (at.current.index !== index) return;
    at.current.index = index + 1;
    setDraft('');
    setIndex(index + 1);
    if (index + 1 === mock.steps.length)
      saveDrill({ kind: 'trader', mode: mock.id, correct: right, total: mock.steps.length, score: Math.round((100 * right) / mock.steps.length), duration_sec: Math.min(1800, (Date.now() - startedAt.current) / 1000), detail: { answers } }).catch(() => setFailed(true));
  };

  const header = <Stack.Screen options={{ title: mock.title }} />;
  if (index < 0)
    return (
      <Screen>
        {header}
        <ThemedText type="heading">{mock.title}</ThemedText>
        <ThemedText type="body">{mock.setup}</ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          {mock.steps.length} steps. New information arrives at each one. Say your reasoning aloud, as you would to an interviewer.
        </ThemedText>
        <Button label="Start" onPress={begin} />
      </Screen>
    );
  if (!step)
    return (
      <Screen>
        {header}
        <ThemedText type="title" accessibilityLabel={`${right} of ${mock.steps.length} right`}>
          {right}/{mock.steps.length}
        </ThemedText>
        {failed ? <ThemedText type="small" themeColor="danger">This result could not be saved.</ThemedText> : null}
        <SectionTitle>Step by step</SectionTitle>
        {mock.steps.map((s, i) => (
          <Row key={i} title={`${isRight(s, answers[i]) ? '✓' : '✕'} ${shown(s)}`} subtitle={`${s.news} ${s.ask}`} />
        ))}
        <Button label="Try again" variant="secondary" onPress={begin} />
        <Button label="Done" onPress={() => router.back()} />
      </Screen>
    );

  const value = readAnswer(draft);
  const ok = given !== undefined && isRight(step, given);
  return (
    <Screen key={index}>
      {header}
      <ProgressBar value={(index + (given === undefined ? 0 : 1)) / mock.steps.length} label="Steps done" />
      <ThemedText type="small" themeColor="textSecondary">
        {mock.setup}
      </ThemedText>
      {mock.steps.slice(0, index).map((s, i) => (
        <ThemedText key={i} type="small" themeColor="textSecondary">
          {i + 1}. {s.news} → {shown(s)}
        </ThemedText>
      ))}
      <View style={[styles.panel, { backgroundColor: theme.backgroundElement, borderWidth: 1, borderColor: theme.border }]}>
        <ThemedText type="body">{step.news}</ThemedText>
      </View>
      <ThemedText type="heading" accessibilityRole="header">
        {step.ask}
      </ThemedText>
      {step.kind === 'choice' ? (
        step.options.map((o, i) => (
          <Row
            key={o}
            title={`${given === undefined ? '' : i === step.answer ? '✓ ' : i === given ? '✕ ' : ''}${o}`}
            accessibilityLabel={given === undefined ? o : `${o}${i === step.answer ? ', correct answer' : i === given ? ', your answer' : ''}`}
            onPress={given === undefined ? () => answer(i) : undefined}
          />
        ))
      ) : (
        <TextInput
          value={given === undefined ? draft : draft || String(given)}
          onChangeText={setDraft}
          editable={given === undefined}
          onSubmitEditing={() => value !== null && answer(value)}
          placeholder={step.unit === '%' ? 'Percent' : 'Dollars'}
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel={`Your answer in ${step.unit === '%' ? 'percent' : 'dollars'}`}
          keyboardType="numbers-and-punctuation"
          returnKeyType="done"
          autoCorrect={false}
          style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement }]}
        />
      )}
      {given === undefined ? (
        step.kind === 'number' ? <Button label="Check" disabled={value === null} onPress={() => value !== null && answer(value)} /> : null
      ) : (
        <>
          <Appear style={[styles.panel, { backgroundColor: ok ? theme.successSurface : theme.dangerSurface }]}>
            <ThemedText type="smallBold" themeColor={ok ? 'success' : 'danger'}>
              {ok ? 'Correct' : 'Not quite'}
            </ThemedText>
            {!ok ? <ThemedText type="smallBold">{shown(step)}</ThemedText> : null}
            <ThemedText type="body">{step.why}</ThemedText>
          </Appear>
          <Button label={index + 1 === mock.steps.length ? 'Finish' : 'Next'} onPress={next} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  panel: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius },
  input: { minHeight: MinTouch + 4, borderWidth: 1, borderRadius: Radius, paddingHorizontal: Spacing.three, fontSize: 17 },
});
