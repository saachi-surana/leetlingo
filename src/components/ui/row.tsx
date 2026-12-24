import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { useSinglePress } from '@/hooks/use-single-press';
import { useTheme } from '@/hooks/use-theme';

export type RowProps = {
  title: string;
  subtitle?: string;
  /** Short text on the right, such as "Start". */
  trailing?: string;
  leading?: ReactNode;
  onPress?: () => void;
  dimmed?: boolean;
  /** One short line on why this is here. */
  why?: string;
  /** Marks the one thing to do next. At most one row on a screen. */
  highlight?: boolean;
  /** Read instead of the title and subtitle. */
  accessibilityLabel?: string;
  children?: ReactNode;
};

/** A tappable card: the standard list item everywhere in the app. */
export function Row({ title, subtitle, trailing, why, highlight, leading, onPress, dimmed, accessibilityLabel, children }: RowProps) {
  const theme = useTheme();
  const press = useSinglePress(onPress, `${title}|${trailing}`);
  return (
    <Pressable
      onPress={press}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel ?? [title, subtitle, why, trailing === '›' ? null : trailing].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.row, { backgroundColor: highlight ? theme.accentSurface : theme.backgroundElement, borderColor: highlight ? theme.accent : theme.border, opacity: pressed ? 0.7 : 1 }]}>
      <View style={styles.main}>
        {leading}
        <View style={styles.text}>
          <ThemedText type="smallBold" themeColor={dimmed ? 'textSecondary' : 'text'}>
            {title}
          </ThemedText>
          {subtitle ? (
            <ThemedText type="small" themeColor="textSecondary">
              {subtitle}
            </ThemedText>
          ) : null}
          {why ? (
            <ThemedText type="small" themeColor="textSecondary">
              {why}
            </ThemedText>
          ) : null}
        </View>
        {trailing ? (
          <ThemedText type="smallBold" themeColor={dimmed ? 'textSecondary' : highlight ? 'text' : 'pen'}>
            {trailing}
          </ThemedText>
        ) : null}
      </View>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: MinTouch + 12, justifyContent: 'center', padding: Spacing.three, borderRadius: Radius, borderWidth: 1, gap: Spacing.two },
  main: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  text: { flex: 1, gap: Spacing.half },
});
