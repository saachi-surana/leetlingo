// Learn — concept quizzes (NOT coding problems). A pushed Stack screen rather
// than a tab, so the app stays at 5 tabs and never hits the iOS "More" overflow
// bug that strips native back buttons (same pattern as search.tsx). Reached from
// Home's "Learn a concept" button.
//
// Three phases in one screen: pick a topic → answer 8 questions one at a time
// with immediate feedback → summary with score and topics to revisit. Each
// answer is stored in QuizAttempt and nudges the topic's weakness score at
// reduced weight (see src/lib/weakness.ts).

import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import {
  buildQuiz,
  questionsForTopic,
  QUIZ_TOPICS,
  TOPIC_DESCRIPTIONS,
  type QuizQuestion,
  type QuizTopic,
} from '@/data/quizBank';
import { addQuizAttempt } from '@/db/quizAttempts';
import { useTheme } from '@/hooks/use-theme';
import { updateWeaknessForQuiz } from '@/lib/weakness';

const QUIZ_LENGTH = 8;

type Phase =
  | { kind: 'topics' }
  | { kind: 'quiz'; topic: QuizTopic; questions: QuizQuestion[] }
  | { kind: 'summary'; topic: QuizTopic; correct: number; total: number };

export default function LearnScreen() {
  const theme = useTheme();
  const [phase, setPhase] = useState<Phase>({ kind: 'topics' });

  const startTopic = useCallback((topic: QuizTopic) => {
    setPhase({ kind: 'quiz', topic, questions: buildQuiz(topic, QUIZ_LENGTH) });
  }, []);

  const finishQuiz = useCallback((topic: QuizTopic, correct: number, total: number) => {
    setPhase({ kind: 'summary', topic, correct, total });
  }, []);

  const backToTopics = useCallback(() => setPhase({ kind: 'topics' }), []);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['bottom']} style={styles.safeArea}>
        {phase.kind === 'topics' && <TopicList theme={theme} onPick={startTopic} />}
        {phase.kind === 'quiz' && (
          <Quiz
            key={phase.topic}
            theme={theme}
            topic={phase.topic}
            questions={phase.questions}
            onDone={finishQuiz}
          />
        )}
        {phase.kind === 'summary' && (
          <Summary
            theme={theme}
            topic={phase.topic}
            correct={phase.correct}
            total={phase.total}
            onRetry={() => startTopic(phase.topic)}
            onBack={backToTopics}
          />
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

type Theme = ReturnType<typeof useTheme>;

// ---------------------------------------------------------------------------
// Phase 1 — topic list
// ---------------------------------------------------------------------------

function TopicList({ theme, onPick }: { theme: Theme; onPick: (t: QuizTopic) => void }) {
  return (
    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <ThemedText type="subtitle" style={styles.introHeading}>
        Concept check
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.introBody}>
        Quick multiple-choice questions on the fundamentals. Not full problems —
        just the ideas behind them. Your answers gently steer your daily picks.
      </ThemedText>

      {QUIZ_TOPICS.map((topic) => {
        const count = questionsForTopic(topic).length;
        return (
          <Pressable
            key={topic}
            onPress={() => onPick(topic)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.topicRow,
              { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.6 : 1 },
            ]}>
            <ThemedView style={styles.topicText}>
              <ThemedText type="smallBold" numberOfLines={1}>
                {topic}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {TOPIC_DESCRIPTIONS[topic]}
              </ThemedText>
            </ThemedView>
            <ThemedText type="small" themeColor="textSecondary">
              {Math.min(QUIZ_LENGTH, count)} Q ›
            </ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// Phase 2 — one question at a time
// ---------------------------------------------------------------------------

function Quiz({
  theme,
  topic,
  questions,
  onDone,
}: {
  theme: Theme;
  topic: QuizTopic;
  questions: QuizQuestion[];
  onDone: (topic: QuizTopic, correct: number, total: number) => void;
}) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const question = questions[index];
  const answered = selected !== null;
  const isLast = index === questions.length - 1;

  const answer = useCallback(
    (choice: number) => {
      if (selected !== null) return; // lock after first tap
      setSelected(choice);
      const correct = choice === question.answer;
      if (correct) setCorrectCount((c) => c + 1);
      // Persist the answer and nudge weakness — best-effort, non-blocking.
      addQuizAttempt({ topic, question_id: question.id, correct }).catch(() => {});
      updateWeaknessForQuiz(topic, correct).catch(() => {});
    },
    [selected, question, topic],
  );

  const next = useCallback(() => {
    const finalCorrect = correctCount;
    if (isLast) {
      onDone(topic, finalCorrect, questions.length);
      return;
    }
    setIndex((i) => i + 1);
    setSelected(null);
  }, [isLast, correctCount, onDone, topic, questions.length]);

  return (
    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <ThemedText type="small" themeColor="textSecondary">
        {topic} · {index + 1} of {questions.length}
      </ThemedText>
      <ThemedText type="subtitle" style={styles.prompt}>
        {question.prompt}
      </ThemedText>

      {question.options.map((option, i) => {
        const isCorrect = i === question.answer;
        const isChosen = i === selected;
        // After answering, color the correct option, and a wrong chosen one.
        let bg: string = theme.backgroundElement;
        if (answered && isCorrect) bg = theme.accent;
        else if (answered && isChosen && !isCorrect) bg = theme.backgroundSelected;
        const fg: string = answered && isCorrect ? theme.onAccent : theme.text;
        return (
          <Pressable
            key={i}
            onPress={() => answer(i)}
            disabled={answered}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.optionRow,
              { backgroundColor: bg, opacity: pressed && !answered ? 0.6 : 1 },
            ]}>
            <ThemedText type="small" style={{ color: fg }}>
              {option}
            </ThemedText>
          </Pressable>
        );
      })}

      {answered && (
        <ThemedView style={[styles.explanation, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold" style={{ color: selected === question.answer ? theme.accent : theme.text }}>
            {selected === question.answer ? 'Correct' : 'Not quite'}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.explanationBody}>
            {question.explanation}
          </ThemedText>
        </ThemedView>
      )}

      {answered && (
        <Pressable
          onPress={next}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.primaryButton,
            { backgroundColor: theme.text, opacity: pressed ? 0.6 : 1 },
          ]}>
          <ThemedText type="smallBold" style={{ color: theme.background }}>
            {isLast ? 'See results' : 'Next question'}
          </ThemedText>
        </Pressable>
      )}
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// Phase 3 — summary
// ---------------------------------------------------------------------------

function Summary({
  theme,
  topic,
  correct,
  total,
  onRetry,
  onBack,
}: {
  theme: Theme;
  topic: QuizTopic;
  correct: number;
  total: number;
  onRetry: () => void;
  onBack: () => void;
}) {
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
  const revisit = pct < 70;

  return (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <ThemedView style={styles.summaryHero}>
        <ThemedText type="title" style={styles.summaryScore}>
          {correct}/{total}
        </ThemedText>
        <ThemedText type="subtitle" style={styles.summaryPct}>
          {pct}% on {topic}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.summaryNote}>
          {revisit
            ? `Worth revisiting — ${topic} is a spot to shore up. Your daily picks will lean this way.`
            : `Solid grasp of ${topic}. Keep it sharp with real problems.`}
        </ThemedText>
      </ThemedView>

      <Pressable
        onPress={onRetry}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.primaryButton,
          { backgroundColor: theme.text, opacity: pressed ? 0.6 : 1 },
        ]}>
        <ThemedText type="smallBold" style={{ color: theme.background }}>
          Retry {topic}
        </ThemedText>
      </Pressable>

      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.secondaryButton,
          { borderColor: theme.text, opacity: pressed ? 0.6 : 1 },
        ]}>
        <ThemedText type="smallBold">Pick another topic</ThemedText>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    alignSelf: 'stretch',
    maxWidth: MaxContentWidth,
    width: '100%',
  },
  scrollContent: {
    padding: Spacing.four,
    gap: Spacing.three,
  },
  introHeading: {
    marginBottom: Spacing.half,
  },
  introBody: {
    marginBottom: Spacing.two,
  },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
  },
  topicText: {
    flex: 1,
    backgroundColor: 'transparent',
    gap: Spacing.half,
  },
  prompt: {
    marginBottom: Spacing.one,
  },
  optionRow: {
    alignSelf: 'stretch',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
  },
  explanation: {
    gap: Spacing.one,
    padding: Spacing.three,
    borderRadius: Spacing.two,
  },
  explanationBody: {
    lineHeight: 20,
  },
  primaryButton: {
    alignSelf: 'stretch',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
  },
  secondaryButton: {
    alignSelf: 'stretch',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
    borderWidth: 1,
  },
  summaryHero: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.five,
  },
  summaryScore: {
    textAlign: 'center',
  },
  summaryPct: {
    textAlign: 'center',
  },
  summaryNote: {
    textAlign: 'center',
  },
});
