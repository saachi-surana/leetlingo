import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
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
        subtitle={due ? `${due} question${due === 1 ? '' : 's'} due` : 'Nothing due. Missed questions show up here.'}
        onPress={() => router.push('/review')}
      />
      <Row title="Search everything" subtitle="Lessons, scenarios, projects, questions and LeetCode" onPress={() => router.push('/search')} />
      <ThemedText type="heading" accessibilityRole="header">
        Interviews
      </ThemedText>
      <Row title="Interview plan" subtitle="Week by week to your interview date" onPress={() => router.push('/plan')} />
      <Row title="Your stories" subtitle="Prepare true stories, and practice telling them" onPress={() => router.push('/stories')} />
      <Row title="Mock interview" subtitle="Several timed parts, one report" onPress={() => router.push('/mock')} />
      <ThemedText type="heading" accessibilityRole="header">
        Online assessments
      </ThemedText>
      <Row title="OA practice" subtitle="Projects and timed sets you code on your laptop" onPress={() => router.push('/oa')} />
      <Row title="Enter a result code" subtitle="Record a session from your laptop" onPress={() => router.push('/oa/code')} />
      <ThemedText type="heading" accessibilityRole="header">
        System design
      </ThemedText>
      <Row title="Design interviews" subtitle="Guided sessions with hints, a model answer and a rubric" onPress={() => router.push('/design')} />
      <ThemedText type="heading" accessibilityRole="header">
        Quant
      </ThemedText>
      <Row title="Quant practice" subtitle="Mental math, market making, betting and timed rounds" onPress={() => router.push('/quant')} />
      <ThemedText type="heading" accessibilityRole="header">
        LeetCode
      </ThemedText>
      <Row title="Interview timer" subtitle="Solve one problem against the clock" onPress={() => router.push('/interview')} />
      <Row title="Log an attempt" subtitle="Record a problem, or flag one you struggled with" onPress={() => router.push('/log')} />
    </Screen>
  );
}
