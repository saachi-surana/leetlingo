import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { ChipGroup, OnboardingScreen, SelectChip } from '@/components/onboarding-ui';
import { ThemedText } from '@/components/themed-text';
import { getTrack, getTracks } from '@/content';
import { Spacing } from '@/constants/theme';
import { getConfig, setConfig } from '@/db/config';
import { getProgressMap } from '@/db/lessons';
import { firstLesson, STARTS } from '@/lib/firstSteps';
import { DEFAULT_GOAL_MINUTES, GOAL_OPTIONS } from '@/lib/today';

/** The whole setup in one screen: what for, how long, go. The rest has defaults
 *  that work, and lives behind "More choices" and in Settings. */
export default function StartStep() {
  const router = useRouter();
  const [start, setStart] = useState(STARTS[0]);
  const [goal, setGoal] = useState<number>(DEFAULT_GOAL_MINUTES);
  const [busy, setBusy] = useState(false);

  const save = async (complete: boolean) => {
    const tracks = start.tracks ?? getTracks().map((t) => t.id);
    await setConfig({
      active_tracks: tracks,
      daily_goal_minutes: goal,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      ...(complete ? { onboarding_complete: true } : {}),
    });
  };
  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await work();
    } catch (e) {
      Alert.alert('Could not save', String(e));
    }
    setBusy(false);
  };
  const begin = () =>
    run(async () => {
      const returning = (await getConfig())?.onboarding_complete ?? false;
      await save(true);
      router.dismissTo('/');
      const lesson = returning ? null : firstLesson(start, await getProgressMap(), getTrack);
      if (lesson) router.push({ pathname: '/lesson/[id]', params: { id: lesson } });
    });
  const more = () =>
    run(async () => {
      await save(false);
      router.push('/onboarding/company');
    });

  return (
    <OnboardingScreen
      title="What are you preparing for?"
      subtitle="One lesson a day is enough to start. You can change everything later."
      primaryLabel="Start"
      onPrimary={begin}
      primaryDisabled={busy}
      onSkip={more}
      skipLabel="More choices">
      <ChipGroup>
        {STARTS.map((s) => (
          <SelectChip key={s.id} label={s.title} selected={start.id === s.id} onPress={() => setStart(s)} />
        ))}
      </ChipGroup>
      <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
        {start.blurb}
      </ThemedText>
      <View style={{ gap: Spacing.two }}>
        <ThemedText type="smallBold">Minutes a day</ThemedText>
        <ChipGroup>
          {GOAL_OPTIONS.map((m) => (
            <SelectChip key={m} label={String(m)} selected={goal === m} onPress={() => setGoal(m)} />
          ))}
        </ChipGroup>
      </View>
    </OnboardingScreen>
  );
}
