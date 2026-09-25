// Problem search (SPEC: look up any LeetCode problem by name or number). Reads
// the locally cached catalog (src/db/problems.ts, filled from the Worker's
// /problems endpoint), debounces the query, and opens the tapped problem in the
// system in-app browser — the same launcher Today's picks uses.

import { useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { ensureProblemsSynced, getProblemCount, searchProblems, type Problem } from '@/db/problems';
import { useTheme } from '@/hooks/use-theme';
import { leetcodeUrl } from '@/lib/leetcode';

const DEBOUNCE_MS = 200;

export default function SearchScreen() {
  const theme = useTheme();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Problem[]>([]);
  const [catalogSize, setCatalogSize] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Make sure the catalog is present when the user lands here; show a spinner
  // only when there is nothing to search yet.
  const loadCatalog = useCallback(() => {
    getProblemCount().then((n) => {
      if (!mounted.current) return;
      setCatalogSize(n);
      if (n === 0) setSyncing(true);
    });
    ensureProblemsSynced()
      .then((n) => {
        if (mounted.current) setCatalogSize(n);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted.current) setSyncing(false);
      });
  }, []);
  useFocusEffect(loadCatalog);

  // Debounced local search.
  useEffect(() => {
    const q = query.trim();
    // Defer all state updates into the timer so the effect body itself never
    // calls setState synchronously (react-hooks/set-state-in-effect). An empty
    // query resolves to no results.
    const t = setTimeout(() => {
      if (!q) {
        if (mounted.current) setResults([]);
        return;
      }
      searchProblems(q)
        .then((r) => {
          if (mounted.current) setResults(r);
        })
        .catch(() => {
          if (mounted.current) setResults([]);
        });
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [query]);

  // Open in the system in-app browser (shares the system cookie jar, so the
  // LeetCode login + Cloudflare Turnstile work, unlike an embedded WebView).
  const openSolve = useCallback((slug: string) => {
    WebBrowser.openBrowserAsync(leetcodeUrl(slug)).catch(() => {});
  }, []);

  const trimmed = query.trim();
  const empty = trimmed.length > 0 && results.length === 0;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <ThemedView style={styles.inner}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Two Sum, or 1"
            placeholderTextColor={theme.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
          />

          {catalogSize !== null && (
            <ThemedText type="small" themeColor="textSecondary">
              {catalogSize > 0
                ? `${catalogSize} problems cached`
                : syncing
                  ? 'Loading catalog…'
                  : 'Catalog empty — set your Worker URL in Settings to load it.'}
            </ThemedText>
          )}

          {syncing && catalogSize === 0 && (
            <ThemedView style={styles.center}>
              <ActivityIndicator color={theme.accent} />
            </ThemedView>
          )}

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.results}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag">
            {results.map((p) => (
              <Pressable
                key={p.slug}
                onPress={() => openSolve(p.slug)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.row,
                  { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.6 : 1 },
                ]}>
                <ThemedView style={styles.rowText}>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {p.frontend_id ? `${p.frontend_id}. ` : ''}
                    {p.title}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {p.difficulty}
                    {p.paid_only ? ' · premium' : ''}
                  </ThemedText>
                </ThemedView>
                <ThemedText type="small" themeColor="textSecondary">
                  Solve ›
                </ThemedText>
              </Pressable>
            ))}

            {empty && !syncing && (
              <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
                No problems match “{trimmed}”.
              </ThemedText>
            )}
          </ScrollView>
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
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
  inner: {
    flex: 1,
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
  },
  scroll: {
    flex: 1,
  },
  results: {
    gap: Spacing.two,
    paddingBottom: BottomTabInset + Spacing.four,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
  },
  rowText: {
    flex: 1,
    backgroundColor: 'transparent',
    gap: Spacing.half,
  },
  center: {
    paddingVertical: Spacing.four,
    alignItems: 'center',
  },
  hint: {
    paddingVertical: Spacing.three,
  },
});
