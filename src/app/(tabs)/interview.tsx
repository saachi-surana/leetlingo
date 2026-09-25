// Interview mode (SPEC section 8 / build order step 8). Pick a problem, run a
// countdown timer, surface a "hint available" state after a threshold, then log
// the outcome through the same 4-state result flow as the log screen. Purely
// additive — reuses addAttempt and the fixed TOPICS list.

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { TOPICS } from '@/constants/topics';
import {
  addAttempt,
  localDateString,
  type AttemptResult,
  type Difficulty,
} from '@/db/attempts';
import { getDailyPicks, type DailyPick } from '@/lib/picker';
import { useTheme } from '@/hooks/use-theme';

const DIFFICULTIES: Difficulty[] = ['Easy', 'Medium', 'Hard'];

// Adjustable session lengths (minutes). 30 is the interview default.
const DURATION_OPTIONS = [15, 30, 45, 60];
const DEFAULT_DURATION_MIN = 30;

// Reveal the "hint available" state at half the session by default, capped so a
// long session still unlocks hints at a sane point.
const HINT_FRACTION = 0.5;

// Same 4-state outcome flow as log.tsx, ordered for the end-of-session prompt.
const RESULTS: { value: AttemptResult; label: string }[] = [
  { value: 'optimal', label: 'Optimal' },
  { value: 'solved', label: 'Solved' },
  { value: 'needed_hints', label: 'Needed Hints' },
  { value: 'couldnt_solve', label: "Couldn't Solve" },
];

type Phase = 'setup' | 'running' | 'finished';

