import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { Message } from '@/components/ui/state';
import { TrackMark } from '@/components/ui/track-mark';
import { getTracks } from '@/content';
import { getProgressMap, type LessonProgress } from '@/db/lessons';
import { useLive } from '@/hooks/use-live';
import { nextLesson, trackCompletion } from '@/lib/lessonProgress';

const NONE: ReadonlyMap<string, LessonProgress> = new Map();

export default function LearnScreen() {
  const router = useRouter();
  const { data, failed, reload } = useLive(getProgressMap);
  const progress = data ?? NONE;
  return (
    <Screen tab>
      <ThemedText type="subtitle" accessibilityRole="header">
        Learn
      </ThemedText>
      {failed ? <Message title="Could not load your progress" action="Try again" onAction={reload} /> : null}
      {getTracks().map((track) => {
        const { done, total } = trackCompletion(track, progress);
        const next = nextLesson(track, progress);
        return (
          <Row
            key={track.id}
            title={track.title}
            leading={<TrackMark id={track.id} />}
            subtitle={track.blurb}
            trailing={done === total ? 'Done ✓' : `${done}/${total}`}
            accessibilityLabel={`${track.title}. ${track.blurb} ${done} of ${total} lessons done.`}
            onPress={() => router.push({ pathname: '/track/[id]', params: { id: track.id } })}>
            <ProgressBar value={total === 0 ? 0 : done / total} label={`${track.title} progress`} />
            {next && data ? (
              <ThemedText type="small" themeColor="textSecondary">
                Next: {next.title}
              </ThemedText>
            ) : null}
          </Row>
        );
      })}
    </Screen>
  );
}
