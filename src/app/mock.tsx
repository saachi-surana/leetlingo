import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { getDrills } from '@/db/drills';
import { useLive } from '@/hooks/use-live';
import { getRound, MOCKS, roundMinutes } from '@/lib/rounds';

type Part = { title: string; correct: number; total: number };
const loadPast = async () => (await getDrills<Part[]>('round')).filter((d) => MOCKS.some((m) => m.id === d.mode)).slice(0, 10);

export default function MockScreen() {
  const router = useRouter();
  const { data: past } = useLive(loadPast);
  return (
    <Screen>
      <ThemedText type="body" themeColor="textSecondary">
        Several timed parts in a row, no feedback until the end, then one report. Best done in one sitting.
      </ThemedText>
      {MOCKS.map((m) => (
        <Row key={m.id} title={m.title} subtitle={`${m.blurb} · ${roundMinutes(m)} min`} trailing="Start" onPress={() => router.push({ pathname: '/round', params: { id: m.id } })} />
      ))}
      {past && past.length > 0 ? (
        <>
          <ThemedText type="heading" accessibilityRole="header">
            Past interviews
          </ThemedText>
          {past.map((d) => (
            <Row key={d.id} title={`${getRound(d.mode)?.title}, ${d.date}`} subtitle={d.detail.map((p) => `${p.title} ${p.correct}/${p.total}`).join(' · ')} trailing={`${Math.round(d.score)}%`} />
          ))}
        </>
      ) : null}
    </Screen>
  );
}
