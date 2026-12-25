// One exercise from question to feedback. Lessons, reviews and mock rounds all
// render this; they own the list and what happens with the answer.

import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { CodeBlock } from '@/components/code-block';
import { InlineText, RichText } from '@/components/rich-text';
import { GradeHelp, HintHelp } from '@/components/exercise/ai-help';
import { ThemedText } from '@/components/themed-text';
import { Appear } from '@/components/ui/appear';
import { Button } from '@/components/ui/button';
import { GrowingInput } from '@/components/ui/growing-input';
import type { Exercise } from '@/content/types';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { decimalsNeeded, displayOrder, parseNumber, type Response, type SelfGrade } from '@/lib/grading';
import { feel } from '@/lib/haptics';
import type { ExerciseResult } from '@/lib/lessonSession';

type StepProps = {
  exercise: Exercise;
  /** Decides the shuffle, so a resumed question looks the same. */
  seed: number;
  result: ExerciseResult | undefined;
  onAnswer: (response: Response) => void;
  onNext: () => void;
  nextLabel: string;
  /** Mock rounds hold feedback back until the end. */
  hideFeedback?: boolean;
};

export function ExerciseStep(props: StepProps) {
  // A new key resets every draft answer when the exercise changes.
  return <Step key={props.exercise.id} {...props} />;
}

function Step({ exercise, seed, result, onAnswer, onNext, nextLabel, hideFeedback }: StepProps) {
  const [hintsShown, setHintsShown] = useState(0);
  const hints = exercise.hints ?? [];
  return (
    <View style={styles.stack}>
      <InlineText text={exercise.prompt} type="heading" accessibilityRole="header" />
      {exercise.code && exercise.kind !== 'find-the-bug' ? <CodeBlock source={exercise.code.source} /> : null}

      <Answer exercise={exercise} seed={seed} result={result} onAnswer={onAnswer} hideFeedback={hideFeedback} />

      {hints.slice(0, hintsShown).map((h, i) => (
        <Panel key={i} title={`Hint ${i + 1}`}>
          <InlineText text={h} />
        </Panel>
      ))}
      {!result && !hideFeedback && hintsShown < hints.length ? (
        <Button label={hintsShown === 0 ? 'Show a hint' : 'Show another hint'} variant="plain" onPress={() => setHintsShown((n) => n + 1)} />
      ) : null}

      {!result && !hideFeedback && hintsShown >= hints.length ? <HintHelp exercise={exercise} hints={hints} /> : null}

      {result && !hideFeedback ? <Feedback exercise={exercise} result={result} /> : null}
      {result ? <Button label={nextLabel} onPress={onNext} /> : null}
    </View>
  );
}

function Answer({ exercise, seed, result, onAnswer, hideFeedback }: Pick<StepProps, 'exercise' | 'seed' | 'result' | 'onAnswer' | 'hideFeedback'>) {
  switch (exercise.kind) {
    case 'multiple-choice':
      return (
        <View style={styles.options} accessibilityRole="radiogroup">
          {displayOrder(exercise, seed).map((i) => (
            <Option
              key={i}
              text={exercise.options[i]}
              role="radio"
              chosen={result?.response.kind === 'choice' && result.response.index === i}
              correct={result && !hideFeedback ? i === exercise.answer : undefined}
              onPress={result ? undefined : () => onAnswer({ kind: 'choice', index: i })}
            />
          ))}
        </View>
      );
    case 'multi-select':
      return <MultiSelect exercise={exercise} seed={seed} result={result} onAnswer={onAnswer} hideFeedback={hideFeedback} />;
    case 'numeric':
      return <NumberAnswer unit={exercise.unit} decimals={decimalsNeeded(exercise)} result={result} onAnswer={onAnswer} />;
    case 'order-steps':
      return <OrderSteps exercise={exercise} seed={seed} result={result} onAnswer={onAnswer} />;
    case 'find-the-bug':
      return <BugLines exercise={exercise} result={result} onAnswer={onAnswer} hideFeedback={hideFeedback} />;
    case 'short-answer':
      return (
        <SelfGraded
          result={result}
          onAnswer={onAnswer}
          write
          revealLabel="Compare with a model answer"
          help={(text) => (hideFeedback ? null : <GradeHelp exercise={exercise} answer={text} />)}>
          <Panel title="Model answer">
            <RichText source={exercise.modelAnswer} />
          </Panel>
          <Panel title="A good answer covers">
            {exercise.checklist.map((c, i) => (
              <InlineText key={i} text={`• ${c}`} />
            ))}
          </Panel>
        </SelfGraded>
      );
    case 'flashcard':
      return (
        <SelfGraded result={result} onAnswer={onAnswer} revealLabel="Show the answer">
          <Panel title="Answer">
            <RichText source={exercise.back} />
          </Panel>
        </SelfGraded>
      );
  }
}

