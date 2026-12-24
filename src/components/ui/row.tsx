import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MinTouch, Spacing } from '@/constants/theme';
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
  /** Read instead of the title and subtitle. */
  accessibilityLabel?: string;
  children?: ReactNode;
};

/** A tappable card: the standard list item everywhere in the app. */
export function Row({ title, subtitle, trailing, leading, onPress, dimmed, accessibilityLabel, children }: RowProps) {
  const theme = useTheme();
  const press = useSinglePress(onPress, `${title}|${trailing}`);
  return (
    <Pressable
      onPress={press}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel ?? [title, subtitle, trailing].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.row, { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.7 : 1 }]}>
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
        </View>
        {trailing ? (
          <ThemedText type="smallBold" themeColor={dimmed ? 'textSecondary' : 'accentText'}>
            {trailing}
          </ThemedText>
        ) : null}
      </View>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: MinTouch + 12, justifyContent: 'center', padding: Spacing.three, borderRadius: 12, gap: Spacing.two },
  main: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  text: { flex: 1, gap: Spacing.half },
});
