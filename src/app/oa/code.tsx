import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { InlineText } from '@/components/rich-text';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { getOaProjectByNumber, partName } from '@/content/oa';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { recordResultCode, type RecordResult } from '@/db/sessions';
import { useTheme } from '@/hooks/use-theme';
import { decodeResult, normalizeCode } from '@/lib/resultCode';

const PROBLEM = {
  invalid: 'That code has a typo. Check it against your terminal.',
  'unknown-project': 'This app does not know that project yet. Update the app and try again.',
  duplicate: 'You have already entered this code.',
} as const;

export default function CodeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [text, setText] = useState('');
  const [saved, setSaved] = useState<RecordResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const result = decodeResult(text);
  const project = result ? getOaProjectByNumber(result.project) : undefined;
  const complete = normalizeCode(text).length >= 12;

  const save = () => {
    recordResultCode(text).then(
      (r) => {
        setSaved(r);
        setError(r.ok ? null : PROBLEM[r.reason]);
      },
      (e) => setError(`Could not save. ${e}`),
    );
  };

  if (saved?.ok) {
    const s = saved.session;
    return (
      <Screen>
        <ThemedText type="title" accessibilityLabel={`Score ${s.score} of 1000`}>
          {s.score}
        </ThemedText>
        <ThemedText type="heading">Session recorded</ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          {project?.title}: {s.levels_passed} of {s.levels_total} {partName(project?.kind ?? 'project').toLowerCase()}s in {Math.round(s.duration_sec / 60)} minutes. The score out of 1000 is
          our estimate, not an official one.
        </ThemedText>
        <Button label="Done" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <InlineText text="Run `npm run oa finish` on your laptop, then type the code it prints." />
      <TextInput
        value={text}
        onChangeText={(t) => {
          setText(t);
          setError(null);
        }}
        placeholder="XXXX-XXXX-XXXX"
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel="Result code"
        autoCapitalize="characters"
        autoCorrect={false}
        autoFocus
        onSubmitEditing={() => project && save()}
        style={[styles.input, { color: theme.text, borderColor: complete && !result ? theme.danger : theme.border }]}
      />
      <View accessibilityLiveRegion="polite">
        {error || (complete && !result) ? (
          <ThemedText type="small" themeColor="danger">
            {error ?? PROBLEM.invalid}
          </ThemedText>
        ) : project && result ? (
          <ThemedText type="small">
            {project.title}, {result.date}: {result.levelsPassed} of {project.levels.length} passed, estimated score {result.score}
          </ThemedText>
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            Capitals and dashes do not matter.
          </ThemedText>
        )}
      </View>
      <Button label="Record session" disabled={!result} onPress={save} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: MinTouch + 8, borderWidth: 1, borderRadius: Radius, paddingHorizontal: Spacing.three, fontSize: 22, letterSpacing: 2 },
});
