import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Radius, Spacing } from '@/constants/theme';
import { formatClock, useCountdown } from '@/hooks/use-countdown';
import { useTheme } from '@/hooks/use-theme';

/** Start, watch and stop one countdown. */
export function TimerCard({ id, title, minutes }: { id: string; title: string; minutes: number }) {
  const theme = useTheme();
  const { running, left, start, stop } = useCountdown(id, title);
  const over = running && left <= 0;
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.text}>
        <ThemedText
          type="heading"
          themeColor={over ? 'danger' : 'text'}
          accessibilityRole="timer"
          accessibilityLabel={running ? (over ? `${formatClock(-left)} over time` : `${formatClock(left)} left`) : `${minutes} minute timer`}
          style={styles.clock}>
          {running ? formatClock(left) : formatClock(minutes * 60)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {over ? 'Time is up' : running ? 'Keeps running if you leave the app' : 'Matches the limit on your laptop'}
        </ThemedText>
      </View>
      <Button label={running ? 'Stop' : 'Start'} variant={running ? 'secondary' : 'primary'} disabled={running === null} onPress={() => (running ? stop() : start(minutes))} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius },
  text: { flex: 1 },
  clock: { fontVariant: ['tabular-nums'] },
});
