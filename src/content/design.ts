import { SCENARIO_LOADERS, SCENARIOS } from './generated';

/** The parts of a design interview, in order. Minutes add up to 45. */
export const DESIGN_STEPS = [
  { id: 'requirements', title: 'Requirements', minutes: 5, ask: 'What must it do, for whom, and what is out of scope? List the qualities that matter most, such as speed or never losing data.' },
  { id: 'estimates', title: 'Estimates', minutes: 5, ask: 'How many requests a second, how much data, and which number shapes the design?' },
  { id: 'api', title: 'API', minutes: 5, ask: 'Write the few calls clients make, with inputs and outputs.' },
  { id: 'data', title: 'Data model', minutes: 5, ask: 'What do you store, how is it looked up, and which kind of database fits?' },
  { id: 'architecture', title: 'High-level design', minutes: 10, ask: 'Draw the boxes. Then trace one read and one write through them.' },
  { id: 'deep-dive', title: 'Deep dive', minutes: 10, ask: 'Take the hardest part and work it out in detail.' },
  { id: 'bottlenecks', title: 'Bottlenecks', minutes: 5, ask: 'What breaks first at ten times the load, and what happens when a part fails?' },
] as const;
export type DesignStepId = (typeof DESIGN_STEPS)[number]['id'];

export const RUBRIC_AREAS = [
  { id: 'scope', title: 'Scoping' },
  { id: 'numbers', title: 'Using numbers' },
  { id: 'interfaces', title: 'API and data' },
  { id: 'architecture', title: 'Architecture' },
  { id: 'depth', title: 'Depth' },
  { id: 'tradeoffs', title: 'Trade-offs and failure' },
] as const;
export type RubricAreaId = (typeof RUBRIC_AREAS)[number]['id'];

/** Self-scores. Below 2 comes back for review. */
export const RUBRIC_SCALE = [
  { score: 0, label: 'Missed' },
  { score: 1, label: 'Partly' },
  { score: 2, label: 'Solid' },
  { score: 3, label: 'Strong' },
] as const;

export type ScenarioMeta = { id: string; title: string; summary: string; difficulty: 1 | 2 | 3 };
export type Scenario = ScenarioMeta & {
  /** What the interviewer says. */
  prompt: string;
  steps: Record<DesignStepId, { hints: string[]; model: string }>;
  /** What a strong answer shows in each area. */
  rubric: Record<RubricAreaId, string>;
  followUps: { question: string; answer: string }[];
};

export const getScenarios = (): ScenarioMeta[] => SCENARIOS;
export const getScenario = (id: string): Scenario | undefined => SCENARIO_LOADERS[id]?.();

/** Everything another person, or an AI, needs to run this as an interview. */
export function interviewerPrompt(s: Scenario): string {
  return [
    'You are interviewing me for a software engineering internship or new-grad role. Run a 45-minute system design interview.',
    '',
    `The question: ${s.prompt}`,
    '',
    'How to run it:',
    '- Ask one question at a time, then wait for my answer.',
    `- Move through these stages: ${DESIGN_STEPS.map((x) => x.title.toLowerCase()).join(', ')}.`,
    '- Answer my clarifying questions briefly. If I do not ask an important one, do not volunteer it.',
    '- If I am stuck, give a small hint, not the answer. Push back on vague claims and ask for numbers.',
    '- Do not show me the rubric or the follow-up questions in advance.',
    '',
    'Follow-up questions to choose from:',
    ...s.followUps.map((f) => `- ${f.question}`),
    '',
    'At the end, score me from 0 to 3 in each area, quote something I said as evidence, and name the one thing to practice next. The rubric for a strong answer:',
    ...RUBRIC_AREAS.map((a) => `- ${a.title}: ${s.rubric[a.id]}`),
    '',
    'Start by reading me the question.',
  ].join('\n');
}
