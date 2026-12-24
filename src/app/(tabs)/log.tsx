import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { TOPICS } from '@/constants/topics';
import {
  localDateString,
  type AttemptResult,
  type Difficulty,
} from '@/db/attempts';
import { useTheme } from '@/hooks/use-theme';
import { recordAttempt } from '@/lib/recordAttempt';

const DIFFICULTIES: Difficulty[] = ['Easy', 'Medium', 'Hard'];
const RESULTS: { value: AttemptResult; label: string }[] = [
  { value: 'optimal', label: 'Optimal' },
  { value: 'solved', label: 'Solved' },
  { value: 'needed_hints', label: 'Needed Hints' },
  { value: 'couldnt_solve', label: "Couldn't Solve" },
];

export default function LogScreen() {
  const theme = useTheme();
  const router = useRouter();

  const [slug, setSlug] = useState('');
  const [tags, setTags] = useState<Set<string>>(new Set());
  const [difficulty, setDifficulty] = useState<Difficulty>('Medium');
  const [result, setResult] = useState<AttemptResult>('solved');
  const [minutes, setMinutes] = useState('');
  const [hints, setHints] = useState('');
  const [saving, setSaving] = useState(false);

  const resetForm = useCallback(() => {
    setSlug('');
    setTags(new Set());
    setDifficulty('Medium');
    setResult('solved');
    setMinutes('');
    setHints('');
    setSaving(false);
  }, []);

  // Tab screens stay mounted between visits, so clear stale state whenever
  // the log tab regains focus — not only after a save.
  useFocusEffect(resetForm);

  function toggleTag(topic: string) {
    setTags((prev) => {
      const nextSet = new Set(prev);
      if (nextSet.has(topic)) nextSet.delete(topic);
      else nextSet.add(topic);
      return nextSet;
    });
  }

  async function onSave() {
    const trimmedSlug = slug.trim();
    if (!trimmedSlug) {
      Alert.alert('Missing problem', 'Enter a problem slug.');
      return;
    }
    setSaving(true);
    try {
      await recordAttempt({
        problem_slug: trimmedSlug,
        // Preserve the fixed list order rather than Set insertion order.
        tags: TOPICS.filter((t) => tags.has(t)),
        difficulty,
        result,
        time_spent_sec: Math.max(0, Math.round(Number(minutes) || 0) * 60),
        hints_used: Math.max(0, Math.round(Number(hints) || 0)),
        date: localDateString(),
      });
      // `log` is a tab, not a pushed screen — back() may no-op and leave the
      // filled form on screen. Navigate home so index refetches the streak.
      resetForm();
      router.navigate('/');
    } catch (e) {
      Alert.alert('Could not save', String(e));
    } finally {
      // Always release the lock — on success the form is cleared, on failure
      // the inputs must stay editable so the user can retry.
      setSaving(false);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">

          <ThemedText type="subtitle">Log an attempt</ThemedText>

          <Field label="Problem slug">
            <TextInput
              value={slug}
              onChangeText={setSlug}
              placeholder="two-sum"
              placeholderTextColor={theme.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
              style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
            />
          </Field>

          <Field label="Tags">
            <ThemedView style={styles.chipRow}>
              {TOPICS.map((t) => (
                <Chip key={t} label={t} selected={tags.has(t)} onPress={() => toggleTag(t)} />
              ))}
            </ThemedView>
          </Field>

          <Field label="Difficulty">
            <ThemedView style={styles.chipRow}>
              {DIFFICULTIES.map((d) => (
                <Chip key={d} label={d} selected={difficulty === d} onPress={() => setDifficulty(d)} />
              ))}
            </ThemedView>
          </Field>

          <Field label="Result">
            <ThemedView style={styles.chipRow}>
              {RESULTS.map((r) => (
                <Chip
                  key={r.value}
                  label={r.label}
                  selected={result === r.value}
                  onPress={() => setResult(r.value)}
                />
              ))}
            </ThemedView>
          </Field>

          <Field label="Time spent (minutes)">
            <TextInput
              value={minutes}
              onChangeText={setMinutes}
              placeholder="30"
              placeholderTextColor={theme.textSecondary}
              keyboardType="number-pad"
              style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
            />
          </Field>

          <Field label="Hints used">
            <TextInput
              value={hints}
              onChangeText={setHints}
              placeholder="0"
              placeholderTextColor={theme.textSecondary}
              keyboardType="number-pad"
              style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
            />
          </Field>

          <Pressable
            onPress={onSave}
            disabled={saving}
            style={({ pressed }) => [
              styles.saveButton,
              { backgroundColor: theme.text, opacity: pressed || saving ? 0.6 : 1 },
            ]}>
            <ThemedText style={{ color: theme.background }} type="smallBold">
              {saving ? 'Saving…' : 'Save attempt'}
            </ThemedText>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <ThemedView style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      {children}
    </ThemedView>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={8}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? theme.backgroundSelected : theme.backgroundElement,
          borderColor: selected ? theme.text : 'transparent',
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      {selected && (
        <ThemedText type="smallBold" style={styles.chipCheck}>
          ✓
        </ThemedText>
      )}
      <ThemedText type={selected ? 'smallBold' : 'small'}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    alignSelf: 'stretch',
  },
  scroll: {
    flex: 1,
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingBottom: BottomTabInset + Spacing.four,
  },
  field: {
    gap: Spacing.two,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
  },
  chipRow: {
    flexDirection: 'row',
    gap: Spacing.three,
    flexWrap: 'wrap',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.four,
    borderWidth: 2,
  },
  chipCheck: {
    fontSize: 14,
  },
  saveButton: {
    marginTop: Spacing.two,
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
  },
});
