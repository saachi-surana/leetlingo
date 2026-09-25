import Slider from '@react-native-community/slider';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { OnboardingScreen } from '@/components/onboarding-ui';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { setConfig } from '@/db/config';
import { useTheme } from '@/hooks/use-theme';

export default function CommitmentStep() {
  const router = useRouter();
  const theme = useTheme();
  const [perDay, setPerDay] = useState(2);

  async function next() {
    try {
      await setConfig({ problems_per_day: perDay });
      router.push('/onboarding/notifications');
    } catch (e) {
      Alert.alert('Could not save', String(e));
    }
  }

  const unit = perDay === 1 ? 'problem' : 'problems';

  return (
    <OnboardingScreen
      stepText="Step 4 of 5"
      title="Daily commitment"
      subtitle="How many problems will you commit to each day? Be honest — consistency beats intensity."
      primaryLabel="Continue"
      onPrimary={next}>
      <ThemedView type="backgroundElement" style={styles.card}>
        <View style={styles.count}>
          <ThemedText type="title" themeColor="accent">
            {perDay}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {unit} / day
          </ThemedText>
        </View>
        <Slider
          style={styles.slider}
          value={perDay}
          minimumValue={1}
          maximumValue={10}
          step={1}
          minimumTrackTintColor={theme.accent}
          maximumTrackTintColor={theme.backgroundSelected}
          thumbTintColor={theme.accent}
          onValueChange={(v) => setPerDay(Math.round(v))}
        />
        <View style={styles.scaleRow}>
          <ThemedText type="small" themeColor="textSecondary">
            1
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            10
          </ThemedText>
        </View>
      </ThemedView>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Spacing.two,
    padding: Spacing.four,
    gap: Spacing.four,
  },
  count: {
    alignItems: 'center',
    gap: Spacing.one,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  scaleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
