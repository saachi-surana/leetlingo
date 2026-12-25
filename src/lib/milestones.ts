// Milestones mark things you can do, measured by results under real conditions.
// Nothing here rewards opening the app or answering many easy questions.

import { RUBRIC_AREAS } from '@/content/design';
import type { DesignSession } from '@/db/design';
import type { DrillResult } from '@/db/drills';
import type { LessonProgress } from '@/db/lessons';
import type { OaSession } from '@/db/sessions';
import type { Attempt } from '@/db/attempts';
import { TRADER_MOCKS } from '@/lib/traderMocks';

export type Evidence = {
  attempts: readonly Attempt[];
  lessons: ReadonlyMap<string, LessonProgress>;
  oa: readonly OaSession[];
  design: readonly DesignSession[];
  drills: readonly DrillResult[];
};
export type Milestone = {
  id: string;
  title: string;
  /** Exactly what it takes. */
  how: string;
  /** 0 to 1; done at 1. */
  progress: (e: Evidence) => number;
};

const share = (have: number, need: number) => Math.min(1, have / need);
const best = (list: readonly number[]) => Math.max(0, ...list);
const drill = (e: Evidence, kind: string, mode: string) => e.drills.filter((d) => d.kind === kind && d.mode === mode);
const strong = (e: Evidence, prefix: string, need: number, score = 0.8) =>
  share([...e.lessons.values()].filter((l) => l.lesson_id.startsWith(prefix) && (l.best_score ?? 0) >= score).length, need);

export const MILESTONES: Milestone[] = [
  { id: 'medium-unaided', title: 'Medium problems, unaided', how: 'Solve 15 different Medium problems without hints', progress: (e) => share(new Set(e.attempts.filter((a) => a.difficulty === 'Medium' && (a.result === 'optimal' || a.result === 'solved')).map((a) => a.problem_slug)).size, 15) },
  {
    id: 'comeback',
    title: 'Beaten the second time',
    how: 'Solve 5 problems that you could not solve before',
    progress: (e) => {
      const lost = new Map<string, string>();
      for (const a of [...e.attempts].sort((x, y) => x.date.localeCompare(y.date))) if (a.result === 'couldnt_solve' && !lost.has(a.problem_slug)) lost.set(a.problem_slug, a.date);
      return share(new Set(e.attempts.filter((a) => (a.result === 'optimal' || a.result === 'solved') && a.date > (lost.get(a.problem_slug) ?? '9')).map((a) => a.problem_slug)).size, 5);
    },
  },
  { id: 'four-levels', title: 'All four levels in time', how: 'Pass every level of a four-level project within its limit', progress: (e) => best(e.oa.filter((s) => !s.project_id.startsWith('timed-set')).map((s) => s.levels_passed / Math.max(4, s.levels_total))) },
  { id: 'timed-set', title: 'A complete timed set', how: 'Pass all 4 tasks of a timed set in 70 minutes', progress: (e) => best(e.oa.filter((s) => s.project_id.startsWith('timed-set')).map((s) => s.levels_passed / 4)) },
  { id: 'two-languages', title: 'Two languages', how: 'Pass at least 2 levels of a laptop project in two of Java, Python and C++', progress: (e) => share(['java', 'python', 'cpp'].filter((l) => e.oa.some((s) => s.lang === l && s.levels_passed >= 2)).length, 2) },
  { id: 'solid-design', title: 'A solid design interview', how: 'Finish a session with every area rated Solid or better', progress: (e) => best(e.design.filter((s) => s.status === 'completed').map((s) => RUBRIC_AREAS.filter((a) => (s.scores[a.id] ?? 0) >= 2).length / RUBRIC_AREAS.length)) },
  { id: 'design-range', title: 'Design range', how: 'Finish 5 different design scenarios', progress: (e) => share(new Set(e.design.filter((s) => s.status === 'completed').map((s) => s.scenario_id)).size, 5) },
  { id: 'reviewer', title: 'Sharp reviewer', how: 'Score 100% on 4 code review sets', progress: (e) => strong(e, 'ai-review-set-', 4, 1) },
  { id: 'math-40', title: 'Trading-floor arithmetic', how: 'Score 40 in the 8-minute math test', progress: (e) => share(best(drill(e, 'math', 'test').map((d) => d.score)), 40) },
  { id: 'probability', title: 'Probability under pressure', how: 'Get 80% in a timed probability round', progress: (e) => share(best(drill(e, 'round', 'probability').map((d) => d.score)), 80) },
  { id: 'discipline', title: 'Disciplined bettor', how: 'Make 20 of 20 sound decisions in the betting game', progress: (e) => best(drill(e, 'betting', 'twenty').map((d) => (d.total ? d.correct / d.total : 0))) },
  { id: 'pot-odds', title: 'Pays the right price', how: 'Make 10 of 10 right decisions in the pot odds game', progress: (e) => best(drill(e, 'poker', 'pot-odds').map((d) => (d.total ? d.correct / d.total : 0))) },
  { id: 'trader-mocks', title: 'Updates on the news', how: `Finish all ${TRADER_MOCKS.length} trader mocks with at most one mistake each`, progress: (e) => share(TRADER_MOCKS.filter((m) => drill(e, 'trader', m.id).some((d) => d.total - d.correct <= 1)).length, TRADER_MOCKS.length) },
  { id: 'market-maker', title: 'Consistent market maker', how: 'Finish 5 market-making games with a profit', progress: (e) => share(drill(e, 'market', 'dice').filter((d) => d.score > 0).length, 5) },
];
