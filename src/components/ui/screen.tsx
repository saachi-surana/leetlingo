import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, type ScrollViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';

/** Scrolling page. Use `tab` for tab screens, which have no header and sit
 *  above the tab bar. */
export function Screen({ children, tab, footer, ...rest }: ScrollViewProps & { children: ReactNode; tab?: boolean; footer?: ReactNode }) {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={tab ? ['top'] : ['bottom']}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingBottom: (tab ? BottomTabInset : 0) + Spacing.five }]}
          keyboardShouldPersistTaps="handled"
          {...rest}>
          {children}
        </ScrollView>
        {footer ? <ThemedView style={styles.footer}>{footer}</ThemedView> : null}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, alignSelf: 'stretch' },
  scroll: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: MaxContentWidth },
  content: { padding: Spacing.four, gap: Spacing.three },
  footer: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
});
