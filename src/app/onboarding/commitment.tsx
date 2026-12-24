import Slider from '@react-native-community/slider';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ChipGroup, OnboardingScreen, SelectChip } from '@/components/onboarding-ui';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { setConfig, type SkillLevel } from '@/db/config';
import { useTheme } from '@/hooks/use-theme';

const SKILL_LEVELS: SkillLevel[] = ['Beginner', 'Intermediate', 'Advanced'];
const SKILL_BLURB: Record<SkillLevel, string> = {
  Beginner: 'New to LeetCode-style problems. Start with Easy and Medium — Hard unlocks as you solve.',
  Intermediate: 'Comfortable with the fundamentals. Mostly Medium, with some Hard mixed in.',
  Advanced: 'Interview-ready. Full difficulty spread including Hard.',
};

export default function CommitmentStep() {
  const router = useRouter();
  const theme = useTheme();
  const [perDay, setPerDay] = useState(2);
  const [skill, setSkill] = useState<SkillLevel | null>(null);

  const go = () => router.push('/onboarding/notifications');

  async function next() {
    if (!skill) return;
    try {
      await setConfig({ problems_per_day: perDay, skill_level: skill });
      go();
    } catch (e) {
      Alert.alert('Could not save', String(e));
    }
  }

  const unit = perDay === 1 ? 'problem' : 'problems';

  return (
    <OnboardingScreen
      step={5}
      title="LeetCode picks"
      subtitle="How many problems a day, on top of lessons?"
      primaryLabel="Continue"
      onPrimary={next}
      onSkip={go}
      primaryDisabled={!skill}>
      <ThemedView type="backgroundElement" style={styles.card}>
        <View style={styles.count}>
          <ThemedText type="title" themeColor="accentText">
            {perDay}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {unit} / day
          </ThemedText>
        </View>
        <Slider
          style={styles.slider}
          accessibilityLabel="Problems per day"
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

      <View style={styles.skillSection}>
        <ThemedText type="smallBold">How would you rate your level?</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          This sets the difficulty of your daily picks.
        </ThemedText>
        <ChipGroup>
          {SKILL_LEVELS.map((level) => (
            <SelectChip
              key={level}
              label={level}
              selected={skill === level}
              onPress={() => setSkill(level)}
            />
          ))}
        </ChipGroup>
        {skill ? (
          <ThemedText type="small" themeColor="textSecondary">
            {SKILL_BLURB[skill]}
          </ThemedText>
        ) : null}
      </View>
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
  skillSection: {
    gap: Spacing.two,
  },
});
