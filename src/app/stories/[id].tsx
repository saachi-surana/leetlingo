import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ChipGroup, SelectChip } from '@/components/onboarding-ui';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { GrowingInput } from '@/components/ui/growing-input';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { deleteStory, EMPTY_STORY, getStories, saveStory, type StoryDraft } from '@/db/stories';
import { useConfirmLeave } from '@/hooks/use-confirm-leave';
import { useLive } from '@/hooks/use-live';
import { useTheme } from '@/hooks/use-theme';
import { THEMES } from '@/lib/behavioral';

const FIELDS = [
  { key: 'title', label: 'Headline', hint: 'One sentence that names the problem', lines: 1 },
  { key: 'problem', label: 'The problem', hint: 'What was at stake, in two lines', lines: 2 },
  { key: 'actions', label: 'What you did, and why', hint: 'Two or three actions, each with a reason', lines: 5 },
  { key: 'result', label: 'What came of it', hint: 'An honest number, if you have one', lines: 2 },
  { key: 'learned', label: 'What you do differently now', hint: 'A habit that someone could see', lines: 2 },
] as const;

export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data, failed, reload } = useLive(getStories);
  if (id === 'new') return <Editor initial={EMPTY_STORY} />;
  if (!data) return <Screen>{failed ? <Message title="Could not load the story" action="Try again" onAction={reload} /> : <Loading />}</Screen>;
  const story = data.find((s) => s.id === id);
  if (!story) return <Screen><Message title="Story not found" action="Go back" onAction={() => router.back()} /></Screen>;
  return <Editor key={story.id} initial={story} />;
}

function Editor({ initial }: { initial: StoryDraft }) {
  const theme = useTheme();
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const leave = useConfirmLeave(JSON.stringify(draft) !== JSON.stringify(initial), {
    title: 'Discard changes?',
    message: 'What you typed has not been saved.',
    action: 'Discard',
    cancel: 'Keep editing',
  });
  const run = (work: () => Promise<unknown>, problem: string) => {
    setBusy(true);
    work().then(leave, (e) => {
      setBusy(false);
      Alert.alert(problem, String(e));
    });
  };
  const remove = () =>
    Alert.alert('Delete this story?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => run(() => deleteStory(initial.id!), 'Could not delete the story') },
    ]);
  const toggle = (t: string) => setDraft((d) => ({ ...d, themes: d.themes.includes(t) ? d.themes.filter((x) => x !== t) : [...d.themes, t] }));
  return (
      <Screen>
        <Stack.Screen options={{ title: initial.id ? 'Edit story' : 'New story' }} />
        <ThemedText type="small" themeColor="textSecondary">
          Notes, not a script. Only things that really happened.
        </ThemedText>
        {FIELDS.map((f) => (
          <View key={f.key} style={styles.field}>
            <ThemedText type="smallBold">{f.label}</ThemedText>
            <GrowingInput
              value={draft[f.key]}
              onChangeText={(text) => setDraft((d) => ({ ...d, [f.key]: text }))}
              placeholder={f.hint}
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel={`${f.label}. ${f.hint}`}
              multiline={f.lines > 1}
              style={[styles.input, { minHeight: f.lines > 1 ? 24 * f.lines + 24 : MinTouch, color: theme.text, borderColor: theme.border }]}
            />
          </View>
        ))}
        <ThemedText type="smallBold">What it could answer</ThemedText>
        <ChipGroup>
          {THEMES.map((t) => (
            <SelectChip key={t.id} label={t.title} selected={draft.themes.includes(t.id)} onPress={() => toggle(t.id)} />
          ))}
        </ChipGroup>
        {/* In the page, not in a footer: iOS then scrolls the field you tap above the keyboard. */}
        <Button label="Save story" busy={busy} disabled={!draft.title.trim()} onPress={() => run(() => saveStory(draft), 'Could not save the story')} />
        {initial.id ? <Button label="Delete story" variant="plain" disabled={busy} onPress={remove} /> : null}
      </Screen>
  );
}

const styles = StyleSheet.create({
  field: { gap: Spacing.one },
  input: { borderWidth: 1, borderRadius: Radius, padding: Spacing.three, fontSize: 16, textAlignVertical: 'top' },
});
