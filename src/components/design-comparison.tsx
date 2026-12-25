import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { InlineText, RichText } from '@/components/rich-text';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { DESIGN_STEPS, type Scenario } from '@/content/design';
import { Radius, Spacing } from '@/constants/theme';
import type { DesignSession } from '@/db/design';
import { formatClock } from '@/hooks/use-countdown';
import { useTheme } from '@/hooks/use-theme';

/** Notes beside the model answer for each step, then the follow-ups. */
export function DesignComparison({ scenario, session }: { scenario: Scenario; session: DesignSession }) {
  const theme = useTheme();
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      {DESIGN_STEPS.map((s, i) => (
        <View key={s.id} style={styles.area}>
          <View style={styles.head}>
            <ThemedText type="heading" accessibilityRole="header" style={styles.flex}>
              {i + 1}. {s.title}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {formatClock(session.seconds[s.id] ?? 0)}
            </ThemedText>
          </View>
          <View style={[styles.panel, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">Your notes</ThemedText>
            <ThemedText type="body" themeColor={session.notes[s.id]?.trim() ? 'text' : 'textSecondary'}>
              {session.notes[s.id]?.trim() || 'Nothing written.'}
            </ThemedText>
          </View>
          <RichText source={scenario.steps[s.id].model} />
        </View>
      ))}
      <ThemedText type="heading" accessibilityRole="header">
        Likely follow-ups
      </ThemedText>
      {scenario.followUps.map((f, i) => (
        <View key={i} style={[styles.panel, { backgroundColor: theme.backgroundElement }]}>
          <InlineText text={f.question} type="smallBold" />
          {open === i ? <InlineText text={f.answer} /> : <Button label="Show an answer" variant="plain" onPress={() => setOpen(i)} />}
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  panel: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius },
  area: { gap: Spacing.two, marginTop: Spacing.two },
});
