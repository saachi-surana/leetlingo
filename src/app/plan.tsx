import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, TextInput, View } from 'react-native';

import { ChipGroup, SelectChip } from '@/components/onboarding-ui';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { getTracks } from '@/content';
import { MinTouch, Spacing } from '@/constants/theme';
import { localDateString } from '@/db/attempts';
import { getConfig } from '@/db/config';
import { getProgressMap } from '@/db/lessons';
import { deletePlan, doneThisWeek, getPlan, savePlan, type StoredPlan } from '@/db/plan';
import { useLive } from '@/hooks/use-live';
import { useTheme } from '@/hooks/use-theme';
import { buildPlan, getPreset, minutesToFinish, PRACTICE, PRESETS, type PlanWeek, type PracticeKind } from '@/lib/plan';
import { addDays } from '@/lib/spacedRepetition';

const MINUTES = [15, 30, 45, 60, 90];
const ROUTE = { leetcode: '/', oa: '/oa', design: '/design', math: '/quant', round: '/quant', games: '/quant', mock: '/mock' } as const satisfies Record<PracticeKind, string>;

const showDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

async function loadPlan() {
  const today = localDateString();
  const [plan, progress, done, config] = await Promise.all([getPlan(), getProgressMap(), doneThisWeek(today), getConfig()]);
  if (!plan) return { today, plan: null, interviewDate: config?.interview_date ?? null, company: config?.target_companies?.[0] ?? '' };
  const choices = { preset: plan.preset, date: plan.date, minutesPerDay: plan.minutes_per_day };
  const built = buildPlan(choices, getTracks(), progress, today);
  return { today, plan, built, done, enough: built.leftOver > 0 ? minutesToFinish(choices, getTracks(), progress, today) : null };
}

export default function PlanScreen() {
  const { data, failed, reload } = useLive(loadPlan);
  const [editing, setEditing] = useState(false);
  if (!data) return <Screen>{failed ? <Message title="Could not load your plan" action="Try again" onAction={reload} /> : <Loading />}</Screen>;
  if (!data.plan) return <Editor today={data.today} plan={null} date={data.interviewDate} company={data.company} onDone={() => setEditing(false)} />;
  if (editing) return <Editor today={data.today} plan={data.plan} date={data.plan.date} company={data.plan.company ?? ''} onDone={() => setEditing(false)} />;
  return <PlanView {...data} plan={data.plan} onEdit={() => setEditing(true)} />;
}

function Editor({ today, plan, date: initial, company: initialCompany, onDone }: { today: string; plan: StoredPlan | null; date: string | null; company: string; onDone: () => void }) {
  const theme = useTheme();
  const [preset, setPreset] = useState(plan?.preset ?? PRESETS[0].id);
  const [company, setCompany] = useState(initialCompany);
  const [date, setDate] = useState(initial && initial > today ? initial : addDays(today, 28));
  const [minutes, setMinutes] = useState(plan?.minutes_per_day ?? 45);
  const [busy, setBusy] = useState(false);
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  const shift = (n: number) => setDate((d) => (addDays(d, n) > today ? addDays(d, n) : addDays(today, 1)));
  const save = () => {
    setBusy(true);
    savePlan({ preset, company: company.trim() || null, date, minutes_per_day: minutes }).then(onDone, (e) => {
      setBusy(false);
      Alert.alert('Could not save the plan', String(e));
    });
  };
  return (
    <Screen>
      <ThemedText type="heading" accessibilityRole="header">
        What kind of interview?
      </ThemedText>
      <ChipGroup>
        {PRESETS.map((p) => (
          <SelectChip key={p.id} label={p.title} selected={preset === p.id} onPress={() => setPreset(p.id)} />
        ))}
      </ChipGroup>
      <ThemedText type="small" themeColor="textSecondary">
        {getPreset(preset).blurb}.
      </ThemedText>
      <TextInput
        value={company}
        onChangeText={setCompany}
        placeholder="Company (optional)"
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel="Company, optional"
        maxLength={60}
        style={[styles.input, { color: theme.text, borderColor: theme.border }]}
      />
      <ThemedText type="heading" accessibilityRole="header">
        When?
      </ThemedText>
      <ThemedText type="body" accessibilityLiveRegion="polite">
        {showDate(date)}, in {days} day{days === 1 ? '' : 's'}
      </ThemedText>
      <ChipGroup>
        {[14, 28, 56, 84].map((n) => (
          <SelectChip key={n} label={`${n / 7} weeks`} selected={days === n} onPress={() => setDate(addDays(today, n))} />
        ))}
      </ChipGroup>
      <View style={styles.steppers}>
        <Button label="− week" accessibilityHint="Moves the date one week earlier" variant="secondary" repeat onPress={() => shift(-7)} style={styles.flex} />
        <Button label="− day" variant="secondary" repeat onPress={() => shift(-1)} style={styles.flex} />
        <Button label="+ day" variant="secondary" repeat onPress={() => shift(1)} style={styles.flex} />
        <Button label="+ week" variant="secondary" repeat onPress={() => shift(7)} style={styles.flex} />
      </View>
      <ThemedText type="heading" accessibilityRole="header">
        Minutes a day
      </ThemedText>
      <ChipGroup>
        {MINUTES.map((m) => (
          <SelectChip key={m} label={String(m)} selected={minutes === m} onPress={() => setMinutes(m)} />
        ))}
      </ChipGroup>
      <Button label={plan ? 'Update plan' : 'Make my plan'} busy={busy} onPress={save} />
      {plan ? <Button label="Cancel" variant="plain" onPress={onDone} /> : null}
    </Screen>
  );
}

