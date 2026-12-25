import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { ChipGroup, OnboardingScreen, SelectChip } from '@/components/onboarding-ui';
import { ThemedText } from '@/components/themed-text';
import { getTrack, getTracks } from '@/content';
import { Spacing } from '@/constants/theme';
import { getConfig, setConfig, type Config } from '@/db/config';
import { getProgressMap } from '@/db/lessons';
import { firstLesson, STARTS, type Start } from '@/lib/firstSteps';
import { DEFAULT_GOAL_MINUTES, GOAL_OPTIONS } from '@/lib/today';

/** The start that has exactly these tracks, if there is one. */
function startWith(tracks: string[] | null): Start | null {
  const all = getTracks().map((t) => t.id);
  const key = (ids: string[] | null) => [...(ids ?? all)].sort().join();
  return STARTS.find((s) => key(s.tracks) === key(tracks)) ?? null;
}

/** The whole setup in one screen: what for, how long, go. The rest has defaults
 *  that work, and lives behind "More choices" and in Settings. */
export default function StartStep() {
  const router = useRouter();
  // Only what was tapped here. Running setup again must not undo the choices
  // that were made before, so those are shown and kept until something is tapped.
  const [picked, setPicked] = useState<Start | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [before, setBefore] = useState<Config | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getConfig()
      .then((c) => setBefore(c?.onboarding_complete ? c : null))
      .catch(() => {});
  }, []);
  const start = picked ?? (before ? startWith(before.active_tracks) : STARTS[0]);
  const goal = minutes ?? before?.daily_goal_minutes ?? DEFAULT_GOAL_MINUTES;

  const save = async (complete: boolean) => {
    const c = await getConfig();
    const kept = c?.onboarding_complete ? c : null;
    await setConfig({
      ...(picked || !kept ? { active_tracks: (picked ?? STARTS[0]).tracks ?? getTracks().map((t) => t.id) } : {}),
      daily_goal_minutes: minutes ?? kept?.daily_goal_minutes ?? DEFAULT_GOAL_MINUTES,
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
      const lesson = returning ? null : firstLesson(picked ?? STARTS[0], await getProgressMap(), getTrack);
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
          <SelectChip key={s.id} label={s.title} selected={start?.id === s.id} onPress={() => setPicked(s)} />
        ))}
      </ChipGroup>
      <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
        {start?.blurb ?? 'You chose your own tracks. They stay as they are unless you pick one of these.'}
      </ThemedText>
      <View style={{ gap: Spacing.two }}>
        <ThemedText type="smallBold">Minutes a day</ThemedText>
        <ChipGroup>
          {GOAL_OPTIONS.map((m) => (
            <SelectChip key={m} label={String(m)} selected={goal === m} onPress={() => setMinutes(m)} />
          ))}
        </ChipGroup>
      </View>
    </OnboardingScreen>
  );
}
