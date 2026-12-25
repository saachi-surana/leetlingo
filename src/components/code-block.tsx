import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  source: string;
  /** Show line numbers and let lines be tapped. */
  selected?: readonly number[];
  onToggleLine?: (line: number) => void;
  /** Lines to mark after answering. */
  faulty?: readonly number[];
};

/** Code that scrolls sideways instead of wrapping. */
export function CodeBlock({ source, selected, onToggleLine, faulty }: Props) {
  const theme = useTheme();
  const numbered = selected !== undefined;
  if (!numbered) {
    return (
      <ScrollView horizontal style={[styles.box, { backgroundColor: theme.backgroundElement }]} contentContainerStyle={styles.pad}>
        <ThemedText type="code" selectable>
          {source}
        </ThemedText>
      </ScrollView>
    );
  }
  return (
    <ScrollView horizontal style={[styles.box, { backgroundColor: theme.backgroundElement }]} contentContainerStyle={styles.lines}>
      <View style={styles.column}>
        {source.split('\n').map((text, i) => {
          const line = i + 1;
          const isSelected = selected.includes(line);
          const isFaulty = faulty?.includes(line) ?? false;
          const status = [isSelected && 'selected', isFaulty && 'contains the bug'].filter(Boolean).join(', ');
          return (
            <Pressable
              key={line}
              onPress={() => onToggleLine?.(line)}
              disabled={!onToggleLine || text.trim() === ''}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`Line ${line}: ${text.trim() || 'blank'}${status ? `, ${status}` : ''}`}
              style={[
                styles.line,
                { borderLeftColor: isFaulty ? theme.danger : isSelected ? theme.pen : 'transparent' },
                isFaulty ? { backgroundColor: theme.dangerSurface } : isSelected ? { backgroundColor: theme.backgroundSelected } : null,
              ]}>
              <ThemedText type="code" themeColor="textSecondary" style={styles.number}>
                {line}
              </ThemedText>
              <ThemedText type="code">{text || ' '}</ThemedText>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: Radius, flexGrow: 0 },
  pad: { padding: Spacing.three },
  lines: { minWidth: '100%', paddingVertical: Spacing.two },
  column: { flexGrow: 1 },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 32, borderLeftWidth: 4, paddingRight: Spacing.three },
  number: { width: 36, textAlign: 'right', marginRight: Spacing.two + Spacing.one },
});
