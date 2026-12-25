import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Keypad } from '@/components/ui/keypad';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { Loading } from '@/components/ui/state';
import { Radius, Spacing } from '@/constants/theme';
import { bestScores, getDrills, saveDrill } from '@/db/drills';
import { formatClock } from '@/hooks/use-countdown';
import { useTheme } from '@/hooks/use-theme';
import { parseNumber } from '@/lib/grading';
import { adjustLevel, isRight, makeQuestion, MATH_MODES, MATH_TYPES, START_LEVEL, summarize, type Levels, type MathAnswer, type MathMode, type MathQuestion } from '@/lib/mentalMath';
import { seededRandom } from '@/lib/shuffle';

type Detail = { levels: Levels; byType: ReturnType<typeof summarize>['byType'] };
type Past = { levels: Levels; best: number | undefined };

export default function MathScreen() {
  const { mode: modeId } = useLocalSearchParams<{ mode: string }>();
  const mode = MATH_MODES.find((m) => m.id === modeId) ?? MATH_MODES[0];
  const [past, setPast] = useState<Past | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let active = true;
    getDrills<Detail>('math')
      .catch(() => [])
      .then((all) => active && setPast({ levels: all[0]?.detail.levels ?? {}, best: bestScores(all).get(mode.id) }));
    return () => {
      active = false;
    };
  }, [mode.id, round]);

  if (!past) return <Screen><Loading /></Screen>;
  return <Drill key={round} mode={mode} past={past} onAgain={() => { setPast(null); setRound((r) => r + 1); }} />;
}

function Drill({ mode, past, onAgain }: { mode: MathMode; past: Past; onAgain: () => void }) {
  const router = useRouter();
  const theme = useTheme();
  const [rng] = useState(() => seededRandom(Math.floor(Math.random() * 2 ** 31)));
  const levels = useRef<Levels>({ ...past.levels });
  const make = (): MathQuestion => {
    const type = MATH_TYPES[Math.floor(rng() * MATH_TYPES.length)].id;
    return makeQuestion(type, levels.current[type] ?? START_LEVEL, rng);
  };
  const [question, setQuestion] = useState<MathQuestion | null>(null);
  const [answers, setAnswers] = useState<MathAnswer[]>([]);
  const [text, setText] = useState('');
  const [last, setLast] = useState<{ q: MathQuestion; correct: boolean } | null>(null);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [done, setDone] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const asked = useRef(0);
  const started = useRef(0);

  const start = () => {
    const t = Date.now();
    started.current = asked.current = t;
    setNow(t);
    if (mode.seconds) setEndsAt(t + mode.seconds * 1000);
    setQuestion(make());
  };

  const finish = (all: MathAnswer[]) => {
    setDone(true);
    setQuestion(null);
    if (all.length === 0) return;
    const s = summarize(all, mode);
    const limit = mode.seconds ?? Infinity;
    saveDrill<Detail>({ kind: 'math', mode: mode.id, correct: s.correct, total: s.total, score: s.score, duration_sec: Math.min(limit, (Date.now() - started.current) / 1000), detail: { levels: levels.current, byType: s.byType } }).catch(() => setSaveFailed(true));
  };

  // The interval always needs the latest finish, without restarting the clock.
  const onTimeUp = useRef<() => void>(() => {});
  useEffect(() => {
    onTimeUp.current = () => finish(answers);
  });
  useEffect(() => {
    if (!endsAt || done) return;
    const i = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= endsAt) onTimeUp.current();
    }, 250);
    return () => clearInterval(i);
  }, [endsAt, done]);

  const submit = () => {
    // Null for unfinished input, such as "-", "." or "5/".
    const value = parseNumber(text);
    if (!question || value === null) return;
    const seconds = (Date.now() - asked.current) / 1000;
    const correct = isRight(question, value);
    levels.current = { ...levels.current, [question.type]: adjustLevel(levels.current[question.type] ?? START_LEVEL, correct, seconds) };
    const all = [...answers, { type: question.type, correct, seconds }];
    setAnswers(all);
    setLast({ q: question, correct });
    setText('');
    if (mode.questions && all.length >= mode.questions) return finish(all);
    asked.current = Date.now();
    setQuestion(make());
  };

  if (done) {
    const s = summarize(answers, mode);
    const record = answers.length > 0 && (past.best === undefined || s.score > past.best);
    return (
      <Screen>
        <ThemedText type="title" accessibilityLabel={`Score ${s.score}`}>
          {s.score}
        </ThemedText>
        <ThemedText type="heading">{record ? 'A new personal best' : `Your best is ${past.best ?? s.score}`}</ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          {s.correct} right of {s.total}
          {mode.penalty ? `, minus ${mode.penalty} for each wrong answer` : ''}.
        </ThemedText>
        {saveFailed ? <ThemedText type="small" themeColor="danger">This result could not be saved.</ThemedText> : null}
        {MATH_TYPES.filter((t) => s.byType[t.id]).map((t) => (
          <View key={t.id} style={styles.typeRow}>
            <ThemedText type="small">{t.title}</ThemedText>
            <ThemedText type="smallBold">
              {s.byType[t.id]!.correct}/{s.byType[t.id]!.total}
            </ThemedText>
          </View>
        ))}
        <Button label="Again" onPress={onAgain} />
        <Button label="Done" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  if (!question) {
    return (
      <Screen>
        <ThemedText type="heading">{mode.title}</ThemedText>
        <ThemedText type="body">{mode.blurb}.</ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          Questions get harder in the types you answer quickly, and easier where you miss. Fractions can be typed as 5/6.
        </ThemedText>
        <Button label="Start" onPress={start} />
      </Screen>
    );
  }

  const left = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : null;
  return (
    <Screen
      footer={
        <>
          <View style={[styles.answer, { borderColor: theme.border }]} accessible accessibilityLabel={`Your answer: ${text || 'empty'}`}>
            <ThemedText type="heading">{text || ' '}</ThemedText>
          </View>
          <Keypad value={text} onChange={setText} onEnter={submit} />
          {!mode.seconds ? <Button label="Stop here" variant="plain" onPress={() => finish(answers)} /> : null}
        </>
      }>
      <View style={styles.typeRow}>
        <ThemedText type="small" themeColor="textSecondary">
          {mode.questions ? `${answers.length + 1} of ${mode.questions}` : `${answers.length} answered`}
        </ThemedText>
        {left !== null ? (
          <ThemedText type="smallBold" themeColor={left <= 10 ? 'danger' : 'textSecondary'} style={styles.clock}>
            {formatClock(left)}
          </ThemedText>
        ) : null}
      </View>
      {mode.questions ? <ProgressBar value={answers.length / mode.questions} label="Questions answered" /> : null}
      <ThemedText type="subtitle" style={styles.question} accessibilityLiveRegion="polite">
        {question.text}
      </ThemedText>
      {last ? (
        <ThemedText type="small" themeColor={last.correct ? 'success' : 'danger'} style={styles.centered}>
          {last.correct ? '✓ ' : '✕ '}
          {last.q.text} {last.q.type === 'sequence' ? '→' : '='} {last.q.answerText ?? last.q.answer}
        </ThemedText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  typeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  clock: { fontVariant: ['tabular-nums'] },
  question: { textAlign: 'center', marginTop: Spacing.four },
  centered: { textAlign: 'center' },
  answer: { borderWidth: 1, borderRadius: Radius, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
