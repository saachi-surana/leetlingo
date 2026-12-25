import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '−', '0', '.', '/', '⌫', 'Enter'] as const;
const SPOKEN: Partial<Record<(typeof KEYS)[number], string>> = { '−': 'minus', '.': 'point', '/': 'over', '⌫': 'delete' };

/** Number keys that stay put, for typing answers quickly. */
export function Keypad({ value, onChange, onEnter }: { value: string; onChange: (v: string) => void; onEnter: () => void }) {
  const theme = useTheme();
  const press = (k: (typeof KEYS)[number]) => {
    if (k === 'Enter') onEnter();
    else if (k === '⌫') onChange(value.slice(0, -1));
    else if (k === '−') onChange(value.startsWith('-') ? value.slice(1) : `-${value}`);
    else if (value.length < 12) onChange(value + k);
  };
  return (
    <View style={styles.pad}>
      {KEYS.map((k) => (
        <Pressable
          key={k}
          onPress={() => press(k)}
          accessibilityRole="button"
          accessibilityLabel={SPOKEN[k] ?? k}
          style={({ pressed }) => [styles.key, { backgroundColor: k === 'Enter' ? theme.accent : theme.backgroundElement, opacity: pressed ? 0.6 : 1 }]}>
          <ThemedText type="heading" maxFontSizeMultiplier={1.4} style={k === 'Enter' ? { color: theme.onAccent, fontSize: 17 } : undefined}>
            {k}
          </ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  key: { flexBasis: '30%', flexGrow: 1, minHeight: 52, borderRadius: Radius, alignItems: 'center', justifyContent: 'center' },
});
