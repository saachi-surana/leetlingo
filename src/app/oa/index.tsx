import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { InlineText } from '@/components/rich-text';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { Message } from '@/components/ui/state';
import { getOaProject, getOaProjects, OA_KINDS } from '@/content/oa';
import { Spacing } from '@/constants/theme';
import { getOaSessions, type OaSession } from '@/db/sessions';
import { useLive } from '@/hooks/use-live';
import { useTheme } from '@/hooks/use-theme';

const TREND = 10;

export default function OaScreen() {
  const router = useRouter();
  const { data, failed, reload } = useLive(getOaSessions);
  const sessions = data ?? [];
  const best = (id: string) => Math.max(-1, ...sessions.filter((s) => s.project_id === id).map((s) => s.score ?? 0));
  return (
    <Screen>
      <InlineText themeColor="textSecondary" text="Read and time here; write the code on your laptop. In the project folder, run `npm run oa list` to begin." />
      <Button label="Enter a result code" onPress={() => router.push('/oa/code')} />
      {failed ? <Message title="Could not load your history" action="Try again" onAction={reload} /> : null}
      {sessions.length > 0 ? <History sessions={sessions} /> : null}
      {OA_KINDS.map(({ kind, title, blurb }) => {
        const projects = getOaProjects().filter((p) => p.kind === kind);
        if (projects.length === 0) return null;
        return (
          <View key={kind} style={styles.group}>
            <ThemedText type="heading" accessibilityRole="header">
              {title}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {blurb}
            </ThemedText>
            {projects.map((p) => (
              <Row
                key={p.id}
                title={p.title}
                subtitle={`${p.summary} · ${p.minutes} min`}
                trailing={best(p.id) >= 0 ? `Best ${best(p.id)}` : undefined}
                onPress={() => router.push({ pathname: '/oa/[id]', params: { id: p.id } })}
              />
            ))}
          </View>
        );
      })}
    </Screen>
  );
}

/** Recent scores as bars, oldest on the left. */
function History({ sessions }: { sessions: OaSession[] }) {
  const theme = useTheme();
  const recent = sessions.slice(0, TREND).reverse();
  const average = Math.round(recent.reduce((n, s) => n + (s.score ?? 0), 0) / recent.length);
  return (
    <View style={styles.group}>
      <ThemedText type="heading" accessibilityRole="header">
        Your sessions
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Average {average} over the last {recent.length}. Scores out of 1000 are our estimate, not an official score.
      </ThemedText>
      <View style={styles.bars}>
        {recent.map((s) => (
          <View
            key={s.id}
            style={styles.barSlot}
            accessible
            accessibilityLabel={`${getOaProject(s.project_id)?.title ?? s.project_id}, ${s.date}, score ${s.score ?? 0}`}>
            <ThemedText type="small" themeColor="textSecondary" maxFontSizeMultiplier={1.2} style={styles.barLabel}>
              {s.score ?? 0}
            </ThemedText>
            <View style={[styles.bar, { backgroundColor: theme.accent, height: Math.max(3, (80 * (s.score ?? 0)) / 1000) }]} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two, marginTop: Spacing.two },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, minHeight: 104 },
  barSlot: { flex: 1, maxWidth: 48, alignItems: 'center', gap: 2 },
  barLabel: { fontSize: 11 },
  bar: { alignSelf: 'stretch', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
});
