// The optional Claude features, and prompts to paste into the Claude app
// instead. The prompts need no key, no Worker and no connection.

import type { Exercise, ShortAnswer } from '@/content/types';
import { getConfig } from '@/db/config';
import type { SelfGrade } from '@/lib/grading';
import { callWorker, WorkerError } from '@/lib/workerClient';

export type Turn = { role: 'interviewer' | 'candidate'; text: string };
export type AiGrade = { verdict: SelfGrade; covered: boolean[]; feedback: string };

/** A reply can take a while, since the model thinks first. */
const TIMEOUT_MS = 75_000;

const REASONS: Record<string, string> = {
  'daily-limit': "Today's limit for Claude requests is used up. It resets at midnight UTC.",
  'not-configured': 'Your Worker has no working Claude API key yet.',
  'too-large': 'This is too long to send.',
  declined: 'Claude declined to answer this one.',
  busy: 'Claude is busy right now. Try again in a minute.',
  timeout: 'Claude took too long to answer.',
  'bad-answer': 'Claude sent an unusable answer. Try again.',
};

/** What went wrong, in words for the learner. */
export function explainAiError(e: unknown): string {
  if (e instanceof WorkerError) return (e.reason && REASONS[e.reason]) || e.message;
  return 'Something went wrong. Try again.';
}

export async function aiEnabled(): Promise<boolean> {
  const c = await getConfig();
  return Boolean(c?.ai_enabled && c.worker_url);
}

type Reply<T> = { ok: true; left: number; result: T };
async function ask<T>(body: object, valid: (r: T) => boolean): Promise<T> {
  const reply = await callWorker<Reply<T>>('/ai', { body, timeoutMs: TIMEOUT_MS });
  // The Worker checks this too, but it may be an older version.
  if (!reply?.result || !valid(reply.result)) throw new WorkerError('failed', undefined, 'bad-answer');
  return reply.result;
}

const hasText = (r: { text: string }) => typeof r.text === 'string' && r.text.length > 0;

export const askInterviewer = async (brief: string, turns: Turn[]) => (await ask<{ text: string }>({ feature: 'interviewer', brief, turns }, hasText)).text;

export const askHint = async (question: string, attempt: string, hintsSoFar: string[]) =>
  (await ask<{ text: string }>({ feature: 'hint', question, attempt, hintsSoFar }, hasText)).text;

export const askGrade = (e: ShortAnswer, answer: string) =>
  ask<AiGrade>(
    { feature: 'grade', question: e.prompt, modelAnswer: e.modelAnswer, checklist: e.checklist, answer },
    (g) => ['got-it', 'partly', 'missed'].includes(g.verdict) && Array.isArray(g.covered) && g.covered.length === e.checklist.length && typeof g.feedback === 'string',
  );

/** The question as text, with its code and choices. */
export function questionText(e: Exercise): string {
  const parts = [e.prompt];
  if (e.code) parts.push(`\`\`\`${e.code.lang}\n${e.code.source}\n\`\`\``);
  if ('options' in e) parts.push(e.options.map((o) => `- ${o}`).join('\n'));
  if (e.kind === 'order-steps') parts.push(`Put these in order:\n${[...e.steps].sort().map((s) => `- ${s}`).join('\n')}`);
  return parts.join('\n\n');
}

export function hintPrompt(e: Exercise, hintsSoFar: readonly string[]): string {
  return [
    'I am practicing for technical interviews. Help me with this question by giving hints, one at a time. Do not tell me the answer, even if I ask, until I say "show me".',
    `Question:\n${questionText(e)}`,
    ...(hintsSoFar.length ? [`Hints I already have:\n${hintsSoFar.map((h) => `- ${h}`).join('\n')}`] : []),
    'Start by asking what I have tried so far.',
  ].join('\n\n');
}

export function gradePrompt(e: ShortAnswer, answer: string): string {
  return [
    'Grade my answer to an interview practice question. Be strict and specific.',
    `Question:\n${e.prompt}`,
    `My answer:\n${answer.trim() || '(I will type it next. Ask me for it.)'}`,
    `A good answer covers:\n${e.checklist.map((c) => `- ${c}`).join('\n')}`,
    `One model answer, for comparison:\n${e.modelAnswer}`,
    'Tell me which points I covered, which I missed, and the one change that would improve my answer the most. A different answer that is correct counts. Then ask me one follow-up question.',
  ].join('\n\n');
}
