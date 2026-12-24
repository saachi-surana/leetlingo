import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { DESIGN_STEPS, getScenario, getScenarios, RUBRIC_AREAS } from '@/content/design';
import { Spacing } from '@/constants/theme';
import { getDesignSessions, totalScore } from '@/db/design';
import { getDueReviews } from '@/db/review';
import { useLive } from '@/hooks/use-live';

const LEVEL = { 1: 'Start here', 2: 'Medium', 3: 'Hard' } as const;
const loadDesign = async () => ({ sessions: await getDesignSessions(), due: await getDueReviews(undefined, 'rubric') });

export default function DesignScreen() {
  const router = useRouter();
  const { data, failed, reload } = useLive(loadDesign);
  if (!data) return <Screen>{failed ? <Message title="Could not load your sessions" action="Try again" onAction={reload} /> : <Loading />}</Screen>;
  const finished = data.sessions.filter((s) => s.status === 'completed');
  const open = new Set(data.sessions.filter((s) => s.status === 'in_progress').map((s) => s.scenario_id));
  return (
    <Screen>
      <ThemedText type="body" themeColor="textSecondary">
        Work through a design in seven timed steps, then compare with a model answer and score yourself. Talk out loud as you go.
      </ThemedText>
      {data.due.length > 0 ? (
        <View style={styles.group}>
          <ThemedText type="heading" accessibilityRole="header">
            Weak areas to revisit
          </ThemedText>
          {data.due.map((d) => (
            <Row
              key={d.item_id}
              title={RUBRIC_AREAS.find((a) => d.item_id.endsWith(`:${a.id}`))?.title ?? 'Area'}
              subtitle={getScenario(d.source_id)?.title}
              trailing="Review"
              onPress={() => router.push({ pathname: '/design/area/[item]', params: { item: d.item_id } })}
            />
          ))}
        </View>
      ) : null}
      <View style={styles.group}>
        <ThemedText type="heading" accessibilityRole="header">
          Scenarios
        </ThemedText>
        {getScenarios().map((s) => {
          const times = finished.filter((x) => x.scenario_id === s.id).length;
          return (
            <Row
              key={s.id}
              title={s.title}
              subtitle={`${s.summary} · ${LEVEL[s.difficulty]}`}
              trailing={open.has(s.id) ? 'Resume' : times > 0 ? `Done ${times}×` : 'Start'}
              onPress={() => router.push({ pathname: '/design/[id]', params: { id: s.id } })}
            />
          );
        })}
      </View>
      {finished.length > 0 ? (
        <View style={styles.group}>
          <ThemedText type="heading" accessibilityRole="header">
            Finished sessions
          </ThemedText>
          {finished.map((s) => (
            <Row
              key={s.id}
              title={getScenario(s.scenario_id)?.title ?? s.scenario_id}
              subtitle={`${s.started_at.slice(0, 10)} · ${Object.keys(s.notes).length} of ${DESIGN_STEPS.length} steps with notes`}
              trailing={`${totalScore(s)}/${RUBRIC_AREAS.length * 3}`}
              onPress={() => router.push({ pathname: '/design/session/[id]', params: { id: s.id } })}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ group: { gap: Spacing.two, marginTop: Spacing.two } });
