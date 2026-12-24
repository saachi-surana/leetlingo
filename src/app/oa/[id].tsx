import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CodeBlock } from '@/components/code-block';
import { ChipGroup, SelectChip } from '@/components/onboarding-ui';
import { RichText } from '@/components/rich-text';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { Screen } from '@/components/ui/screen';
import { Message } from '@/components/ui/state';
import { TimerCard } from '@/components/ui/timer-card';
import { getOaProject, partName, type OaProject } from '@/content/oa';
import { Spacing } from '@/constants/theme';
import { getOaSessions } from '@/db/sessions';
import { useLive } from '@/hooks/use-live';

const LANGS = [
  { id: 'java', label: 'Java' },
  { id: 'python', label: 'Python' },
] as const;

export default function OaProjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const project = getOaProject(id);
  return (
    <Screen>
      <Stack.Screen options={{ title: project?.title ?? 'Project' }} />
      {project ? <Project project={project} /> : <Message title="Project not found" action="Go back" onAction={() => router.back()} />}
    </Screen>
  );
}

function Project({ project }: { project: OaProject }) {
  const router = useRouter();
  const { data } = useLive(getOaSessions);
  const [lang, setLang] = useState<(typeof LANGS)[number]['id']>('java');
  const independent = project.kind === 'set';
  const part = partName(project.kind);
  const [shown, setShown] = useState(independent ? project.levels.length : 1);
  const command = `npm run oa start ${project.id} -- --lang ${lang}`;
  const own = (data ?? []).filter((s) => s.project_id === project.id);
  return (
    <>
      <ThemedText type="body" themeColor="textSecondary">
        {project.summary}. {project.levels.length} {part.toLowerCase()}s, {project.minutes} minutes.
      </ThemedText>
      <TimerCard id={`oa-${project.id}`} title={`${project.title}: ${project.minutes} minutes have passed.`} minutes={project.minutes} />
      <ThemedText type="heading" accessibilityRole="header">
        On your laptop
      </ThemedText>
      <ChipGroup>
        {LANGS.map((l) => (
          <SelectChip key={l.id} label={l.label} selected={lang === l.id} onPress={() => setLang(l.id)} />
        ))}
      </ChipGroup>
      <CodeBlock source={`${command}\nnpm run oa test\nnpm run oa finish`} />
      <CopyButton text={command} label="Copy the start command" />
      {project.levels.slice(0, shown).map((l, i) => (
        <View key={i} style={styles.level}>
          <ThemedText type="heading" accessibilityRole="header">
            {part} {i + 1}: {l.title}
          </ThemedText>
          <RichText source={l.spec} />
        </View>
      ))}
      {shown < project.levels.length ? (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            In the real thing you see a level only after passing the one before.
          </ThemedText>
          <Button label={`Show ${part.toLowerCase()} ${shown + 1}`} variant="secondary" onPress={() => setShown((n) => n + 1)} />
        </>
      ) : null}
      <Button label="Enter a result code" onPress={() => router.push('/oa/code')} />
      {own.length > 0 ? (
        <View style={styles.level}>
          <ThemedText type="heading" accessibilityRole="header">
            Your attempts
          </ThemedText>
          {own.map((s) => (
            <ThemedText key={s.id} type="small">
              {s.date} · {s.levels_passed}/{s.levels_total} {part.toLowerCase()}s · {s.score} · {Math.round(s.duration_sec / 60)} min · {s.lang}
            </ThemedText>
          ))}
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({ level: { gap: Spacing.two, marginTop: Spacing.two } });
