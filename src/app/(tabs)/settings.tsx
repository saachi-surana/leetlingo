import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChipGroup, SelectChip } from '@/components/onboarding-ui';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { getConfig, setConfig, type SkillLevel } from '@/db/config';
import { ensureProblemsSynced } from '@/db/problems';
import { useTheme } from '@/hooks/use-theme';
import { backupNow, restoreFromBackup } from '@/lib/backup';
import { syncFromWorker } from '@/lib/sync';
import { scheduleDailyReminder } from '@/notifications/schedule';

const SKILL_LEVELS: SkillLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

// Accept blank (reminder off) or a 24-hour HH:MM.
const HHMM_RE = /^(\d{1,2}):(\d{2})$/;

function isValidTime(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  const m = HHMM_RE.exec(trimmed);
  if (!m) return false;
  return Number(m[1]) <= 23 && Number(m[2]) <= 59;
}

export default function SettingsScreen() {
  const theme = useTheme();

  const [workerUrl, setWorkerUrl] = useState('');
  const [notifTime, setNotifTime] = useState('');
  const [skill, setSkill] = useState<SkillLevel | null>(null);
  const [leetcodeOnly, setLeetcodeOnly] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);

  // Load persisted values each time the tab is focused so they reflect the
  // stored config rather than stale local edits.
  const load = useCallback(() => {
    getConfig()
      .then((config) => {
        setWorkerUrl(config?.worker_url ?? '');
        setNotifTime(config?.notif_time ?? '');
        setSkill((config?.skill_level as SkillLevel | null) ?? null);
        setLeetcodeOnly(config?.streak_leetcode_only ?? false);
      })
      .catch(() => {
        setWorkerUrl('');
        setNotifTime('');
        setSkill(null);
      });
  }, []);
  useFocusEffect(load);

  // Persist a skill-level change immediately (its own control, no Save needed) so
  // existing users can retune difficulty without re-onboarding.
  async function onPickSkill(level: SkillLevel) {
    setSkill(level);
    try {
      await setConfig({ skill_level: level });
    } catch (e) {
      Alert.alert('Could not save', String(e));
    }
  }

  async function onToggleLeetcodeOnly(value: boolean) {
    setLeetcodeOnly(value);
    try {
      await setConfig({ streak_leetcode_only: value });
    } catch (e) {
      setLeetcodeOnly(!value);
      Alert.alert('Could not save', String(e));
    }
  }

  async function onBackupNow() {
    setBackingUp(true);
    try {
      // Persist any unsaved Worker URL edit first so the backup targets it.
      await setConfig({ worker_url: workerUrl.trim() || null });
      const result = await backupNow();
      if (result.skipped) {
        Alert.alert('No Worker URL', 'Set your Worker URL and save before backing up.');
      } else if (result.ok) {
        Alert.alert('Backed up', 'Your local data has been saved to the Worker.');
      } else {
        Alert.alert('Backup failed', result.error ?? 'Unknown error.');
      }
    } catch (e) {
      Alert.alert('Backup failed', String(e));
    } finally {
      setBackingUp(false);
    }
  }

  function onRestore() {
    Alert.alert(
      'Restore from backup?',
      'This replaces all practice data on this phone with the last backup. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restore', style: 'destructive', onPress: runRestore },
      ],
    );
  }

  async function runRestore() {
    setRestoring(true);
    try {
      await setConfig({ worker_url: workerUrl.trim() || null });
      const result = await restoreFromBackup();
      if (result.skipped) {
        Alert.alert('No Worker URL', 'Set your Worker URL and save before restoring.');
      } else if (!result.found) {
        Alert.alert('Nothing to restore', result.error ?? 'No backup was found on the Worker.');
      } else if (result.ok) {
        const c = result.counts!;
        Alert.alert(
          'Restored',
          `Restored ${c.Attempt} attempts, ${c.LessonProgress} lessons and ${c.ExerciseAttempt} answers.`,
        );
      } else {
        Alert.alert('Restore failed', result.error ?? 'Unknown error.');
      }
    } catch (e) {
      Alert.alert('Restore failed', String(e));
    } finally {
      setRestoring(false);
    }
  }

  async function onSave() {
    if (!isValidTime(notifTime)) {
      Alert.alert('Invalid time', 'Enter reminder time as HH:MM (24-hour), or leave blank.');
      return;
    }
    setSaving(true);
    try {
      // Store null when cleared so sync/reminder treat it as disabled.
      const trimmedUrl = workerUrl.trim();
      const trimmedTime = notifTime.trim();
      await setConfig({
        worker_url: trimmedUrl || null,
        notif_time: trimmedTime || null,
      });
      // notif_time may have changed — reschedule (or cancel) the local reminder.
      await scheduleDailyReminder();
      // Pull the problem catalog now (force past the weekly throttle) so a newly
      // entered Worker URL populates search + daily picks immediately, instead
      // of the user waiting with no picks and no idea why. Best-effort: a bad
      // URL just leaves the catalog empty, surfaced by Home's empty state.
      let caught = '';
      if (trimmedUrl) {
        try {
          await ensureProblemsSynced(true);
        } catch (e) {
          caught = String(e);
        }
      }
      Alert.alert(
        'Saved',
        caught ? `Settings saved, but the catalog sync failed: ${caught}` : 'Settings updated.',
      );
    } catch (e) {
      Alert.alert('Could not save', String(e));
    } finally {
      setSaving(false);
    }
  }

  async function onSyncNow() {
    setSyncing(true);
    try {
      // Persist first so a fresh URL is used, then force past the debounce.
      await setConfig({ worker_url: workerUrl.trim() || null });
      const result = await syncFromWorker(true);
      Alert.alert(
        'Sync complete',
        result.skipped
          ? 'No Worker URL configured.'
          : `Pulled ${result.pulled}, inserted ${result.inserted}.`,
      );
    } catch (e) {
      Alert.alert('Sync failed', String(e));
    } finally {
      setSyncing(false);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <ThemedView style={styles.field}>
            <ThemedText type="smallBold">Worker URL</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Base URL of your deployed Cloudflare Worker. Auto-synced solves are
              pulled from here. Leave blank to disable sync.
            </ThemedText>
            <TextInput
              value={workerUrl}
              onChangeText={setWorkerUrl}
              placeholder="https://leetlingo.your-name.workers.dev"
              placeholderTextColor={theme.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              style={[
                styles.input,
                { color: theme.text, borderColor: theme.backgroundSelected },
              ]}
            />
          </ThemedView>

          <ThemedView style={styles.field}>
            <ThemedText type="smallBold">Daily reminder time</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              24-hour HH:MM. A local reminder fires at this time if you haven’t
              solved anything yet that day. Leave blank to turn it off.
            </ThemedText>
            <TextInput
              value={notifTime}
              onChangeText={setNotifTime}
              placeholder="19:00"
              placeholderTextColor={theme.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="numbers-and-punctuation"
              style={[
                styles.input,
                { color: theme.text, borderColor: theme.backgroundSelected },
              ]}
            />
          </ThemedView>

          <ThemedView style={styles.field}>
            <ThemedText type="smallBold">Skill level</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Sets the difficulty of your daily picks. Beginners see only Easy and
              Medium until they’ve solved enough Mediums; Advanced gets the full
              spread including Hard.
            </ThemedText>
            <ChipGroup>
              {SKILL_LEVELS.map((level) => (
                <SelectChip
                  key={level}
                  label={level}
                  selected={skill === level}
                  onPress={() => onPickSkill(level)}
                />
              ))}
            </ChipGroup>
          </ThemedView>

          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <ThemedText type="smallBold">LeetCode solves only</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Off: a finished lesson, drill, OA level or design session also keeps your streak.
              </ThemedText>
            </View>
            <Switch
              value={leetcodeOnly}
              onValueChange={onToggleLeetcodeOnly}
              accessibilityLabel="Count LeetCode solves only toward the streak"
              trackColor={{ true: theme.accent, false: theme.backgroundSelected }}
            />
          </View>

          <Pressable
            onPress={onSave}
            disabled={saving}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: theme.text, opacity: pressed || saving ? 0.6 : 1 },
            ]}>
            <ThemedText style={{ color: theme.background }} type="smallBold">
              {saving ? 'Saving…' : 'Save'}
            </ThemedText>
          </Pressable>

          <Pressable
            onPress={onSyncNow}
            disabled={syncing}
            style={({ pressed }) => [
              styles.buttonOutline,
              { borderColor: theme.text, opacity: pressed || syncing ? 0.6 : 1 },
            ]}>
            <ThemedText type="smallBold">
              {syncing ? 'Syncing…' : 'Sync now'}
            </ThemedText>
          </Pressable>

          <ThemedView style={styles.field}>
            <ThemedText type="smallBold">Backup &amp; restore</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Save a copy of your attempts, lessons and progress to your Worker so you can recover them after a reinstall. Backups also run
              automatically after syncing.
            </ThemedText>
            <View style={styles.buttonRow}>
              <Pressable
                onPress={onBackupNow}
                disabled={backingUp}
                style={({ pressed }) => [
                  styles.buttonOutline,
                  styles.rowButton,
                  { borderColor: theme.text, opacity: pressed || backingUp ? 0.6 : 1 },
                ]}>
                <ThemedText type="smallBold">
                  {backingUp ? 'Backing up…' : 'Back up now'}
                </ThemedText>
              </Pressable>
              <Pressable
                onPress={onRestore}
                disabled={restoring}
                style={({ pressed }) => [
                  styles.buttonOutline,
                  styles.rowButton,
                  { borderColor: theme.accent, opacity: pressed || restoring ? 0.6 : 1 },
                ]}>
                <ThemedText type="smallBold" themeColor="accentText">
                  {restoring ? 'Restoring…' : 'Restore'}
                </ThemedText>
              </Pressable>
            </View>
          </ThemedView>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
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
  button: {
    marginTop: Spacing.two,
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
  },
  buttonOutline: {
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
    borderWidth: 1,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  switchText: { flex: 1, gap: Spacing.half },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  rowButton: {
    flex: 1,
  },
});
