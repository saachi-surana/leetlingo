import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DesignComparison } from '@/components/design-comparison';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { getScenario, RUBRIC_AREAS, RUBRIC_SCALE } from '@/content/design';
import { Spacing } from '@/constants/theme';
import { localDateString } from '@/db/attempts';
import { getDesignSession, totalScore, totalSeconds, type DesignSession } from '@/db/design';

export default function DesignSessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [session, setSession] = useState<DesignSession | null | undefined>(undefined);
  useEffect(() => {
    let active = true;
    getDesignSession(id)
      .catch(() => null)
      .then((s) => active && setSession(s));
    return () => {
      active = false;
    };
  }, [id]);
  const scenario = session ? getScenario(session.scenario_id) : undefined;
  if (session === undefined) return <Screen><Loading /></Screen>;
  if (!session || !scenario) return <Screen><Message title="Session not found" action="Go back" onAction={() => router.back()} /></Screen>;
  return (
    <Screen>
      <Stack.Screen options={{ title: scenario.title }} />
      <ThemedText type="title">
        {totalScore(session)}/{RUBRIC_AREAS.length * 3}
      </ThemedText>
      <ThemedText type="body" themeColor="textSecondary">
        {Math.round(totalSeconds(session) / 60)} minutes on {localDateString(new Date(session.started_at))}. Counts toward your streak.
      </ThemedText>
      {RUBRIC_AREAS.map((a) => (
        <View key={a.id} style={styles.score}>
          <ThemedText type="small">{a.title}</ThemedText>
          <ThemedText type="smallBold">{RUBRIC_SCALE.find((r) => r.score === session.scores[a.id])?.label ?? 'Not scored'}</ThemedText>
        </View>
      ))}
      <DesignComparison scenario={scenario} session={session} />
      <Button label="Done" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({ score: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two } });