function Option({ text, role, chosen, correct, onPress }: { text: string; role: 'radio' | 'checkbox'; chosen: boolean; correct?: boolean; onPress?: () => void }) {
  const theme = useTheme();
  const right = correct === true;
  const wrong = correct === false && chosen;
  const mark = right ? '✓' : wrong ? '✕' : role === 'checkbox' ? (chosen ? '☑' : '☐') : null;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={role}
      accessibilityState={{ checked: chosen, disabled: !onPress }}
      accessibilityLabel={`${text}${right ? ', correct answer' : wrong ? ', your answer, incorrect' : ''}`}
      style={({ pressed }) => [
        styles.option,
        {
          backgroundColor: right ? theme.successSurface : wrong ? theme.dangerSurface : theme.backgroundElement,
          borderColor: right ? theme.success : wrong ? theme.danger : chosen ? theme.pen : theme.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      <InlineText text={text} style={styles.optionText} />
      {mark ? (
        // A new key, so that the mark pops when the answer is shown.
        <Appear key={mark} how="pop">
          <ThemedText type="smallBold" themeColor={right ? 'success' : wrong ? 'danger' : 'textSecondary'}>
            {mark}
          </ThemedText>
        </Appear>
      ) : null}
    </Pressable>
  );
}

type PartProps<K extends Exercise['kind']> = {
  exercise: Extract<Exercise, { kind: K }>;
  result: ExerciseResult | undefined;
  onAnswer: (r: Response) => void;
  hideFeedback?: boolean;
};

function MultiSelect({ exercise, seed, result, onAnswer, hideFeedback }: PartProps<'multi-select'> & { seed: number }) {
  const [draft, setDraft] = useState<number[]>([]);
  const chosen = result?.response.kind === 'choices' ? result.response.indices : draft;
  const toggle = (i: number) => setDraft((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]));
  return (
    <View style={styles.options}>
      <ThemedText type="small" themeColor="textSecondary">
        Choose every correct answer.
      </ThemedText>
      {displayOrder(exercise, seed).map((i) => (
        <Option
          key={i}
          text={exercise.options[i]}
          role="checkbox"
          chosen={chosen.includes(i)}
          correct={result && !hideFeedback ? exercise.answers.includes(i) : undefined}
          onPress={result ? undefined : () => toggle(i)}
        />
      ))}
      {!result ? <Button label="Check" disabled={draft.length === 0} onPress={() => onAnswer({ kind: 'choices', indices: draft })} /> : null}
    </View>
  );
}

function NumberAnswer({ unit, decimals, result, onAnswer }: { unit?: string; decimals: number | null; result: ExerciseResult | undefined; onAnswer: (r: Response) => void }) {
  const theme = useTheme();
  const [draft, setDraft] = useState('');
  const text = result?.response.kind === 'number' ? result.response.text : draft;
  const valid = parseNumber(draft, unit) !== null;
  const submit = () => {
    if (valid) onAnswer({ kind: 'number', text: draft.trim() });
  };
  return (
    <View style={styles.options}>
      <View style={styles.inputRow}>
        <TextInput
          value={text}
          onChangeText={setDraft}
          editable={!result}
          onSubmitEditing={submit}
          placeholder="Your answer"
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel={`Your answer${unit ? ` in ${unit}` : ''}`}
          keyboardType="numbers-and-punctuation"
          autoCorrect={false}
          returnKeyType="done"
          style={[styles.input, styles.flex, { color: theme.text, borderColor: theme.border }]}
        />
        {unit ? <ThemedText>{unit}</ThemedText> : null}
      </View>
      {!result ? (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            {draft.trim() && !valid ? 'Enter a number, a fraction like 5/36, or a percentage.' : decimals ? `Decimals, fractions and percentages all work. Give at least ${decimals} decimals, or an exact fraction.` : 'Decimals, fractions and percentages all work.'}
          </ThemedText>
          <Button label="Check" disabled={!valid} onPress={submit} />
        </>
      ) : null}
    </View>
  );
}

function OrderSteps({ exercise, seed, result, onAnswer }: PartProps<'order-steps'> & { seed: number }) {
  const theme = useTheme();
  const [draft, setDraft] = useState<number[]>([]);
  const order = result?.response.kind === 'order' ? result.response.order : draft;
  const toggle = (i: number) => setDraft((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]));
  return (
    <View style={styles.options}>
      <ThemedText type="small" themeColor="textSecondary">
        Tap the steps in order. Tap again to take one back.
      </ThemedText>
      {displayOrder(exercise, seed).map((i) => {
        const at = order.indexOf(i);
        return (
          <Pressable
            key={i}
            onPress={() => toggle(i)}
            disabled={Boolean(result)}
            accessibilityRole="button"
            accessibilityLabel={`${exercise.steps[i]}, ${at < 0 ? 'not placed' : `position ${at + 1}`}`}
            style={({ pressed }) => [
              styles.option,
              { backgroundColor: theme.backgroundElement, borderColor: at >= 0 ? theme.pen : theme.border, opacity: pressed ? 0.7 : 1 },
            ]}>
            <View style={[styles.badge, { backgroundColor: at >= 0 ? theme.pen : theme.backgroundSelected }]}>
              <ThemedText type="smallBold" style={{ color: at >= 0 ? theme.onPen : theme.textSecondary }}>
                {at >= 0 ? at + 1 : ' '}
              </ThemedText>
            </View>
            <InlineText text={exercise.steps[i]} style={styles.optionText} />
          </Pressable>
        );
      })}
      {!result ? <Button label="Check" disabled={draft.length !== exercise.steps.length} onPress={() => onAnswer({ kind: 'order', order: draft })} /> : null}
    </View>
  );
}

