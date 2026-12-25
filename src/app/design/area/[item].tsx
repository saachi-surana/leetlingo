import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { InlineText, RichText } from '@/components/rich-text';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Message } from '@/components/ui/state';
import { DESIGN_STEPS, getScenario, RUBRIC_AREAS, type DesignStepId, type RubricAreaId } from '@/content/design';
import { recordRubricReview } from '@/db/design';
import { getAllReviewItems } from '@/db/review';

/** The steps whose model answers show what an area means in practice. */
const STEPS_FOR: Record<RubricAreaId, DesignStepId[]> = {
  scope: ['requirements'],
  numbers: ['estimates'],
  interfaces: ['api', 'data'],
  architecture: ['architecture'],
  depth: ['deep-dive'],
  tradeoffs: ['bottlenecks'],
};

export default function WeakAreaScreen() {
  const { item } = useLocalSearchParams<{ item: string }>();
  const router = useRouter();
  const [revealed, setRevealed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [scenarioId, areaId] = (item ?? '').split(':');
  const scenario = getScenario(scenarioId);
  const area = RUBRIC_AREAS.find((a) => a.id === areaId);
  if (!scenario || !area) return <Screen><Message title="Not found" action="Go back" onAction={() => router.back()} /></Screen>;
  const steps = DESIGN_STEPS.filter((s) => STEPS_FOR[area.id].includes(s.id));

  const answer = (solid: boolean) => {
    getAllReviewItems()
      .then((all) => all.find((r) => r.item_id === item))
      .then((r) => (r ? recordRubricReview(r, solid) : undefined))
      .then(
        () => router.back(),
        () => setFailed(true),
      );
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: area.title }} />
      <ThemedText type="smallBold" themeColor="textSecondary">
        {scenario.title}
      </ThemedText>
      <InlineText text={scenario.prompt} />
      {steps.map((s) => (
        <InlineText key={s.id} text={`**${s.title}:** ${s.ask}`} />
      ))}
      <ThemedText type="body" themeColor="textSecondary">
        Answer aloud for two minutes, then compare.
      </ThemedText>
      {!revealed ? (
        <Button label="Show the model answer" onPress={() => setRevealed(true)} />
      ) : (
        <>
          <InlineText text={`**Strong:** ${scenario.rubric[area.id]}`} />
          {steps.map((s) => (
            <RichText key={s.id} source={scenario.steps[s.id].model} />
          ))}
          {failed ? (
            <ThemedText type="small" themeColor="danger">
              Could not save. Try again.
            </ThemedText>
          ) : null}
          <Button label="I covered this" onPress={() => answer(true)} />
          <Button label="Not yet, ask me again" variant="secondary" onPress={() => answer(false)} />
        </>
      )}
    </Screen>
  );
}
