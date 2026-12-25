import { getLesson, getTracks, locateLesson, type Lesson } from '@/content';
import { getActivity, getStreakDates, logActivity } from '@/db/activity';
import { setConfig } from '@/db/config';
import { getProgressMap, getSkillStats, loadSession, saveSession } from '@/db/lessons';
import { getAllReviewItems, getDueReviews, recordReviewAnswer } from '@/db/review';
import { resetDbForTests } from '@/db/schema';
import { finishLesson, lessonState, nextLesson, recordExerciseAnswer, trackCompletion } from '@/lib/lessonProgress';
import { advance, answer, newSession, progress, resumeSession, score, type LessonSession } from '@/lib/lessonSession';
import { recordAttempt } from '@/lib/recordAttempt';
import { getWeaknessMap } from '@/lib/weakness';

beforeEach(() => resetDbForTests());

const lesson: Lesson = {
  id: 'l1',
  track: 'dsa',
  unit: 'u',
  order: 1,
  title: 'T',
  minutes: 3,
  version: 1,
  prerequisites: [],
  skill: 'Array',
  body: 'b',
  exercises: [
    { id: 'e1', kind: 'multiple-choice', prompt: 'p', options: ['a', 'b'], answer: 1, explanation: 'x' },
    { id: 'e2', kind: 'numeric', prompt: 'p2', answer: 4, tolerance: 0, explanation: 'x' },
  ],
};

describe('lesson session', () => {
  it('walks from reading to finished and scores', () => {
    let s = newSession(lesson, 1);
    expect(progress(lesson, s)).toBe(0);
    s = advance(lesson, s)!;
    expect(advance(lesson, s)).toBe(s); // cannot skip an unanswered exercise
    s = answer(lesson, s, { kind: 'choice', index: 0 });
    expect(answer(lesson, s, { kind: 'choice', index: 1 })).toBe(s); // first answer stands
    s = advance(lesson, s)!;
    s = answer(lesson, s, { kind: 'number', text: '4' });
    expect(score(lesson, s)).toEqual({ correct: 1, total: 2, ratio: 0.5 });
    expect(progress(lesson, s)).toBe(1);
    expect(advance(lesson, s)).toBeNull();
  });
  it('resumes exactly after the app closes', async () => {
    let s = answer(lesson, advance(lesson, newSession(lesson, 9))!, { kind: 'choice', index: 1 });
    s = advance(lesson, s)!;
    await saveSession('dsa', s);
    expect(resumeSession(lesson, await loadSession('l1'), 1)).toEqual(s);
  });
  it('starts over when the lesson changed or the save is unusable', () => {
    const saved = { ...newSession(lesson, 9), index: 1 };
    expect(resumeSession({ ...lesson, version: 2 }, saved, 5).index).toBe(-1);
    expect(resumeSession(lesson, { ...saved, index: 7 }, 5).index).toBe(-1);
    expect(resumeSession(lesson, {} as LessonSession, 5).index).toBe(-1);
    expect(resumeSession(lesson, null, 5).seed).toBe(5);
  });
});

describe('progress', () => {
  it('completes a lesson, keeps the best score, and stays completed while repeating', async () => {
    await saveSession('dsa', newSession(lesson, 1));
    expect((await getProgressMap()).get('l1')).toMatchObject({ status: 'in_progress' });
    await finishLesson(lesson, 1, 60, '2026-01-01');
    await saveSession('dsa', newSession(lesson, 2));
    await finishLesson(lesson, 0.5, 30, '2026-01-02');
    expect((await getProgressMap()).get('l1')).toMatchObject({ status: 'completed', best_score: 1, completions: 2 });
    expect(await loadSession('l1')).toBeNull();
    expect(await getActivity()).toHaveLength(2);
  });
  it('unlocks by prerequisite and suggests what is next', async () => {
    const meta = (id: string, prerequisites: string[] = []) => ({ id, title: id, minutes: 1, version: 1, prerequisites, exerciseCount: 1 });
    const track = { id: 't', title: '', blurb: '', order: 1, units: [{ id: 'u', title: '', blurb: '', lessons: [meta('l1'), meta('l2', ['l1'])] }] };
    const before = await getProgressMap();
    expect([lessonState(meta('l1'), before), lessonState(meta('l2', ['l1']), before)]).toEqual(['available', 'locked']);
    expect(nextLesson(track, before)?.id).toBe('l1');
    await finishLesson(lesson, 1, 1);
    const after = await getProgressMap();
    expect(nextLesson(track, after)?.id).toBe('l2');
    expect(trackCompletion(track, after)).toEqual({ done: 1, total: 2 });
  });
  it('an answer feeds stats, weakness and review', async () => {
    await recordExerciseAnswer(lesson, lesson.exercises[0], false, { seconds: 5, today: '2026-01-01' });
    expect(await getSkillStats()).toEqual([{ track: 'dsa', skill: 'Array', answered: 1, correct: 0, seconds: 5 }]);
    expect((await getWeaknessMap()).Array).toBeCloseTo(0.5);
    expect(await getAllReviewItems()).toMatchObject([{ item_id: 'e1', source_id: 'l1', due_date: '2026-01-04' }]);
    await recordExerciseAnswer({ ...lesson, track: 'quant' }, lesson.exercises[1], false);
    expect(Object.keys(await getWeaknessMap())).toEqual(['Array']); // quant skills never reach the picker
  });
});

