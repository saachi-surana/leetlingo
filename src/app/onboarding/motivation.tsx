import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { ChipGroup, OnboardingScreen, SelectChip } from '@/components/onboarding-ui';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { localDateString } from '@/db/attempts';
import { setConfig } from '@/db/config';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

const MOTIVATIONS = [
  'Land a new job',
  'Ace an upcoming interview',
  'Stay sharp between roles',
  'Build a daily habit',
  'Beat interview anxiety',
  'Learn CS fundamentals',
];

export default function MotivationStep() {
  const router = useRouter();
  const theme = useTheme();
  const scheme = useColorScheme();

  const [motivation, setMotivation] = useState<string | null>(null);
  const [hasInterview, setHasInterview] = useState(false);
  const [date, setDate] = useState<Date>(() => {
    // Default the picker two weeks out — a plausible interview horizon.
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d;
  });
  // Android renders the picker as a modal dialog on mount, so it must be
  // gated behind a tap. iOS renders inline and stays visible.
  const [showPicker, setShowPicker] = useState(false);

  function onDateChange(event: DateTimePickerEvent, selected?: Date) {
    // Android fires 'dismissed' on cancel; only close + commit on 'set'.
    if (Platform.OS === 'android') setShowPicker(false);
    if (event.type === 'set' && selected) setDate(selected);
  }

  function formatDate(d: Date): string {
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  const go = () => router.push('/onboarding/commitment');

  async function next() {
    if (!motivation) return;
    try {
      await setConfig({
        motivation,
        interview_date: hasInterview ? localDateString(date) : null,
      });
      go();
    } catch (e) {
      Alert.alert('Could not save', String(e));
    }
  }

  return (
    <OnboardingScreen
      step={4}
      title="What's driving you?"
      subtitle="And is there a date to work toward?"
      primaryLabel="Continue"
      onPrimary={next}
      onSkip={go}
      primaryDisabled={!motivation}>
      <ChipGroup>
        {MOTIVATIONS.map((m) => (
          <SelectChip
            key={m}
            label={m}
            selected={motivation === m}
            onPress={() => setMotivation(m)}
          />
        ))}
      </ChipGroup>

      <ThemedView type="backgroundElement" style={styles.card}>
        <View style={styles.toggleRow}>
          <View style={styles.toggleLabel}>
            <ThemedText type="smallBold">Upcoming interview?</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Used to plan your weeks.
            </ThemedText>
          </View>
          <Switch
            value={hasInterview}
            onValueChange={setHasInterview}
            accessibilityLabel="I have an upcoming interview"
            trackColor={{ true: theme.accent, false: theme.backgroundSelected }}
            thumbColor={Platform.OS === 'android' ? theme.onAccent : undefined}
          />
        </View>

        {hasInterview ? (
          <View style={styles.pickerRow}>
            <ThemedText type="small" themeColor="textSecondary">
              Interview date
            </ThemedText>
            {Platform.OS === 'android' ? (
              <Pressable
                onPress={() => setShowPicker(true)}
                accessibilityRole="button"
                style={styles.dateButton}>
                <ThemedText type="smallBold" themeColor="accentText">
                  {formatDate(date)}
                </ThemedText>
              </Pressable>
            ) : null}
            {(showPicker || Platform.OS === 'ios') ? (
              <DateTimePicker
                value={date}
                mode="date"
                minimumDate={new Date()}
                accentColor={theme.accent}
                themeVariant={scheme === 'dark' ? 'dark' : 'light'}
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={onDateChange}
              />
            ) : null}
          </View>
        ) : null}
      </ThemedView>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  toggleLabel: {
    flex: 1,
    gap: Spacing.half,
  },
  pickerRow: {
    gap: Spacing.two,
  },
  dateButton: {
    alignSelf: 'flex-start',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two,
  },
});
