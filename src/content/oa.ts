export type OaKind = 'project' | 'set' | 'integration' | 'debug' | 'ai-review';
export type OaProject = {
  id: string;
  /** Used in result codes; never changes. */
  number: number;
  kind: OaKind;
  title: string;
  summary: string;
  minutes: number;
  /** Languages with a starter and verified solutions. */
  languages: ('java' | 'python' | 'cpp')[];
  levels: { title: string; points: number; spec: string }[];
};

/** Laptop projects with their specs. Parsed on first use only. */
export function getOaProjects(): OaProject[] {
  return require('./generated/oa.json');
}
export const getOaProject = (id: string) => getOaProjects().find((p) => p.id === id);
export const getOaProjectByNumber = (n: number) => getOaProjects().find((p) => p.number === n);

export const OA_KINDS: { kind: OaKind; title: string; blurb: string; part: string }[] = [
  { kind: 'project', title: 'Four-level projects', blurb: 'One codebase, each level building on the last.', part: 'Level' },
  { kind: 'set', title: 'Timed task sets', blurb: 'Four separate tasks in 70 minutes.', part: 'Task' },
  { kind: 'integration', title: 'Integration', blurb: 'Real HTTP: pages, retries, errors and code you did not write.', part: 'Level' },
  { kind: 'debug', title: 'Debugging', blurb: 'Bug reports about code that somebody else wrote.', part: 'Report' },
  { kind: 'ai-review', title: 'Fix the AI draft', blurb: 'Direct an assistant to repair and extend a flawed draft.', part: 'Level' },
];
export const partName = (kind: OaKind) => OA_KINDS.find((k) => k.kind === kind)?.part ?? 'Level';
