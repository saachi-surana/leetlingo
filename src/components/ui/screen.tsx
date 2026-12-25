import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, type ScrollViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { FollowPageContext, useFollowCaret } from '@/hooks/use-follow-caret';

/** Scrolling page. Use `tab` for tab screens, which have no header and sit
 *  above the tab bar. Inputs and the footer stay above the keyboard. Use
 *  GrowingInput for multiline fields, so that the line being typed does too. */
export function Screen({ children, tab, footer, ...rest }: ScrollViewProps & { children: ReactNode; tab?: boolean; footer?: ReactNode }) {
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const { page: followPage, scrollProps } = useFollowCaret(Boolean(footer));
  const page = (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={tab ? ['top'] : ['bottom']}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingBottom: (tab ? BottomTabInset : 0) + Spacing.five }]}
          keyboardShouldPersistTaps="handled"
          // Number pads have no key that closes them.
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          {...scrollProps}
          {...rest}>
          <FollowPageContext.Provider value={followPage}>{children}</FollowPageContext.Provider>
        </ScrollView>
        {footer ? <ThemedView style={styles.footer}>{footer}</ThemedView> : null}
      </SafeAreaView>
    </ThemedView>
  );
  if (!footer || Platform.OS !== 'ios') return page;
  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>
      {page}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, alignItems: 'center' },
  safeArea: { flex: 1, alignSelf: 'stretch' },
  scroll: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: MaxContentWidth },
  content: { paddingHorizontal: Spacing.gutter, paddingVertical: Spacing.four, gap: Spacing.gap },
  footer: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.gutter,
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
});