function formatClock(totalSec: number): string {
  const s = Math.max(0, totalSec);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export default function InterviewScreen() {
  const theme = useTheme();
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>('setup');

  // Problem selection.
  const [slug, setSlug] = useState('');
  const [tags, setTags] = useState<Set<string>>(new Set());
  const [difficulty, setDifficulty] = useState<Difficulty>('Medium');
  const [suggested, setSuggested] = useState<DailyPick[]>([]);

  // Timer. Deadline-based (epoch ms) rather than a decremented counter, so the
  // clock stays accurate even while the LeetCode WebView is open over this tab
  // and JS interval ticks may be throttled — we recompute from wall-clock time.
  const [durationMin, setDurationMin] = useState(DEFAULT_DURATION_MIN);
  const [remainingSec, setRemainingSec] = useState(DEFAULT_DURATION_MIN * 60);
  const [saving, setSaving] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const deadlineRef = useRef<number | null>(null);

  const hintThresholdSec = Math.round(durationMin * 60 * HINT_FRACTION);
  const hintAvailable =
    phase !== 'setup' && durationMin * 60 - remainingSec >= hintThresholdSec;

  const clearTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const resetToSetup = useCallback(() => {
    clearTimer();
    deadlineRef.current = null;
    setPhase('setup');
    setSlug('');
    setTags(new Set());
    setDifficulty('Medium');
    setDurationMin(DEFAULT_DURATION_MIN);
    setRemainingSec(DEFAULT_DURATION_MIN * 60);
    setSaving(false);
  }, [clearTimer]);

  // Offer a suggested problem from the daily picker when the tab is focused and
  // idle. Candidate pool is empty pre-company-tags, so this is best-effort:
  // resurface items still surface, and the user can always type a slug.
  const loadSuggestions = useCallback(() => {
    if (phase !== 'setup') return;
    getDailyPicks([])
      .then((picks) => setSuggested(picks))
      .catch(() => setSuggested([]));
  }, [phase]);
  useFocusEffect(loadSuggestions);

  // Tick while running, recomputing remaining time from the deadline so the
  // clock is correct on every tick and after the WebView modal closes. The
  // timer deliberately keeps running in the background while the user solves on
  // LeetCode — the session is the interview clock, not just on-screen time.
  useEffect(() => {
    if (phase !== 'running') return;
    if (deadlineRef.current === null) {
      deadlineRef.current = Date.now() + remainingSec * 1000;
    }
    const tick = () => {
      const left = Math.round((deadlineRef.current! - Date.now()) / 1000);
      if (left <= 0) {
        clearTimer();
        deadlineRef.current = null;
        setRemainingSec(0);
        setPhase('finished');
        return;
      }
      setRemainingSec(left);
    };
    tick();
    intervalRef.current = setInterval(tick, 1000);
    return clearTimer;
    // remainingSec intentionally excluded: only the deadline drives ticks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, clearTimer]);

  // Recompute immediately when the tab regains focus (e.g. after closing the
  // LeetCode WebView) so the displayed clock jumps to the true remaining time
  // rather than waiting for the next interval tick.
  useFocusEffect(
    useCallback(() => {
      if (phase === 'running' && deadlineRef.current !== null) {
        const left = Math.round((deadlineRef.current - Date.now()) / 1000);
        setRemainingSec(Math.max(0, left));
        if (left <= 0) {
          deadlineRef.current = null;
          setPhase('finished');
        }
      }
    }, [phase]),
  );

  function toggleTag(topic: string) {
    setTags((prev) => {
      const next = new Set(prev);
      if (next.has(topic)) next.delete(topic);
      else next.add(topic);
      return next;
    });
  }

  function applySuggestion(pick: DailyPick) {
    setSlug(pick.problem_slug);
    setTags(new Set(pick.tags));
    setDifficulty(pick.difficulty);
  }

  function onStart() {
    if (!slug.trim()) {
      Alert.alert('Pick a problem', 'Enter a problem slug or use a suggestion.');
      return;
    }
    setRemainingSec(durationMin * 60);
    deadlineRef.current = Date.now() + durationMin * 60 * 1000;
    setPhase('running');
  }

  // Open the problem on LeetCode. The timer keeps running underneath; closing
  // the WebView returns here and the clock reflects elapsed wall-clock time.
  const openOnLeetCode = useCallback(() => {
    const s = slug.trim();
    if (!s) return;
    if (Platform.OS === 'web') {
      Linking.openURL(`https://leetcode.com/problems/${encodeURIComponent(s)}/`);
      return;
    }
    router.push({ pathname: '/solve', params: { slug: s } });
  }, [slug, router]);

  async function onLogOutcome(result: AttemptResult) {
    clearTimer();
    setSaving(true);
    try {
      const elapsedSec = durationMin * 60 - remainingSec;
      await addAttempt({
        problem_slug: slug.trim(),
        // Preserve TOPICS order rather than Set insertion order.
        tags: TOPICS.filter((t) => tags.has(t)),
        difficulty,
        result,
        source: 'manual',
        time_spent_sec: Math.max(0, elapsedSec),
        // Count a hint as used only if it was actually unlocked by the timer.
        hints_used: result === 'needed_hints' && hintAvailable ? 1 : 0,
        date: localDateString(),
      });
      resetToSetup();
      // interview is a tab; navigate home so the streak refetches.
      router.navigate('/');
    } catch (e) {
      Alert.alert('Could not save', String(e));
      setSaving(false);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <ThemedText type="subtitle">Interview mode</ThemedText>

          {phase === 'setup' && (
            <SetupView
              slug={slug}
              setSlug={setSlug}
              tags={tags}
              toggleTag={toggleTag}
              difficulty={difficulty}
              setDifficulty={setDifficulty}
              durationMin={durationMin}
              setDurationMin={setDurationMin}
              suggested={suggested}
              applySuggestion={applySuggestion}
              onStart={onStart}
              theme={theme}
            />
          )}

          {phase !== 'setup' && (
            <SessionView
              slug={slug}
              difficulty={difficulty}
              remainingSec={remainingSec}
              phase={phase}
              hintAvailable={hintAvailable}
              hintThresholdSec={hintThresholdSec}
              saving={saving}
              onOpenLeetCode={openOnLeetCode}
              onEndEarly={() => setPhase('finished')}
              onLogOutcome={onLogOutcome}
              theme={theme}
            />
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

type Theme = ReturnType<typeof useTheme>;

function SetupView({
  slug,
  setSlug,
  tags,
  toggleTag,
  difficulty,
  setDifficulty,
  durationMin,
  setDurationMin,
  suggested,
  applySuggestion,
  onStart,
  theme,
}: {
  slug: string;
  setSlug: (v: string) => void;
  tags: Set<string>;
  toggleTag: (t: string) => void;
  difficulty: Difficulty;
  setDifficulty: (d: Difficulty) => void;
  durationMin: number;
  setDurationMin: (m: number) => void;
  suggested: DailyPick[];
  applySuggestion: (p: DailyPick) => void;
  onStart: () => void;
  theme: Theme;
}) {
  return (
    <>
      {suggested.length > 0 && (
        <Field label="Suggested for you">
          <ThemedView style={styles.chipRow}>
            {suggested.map((p) => (
              <Chip
                key={p.problem_slug}
                label={p.problem_slug}
                selected={slug === p.problem_slug}
                onPress={() => applySuggestion(p)}
              />
            ))}
          </ThemedView>
        </Field>
      )}

      <Field label="Problem slug">
        <TextInput
          value={slug}
          onChangeText={setSlug}
          placeholder="two-sum"
          placeholderTextColor={theme.textSecondary}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
        />
      </Field>

      <Field label="Tags">
        <ThemedView style={styles.chipRow}>
          {TOPICS.map((t) => (
            <Chip key={t} label={t} selected={tags.has(t)} onPress={() => toggleTag(t)} />
          ))}
        </ThemedView>
      </Field>

      <Field label="Difficulty">
        <ThemedView style={styles.chipRow}>
          {DIFFICULTIES.map((d) => (
            <Chip key={d} label={d} selected={difficulty === d} onPress={() => setDifficulty(d)} />
          ))}
        </ThemedView>
      </Field>

      <Field label="Session length">
        <ThemedView style={styles.chipRow}>
          {DURATION_OPTIONS.map((m) => (
            <Chip
              key={m}
              label={`${m} min`}
              selected={durationMin === m}
              onPress={() => setDurationMin(m)}
            />
          ))}
        </ThemedView>
      </Field>

      <Pressable
        onPress={onStart}
        style={({ pressed }) => [
          styles.primaryButton,
          { backgroundColor: theme.text, opacity: pressed ? 0.6 : 1 },
        ]}>
        <ThemedText style={{ color: theme.background }} type="smallBold">
          Start session
        </ThemedText>
      </Pressable>
    </>
  );
}

function SessionView({
  slug,
  difficulty,
  remainingSec,
  phase,
  hintAvailable,
  hintThresholdSec,
  saving,
  onOpenLeetCode,
  onEndEarly,
  onLogOutcome,
  theme,
}: {
  slug: string;
  difficulty: Difficulty;
  remainingSec: number;
  phase: Phase;
  hintAvailable: boolean;
  hintThresholdSec: number;
  saving: boolean;
  onOpenLeetCode: () => void;
  onEndEarly: () => void;
  onLogOutcome: (r: AttemptResult) => void;
  theme: Theme;
}) {
  const timeUp = remainingSec <= 0;
  return (
    <>
      <ThemedView style={styles.problemHeader}>
        <ThemedText type="smallBold">{slug}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {difficulty}
        </ThemedText>
      </ThemedView>

      <ThemedView style={styles.timerBox}>
        <ThemedText type="title" style={{ color: timeUp ? theme.accent : theme.text }}>
          {formatClock(remainingSec)}
        </ThemedText>
      </ThemedView>

      <ThemedView
        type={hintAvailable ? 'backgroundSelected' : 'backgroundElement'}
        style={styles.hintBanner}>
        <ThemedText type="small" themeColor={hintAvailable ? 'text' : 'textSecondary'}>
          {hintAvailable
            ? '💡 Hint available — stuck? A nudge is fine, log it as “Needed Hints”.'
            : `Hints unlock at ${Math.round(hintThresholdSec / 60)} min in.`}
        </ThemedText>
      </ThemedView>

      {phase === 'running' && !timeUp && (
        <>
          <Pressable
            onPress={onOpenLeetCode}
            style={({ pressed }) => [
              styles.primaryButton,
              { backgroundColor: theme.text, opacity: pressed ? 0.6 : 1 },
            ]}>
            <ThemedText type="smallBold" style={{ color: theme.background }}>
              Open on LeetCode
            </ThemedText>
          </Pressable>
          <ThemedText type="small" themeColor="textSecondary" style={styles.solveHint}>
            The timer keeps running while you solve. Come back to log the outcome.
          </ThemedText>
          <Pressable
            onPress={onEndEarly}
            style={({ pressed }) => [
              styles.outlineButton,
              { borderColor: theme.text, opacity: pressed ? 0.6 : 1 },
            ]}>
            <ThemedText type="smallBold">End early &amp; log outcome</ThemedText>
          </Pressable>
        </>
      )}

      {phase === 'finished' && (
        <Field label={timeUp ? "Time's up — how did it go?" : 'How did it go?'}>
          <ThemedView style={styles.chipRow}>
            {RESULTS.map((r) => (
              <Pressable
                key={r.value}
                disabled={saving}
                onPress={() => onLogOutcome(r.value)}
                accessibilityRole="button"
                hitSlop={8}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.text,
                    opacity: pressed || saving ? 0.6 : 1,
                  },
                ]}>
                <ThemedText type="smallBold">{r.label}</ThemedText>
              </Pressable>
            ))}
          </ThemedView>
        </Field>
      )}
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <ThemedView style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      {children}
    </ThemedView>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={8}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? theme.backgroundSelected : theme.backgroundElement,
          borderColor: selected ? theme.text : 'transparent',
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      {selected && (
        <ThemedText type="smallBold" style={styles.chipCheck}>
          ✓
        </ThemedText>
      )}
      <ThemedText type={selected ? 'smallBold' : 'small'}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    alignSelf: 'stretch',
  },
  scroll: {
    flex: 1,
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingBottom: BottomTabInset + Spacing.four,
  },
  field: {
    gap: Spacing.two,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
  },
  chipRow: {
    flexDirection: 'row',
    gap: Spacing.three,
    flexWrap: 'wrap',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.four,
    borderWidth: 2,
  },
  chipCheck: {
    fontSize: 14,
  },
  problemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timerBox: {
    alignItems: 'center',
    paddingVertical: Spacing.four,
  },
  hintBanner: {
    padding: Spacing.three,
    borderRadius: Spacing.two,
  },
  primaryButton: {
    marginTop: Spacing.two,
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
  },
  outlineButton: {
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
    borderWidth: 1,
  },
  solveHint: {
    textAlign: 'center',
  },
});
