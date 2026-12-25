import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Alert, Platform, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';

import { ChipGroup, SelectChip } from '@/components/onboarding-ui';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { getTracks } from '@/content';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { localDateString } from '@/db/attempts';
import { getConfig, setConfig, type ConfigUpdate, type SkillLevel } from '@/db/config';
import { ensureProblemsSynced } from '@/db/problems';
import { useTheme } from '@/hooks/use-theme';
import { applySnapshot, backupNow, buildSnapshot, countRows, parseBackupFile, restoreFromBackup, type BackupSnapshot } from '@/lib/backup';
import { pickTextFile, shareTextFile } from '@/lib/backupFile';
import { syncFromWorker } from '@/lib/sync';
import { getWorkerToken, isSafeAddress, MIN_TOKEN_LENGTH, setWorkerToken } from '@/lib/workerClient';
import { registerWithWorker } from '@/lib/streakReport';
import { activeTracks, DEFAULT_GOAL_MINUTES, GOAL_OPTIONS } from '@/lib/today';
import { askForNotifications, parseHHMM, scheduleDailyReminder } from '@/notifications/schedule';

const SKILL_LEVELS: SkillLevel[] = ['Beginner', 'Intermediate', 'Advanced'];
const PER_DAY = [1, 2, 3, 5];
type Form = Pick<ConfigUpdate, 'active_tracks' | 'daily_goal_minutes' | 'streak_leetcode_only' | 'skill_level' | 'problems_per_day' | 'ai_enabled'>;
type Job = 'save' | 'sync' | 'backup' | 'restore' | 'export' | 'import';

const NOTIFICATIONS_OFF = " Notifications are off for Expo Go, so the reminder will not come. Turn them on in the iPhone's Settings.";

