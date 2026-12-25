// Optional help from Claude. The copy buttons always work; the others appear
// only when the learner has turned the Claude features on.

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { InlineText, RichText } from '@/components/rich-text';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import type { Exercise, ShortAnswer } from '@/content/types';
import { Radius, Spacing } from '@/constants/theme';
import { useAiEnabled } from '@/hooks/use-ai-enabled';
import { useTheme } from '@/hooks/use-theme';
import { askGrade, askHint, explainAiError, gradePrompt, hintPrompt, questionText, type AiGrade } from '@/lib/ai';

/** Runs one request at a time and keeps its result or the reason it failed. */
function useAsk<T>() {
  const [state, setState] = useState<{ busy: boolean; result: T | null; error: string | null }>({ busy: false, result: null, error: null });
  const ask = (work: () => Promise<T>) => {
    setState((s) => ({ ...s, busy: true, error: null }));
    work().then(
      (result) => setState({ busy: false, result, error: null }),
      (e) => setState((s) => ({ ...s, busy: false, error: explainAiError(e) })),
    );
  };
  return { ...state, ask };
}

function Problem({ text }: { text: string | null }) {
  return text ? (
    <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite">
      {text} You can still copy the prompt.
    </ThemedText>
  ) : null;
}

/** One more hint after the written ones, each a step further. */
export function HintHelp({ exercise, hints }: { exercise: Exercise; hints: readonly string[] }) {
  const theme = useTheme();
  const enabled = useAiEnabled();
  const { busy, result, error, ask } = useAsk<string[]>();
  const extra = result ?? [];
  return (
    <View style={styles.stack}>
      {extra.map((h, i) => (
        <View key={i} style={[styles.panel, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Hint from Claude</ThemedText>
          <RichText source={h} />
        </View>
      ))}
      <Problem text={error} />
      {enabled ? (
        <Button
          label={extra.length === 0 ? 'Ask Claude for a hint' : 'Ask for another hint'}
          variant="plain"
          busy={busy}
          onPress={() => ask(async () => [...extra, await askHint(questionText(exercise), '', [...hints, ...extra])])}
        />
      ) : null}
      <CopyButton label="Copy a prompt for hints" variant="plain" text={() => hintPrompt(exercise, [...hints, ...extra])} />
    </View>
  );
}

/** Grading by Claude. Advice only: the learner still picks their own grade. */
export function GradeHelp({ exercise, answer }: { exercise: ShortAnswer; answer: string }) {
  const theme = useTheme();
  const enabled = useAiEnabled();
  const { busy, result, error, ask } = useAsk<AiGrade>();
  const written = answer.trim().length > 0;
  return (
    <View style={styles.stack}>
      {result ? (
        <View style={[styles.panel, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Claude suggests: {{ 'got-it': 'Got it', partly: 'Partly', missed: 'Missed it' }[result.verdict]}</ThemedText>
          {exercise.checklist.map((c, i) => (
            <InlineText key={i} type="small" text={`${result.covered[i] ? '✓' : '✕'} ${c}`} />
          ))}
          <RichText source={result.feedback} />
          <ThemedText type="small" themeColor="textSecondary">
            It can be wrong. You decide below.
          </ThemedText>
        </View>
      ) : null}
      <Problem text={error} />
      {enabled && written && !result ? <Button label="Ask Claude to grade it" variant="secondary" busy={busy} onPress={() => ask(() => askGrade(exercise, answer))} /> : null}
      <CopyButton label="Copy a prompt to grade it" variant="plain" text={() => gradePrompt(exercise, answer)} />
    </View>
  );
}

/** Opens the live interview, when that is turned on. */
export function InterviewLink({ id }: { id: string }) {
  const router = useRouter();
  const enabled = useAiEnabled();
  return enabled ? <Button label="Interview with Claude" variant="plain" onPress={() => router.push({ pathname: '/design/chat', params: { id } })} /> : null;
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.two },
  panel: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius },
});
