import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ChipGroup, OnboardingScreen, SelectChip } from '@/components/onboarding-ui';
import { TOPICS } from '@/constants/topics';
import { setConfig } from '@/db/config';

export default function WeakSpotsStep() {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  function toggle(topic: string) {
    setSelected((prev) => {
      const nextSet = new Set(prev);
      if (nextSet.has(topic)) nextSet.delete(topic);
      else nextSet.add(topic);
      return nextSet;
    });
  }

  async function next() {
    try {
      // Preserve the fixed list order rather than Set insertion order.
      await setConfig({ weak_topics: TOPICS.filter((t) => selected.has(t)) });
      router.push('/onboarding/motivation');
    } catch (e) {
      Alert.alert('Could not save', String(e));
    }
  }

  return (
    <OnboardingScreen
      stepText="Step 2 of 5"
      title="Weak spots"
      subtitle="Pick the topics you want to shore up. We'll seed your daily picks from these until real attempt history builds up."
      primaryLabel={selected.size > 0 ? `Continue (${selected.size})` : 'Continue'}
      onPrimary={next}
      primaryDisabled={selected.size === 0}>
      <ChipGroup>
        {TOPICS.map((t) => (
          <SelectChip key={t} label={t} selected={selected.has(t)} onPress={() => toggle(t)} />
        ))}
      </ChipGroup>
    </OnboardingScreen>
  );
}
