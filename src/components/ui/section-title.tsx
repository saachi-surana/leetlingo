import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

/** Starts a group of rows or fields. The space above it separates the groups. */
export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <ThemedText type="heading" accessibilityRole="header" style={styles.title}>
      {children}
    </ThemedText>
  );
}

const styles = StyleSheet.create({ title: { marginTop: Spacing.three } });
