import { render, screen } from '@testing-library/react-native';

import HomeScreen from '@/app/(tabs)/index';
import LearnScreen from '@/app/(tabs)/learn';
import PracticeScreen from '@/app/(tabs)/practice';
import { getLesson } from '@/content';
import { LESSON_LOADERS, SCENARIO_LOADERS } from '@/content/generated';
import { getScenario } from '@/content/design';
import { resetDbForTests } from '@/db/schema';

// Opening the app must not parse every lesson. Each loader is replaced with one
// that counts, so any screen that reads content too early fails here.
let loaded = 0;
for (const loaders of [LESSON_LOADERS, SCENARIO_LOADERS] as Record<string, () => unknown>[])
  for (const [id, load] of Object.entries(loaders))
    loaders[id] = () => {
      loaded++;
      return load();
    };

it('the first screens load no lesson or scenario content', async () => {
  resetDbForTests();
  await render(<HomeScreen />);
  await screen.findByText('Today');
  await render(<LearnScreen />);
  await screen.findAllByLabelText(/ 0 of \d+ lessons done/);
  await render(<PracticeScreen />);
  await screen.findByLabelText(/^Mock interview/);
  expect(loaded).toBe(0);
  getLesson(Object.keys(LESSON_LOADERS)[0]);
  getScenario(Object.keys(SCENARIO_LOADERS)[0]);
  expect(loaded).toBe(2);
});
