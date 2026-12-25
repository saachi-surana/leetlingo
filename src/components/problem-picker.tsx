import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, TextInput, View } from 'react-native';

import { ChipGroup, SelectChip } from '@/components/onboarding-ui';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Row } from '@/components/ui/row';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { TOPICS, topicForTag } from '@/constants/topics';
import { type AttemptResult, type Difficulty } from '@/db/attempts';
import { ensureProblemsSynced, searchProblems, type Problem } from '@/db/problems';
import { useTheme } from '@/hooks/use-theme';
import { RESULT_LABEL, RESULT_ORDER } from '@/lib/insights';
import { slugFromInput, titleFromSlug } from '@/lib/leetcode';

/** `known` problems bring their own topics and difficulty. */
export type ChosenProblem = { slug: string; title: string; tags: string[]; difficulty: Difficulty; known: boolean };
type Suggestion = { problem_slug: string; tags: string[]; difficulty: Difficulty };

const DIFFICULTIES: Difficulty[] = ['Easy', 'Medium', 'Hard'];
const DEBOUNCE_MS = 200;

/** Find a LeetCode problem by name, number or link, or add one that is not listed. */
export function ProblemPicker({ value, onChange, suggestions = [] }: { value: ChosenProblem | null; onChange: (p: ChosenProblem | null) => void; suggestions?: readonly Suggestion[] }) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ query: string; problems: Problem[] } | null>(null);

  useEffect(() => {
    ensureProblemsSynced().catch(() => {});
  }, []);
  useEffect(() => {
    let stopped = false;
    const q = query.trim();
    const timer = setTimeout(async () => {
      if (!q) return setFound(null);
      const slug = slugFromInput(q);
      const problems = await searchProblems(q.includes('/') && slug ? titleFromSlug(slug) : q, 8).catch(() => []);
      if (!stopped) setFound({ query: q, problems });
    }, DEBOUNCE_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [query]);

  const choose = (p: ChosenProblem) => {
    Keyboard.dismiss();
    setQuery('');
    setFound(null);
    onChange(p);
  };

  if (value) {
    const topics = new Set(value.tags.map((t) => topicForTag(t) ?? t));
    return (
      <View style={styles.stack}>
        <Row title={value.title} subtitle={value.known ? [value.difficulty, ...topics].join(' · ') : 'Not in the list'} />
        <Button label="Choose another problem" variant="plain" onPress={() => onChange(null)} />
        {!value.known ? (
          <>
            <ThemedText type="smallBold">Difficulty</ThemedText>
            <ChipGroup>
              {DIFFICULTIES.map((d) => (
                <SelectChip key={d} label={d} selected={value.difficulty === d} onPress={() => onChange({ ...value, difficulty: d })} />
              ))}
            </ChipGroup>
            <ThemedText type="smallBold">Topics</ThemedText>
            <ChipGroup>
              {TOPICS.map((t) => (
                <SelectChip key={t} label={t} selected={topics.has(t)} onPress={() => onChange({ ...value, tags: topics.has(t) ? value.tags.filter((x) => x !== t) : [...value.tags, t] })} />
              ))}
            </ChipGroup>
          </>
        ) : null}
      </View>
    );
  }

  const slug = slugFromInput(query);
  const listed = found?.problems.some((p) => p.slug === slug);
  return (
    <View style={styles.stack}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Two Sum, 1, or a leetcode.com link"
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel="Find a problem by name, number or link"
        autoCapitalize="none"
        autoCorrect={false}
        style={[styles.input, { color: theme.text, borderColor: theme.border }]}
      />
      {!query.trim() && suggestions.length > 0 ? (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            Today&apos;s picks
          </ThemedText>
          {suggestions.map((s) => (
            <Row
              key={s.problem_slug}
              title={titleFromSlug(s.problem_slug)}
              subtitle={s.difficulty}
              onPress={() => choose({ slug: s.problem_slug, title: titleFromSlug(s.problem_slug), tags: s.tags, difficulty: s.difficulty, known: true })}
            />
          ))}
        </>
      ) : null}
      {found?.problems.map((p) => (
        <Row
          key={p.slug}
          title={`${p.frontend_id ? `${p.frontend_id}. ` : ''}${p.title}`}
          subtitle={`${p.difficulty}${p.paid_only ? ' · premium' : ''}`}
          onPress={() => choose({ slug: p.slug, title: p.title, tags: p.tags, difficulty: p.difficulty, known: true })}
        />
      ))}
      {found && slug && !listed && !/^\d+$/.test(slug) ? (
        <Row title={`Use “${titleFromSlug(slug)}”`} subtitle="Not in the list. You add its topics yourself." onPress={() => choose({ slug, title: titleFromSlug(slug), tags: [], difficulty: 'Medium', known: false })} />
      ) : null}
    </View>
  );
}

const RESULT_HELP: Record<AttemptResult, string> = {
  optimal: 'Best approach, on your own',
  solved: 'It passed, but could be better',
  needed_hints: 'Comes back in 3 days',
  couldnt_solve: 'Comes back in 3 days',
};

/** The four outcomes, with what each one leads to. */
export function ResultPicker({ value, onChange, disabled }: { value: AttemptResult | null; onChange: (r: AttemptResult) => void; disabled?: boolean }) {
  return (
    <View style={styles.stack}>
      {RESULT_ORDER.map((r) => (
        <Row key={r} title={`${value === r ? '✓ ' : ''}${RESULT_LABEL[r]}`} subtitle={RESULT_HELP[r]} onPress={disabled ? undefined : () => onChange(r)} accessibilityLabel={`${RESULT_LABEL[r]}. ${RESULT_HELP[r]}${value === r ? '. Selected' : ''}`} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.two },
  input: { minHeight: MinTouch, borderWidth: 1, borderRadius: Radius, paddingHorizontal: Spacing.three, fontSize: 16 },
});
