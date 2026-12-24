import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { bestScores, getDrills } from '@/db/drills';
import { useLive } from '@/hooks/use-live';
import { MATH_MODES } from '@/lib/mentalMath';
import { QUANT_ROUNDS, roundMinutes } from '@/lib/rounds';

const loadBests = async () => ({
  math: bestScores(await getDrills('math')),
  market: bestScores(await getDrills('market')),
  betting: bestScores(await getDrills('betting')),
  round: bestScores(await getDrills('round')),
});

export default function QuantScreen() {
  const router = useRouter();
  const { data } = useLive(loadBests);
  const best = (v: number | undefined, unit = '') => (v === undefined ? undefined : `Best ${Math.round(v * 100) / 100}${unit}`);
  return (
    <Screen>
      <ThemedText type="heading" accessibilityRole="header">
        Mental math
      </ThemedText>
      {MATH_MODES.map((m) => (
        <Row key={m.id} title={m.title} subtitle={m.blurb} trailing={best(data?.math.get(m.id))} onPress={() => router.push({ pathname: '/quant/math', params: { mode: m.id } })} />
      ))}
      <ThemedText type="heading" accessibilityRole="header">
        Games
      </ThemedText>
      <Row title="Make a market" subtitle="Quote two prices on hidden dice, and trade with people who may know more" trailing={best(data?.market.get('dice'))} onPress={() => router.push('/quant/market')} />
      <Row title="Size your bets" subtitle="20 bets with known chances and play money" trailing={best(data?.betting.get('twenty'))} onPress={() => router.push('/quant/betting')} />
      <ThemedText type="heading" accessibilityRole="header">
        Timed rounds
      </ThemedText>
      {QUANT_ROUNDS.map((r) => (
        <Row key={r.id} title={r.title} subtitle={`${r.blurb} · ${roundMinutes(r)} min`} trailing={best(data?.round.get(r.id), '%')} onPress={() => router.push({ pathname: '/round', params: { id: r.id } })} />
      ))}
      <ThemedText type="small" themeColor="textSecondary">
        Practice with play money only. Nothing here is investment advice.
      </ThemedText>
    </Screen>
  );
}
