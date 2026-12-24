import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, TextInput } from 'react-native';

import { ProblemPicker, ResultPicker, type ChosenProblem } from '@/components/problem-picker';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { MinTouch, Spacing } from '@/constants/theme';
import { localDateString, type AttemptResult } from '@/db/attempts';
import { useTheme } from '@/hooks/use-theme';
import { getDailyPicks } from '@/lib/picker';
import { recordAttempt } from '@/lib/recordAttempt';
import { useLive } from '@/hooks/use-live';

/** Record a LeetCode problem by hand. Synced solves arrive by themselves. */
export default function LogScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { data: picks } = useLive(getDailyPicks as () => ReturnType<typeof getDailyPicks>);
  const [problem, setProblem] = useState<ChosenProblem | null>(null);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [minutes, setMinutes] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!problem || !result) return;
    setSaving(true);
    try {
      await recordAttempt({
        problem_slug: problem.slug,
        tags: problem.tags,
        difficulty: problem.difficulty,
        result,
        time_spent_sec: Math.max(0, Math.round(Number(minutes) || 0) * 60),
        hints_used: result === 'needed_hints' ? 1 : 0,
        date: localDateString(),
      });
      router.back();
    } catch (e) {
      Alert.alert('Could not save', String(e));
      setSaving(false); // stay editable so the user can try again
    }
  };

  return (
    <Screen footer={<Button label="Save attempt" busy={saving} disabled={!problem || !result} onPress={save} />}>
      <ThemedText type="heading" accessibilityRole="header">
        Which problem?
      </ThemedText>
      <ProblemPicker value={problem} onChange={setProblem} suggestions={picks ?? []} />
      {problem ? (
        <>
          <ThemedText type="heading" accessibilityRole="header">
            How did it go?
          </ThemedText>
          <ResultPicker value={result} onChange={setResult} />
          <TextInput
            value={minutes}
            onChangeText={(t) => setMinutes(t.replace(/\D/g, '').slice(0, 3))}
            placeholder="Minutes (optional)"
            accessibilityLabel="Minutes spent, optional"
            placeholderTextColor={theme.textSecondary}
            keyboardType="number-pad"
            style={[styles.input, { color: theme.text, borderColor: theme.border }]}
          />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: MinTouch, borderWidth: 1, borderRadius: 12, paddingHorizontal: Spacing.three, fontSize: 16 },
});
