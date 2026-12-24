// The content model. Lessons are JSON files under content/; see docs/TRACKS.md.

type ExerciseBase = {
  /** Unique across all content and never reused. */
  id: string;
  prompt: string;
  /** Shown after answering, right or wrong. Says why. */
  explanation: string;
  /** Skill this trains; falls back to the lesson's skill. */
  skill?: string;
  difficulty?: 1 | 2 | 3;
  /** Revealed one at a time. */
  hints?: string[];
  code?: { lang: string; source: string };
};

export type MultipleChoice = ExerciseBase & {
  kind: 'multiple-choice';
  options: string[];
  answer: number;
  /** Set when the options have a natural order, such as complexities. */
  keepOrder?: boolean;
};
export type MultiSelect = ExerciseBase & {
  kind: 'multi-select';
  options: string[];
  answers: number[];
  keepOrder?: boolean;
};
export type Numeric = ExerciseBase & {
  kind: 'numeric';
  answer: number;
  /** Largest accepted absolute difference. */
  tolerance: number;
  unit?: string;
  /** Exact form to show, such as "5/36". */
  answerText?: string;
};
export type OrderSteps = ExerciseBase & {
  kind: 'order-steps';
  /** In the correct order. */
  steps: string[];
};
export type ShortAnswer = ExerciseBase & {
  kind: 'short-answer';
  modelAnswer: string;
  checklist: string[];
};
export type FindTheBug = ExerciseBase & {
  kind: 'find-the-bug';
  code: { lang: string; source: string };
  /** 1-based faulty lines; empty when the code is correct. */
  bugLines: number[];
  /** Corrected code, shown after answering. */
  fix?: string;
};
export type Flashcard = ExerciseBase & { kind: 'flashcard'; back: string };

export type Exercise =
  | MultipleChoice
  | MultiSelect
  | Numeric
  | OrderSteps
  | ShortAnswer
  | FindTheBug
  | Flashcard;

export type LessonMeta = {
  id: string;
  title: string;
  minutes: number;
  version: number;
  prerequisites: string[];
  skill?: string;
  exerciseCount: number;
};
export type Lesson = Omit<LessonMeta, 'exerciseCount'> & {
  track: string;
  unit: string;
  order: number;
  body: string;
  exercises: Exercise[];
};
export type Unit = { id: string; title: string; blurb: string; lessons: LessonMeta[] };
export type Track = { id: string; title: string; blurb: string; order: number; units: Unit[] };