export default function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [form, setForm] = useState<Form>({});
  const [workerUrl, setWorkerUrl] = useState('');
  const [token, setToken] = useState('');
  const [hasToken, setHasToken] = useState(false);
  const [username, setUsername] = useState('');
  const [reminder, setReminder] = useState('');
  const [job, setJob] = useState<Job | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const running = useRef(false);
  /** The text fields as last loaded or saved. A field that differs is being edited. */
  const stored = useRef({ url: '', username: '', reminder: '' });

  const load = useCallback(() => {
    getConfig()
      .then((c) => {
        setForm({
          active_tracks: activeTracks(getTracks(), c?.active_tracks ?? null).map((t) => t.id),
          daily_goal_minutes: c?.daily_goal_minutes ?? DEFAULT_GOAL_MINUTES,
          streak_leetcode_only: c?.streak_leetcode_only ?? false,
          skill_level: c?.skill_level ?? null,
          problems_per_day: c?.problems_per_day ?? 3,
          ai_enabled: c?.ai_enabled ?? false,
        });
        const was = stored.current;
        const next = { url: c?.worker_url ?? '', username: c?.leetcode_username ?? '', reminder: c?.notif_time ?? '' };
        setWorkerUrl((v) => (v.trim() === was.url ? next.url : v));
        setUsername((v) => (v.trim() === was.username ? next.username : v));
        setReminder((v) => (v.trim() === was.reminder ? next.reminder : v));
        stored.current = next;
      })
      .catch((e) => setStatus({ text: `Could not load settings. ${e}`, bad: true }));
    getWorkerToken().then(
      (t) => setHasToken(Boolean(t)),
      () => setHasToken(false),
    );
  }, []);
  useFocusEffect(load);

  /** Chips and switches save straight away. */
  const change = (update: Form) => {
    const before = form;
    setForm({ ...form, ...update });
    setConfig(update).catch((e) => {
      setForm(before);
      setStatus({ text: `Could not save. ${e}`, bad: true });
    });
  };

  const toggleTrack = (id: string) => {
    const current = form.active_tracks ?? [];
    const next = current.includes(id) ? current.filter((t) => t !== id) : [...current, id];
    if (next.length > 0) change({ active_tracks: next });
  };

  /** Run one slow action at a time and report how it went. */
  const run = async (name: Job, work: () => Promise<string>) => {
    if (running.current) return;
    running.current = true;
    const file = name === 'export' || name === 'import';
    setJob(name);
    setStatus(null);
    try {
      setStatus({ text: await work(), file });
    } catch (e) {
      setStatus({ text: e instanceof Error ? e.message : String(e), bad: true, file });
    } finally {
      running.current = false;
      setJob(null);
    }
  };

  /** Save the text fields. Returns a warning to add to the result, or ''. */
  const saveText = async (): Promise<string> => {
    const time = reminder.trim();
    if (time && !parseHHMM(time)) throw new Error('Enter the reminder as HH:MM, such as 19:00, or leave it blank.');
    const url = workerUrl.trim();
    if (url && !isSafeAddress(url)) throw new Error('The Worker URL should start with https://');
    const secret = token.trim();
    if (secret && secret.length < MIN_TOKEN_LENGTH) throw new Error(`The access token should have at least ${MIN_TOKEN_LENGTH} characters.`);
    if (secret) {
      await setWorkerToken(secret);
      setHasToken(true);
      setToken('');
    }
    const name = username.trim();
    await setConfig({ worker_url: url || null, leetcode_username: name || null, notif_time: time || null });
    stored.current = { url, username: name, reminder: time };
    const blocked = time !== '' && Platform.OS !== 'web' && !(await askForNotifications());
    await scheduleDailyReminder();
    return blocked ? NOTIFICATIONS_OFF : '';
  };

  const onSave = () =>
    run('save', async () => {
      const warning = await saveText();
      if (!workerUrl.trim()) return `Saved.${warning}`;
      await registerWithWorker();
      const count = await ensureProblemsSynced(true);
      return (count > 0 ? `Saved. ${count} LeetCode problems ready.` : 'Saved, but the problem list could not be loaded. Check the Worker URL.') + warning;
    });

  const onSync = () =>
    run('sync', async () => {
      const warning = await saveText();
      await registerWithWorker({ onlyIfChanged: true });
      const r = await syncFromWorker(true);
      if (r.skipped) throw new Error('Set your Worker URL first.');
      return (r.inserted === 0 ? 'Up to date.' : `Added ${r.inserted} new solve${r.inserted === 1 ? '' : 's'}.`) + warning;
    });

  const onBackup = () =>
    run('backup', async () => {
      const warning = await saveText();
      await registerWithWorker({ onlyIfChanged: true });
      const r = await backupNow();
      if (r.skipped) throw new Error('Set your Worker URL first.');
      if (!r.ok) throw new Error(`Backup failed: ${r.error ?? 'unknown error'}`);
      return `Backed up.${warning}`;
    });

  const onRestore = () =>
    Alert.alert('Replace everything on this phone?', 'All practice data here is replaced with your last backup. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Replace',
        style: 'destructive',
        onPress: () =>
          run('restore', async () => {
            await saveText();
            const r = await restoreFromBackup();
            if (r.skipped) throw new Error('Set your Worker URL first.');
            if (r.error) throw new Error(`Restore failed: ${r.error}`);
            if (!r.found || !r.counts) throw new Error('No backup was found.');
            return `Restored ${r.counts.Attempt} attempts, ${r.counts.LessonProgress} lessons and ${r.counts.ExerciseAttempt} answers.`;
          }),
      },
    ]);

  const onExport = () =>
    run('export', async () => {
      const snapshot = await buildSnapshot();
      if (countRows(snapshot) === 0) throw new Error('There is nothing to save yet.');
      await shareTextFile(`leetlingo-${localDateString()}.json`, JSON.stringify(snapshot));
      return 'File created.';
    });

  const replaceWith = (snapshot: BackupSnapshot) =>
    Alert.alert('Replace everything on this phone?', `The file${snapshot.created_at ? ` is from ${localDateString(new Date(snapshot.created_at))} and` : ''} holds ${countRows(snapshot)} record${countRows(snapshot) === 1 ? '' : 's'}. All practice data here is replaced. This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Replace',
        style: 'destructive',
        onPress: () =>
          run('import', async () => {
            await applySnapshot(snapshot);
            return 'Restored from the file.';
          }),
      },
    ]);
  const onImport = () =>
    run('import', async () => {
      const text = await pickTextFile();
      if (text === null) return '';
      replaceWith(parseBackupFile(text));
      return '';
    });

  const busy = job !== null;
  return (
    <Screen tab>
      <ThemedText type="subtitle" accessibilityRole="header">
        Settings
      </ThemedText>

      <Section title="Practice" />
      <Field label="Tracks" help="Home suggests lessons from these.">
        <ChipGroup>
          {getTracks().map((t) => (
            <SelectChip key={t.id} label={t.title} selected={form.active_tracks?.includes(t.id) ?? false} onPress={() => toggleTrack(t.id)} />
          ))}
        </ChipGroup>
      </Field>
      <Field label="Daily goal">
        <ChipGroup>
          {GOAL_OPTIONS.map((m) => (
            <SelectChip key={m} label={`${m} min`} selected={form.daily_goal_minutes === m} onPress={() => change({ daily_goal_minutes: m })} />
          ))}
        </ChipGroup>
      </Field>
      <View style={styles.switchRow}>
        <View style={styles.flex}>
          <ThemedText type="smallBold">LeetCode solves only</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Off: a finished lesson, drill, OA level or design session also keeps your streak.
          </ThemedText>
        </View>
        <Switch
          value={form.streak_leetcode_only ?? false}
          onValueChange={(v) => change({ streak_leetcode_only: v })}
          accessibilityLabel="Count only LeetCode solves toward the streak"
          trackColor={{ true: theme.pen, false: theme.backgroundSelected }}
        />
      </View>

      <Section title="LeetCode picks" />
      <Field label="Level" help="Beginners see no Hard problems until they have solved 10 Mediums.">
        <ChipGroup>
          {SKILL_LEVELS.map((l) => (
            <SelectChip key={l} label={l} selected={form.skill_level === l} onPress={() => change({ skill_level: l })} />
          ))}
        </ChipGroup>
      </Field>
      <Field label="Problems per day">
        <ChipGroup>
          {PER_DAY.map((n) => (
            <SelectChip key={n} label={String(n)} selected={form.problems_per_day === n} onPress={() => change({ problems_per_day: n })} />
          ))}
        </ChipGroup>
      </Field>

      <Section title="Reminder and sync" />
      <Field label="Daily reminder" help="24-hour time. Sent only if nothing is finished yet that day. Blank turns it off.">
        <Input label="Daily reminder time" value={reminder} onChangeText={setReminder} placeholder="19:00" keyboardType="numbers-and-punctuation" />
      </Field>
      <Field label="LeetCode username">
        <Input label="LeetCode username" value={username} onChangeText={setUsername} placeholder="your-handle" />
      </Field>
      <Field label="Worker URL" help="Optional. Your own Worker syncs LeetCode solves and keeps backups. Everything else works without it.">
        <Input label="Worker URL" value={workerUrl} onChangeText={setWorkerUrl} placeholder="https://leetlingo.your-name.workers.dev" keyboardType="url" />
      </Field>
      <Field label="Access token" help={hasToken ? 'Saved in secure storage on this phone. Type a new one to replace it.' : 'The APP_TOKEN secret you set on the Worker.'}>
        <Input label="Worker access token" value={token} onChangeText={setToken} placeholder={hasToken ? '••••••••' : 'Paste it here'} secureTextEntry autoComplete="off" />
      </Field>
      <View style={styles.switchRow}>
        <View style={styles.flex}>
          <ThemedText type="smallBold">Claude features</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Mock interviews, extra hints and grading through your Worker and your own Claude API key, which costs money. &ldquo;Copy prompt&rdquo; buttons work without this.
          </ThemedText>
        </View>
        <Switch
          value={form.ai_enabled ?? false}
          onValueChange={(v) => change({ ai_enabled: v })}
          accessibilityLabel="Turn on Claude features"
          trackColor={{ true: theme.pen, false: theme.backgroundSelected }}
        />
      </View>
      {status?.file ? null : <StatusLine status={status} />}
      <Button label="Save" busy={job === 'save'} disabled={busy} onPress={onSave} />
      <Button label="Sync now" variant="secondary" busy={job === 'sync'} disabled={busy || !workerUrl.trim()} onPress={onSync} />
      <View style={styles.pair}>
        <Button label="Back up" variant="secondary" style={styles.flex} busy={job === 'backup'} disabled={busy || !workerUrl.trim()} onPress={onBackup} />
        <Button label="Restore" variant="danger" style={styles.flex} busy={job === 'restore'} disabled={busy || !workerUrl.trim()} onPress={onRestore} />
      </View>

      <Section title="Backup file" />
      <ThemedText type="small" themeColor="textSecondary">
        Works without a Worker. The file holds everything you have practiced, including your stories, so keep it somewhere private.
      </ThemedText>
      <View style={styles.pair}>
        <Button label="Save to a file" variant="secondary" style={styles.flex} repeat busy={job === 'export'} disabled={busy} onPress={onExport} />
        <Button label="Open a file" variant="danger" style={styles.flex} repeat busy={job === 'import'} disabled={busy} onPress={onImport} />
      </View>
      {status?.file ? <StatusLine status={status} /> : null}
      <Button label="Run setup again" variant="plain" onPress={() => router.push('/onboarding')} />
    </Screen>
  );
}

type Status = { text: string; bad?: boolean; /** Belongs beside the file buttons. */ file?: boolean };

const StatusLine = ({ status }: { status: Status | null }) =>
  status?.text ? (
    <ThemedText type="smallBold" themeColor={status.bad ? 'danger' : 'success'} accessibilityLiveRegion="polite">
      {status.text}
    </ThemedText>
  ) : null;

const Section = ({ title }: { title: string }) => (
  <ThemedText type="heading" accessibilityRole="header" style={styles.section}>
    {title}
  </ThemedText>
);

function Field({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      {help ? (
        <ThemedText type="small" themeColor="textSecondary">
          {help}
        </ThemedText>
      ) : null}
      {children}
    </View>
  );
}

function Input({ label, ...rest }: TextInputProps & { label: string }) {
  const theme = useTheme();
  return (
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor={theme.textSecondary}
      autoCapitalize="none"
      autoCorrect={false}
      style={[styles.input, { color: theme.text, borderColor: theme.border }]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { marginTop: Spacing.three },
  field: { gap: Spacing.two },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  pair: { flexDirection: 'row', gap: Spacing.two },
  input: { minHeight: MinTouch, borderWidth: 1, borderRadius: Radius, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 16 },
});
