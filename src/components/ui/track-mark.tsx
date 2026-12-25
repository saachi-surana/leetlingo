import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** How each kind of practice is written in the margin of the notes. */
const MARKS: Record<string, string> = {
  dsa: '{ }',
  cpp: '&&',
  oa: '4/4',
  'system-design': '▢→▢',
  quant: 'E[x]',
  'ai-assisted': '±ai',
  sql: 'sql',
  behavioral: '“ ”',
  leetcode: '</>',
  review: '↻',
};

/** A small tile that says at a glance what an item belongs to. */
export function TrackMark({ id }: { id: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: theme.penSurface }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <ThemedText themeColor="pen" maxFontSizeMultiplier={1} numberOfLines={1} style={[styles.mark, id === 'review' && styles.single]}>
        {MARKS[id] ?? '·'}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  mark: { fontFamily: Fonts.mono, fontSize: 12, lineHeight: 16, fontWeight: 700 },
  single: { fontSize: 20, lineHeight: 24 },
});
