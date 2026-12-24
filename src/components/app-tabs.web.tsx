import { TabList, type TabListProps, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View, type PressableProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, MinTouch, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const TABS = [
  { name: 'home', href: '/', label: 'Home' },
  { name: 'learn', href: '/learn', label: 'Learn' },
  { name: 'practice', href: '/practice', label: 'Practice' },
  { name: 'insights', href: '/insights', label: 'Insights' },
  { name: 'settings', href: '/settings', label: 'Settings' },
] as const;

export default function AppTabs() {
  return (
    <Tabs style={styles.root}>
      <TabSlot style={styles.slot} />
      <TabList asChild>
        <TabBar>
          {TABS.map((t) => (
            <TabTrigger key={t.name} name={t.name} href={t.href} asChild>
              <TabButton>{t.label}</TabButton>
            </TabTrigger>
          ))}
        </TabBar>
      </TabList>
    </Tabs>
  );
}

function TabButton({ children, isFocused, ...props }: TabTriggerSlotProps) {
  return (
    <Pressable {...(props as PressableProps)} accessibilityRole="tab" accessibilityState={{ selected: isFocused }} style={styles.tab}>
      <ThemedText type={isFocused ? 'smallBold' : 'small'} themeColor={isFocused ? 'pen' : 'textSecondary'}>
        {children}
      </ThemedText>
    </Pressable>
  );
}

function TabBar({ children, ...props }: TabListProps) {
  const theme = useTheme();
  return (
    <View {...props} style={[styles.bar, { backgroundColor: theme.background, borderColor: theme.border }]}>
      <View style={styles.inner}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  slot: { flex: 1 },
  bar: { borderTopWidth: StyleSheet.hairlineWidth, alignItems: 'center' },
  inner: { flexDirection: 'row', width: '100%', maxWidth: MaxContentWidth, paddingHorizontal: Spacing.two },
  tab: { flex: 1, minHeight: MinTouch + 8, alignItems: 'center', justifyContent: 'center' },
});