type ViewProps = { today: string; plan: StoredPlan; built: ReturnType<typeof buildPlan>; done: Awaited<ReturnType<typeof doneThisWeek>>; enough: number | null; onEdit: () => void };
function PlanView({ today, plan, built, done, enough, onEdit }: ViewProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const remove = () =>
    Alert.alert('Delete this plan?', 'Your lessons and results stay.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deletePlan().catch((e) => Alert.alert('Could not delete the plan', String(e))) },
    ]);
  const [week, ...later] = built.weeks;
  return (
    <Screen>
      <ThemedText type="subtitle" accessibilityRole="header">
        {plan.company ?? getPreset(plan.preset).title}
      </ThemedText>
      <ThemedText type="body" themeColor="textSecondary">
        {built.daysLeft > 0 ? `${showDate(plan.date)} · ${built.daysLeft} day${built.daysLeft === 1 ? '' : 's'} left` : plan.date === today ? 'The interview is today. Good luck!' : 'This interview has passed.'}
        {` · ${plan.minutes_per_day} min a day`}
      </ThemedText>
      {built.leftOver > 0 ? (
        <ThemedText type="small">
          {built.leftOver} lesson{built.leftOver === 1 ? ' does' : 's do'} not fit before the date, so the plan keeps the most useful first.
          {enough ? ` ${enough} minutes a day would fit them all.` : ''}
        </ThemedText>
      ) : null}
      {week ? (
        <>
          <ThemedText type="heading" accessibilityRole="header">
            {week.taper ? 'Final days' : 'This week'}
          </ThemedText>
          {week.taper ? <ThemedText type="small">Nothing new now. Review, practice lightly and sleep well.</ThemedText> : null}
          {week.practice.map(({ kind, count }) => (
            <Row key={kind} title={PRACTICE[kind].title} subtitle={`${done.practice[kind]} done since Monday, ${count} to go`} trailing="Open" onPress={() => (kind === 'leetcode' ? router.navigate('/') : router.push(ROUTE[kind]))}>
              <ProgressBar value={done.practice[kind] / (done.practice[kind] + count)} label={`${PRACTICE[kind].title}, ${done.practice[kind]} done`} />
            </Row>
          ))}
          {week.lessons.map(({ lesson }) => (
            <Row key={lesson.id} title={lesson.title} subtitle={`Lesson · ${lesson.minutes} min`} trailing="Open" onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: lesson.id } })} />
          ))}
        </>
      ) : null}
      {later.length > 0 ? (
        <>
          <ThemedText type="heading" accessibilityRole="header">
            Coming up
          </ThemedText>
          {(open ? later : later.slice(0, 3)).map((w) => (
            <WeekCard key={w.start} week={w} />
          ))}
          {!open && later.length > 3 ? <Button label={`Show all ${later.length} weeks`} variant="plain" onPress={() => setOpen(true)} /> : null}
          <ThemedText type="small" themeColor="textSecondary">
            Missed days are spread over the time left. Nothing piles up.
          </ThemedText>
        </>
      ) : null}
      <Button label="Change plan" variant="secondary" onPress={onEdit} />
      <Button label="Delete plan" variant="plain" onPress={remove} />
    </Screen>
  );
}

function WeekCard({ week }: { week: PlanWeek }) {
  const byTrack = getTracks()
    .map((t) => ({ title: t.title, n: week.lessons.filter((l) => l.track === t.id).length }))
    .filter((t) => t.n > 0);
  const parts = [...byTrack.map((t) => `${t.n} ${t.title} lesson${t.n === 1 ? '' : 's'}`), ...week.practice.map((p) => `${PRACTICE[p.kind].title} ×${p.count}`)];
  return <Row title={`${showDate(week.start)} to ${showDate(week.end)}`} subtitle={parts.join(' · ') || 'Review what is due'} />;
}

const styles = StyleSheet.create({
  input: { minHeight: MinTouch, borderWidth: 1, borderRadius: 12, paddingHorizontal: Spacing.three, fontSize: 16 },
  steppers: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1, paddingHorizontal: Spacing.one },
});