function BugLines({ exercise, result, onAnswer, hideFeedback }: PartProps<'find-the-bug'>) {
  const [draft, setDraft] = useState<number[]>([]);
  const selected = result?.response.kind === 'lines' ? result.response.lines : draft;
  const toggle = (n: number) => setDraft((d) => (d.includes(n) ? d.filter((x) => x !== n) : [...d, n].sort((a, b) => a - b)));
  return (
    <View style={styles.options}>
      <CodeBlock
        source={exercise.code.source}
        selected={selected}
        onToggleLine={result ? undefined : toggle}
        faulty={result && !hideFeedback ? exercise.bugLines : undefined}
      />
      {!result ? (
        <>
          <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
            {draft.length === 0 ? 'Tap the faulty line, or say there is no bug.' : `Marked: line ${draft.join(', ')}`}
          </ThemedText>
          <Button label="Check marked lines" disabled={draft.length === 0} onPress={() => onAnswer({ kind: 'lines', lines: draft })} />
          <Button label="There is no bug" variant="secondary" disabled={draft.length > 0} onPress={() => onAnswer({ kind: 'lines', lines: [] })} />
        </>
      ) : null}
    </View>
  );
}

const GRADES: { grade: SelfGrade; label: string }[] = [
  { grade: 'got-it', label: 'Got it' },
  { grade: 'partly', label: 'Partly' },
  { grade: 'missed', label: 'Missed it' },
];

