import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { getTracks } from '@/content';
import { getProgressMap, subscribeLessons, type LessonProgress } from '@/db/lessons';
import { lessonState } from '@/lib/lessonProgress';

const LABEL = { completed: 'Done', 'in-progress': 'Resume', available: 'Start', locked: 'Locked' } as const;

export default function LearnScreen() {
  const router = useRouter();
  const [progress, setProgress] = useState<Map<string, LessonProgress>>(new Map());
  const refresh = useCallback(() => {
    getProgressMap()
      .then(setProgress)
      .catch(() => {});
  }, []);
  useEffect(() => {
    refresh();
    return subscribeLessons(refresh);
  }, [refresh]);

  return (
    <Screen>
      {getTracks().flatMap((track) => [
        <ThemedText key={track.id} type="heading">
          {track.title}
        </ThemedText>,
        ...track.units.flatMap((u) =>
          u.lessons.map((l) => (
            <Row
              key={l.id}
              title={l.title}
              subtitle={`${l.minutes} min · ${l.exerciseCount} questions`}
              trailing={LABEL[lessonState(l, progress)]}
              onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: l.id } })}
            />
          )),
        ),
      ])}
    </Screen>
  );
}
