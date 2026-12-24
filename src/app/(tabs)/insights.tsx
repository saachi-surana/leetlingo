import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { getTracks } from '@/content';
import { Spacing } from '@/constants/theme';
import { getActivity, getStreakDates } from '@/db/activity';
import { getAllAttempts, localDateString } from '@/db/attempts';
import { getDesignSessions } from '@/db/design';
import { getAllDrills } from '@/db/drills';
import { getProgressMap, getSkillStats } from '@/db/lessons';
import { getOaSessions } from '@/db/sessions';
import { useLive } from '@/hooks/use-live';
import { useTheme } from '@/hooks/use-theme';
import {
  calendarWeeks,
  dailyTotals,
  formatMinutes,
  problemBreakdown,
  RESULT_LABEL,
  resultBreakdown,
  shade,
  tagBreakdown,
  trackSummaries,
  weakestSkills,
  type DaySummary,
  type ProblemGroup,
} from '@/lib/insights';
import { titleFromSlug } from '@/lib/leetcode';
import { MILESTONES } from '@/lib/milestones';
import { computeStreak } from '@/lib/streak';

const WEEKS = 12;
const PROBLEMS_SHOWN = 10;

async function loadInsights() {
  const [attempts, activity, stats, streakDates, lessons, oa, design, drills] = await Promise.all([
    getAllAttempts(),
    getActivity(),
    getSkillStats(),
    getStreakDates(),
    getProgressMap(),
    getOaSessions(),
    getDesignSessions(),
    getAllDrills(),
  ]);
  const today = localDateString();
  const days = dailyTotals(activity, attempts);
  const tracks = getTracks();
  return {
    today,
    streak: computeStreak(streakDates).days,
    milestones: MILESTONES.map((m) => ({ ...m, value: m.progress({ attempts, lessons, oa, design, drills }) })),
    daysActive: days.size,
    minutes: [...days.values()].reduce((n, d) => n + d.minutes, 0),
    weeks: calendarWeeks(days, today, WEEKS),
    tracks: trackSummaries(tracks.map((t) => t.id), stats, activity).map((s, i) => ({ ...s, title: tracks[i].title })),
    weak: weakestSkills(stats),
    attempts: attempts.length,
    results: resultBreakdown(attempts),
    topics: tagBreakdown(attempts).slice(0, 12),
    problems: problemBreakdown(attempts),
  };
}

export default function InsightsScreen() {
  const { data, failed, reload } = useLive(loadInsights);
  const router = useRouter();
  const [allProblems, setAllProblems] = useState(false);
  if (!data) {
    return <Screen tab>{failed ? <Message title="Could not load insights" action="Try again" onAction={reload} /> : <Loading />}</Screen>;
  }
  const practiced = data.tracks.filter((t) => t.answered > 0 || t.minutes > 0);
  const topicMax = data.topics[0]?.count ?? 0;
  const resultMax = Math.max(0, ...data.results.map((r) => r.count));
  return (
    <Screen tab>
      <ThemedText type="subtitle" accessibilityRole="header">
        Insights
      </ThemedText>
      <View style={styles.stats}>
        <Stat value={String(data.streak)} label="day streak" />
        <Stat value={String(data.daysActive)} label="days active" />
        <Stat value={formatMinutes(data.minutes)} label="practiced" />
      </View>

      <Row title="This week" subtitle="Compared with last week, and what to work on" onPress={() => router.push('/week')} />

      <Section title={`Last ${WEEKS} weeks`} />
      <Calendar weeks={data.weeks} today={data.today} />

      <Section title="By track" />
      {practiced.length === 0 ? (
        <Hint>Finish a lesson to see your time and accuracy here.</Hint>
      ) : (
        practiced.map((t) => (
          <Bar
            key={t.track}
            label={t.title}
            value={t.accuracy === null ? formatMinutes(t.minutes) : `${Math.round(t.accuracy * 100)}% right · ${formatMinutes(t.minutes)}`}
            fraction={t.accuracy ?? 0}
          />
        ))
      )}

      <Section title="Weakest skills" />
      {data.weak.length === 0 ? (
        <Hint>Skills appear after four answers with at least one miss.</Hint>
      ) : (
        data.weak.map((w) => <Bar key={`${w.track}-${w.skill}`} label={w.skill} value={`${Math.round(w.accuracy * 100)}% of ${w.answered}`} fraction={w.accuracy} />)
      )}

      <Section title="Milestones" />
      <Hint>{`${data.milestones.filter((m) => m.value >= 1).length} of ${data.milestones.length} reached. Each one is something you can do, not time spent.`}</Hint>
      {data.milestones.map((m) => (
        <Bar key={m.id} label={`${m.value >= 1 ? '✓ ' : ''}${m.title}`} detail={m.how} value={m.value >= 1 ? 'Reached' : `${Math.floor(m.value * 100)}%`} fraction={m.value} />
      ))}

      <Section title="LeetCode" />
      {data.attempts === 0 ? (
        <Hint>No attempts yet. Log one from the Practice tab.</Hint>
      ) : (
        <>
          <ThemedText type="smallBold">Outcomes</ThemedText>
          {data.results.map((r) => (
            <Bar key={r.label} label={r.label} value={String(r.count)} fraction={resultMax ? r.count / resultMax : 0} />
          ))}
          <ThemedText type="smallBold" style={styles.gap}>
            Topics
          </ThemedText>
          {data.topics.map((t) => (
            <Bar key={t.label} label={t.label} value={String(t.count)} fraction={t.count / topicMax} />
          ))}
          <ThemedText type="smallBold" style={styles.gap}>
            Problems
          </ThemedText>
          {(allProblems ? data.problems : data.problems.slice(0, PROBLEMS_SHOWN)).map((g) => (
            <Problem key={g.slug} group={g} />
          ))}
          {!allProblems && data.problems.length > PROBLEMS_SHOWN ? (
            <Row title={`Show all ${data.problems.length} problems`} onPress={() => setAllProblems(true)} />
          ) : null}
        </>
      )}
    </Screen>
  );
}

