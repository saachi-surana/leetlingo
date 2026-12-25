import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { RichText } from '@/components/rich-text';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { GrowingInput } from '@/components/ui/growing-input';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { getScenario, interviewerPrompt, type Scenario } from '@/content/design';
import { Radius, Spacing } from '@/constants/theme';
import { getDeviceState, setDeviceState } from '@/db/sessions';
import { useTheme } from '@/hooks/use-theme';
import { confirm } from '@/lib/confirm';
import { askInterviewer, explainAiError, type Turn } from '@/lib/ai';

/** The Worker refuses longer conversations. */
const MAX_TURNS = 58;

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const scenario = getScenario(id);
  if (!scenario) return <Screen><Message title="Scenario not found" action="Go back" onAction={() => router.back()} /></Screen>;
  return <Chat scenario={scenario} />;
}

function Chat({ scenario }: { scenario: Scenario }) {
  const theme = useTheme();
  const key = `chat-${scenario.id}`;
  const [turns, setTurns] = useState<Turn[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = useRef(true);

  useEffect(() => {
    active.current = true;
    getDeviceState<Turn[]>(key)
      .catch(() => null)
      .then((t) => active.current && setTurns(t ?? []));
    return () => {
      active.current = false;
    };
  }, [key]);

  const store = (next: Turn[]) => {
    setTurns(next);
    setDeviceState(key, next.length > 0 ? next : null).catch(() => {});
  };

  /** Ask for the interviewer's next message, given everything said so far. */
  const send = (said: Turn[]) => {
    setBusy(true);
    setError(null);
    store(said);
    askInterviewer(interviewerPrompt(scenario), said).then(
      (reply) => {
        // Save even if the screen was left meanwhile; the reply is paid for.
        const next: Turn[] = [...said, { role: 'interviewer', text: reply }];
        setDeviceState(key, next).catch(() => {});
        if (!active.current) return;
        setTurns(next);
        setBusy(false);
      },
      (e) => {
        if (!active.current) return;
        setError(explainAiError(e));
        setBusy(false);
      },
    );
  };

  const startOver = () => confirm({ title: 'Start over?', message: 'This conversation is deleted. This cannot be undone.', action: 'Delete' }, () => store([]));

  if (!turns) return <Screen><Loading /></Screen>;
  const waiting = turns.at(-1)?.role === 'candidate';
  const full = turns.length >= MAX_TURNS;
  return (
      <Screen
        footer={
          turns.length > 0 && !waiting && !full ? (
            <>
              <GrowingInput
                value={text}
                onChangeText={setText}
                multiline
                placeholder="Your answer"
                placeholderTextColor={theme.textSecondary}
                accessibilityLabel="Your answer to the interviewer"
                style={[styles.input, { color: theme.text, borderColor: theme.border }]}
              />
              <Button
                label="Send"
                busy={busy}
                disabled={!text.trim()}
                onPress={() => {
                  send([...turns, { role: 'candidate', text: text.trim() }]);
                  setText('');
                }}
              />
            </>
          ) : undefined
        }>
        <Stack.Screen options={{ title: scenario.title }} />
        {turns.length === 0 ? (
          <>
            <ThemedText type="body">
              Claude plays the interviewer for this scenario: one question at a time, with a score at the end. Each message is one request to your Worker.
            </ThemedText>
            <Button label="Begin" busy={busy} onPress={() => send([])} />
          </>
        ) : null}
        {turns.map((t, i) => (
          <View key={i} style={[styles.bubble, t.role === 'candidate' ? styles.mine : null, { backgroundColor: t.role === 'candidate' ? theme.backgroundSelected : theme.backgroundElement }]}>
            <ThemedText type="small" themeColor="textSecondary">
              {t.role === 'candidate' ? 'You' : 'Interviewer'}
            </ThemedText>
            <RichText source={t.text} />
          </View>
        ))}
        {busy ? <Loading label="The interviewer is thinking" /> : null}
        {error ? (
          <>
            <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite">
              {error}
            </ThemedText>
            <CopyButton label="Copy the prompt instead" text={() => interviewerPrompt(scenario)} />
          </>
        ) : null}
        {!busy && waiting ? <Button label="Send again" onPress={() => send(turns)} /> : null}
        {full ? <ThemedText type="small">This conversation has reached its limit. Start a new one to continue.</ThemedText> : null}
        {turns.length > 0 && !busy ? <Button label="Start over" variant="plain" onPress={startOver} /> : null}
      </Screen>
  );
}

const styles = StyleSheet.create({
  bubble: { gap: Spacing.one, padding: Spacing.three, borderRadius: Radius, marginRight: Spacing.four },
  mine: { marginRight: 0, marginLeft: Spacing.four },
  input: { minHeight: 72, maxHeight: 180, borderWidth: 1, borderRadius: Radius, padding: Spacing.three, fontSize: 16, textAlignVertical: 'top' },
});
