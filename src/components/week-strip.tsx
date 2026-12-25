import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { addDays } from '@/lib/spacedRepetition';

/** The last seven days: filled when counted, a dash when a freeze covered it. */
export function WeekStrip({ today, counted, frozen }: { today: string; counted: ReadonlySet<string>; frozen: ReadonlySet<string> }) {
  const theme = useTheme();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const done = days.filter((d) => counted.has(d)).length;
  return (
    <View style={styles.strip} accessible accessibilityLabel={`${done} of the last 7 days counted`}>
      {days.map((d) => {
        const on = counted.has(d);
        return (
          <View key={d} style={styles.day}>
            <View style={[styles.dot, { backgroundColor: on ? theme.pen : 'transparent', borderColor: on ? theme.pen : d === today ? theme.text : theme.border }]}>
              {on || frozen.has(d) ? (
                <ThemedText maxFontSizeMultiplier={1} style={[styles.mark, { color: on ? theme.onPen : theme.textSecondary }]}>
                  {on ? '✓' : '–'}
                </ThemedText>
              ) : null}
            </View>
            <ThemedText type="small" themeColor={d === today ? 'text' : 'textSecondary'} maxFontSizeMultiplier={1.2} style={styles.letter}>
              {new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' })}
            </ThemedText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 2 },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  mark: { fontSize: 13, lineHeight: 16, fontWeight: 700 },
  letter: { fontSize: 12, lineHeight: 16 },
});