describe('exercise review', () => {
  const target = { item_id: 'e1', kind: 'exercise' as const, track: 'dsa', source_id: 'l1' };
  it('ignores correct answers before the due date and clears after two on time', async () => {
    await recordReviewAnswer(target, false, '2026-01-01');
    await recordReviewAnswer(target, true, '2026-01-02');
    expect(await getAllReviewItems()).toMatchObject([{ clean_solves: 0, due_date: '2026-01-04' }]);
    await recordReviewAnswer(target, true, '2026-01-04');
    expect(await getAllReviewItems()).toMatchObject([{ clean_solves: 1, due_date: '2026-01-11' }]);
    expect(await getDueReviews('2026-01-10')).toHaveLength(0);
    await recordReviewAnswer(target, true, '2026-01-12');
    expect(await getAllReviewItems()).toEqual([]);
  });
  it('a miss starts the ladder over, and an unqueued right answer does nothing', async () => {
    await recordReviewAnswer(target, true, '2026-01-01');
    expect(await getAllReviewItems()).toEqual([]);
    await recordReviewAnswer(target, false, '2026-01-01');
    await recordReviewAnswer(target, true, '2026-01-04');
    await recordReviewAnswer(target, false, '2026-01-11');
    expect(await getAllReviewItems()).toMatchObject([{ interval_stage: 0, clean_solves: 0, due_date: '2026-01-14' }]);
  });
});

describe('streak rule', () => {
  const solve = (date: string) =>
    recordAttempt({ problem_slug: 'p', tags: [], difficulty: 'Easy', result: 'solved', time_spent_sec: 0, hints_used: 0, date });
  it('counts a solve or finished practice, but not a single answer', async () => {
    await solve('2026-01-01');
    await logActivity({ kind: 'lesson', track: 'dsa', ref_id: 'l1', seconds: 1, date: '2026-01-02' });
    await recordExerciseAnswer(lesson, lesson.exercises[0], true, { today: '2026-01-03' });
    expect(await getStreakDates()).toEqual(['2026-01-02', '2026-01-01']);
  });
  it('honours "LeetCode solves only"', async () => {
    await solve('2026-01-01');
    await logActivity({ kind: 'drill', track: 'quant', ref_id: 'd', seconds: 1, date: '2026-01-02' });
    await setConfig({ streak_leetcode_only: true });
    expect(await getStreakDates()).toEqual(['2026-01-01']);
  });
});

describe('bundled content', () => {
  it('loads every indexed lesson and matches its index entry', () => {
    for (const track of getTracks())
      for (const unit of track.units)
        for (const meta of unit.lessons) {
          const l = getLesson(meta.id)!;
          expect([l.id, l.track, l.unit, l.exercises.length]).toEqual([meta.id, track.id, unit.id, meta.exerciseCount]);
          expect(locateLesson(meta.id)?.unit.id).toBe(unit.id);
        }
    expect(getLesson('nope')).toBeUndefined();
  });
  it('kept all 56 original quiz questions', () => {
    const ids = getTracks()
      .find((t) => t.id === 'dsa')!
      .units.find((u) => u.id === 'concepts')!
      .lessons.flatMap((l) => getLesson(l.id)!.exercises.map((e) => e.id));
    for (const topic of ['array', 'hash-table', 'two-pointers', 'binary-search', 'dynamic-programming', 'graph', 'recursion'])
      for (let i = 1; i <= 8; i++) expect(ids).toContain(`${topic}-${i}`);
  });
});
