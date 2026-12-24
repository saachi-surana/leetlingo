import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { getTrack, locateLesson, type LessonMeta } from '@/content';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { getProgressMap, type LessonProgress } from '@/db/lessons';
import { useLive } from '@/hooks/use-live';
import { useTheme } from '@/hooks/use-theme';
import { lessonState, nextLesson, type LessonState } from '@/lib/lessonProgress';

const SPOKEN: Record<LessonState, string> = {
  completed: 'completed',
  'in-progress': 'in progress',
  available: 'ready to start',
  locked: 'locked',
};

export default function TrackScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data, failed, reload } = useLive(getProgressMap);
  const [openLocked, setOpenLocked] = useState<string | null>(null);
  const track = getTrack(id);
  const next = track && data ? nextLesson(track, data) : null;
  const start = (lessonId: string) => router.push({ pathname: '/lesson/[id]', params: { id: lessonId } });

  return (
    <Screen>
      <Stack.Screen options={{ title: track?.title ?? 'Track' }} />
      {!track ? (
        <Message title="Track not found" action="Go back" onAction={() => router.back()} />
      ) : failed && !data ? (
        <Message title="Could not load your progress" action="Try again" onAction={reload} />
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <ThemedText type="body" themeColor="textSecondary">
            {track.blurb}
          </ThemedText>
          {track.units.map((unit) => {
            const done = unit.lessons.filter((l) => data.get(l.id)?.status === 'completed').length;
            return (
              <View key={unit.id} style={styles.unit}>
                <View style={styles.unitHead}>
                  <ThemedText type="heading" accessibilityRole="header" style={styles.flex}>
                    {unit.title}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" accessibilityLabel={`${done} of ${unit.lessons.length} done`}>
                    {done}/{unit.lessons.length}
                  </ThemedText>
                </View>
                <ThemedText type="small" themeColor="textSecondary">
                  {unit.blurb}
                </ThemedText>
                <View style={styles.path}>
                  {unit.lessons.map((lesson, i) => (
                    <PathStep
                      key={lesson.id}
                      lesson={lesson}
                      progress={data}
                      isNext={next?.id === lesson.id}
                      last={i === unit.lessons.length - 1}
                      open={openLocked === lesson.id}
                      onPress={(state) => (state === 'locked' ? setOpenLocked((o) => (o === lesson.id ? null : lesson.id)) : start(lesson.id))}
                      onStartAnyway={() => start(lesson.id)}
                    />
                  ))}
                </View>
              </View>
            );
          })}
        </>
      )}
    </Screen>
  );
}

function PathStep({ lesson, progress, isNext, last, open, onPress, onStartAnyway }: { lesson: LessonMeta; progress: ReadonlyMap<string, LessonProgress>; isNext: boolean; last: boolean; open: boolean; onPress: (s: LessonState) => void; onStartAnyway: () => void }) {
  const theme = useTheme();
  const state = lessonState(lesson, progress);
  const best = progress.get(lesson.id)?.best_score;
  const missing = lesson.prerequisites.filter((p) => progress.get(p)?.status !== 'completed').map((p) => locateLesson(p)?.meta.title ?? p);
  return (
    <View style={styles.step}>
      <View style={styles.rail}>
        <View style={[styles.node, { backgroundColor: state === 'completed' ? theme.pen : isNext ? theme.accent : theme.background, borderColor: state === 'completed' || state === 'in-progress' ? theme.pen : isNext ? theme.accent : theme.border }]}>
          <ThemedText type="smallBold" style={{ color: state === 'completed' ? theme.onPen : isNext ? theme.onAccent : theme.textSecondary }}>
            {state === 'completed' ? '✓' : state === 'in-progress' ? '…' : state === 'locked' ? '–' : ''}
          </ThemedText>
        </View>
        {!last ? <View style={[styles.line, { backgroundColor: state === 'completed' ? theme.pen : theme.border }]} /> : null}
      </View>
      <View style={styles.stepBody}>
        <Pressable
          onPress={() => onPress(state)}
          accessibilityRole="button"
          accessibilityLabel={`${lesson.title}, ${SPOKEN[state]}, ${lesson.minutes} minutes`}
          accessibilityState={state === 'locked' ? { expanded: open } : undefined}
          style={({ pressed }) => [styles.stepButton, { opacity: pressed ? 0.6 : 1 }]}>
          <ThemedText type="smallBold" themeColor={state === 'locked' ? 'textSecondary' : 'text'}>
            {lesson.title}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {lesson.minutes} min · {lesson.exerciseCount} question{lesson.exerciseCount === 1 ? '' : 's'}
            {state === 'completed' && best != null ? ` · best ${Math.round(best * 100)}%` : ''}
            {state === 'in-progress' ? ' · in progress' : ''}
          </ThemedText>
        </Pressable>
        {open && state === 'locked' ? (
          <View style={[styles.lockedPanel, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="small">Best after: {missing.join(', ')}</ThemedText>
            <Button label="Start anyway" variant="secondary" onPress={onStartAnyway} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  unit: { gap: Spacing.one, marginTop: Spacing.two },
  unitHead: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  path: { marginTop: Spacing.two },
  step: { flexDirection: 'row', gap: Spacing.three },
  rail: { alignItems: 'center', width: 32 },
  node: { minWidth: 32, minHeight: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.two },
  line: { width: 2, flex: 1, marginTop: Spacing.one, marginBottom: -Spacing.one },
  stepBody: { flex: 1, paddingBottom: Spacing.two, gap: Spacing.two },
  stepButton: { minHeight: MinTouch + 8, justifyContent: 'center' },
  lockedPanel: { padding: Spacing.three, borderRadius: Radius, gap: Spacing.two },
});
