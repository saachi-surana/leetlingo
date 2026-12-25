import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { SectionTitle } from '@/components/ui/section-title';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { getDueReviews } from '@/db/review';
import { useLive } from '@/hooks/use-live';

const loadDue = async () => (await getDueReviews(undefined, 'exercise')).length;

export default function PracticeScreen() {
  const router = useRouter();
  const { data: due } = useLive(loadDue);
  return (
    <Screen tab>
      <ThemedText type="subtitle" accessibilityRole="header">
        Practice
      </ThemedText>
      <Row
        title="Review"
        highlight={Boolean(due)}
        subtitle={due ? `${due} question${due === 1 ? '' : 's'} due` : 'Nothing due. Missed questions show up here.'}
        onPress={() => router.push('/review')}
      />
      <Row title="Search everything" subtitle="Lessons, scenarios, projects, questions and LeetCode" onPress={() => router.push('/search')} />
      <SectionTitle>Interviews</SectionTitle>
      <Row title="Interview plan" subtitle="Week by week to your interview date" onPress={() => router.push('/plan')} />
      <Row title="Your stories" subtitle="Prepare true stories, and practice telling them" onPress={() => router.push('/stories')} />
      <Row title="Mock interview" subtitle="Several timed parts, one report" onPress={() => router.push('/mock')} />
      <SectionTitle>Online assessments</SectionTitle>
      <Row title="OA practice" subtitle="Projects and timed sets you code on your laptop" onPress={() => router.push('/oa')} />
      <Row title="Enter a result code" subtitle="Record a session from your laptop" onPress={() => router.push('/oa/code')} />
      <SectionTitle>System design</SectionTitle>
      <Row title="Design interviews" subtitle="Guided sessions with hints, a model answer and a rubric" onPress={() => router.push('/design')} />
      <SectionTitle>Quant</SectionTitle>
      <Row title="Quant practice" subtitle="Mental math, market making, betting and timed rounds" onPress={() => router.push('/quant')} />
      <SectionTitle>LeetCode</SectionTitle>
      <Row title="Interview timer" subtitle="Solve one problem against the clock" onPress={() => router.push('/interview')} />
      <Row title="Log an attempt" subtitle="Record a problem, or flag one you struggled with" onPress={() => router.push('/log')} />
    </Screen>
  );
}
