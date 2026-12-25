import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { SectionTitle } from '@/components/ui/section-title';
import { Button } from '@/components/ui/button';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { getStories } from '@/db/stories';
import { useLive } from '@/hooks/use-live';
import { THEMES } from '@/lib/behavioral';

export default function StoriesScreen() {
  const router = useRouter();
  const { data: stories, failed, reload } = useLive(getStories);
  if (!stories) return <Screen>{failed ? <Message title="Could not load your stories" action="Try again" onAction={reload} /> : <Loading />}</Screen>;
  const missing = THEMES.filter((t) => !stories.some((s) => s.themes.includes(t.id)));
  const add = () => router.push({ pathname: '/stories/[id]', params: { id: 'new' } });
  return (
    <Screen>
      <Button label="Practice answering aloud" onPress={() => router.push('/stories/practice')} />
      <SectionTitle>Your stories</SectionTitle>
      {stories.length === 0 ? (
        <Message title="No stories yet" body="Five to seven true stories can answer almost any behavioral question. Start with one. Everything you write stays yours." action="Add a story" onAction={add} />
      ) : (
        <>
          {stories.map((s) => (
            <Row
              key={s.id}
              title={s.title}
              subtitle={s.themes.map((t) => THEMES.find((x) => x.id === t)?.title ?? t).join(' · ') || 'No themes yet'}
              onPress={() => router.push({ pathname: '/stories/[id]', params: { id: s.id } })}
            />
          ))}
          {missing.length > 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              Nothing yet for: {missing.map((t) => t.title.toLowerCase()).join(', ')}. One story can cover several.
            </ThemedText>
          ) : null}
          <Button label="Add a story" variant="secondary" onPress={add} />
        </>
      )}
    </Screen>
  );
}
