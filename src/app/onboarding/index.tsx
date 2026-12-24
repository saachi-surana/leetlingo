import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { ChipGroup, OnboardingScreen, SelectChip } from '@/components/onboarding-ui';
import { ThemedText } from '@/components/themed-text';
import { getTracks } from '@/content';
import { Spacing } from '@/constants/theme';
import { setConfig } from '@/db/config';
import { DEFAULT_GOAL_MINUTES, GOAL_OPTIONS } from '@/lib/today';

export default function TracksStep() {
  const router = useRouter();
  const tracks = getTracks();
  const [chosen, setChosen] = useState<string[]>(tracks.map((t) => t.id));
  const [goal, setGoal] = useState<number>(DEFAULT_GOAL_MINUTES);

  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const go = () => router.push('/onboarding/company');

  async function next() {
    try {
      await setConfig({ active_tracks: tracks.map((t) => t.id).filter((id) => chosen.includes(id)), daily_goal_minutes: goal });
      go();
    } catch (e) {
      Alert.alert('Could not save', String(e));
    }
  }

  return (
    <OnboardingScreen
      step={1}
      title="What are you practicing for?"
      subtitle="Home suggests lessons from the tracks you pick. You can change this in Settings."
      primaryLabel="Continue"
      onPrimary={next}
      onSkip={go}
      primaryDisabled={chosen.length === 0}>
      <ChipGroup>
        {tracks.map((t) => (
          <SelectChip key={t.id} label={t.title} selected={chosen.includes(t.id)} onPress={() => toggle(t.id)} />
        ))}
      </ChipGroup>
      <View style={{ gap: Spacing.two }}>
        <ThemedText type="smallBold">Daily goal</ThemedText>
        <ChipGroup>
          {GOAL_OPTIONS.map((m) => (
            <SelectChip key={m} label={`${m} min`} selected={goal === m} onPress={() => setGoal(m)} />
          ))}
        </ChipGroup>
      </View>
    </OnboardingScreen>
  );
}
