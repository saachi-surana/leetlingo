import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { ChipGroup, SelectChip } from '@/components/onboarding-ui';
import { ProblemPicker, ResultPicker, type ChosenProblem } from '@/components/problem-picker';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Loading } from '@/components/ui/state';
import { localDateString, type AttemptResult } from '@/db/attempts';
import { getDeviceState, setDeviceState } from '@/db/sessions';
import { formatClock, useCountdown } from '@/hooks/use-countdown';
import { useLive } from '@/hooks/use-live';
import { leetcodeUrl } from '@/lib/leetcode';
import { getDailyPicks } from '@/lib/picker';
import { recordAttempt } from '@/lib/recordAttempt';

const DURATIONS = [15, 30, 45, 60];
const SESSION = 'interview-session';
/** Time after the limit still counts, up to this. Beyond it, you probably left. */
const MAX_OVERTIME_SEC = 60 * 60;

/** Kept in the database, so closing the app does not end the interview. */
type Session = { problem: ChosenProblem; minutes: number; /** Seconds used, once ended. */ used: number | null };

/** Solve one LeetCode problem against the clock, then record how it went. */
export default function InterviewScreen() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const clock = useCountdown('interview-clock', 'Interview');
  useEffect(() => {
    let active = true;
    getDeviceState<Session>(SESSION)
      .catch(() => null)
      .then((s) => active && setSession(s));
    return () => {
      active = false;
    };
  }, []);

  const store = (s: Session | null) => {
    setSession(s);
    setDeviceState(SESSION, s).catch(() => {});
  };
  if (session === undefined || clock.running === null) return <Screen><Loading /></Screen>;
  if (!session)
    return (
      <Setup
        onStart={(problem, minutes) => {
          store({ problem, minutes, used: null });
          clock.start(minutes);
        }}
      />
    );
  return (
    <Solve
      session={session}
      left={clock.left}
      onEnd={() => {
        store({ ...session, used: Math.min(session.minutes * 60 - clock.left, session.minutes * 60 + MAX_OVERTIME_SEC) });
        clock.stop();
      }}
      onClear={() => {
        clock.stop();
        store(null);
      }}
    />
  );
}

function Setup({ onStart }: { onStart: (p: ChosenProblem, minutes: number) => void }) {
  const { data: picks } = useLive(getDailyPicks as () => ReturnType<typeof getDailyPicks>);
  const [problem, setProblem] = useState<ChosenProblem | null>(null);
  const [minutes, setMinutes] = useState(30);
  return (
    <Screen footer={<Button label="Start the clock" disabled={!problem} onPress={() => problem && onStart(problem, minutes)} />}>
      <ThemedText type="heading" accessibilityRole="header">
        Which problem?
      </ThemedText>
      <ProblemPicker value={problem} onChange={setProblem} suggestions={(picks ?? []).filter((p) => !p.done)} />
      <ThemedText type="heading" accessibilityRole="header">
        How long?
      </ThemedText>
      <ChipGroup>
        {DURATIONS.map((m) => (
          <SelectChip key={m} label={`${m} min`} selected={minutes === m} onPress={() => setMinutes(m)} />
        ))}
      </ChipGroup>
    </Screen>
  );
}

function Solve({ session, left, onEnd, onClear }: { session: Session; left: number; onEnd: () => void; onClear: () => void }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const { problem, minutes, used } = session;
  const hintsOpen = left <= minutes * 30;

  const save = async (result: AttemptResult) => {
    setSaving(true);
    try {
      await recordAttempt({
        problem_slug: problem.slug,
        tags: problem.tags,
        difficulty: problem.difficulty,
        result,
        time_spent_sec: used ?? 0,
        hints_used: result === 'needed_hints' ? 1 : 0,
        date: localDateString(),
      });
      onClear();
      router.back();
    } catch (e) {
      Alert.alert('Could not save', String(e));
      setSaving(false);
    }
  };
  const abandon = () =>
    Alert.alert('Discard this interview?', 'Nothing will be recorded.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: onClear },
    ]);

  if (used !== null) {
    return (
      <Screen>
        <ThemedText type="heading" accessibilityRole="header">
          {problem.title}
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          {formatClock(used)} of {minutes} minutes used. How did it go?
        </ThemedText>
        <ResultPicker value={null} onChange={save} disabled={saving} />
        <Button label="Discard" variant="plain" onPress={abandon} />
      </Screen>
    );
  }
  return (
    <Screen>
      <ThemedText type="heading" accessibilityRole="header">
        {problem.title}
      </ThemedText>
      <ThemedText type="title" themeColor={left <= 0 ? 'danger' : 'text'} accessibilityRole="timer" accessibilityLabel={left > 0 ? `${formatClock(left)} left` : `${formatClock(-left)} over time`} style={{ fontVariant: ['tabular-nums'] }}>
        {formatClock(left)}
      </ThemedText>
      <ThemedText type="body" themeColor="textSecondary">
        {left <= 0
          ? 'Time is up. Finish your sentence, then record how it went.'
          : hintsOpen
            ? 'Stuck? A hint is fair now. Record it as “Needed hints”.'
            : `Say your plan aloud before you code. Try without hints for the first ${Math.round(minutes / 2)} minutes.`}
      </ThemedText>
      <Button label="Open on LeetCode" onPress={() => void WebBrowser.openBrowserAsync(leetcodeUrl(problem.slug)).catch(() => {})} />
      <ThemedText type="small" themeColor="textSecondary">
        The clock keeps running while you solve, and after you close the app.
      </ThemedText>
      <Button label="I am done" variant="secondary" onPress={onEnd} />
      <Button label="Discard" variant="plain" onPress={abandon} />
    </Screen>
  );
}
