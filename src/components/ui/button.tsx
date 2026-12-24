import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MinTouch, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'plain' | 'danger';
  disabled?: boolean;
  busy?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'primary', disabled, busy, accessibilityHint, style }: ButtonProps) {
  const theme = useTheme();
  const off = disabled || busy;
  const look = {
    primary: { backgroundColor: disabled ? theme.backgroundSelected : theme.accent, borderColor: 'transparent' },
    secondary: { backgroundColor: 'transparent', borderColor: theme.border },
    plain: { backgroundColor: 'transparent', borderColor: 'transparent' },
    danger: { backgroundColor: 'transparent', borderColor: theme.danger },
  }[variant];
  const color = disabled
    ? theme.textSecondary
    : { primary: theme.onAccent, secondary: theme.text, plain: theme.accentText, danger: theme.danger }[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: Boolean(off), busy: Boolean(busy) }}
      style={({ pressed }) => [styles.button, look, { opacity: pressed ? 0.7 : 1 }, style]}>
      {busy ? <ActivityIndicator color={color} /> : null}
      <ThemedText type="smallBold" style={[styles.label, { color }]}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MinTouch + Spacing.one,
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 12,
    borderWidth: 1,
  },
  label: { textAlign: 'center', flexShrink: 1 },
});
