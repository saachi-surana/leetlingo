// Questions for speaking practice. They are common in kind, worded here.

export const THEMES = [
  { id: 'ownership', title: 'Ownership' },
  { id: 'pressure', title: 'Pressure' },
  { id: 'conflict', title: 'Disagreement' },
  { id: 'failure', title: 'Failure' },
  { id: 'learning', title: 'Learning fast' },
  { id: 'teamwork', title: 'Teamwork' },
  { id: 'judgment', title: 'Judgment' },
] as const;
export type ThemeId = (typeof THEMES)[number]['id'];

export type BehavioralQuestion = { id: string; theme: ThemeId; text: string; followUp: string };
export const QUESTIONS: BehavioralQuestion[] = [
  { id: 'own-unasked', theme: 'ownership', text: 'Tell me about something you improved although nobody asked you to.', followUp: 'How did you know it was worth the time?' },
  { id: 'own-gap', theme: 'ownership', text: 'Describe a time when something was falling between two people, and you picked it up.', followUp: 'What did you stop doing to make room for it?' },
  { id: 'own-finish', theme: 'ownership', text: 'Tell me about a project you nearly gave up on.', followUp: 'What made you go on, or stop?' },
  { id: 'pre-deadline', theme: 'pressure', text: 'Tell me about a deadline you were about to miss.', followUp: 'When did you tell the others?' },
  { id: 'pre-priorities', theme: 'pressure', text: 'Describe a week with more work than time. What did you leave out?', followUp: 'Who disagreed with that choice?' },
  { id: 'con-disagree', theme: 'conflict', text: 'Tell me about a disagreement over how to build something.', followUp: 'What was the best argument against your view?' },
  { id: 'con-feedback', theme: 'conflict', text: 'Describe feedback you got that you did not agree with at first.', followUp: 'What do you think of it today?' },
  { id: 'con-lost', theme: 'conflict', text: 'Tell me about a decision that went against you.', followUp: 'What did you do in the week after?' },
  { id: 'fail-mistake', theme: 'failure', text: 'Tell me about a mistake that affected other people.', followUp: 'How did they find out?' },
  { id: 'fail-wrong', theme: 'failure', text: 'Describe a time when you were sure, and wrong.', followUp: 'What was the first sign that you ignored?' },
  { id: 'fail-again', theme: 'failure', text: 'What piece of work would you do completely differently today?', followUp: 'What stops you from making that mistake again?' },
  { id: 'learn-new', theme: 'learning', text: 'Tell me about something you had to learn in a few days.', followUp: 'What did you choose not to learn?' },
  { id: 'learn-stuck', theme: 'learning', text: 'Describe a problem you were stuck on for a long time.', followUp: 'When should you have asked for help?' },
  { id: 'team-help', theme: 'teamwork', text: 'Tell me about a time you helped someone else succeed.', followUp: 'How did you know what they needed?' },
  { id: 'team-quiet', theme: 'teamwork', text: 'Describe working with somebody very different from you.', followUp: 'What did you change about how you work?' },
  { id: 'team-explain', theme: 'teamwork', text: 'Tell me about explaining something technical to someone who is not.', followUp: 'How did you check that it was understood?' },
  { id: 'judge-incomplete', theme: 'judgment', text: 'Tell me about a decision you made without enough information.', followUp: 'What would have changed your mind?' },
  { id: 'judge-tradeoff', theme: 'judgment', text: 'Describe a time you chose the simpler solution on purpose.', followUp: 'What did that cost you later?' },
];

/** What a listener should be able to answer yes to. */
export const ANSWER_CHECKS = ['Started with the problem, not the background', 'Said “I” for what I did', 'Gave a reason for at least one choice', 'Ended with a result and what changed', 'Stayed under two and a half minutes'] as const;
export const ANSWER_MINUTES = 2;

/** A question on a theme with few stories comes up more often. */
export function pickQuestion(rng: () => number, last: string | null, storiesPerTheme: ReadonlyMap<string, number>): BehavioralQuestion {
  const pool = QUESTIONS.filter((q) => q.id !== last);
  const weights = pool.map((q) => 1 / (1 + (storiesPerTheme.get(q.theme) ?? 0)));
  let at = rng() * weights.reduce((a, b) => a + b, 0);
  for (const [i, w] of weights.entries()) if ((at -= w) < 0) return pool[i];
  return pool[pool.length - 1];
}