type SelfGradedProps = {
  result: ExerciseResult | undefined;
  onAnswer: (r: Response) => void;
  write?: boolean;
  revealLabel: string;
  /** Shown under the model answer, given what the learner wrote. */
  help?: (text: string) => React.ReactNode;
  children: React.ReactNode;
};

function SelfGraded({ result, onAnswer, write, revealLabel, help, children }: SelfGradedProps) {
  const theme = useTheme();
  const [text, setText] = useState('');
  const [revealed, setRevealed] = useState(false);
  const saved = result?.response.kind === 'self' ? result.response : null;
  return (
    <View style={styles.options}>
      {write ? (
        <GrowingInput
          value={saved?.text ?? text}
          onChangeText={setText}
          editable={!revealed && !result}
          multiline
          placeholder="Write your answer, or say it aloud first."
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel="Your answer"
          style={[styles.input, styles.multiline, { color: theme.text, borderColor: theme.border }]}
        />
      ) : null}
      {revealed || result ? children : <Button label={revealLabel} onPress={() => setRevealed(true)} />}
      {revealed && !result ? (
        <>
          {help?.(text)}
          <ThemedText type="smallBold">How did you do?</ThemedText>
          <View style={styles.grades}>
            {GRADES.map((g) => (
              <Button
                key={g.grade}
                label={g.label}
                variant="secondary"
                style={styles.flex}
                onPress={() => onAnswer({ kind: 'self', grade: g.grade, ...(text.trim() ? { text: text.trim() } : {}) })}
              />
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: theme.backgroundSelected }]}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {children}
    </View>
  );
}

/** `silent` skips the screen reader announcement, for lists of many results. */
export function Feedback({ exercise, result, silent }: { exercise: Exercise; result: ExerciseResult; silent?: boolean }) {
  const theme = useTheme();
  const self = result.response.kind === 'self';
  const title = self ? (result.correct ? 'Nice' : 'This will come back for review') : result.correct ? 'Correct' : 'Not quite';
  useEffect(() => {
    if (silent) return;
    AccessibilityInfo.announceForAccessibility(title);
    feel(result.correct ? 'right' : 'wrong');
  }, [title, silent, result.correct]);
  return (
    <Appear style={[styles.panel, { backgroundColor: result.correct ? theme.successSurface : theme.dangerSurface }]}>
      <ThemedText type="smallBold" themeColor={result.correct ? 'success' : 'danger'}>
        {title}
      </ThemedText>
      {exercise.kind === 'numeric' && !result.correct ? (
        <ThemedText type="smallBold">
          Answer: {exercise.answerText ?? exercise.answer}
          {exercise.unit ? (exercise.unit === '%' ? '%' : ` ${exercise.unit}`) : ''}
        </ThemedText>
      ) : null}
      {exercise.kind === 'order-steps' && !result.correct ? (
        <RichText source={exercise.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')} />
      ) : null}
      {exercise.kind === 'find-the-bug' ? (
        <ThemedText type="smallBold">
          {exercise.bugLines.length === 0 ? 'There was no bug here.' : `The bug is on line ${exercise.bugLines.join(', ')}.`}
        </ThemedText>
      ) : null}
      <RichText source={exercise.explanation} />
      {exercise.kind === 'find-the-bug' && exercise.fix ? (
        <>
          <ThemedText type="smallBold">Fixed version</ThemedText>
          <CodeBlock source={exercise.fix} />
        </>
      ) : null}
    </Appear>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.three },
  options: { gap: Spacing.two },
  option: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: MinTouch + 8, padding: Spacing.three, borderRadius: Radius, borderWidth: 1.5 },
  optionText: { flex: 1 },
  badge: { minWidth: 28, minHeight: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  input: { minHeight: MinTouch + 4, borderWidth: 1, borderRadius: Radius, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 17 },
  multiline: { minHeight: 120, textAlignVertical: 'top' },
  flex: { flex: 1 },
  grades: { flexDirection: 'row', gap: Spacing.two },
  panel: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius },
});
