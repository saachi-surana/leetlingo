import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { MinTouch, Spacing } from '@/constants/theme';
import { ensureProblemsSynced, searchProblems, type Problem } from '@/db/problems';
import { useTheme } from '@/hooks/use-theme';
import { leetcodeUrl } from '@/lib/leetcode';
import { searchText, searchTitles, type SearchHit } from '@/lib/search';

const DEBOUNCE_MS = 200;
type Found = { query: string; titles: SearchHit[]; problems: Problem[]; text: SearchHit[] | null };

/** One search over lessons, scenarios, projects, questions and LeetCode. */
export default function SearchScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Found | null>(null);

  // Fetches the LeetCode list if a Worker is set up; everything else is bundled.
  useEffect(() => {
    ensureProblemsSynced().catch(() => {});
  }, []);

  useEffect(() => {
    let stopped = false;
    const timer = setTimeout(async () => {
      const q = query.trim();
      if (!q) return setFound(null);
      const titles = searchTitles(q);
      const problems = await searchProblems(q, 15).catch(() => []);
      if (stopped) return;
      setFound({ query: q, titles, problems, text: null });
      const shown = new Set(titles.map((t) => t.key));
      const text = (await searchText(q, () => stopped)).filter((t) => !shown.has(t.open.params.id));
      if (!stopped) setFound({ query: q, titles, problems, text });
    }, DEBOUNCE_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [query]);

  const row = (h: SearchHit) => <Row key={h.key} title={h.title} subtitle={h.subtitle} onPress={() => router.push(h.open)} />;
  const nothing = found?.text && found.titles.length + found.problems.length + found.text.length === 0;
  return (
    <Screen keyboardDismissMode="on-drag">
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Caching, two pointers, Two Sum, or 1"
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel="Search"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        returnKeyType="search"
        style={[styles.input, { color: theme.text, borderColor: theme.border }]}
      />
      {!found ? (
        <ThemedText type="small" themeColor="textSecondary">
          Searches lessons, design scenarios, laptop projects and every question. LeetCode problems appear once a list is loaded.
        </ThemedText>
      ) : null}
      {found?.titles.map(row)}
      {found && found.problems.length > 0 ? (
        <>
          <ThemedText type="heading" accessibilityRole="header">
            LeetCode
          </ThemedText>
          {found.problems.map((p) => (
            <Row
              key={p.slug}
              title={`${p.frontend_id ? `${p.frontend_id}. ` : ''}${p.title}`}
              subtitle={`${p.difficulty}${p.paid_only ? ' · premium' : ''}`}
              trailing="Solve"
              onPress={() => WebBrowser.openBrowserAsync(leetcodeUrl(p.slug)).catch(() => {})}
            />
          ))}
        </>
      ) : null}
      {found?.text && found.text.length > 0 ? (
        <>
          <ThemedText type="heading" accessibilityRole="header">
            In questions and lessons
          </ThemedText>
          {found.text.map(row)}
        </>
      ) : null}
      {found && !found.text ? <Loading label="Searching questions" /> : null}
      {nothing ? <Message title={`Nothing matches “${found.query}”`} body="Try fewer or shorter words." /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: MinTouch, borderWidth: 1, borderRadius: 12, paddingHorizontal: Spacing.three, fontSize: 16 },
});
