import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const STEPS = 5;

/**
 * Shared frame for every onboarding step: scrollable titled body plus a
 * pinned primary action at the bottom. Every
 * step can be skipped.
 */
export function OnboardingScreen({
  title,
  subtitle,
  children,
  primaryLabel,
  onPrimary,
  primaryDisabled,
  step,
  onSkip,
  skipLabel = 'Skip',
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  primaryLabel: string;
  onPrimary: () => void;
  primaryDisabled?: boolean;
  /** Left out on the first screen, which is enough by itself. */
  step?: number;
  onSkip: () => void;
  skipLabel?: string;
}) {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          {step ? (
            <ThemedText type="smallBold" themeColor="pen">
              Step {step} of {STEPS}
            </ThemedText>
          ) : null}
          <ThemedText type="subtitle">{title}</ThemedText>
          {subtitle ? (
            <ThemedText type="small" themeColor="textSecondary">
              {subtitle}
            </ThemedText>
          ) : null}
          <View style={styles.body}>{children}</View>
        </ScrollView>

        <View style={styles.footer}>
          <Button label={primaryLabel} onPress={onPrimary} disabled={primaryDisabled} />
          <Button label={skipLabel} variant="plain" onPress={onSkip} />
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

/** Selectable pill used for both single- and multi-select option lists. */
export function SelectChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={6}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? theme.penSurface : theme.backgroundElement,
          borderColor: selected ? theme.pen : theme.border,
          opacity: pressed ? 0.75 : 1,
        },
      ]}>
      <ThemedText
        type={selected ? 'smallBold' : 'small'}
        style={{ color: selected ? theme.pen : theme.text }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

/** Flex-wrapping row of chips. */
export function ChipGroup({ children }: { children: React.ReactNode }) {
  return <View style={styles.chipRow}>{children}</View>;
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
  scroll: {
    flex: 1,
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.two,
  },
  body: {
    marginTop: Spacing.three,
    gap: Spacing.three,
  },
  footer: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
  chipRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 22,
    borderWidth: 1.5,
  },
});