const Section = ({ title }: { title: string }) => (
  <ThemedText type="heading" accessibilityRole="header" style={styles.gap}>
    {title}
  </ThemedText>
);
const Hint = ({ children }: { children: string }) => (
  <ThemedText type="small" themeColor="textSecondary">
    {children}
  </ThemedText>
);

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <ThemedText type="heading">{value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

function Bar({ label, detail, value, fraction }: { label: string; detail?: string; value: string; fraction: number }) {
  const theme = useTheme();
  return (
    <View style={styles.bar} accessible accessibilityLabel={`${label}: ${value}${detail ? `. ${detail}` : ''}`}>
      <View style={styles.barText}>
        <ThemedText type="small" style={styles.flex}>
          {label}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {value}
        </ThemedText>
      </View>
      {detail ? (
        <ThemedText type="small" themeColor="textSecondary">
          {detail}
        </ThemedText>
      ) : null}
      <View style={[styles.track, { backgroundColor: theme.backgroundElement }]}>
        {fraction > 0 ? <View style={[styles.fill, { backgroundColor: theme.accent, width: `${Math.max(2, fraction * 100)}%` }]} /> : null}
      </View>
    </View>
  );
}

const dayLabel = (d: DaySummary) =>
  `${new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}: ${
    d.count === 0 ? 'nothing finished' : `${d.count} finished, ${formatMinutes(d.minutes)}`
  }`;

/** One column per week, darker for more finished that day. Tap a day for detail. */
function Calendar({ weeks, today }: { weeks: (DaySummary | null)[][]; today: string }) {
  const theme = useTheme();
  const [selected, setSelected] = useState(today);
  const chosen = weeks.flat().find((d) => d?.date === selected);
  const opacity = [0, 0.3, 0.5, 0.75, 1];
  return (
    <View style={styles.calendar}>
      <View style={styles.weeks}>
        {weeks.map((week, w) => (
          <View key={w} style={styles.week}>
            {week.map((d, i) =>
              d ? (
                <Pressable
                  key={d.date}
                  onPress={() => setSelected(d.date)}
                  accessibilityRole="button"
                  accessibilityLabel={dayLabel(d)}
                  accessibilityState={{ selected: d.date === selected }}
                  style={[styles.day, { backgroundColor: theme.backgroundElement, borderColor: d.date === selected ? theme.text : 'transparent' }]}>
                  <View style={[styles.shade, { backgroundColor: theme.accent, opacity: opacity[shade(d.count)] }]} />
                </Pressable>
              ) : (
                <View key={i} style={[styles.day, { borderColor: 'transparent' }]} />
              ),
            )}
          </View>
        ))}
      </View>
      <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
        {chosen ? dayLabel(chosen) : ''}
      </ThemedText>
    </View>
  );
}

function Problem({ group }: { group: ProblemGroup }) {
  const [open, setOpen] = useState(false);
  const n = group.attempts.length;
  return (
    <Row
      title={titleFromSlug(group.slug)}
      subtitle={`${n} attempt${n === 1 ? '' : 's'} · latest: ${RESULT_LABEL[group.latest.result]}`}
      trailing={open ? 'Hide' : 'Show'}
      onPress={() => setOpen((o) => !o)}>
      {open
        ? group.attempts.map((a) => (
            <ThemedText key={a.id} type="small" themeColor="textSecondary">
              {a.date} · {RESULT_LABEL[a.result]} · {formatMinutes(a.time_spent_sec / 60)}
              {a.hints_used > 0 ? ` · ${a.hints_used} hint${a.hints_used === 1 ? '' : 's'}` : ''}
            </ThemedText>
          ))
        : null}
    </Row>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { marginTop: Spacing.two },
  stats: { flexDirection: 'row', gap: Spacing.three },
  stat: { flex: 1 },
  bar: { gap: Spacing.one },
  barText: { flexDirection: 'row', gap: Spacing.two },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  calendar: { gap: Spacing.two },
  weeks: { flexDirection: 'row', gap: 3 },
  week: { flex: 1, gap: 3, maxWidth: 40 },
  day: { aspectRatio: 1, borderRadius: 5, borderWidth: 2, overflow: 'hidden' },
  shade: { flex: 1 },
});
