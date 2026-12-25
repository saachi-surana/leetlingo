import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import DesignScenarioScreen from '@/app/design/[id]';
import WeakAreaScreen from '@/app/design/area/[item]';
import DesignSessionScreen from '@/app/design/session/[id]';
import { getLesson, getTracks } from '@/content';
import { DESIGN_STEPS, getScenario, getScenarios, interviewerPrompt, RUBRIC_AREAS } from '@/content/design';
import { getActivity } from '@/db/activity';
import { getDesignSessions, openDesignSession } from '@/db/design';
import { getAllReviewItems } from '@/db/review';
import { resetDbForTests } from '@/db/schema';
import { layoutDiagram, parseDiagram } from '@/lib/diagram';
import { parseBlocks } from '@/lib/markdown';

const { __setParams, router } = jest.requireMock('expo-router');
beforeEach(() => {
  resetDbForTests();
  jest.clearAllMocks();
});

const everyBody = () => [
  ...getTracks().flatMap((t) => t.units.flatMap((u) => u.lessons.map((l) => ({ where: l.id, text: getLesson(l.id)!.body })))),
  ...getScenarios().flatMap((s) => DESIGN_STEPS.map((d) => ({ where: `${s.id} ${d.id}`, text: getScenario(s.id)!.steps[d.id].model }))),
];

describe('diagrams', () => {
  it('parses boxes, kinds, arrows and labels', () => {
    const d = parseDiagram('Phone {client}\nAPI | Worker\n---\nPhone -> API: HTTPS\nAPI -> Worker');
    expect(d.nodes.map((n) => [n.name, n.kind, n.row, n.column])).toEqual([['Phone', 'client', 0, 0], ['API', 'service', 1, 0], ['Worker', 'service', 1, 1]]);
    expect(d.edges[0]).toEqual({ from: 'Phone', to: 'API', label: 'HTTPS' });
  });
  it.each([
    ['A\nB\nC\n---\nA -> C', /not next to each other/],
    ['A | B | C\n---\nA -> C', /not next to each other/],
    ['A\n---\nA -> Z', /no box called "Z"/],
    ['A | A', /two boxes/],
    ['A | B | C | D', /more than 3/],
    ['A {cloud}', /unknown kind/],
  ])('rejects %j', (text, message) => expect(() => parseDiagram(text)).toThrow(message as RegExp));
  it('every diagram in the content is valid and fits a small phone without overlaps', () => {
    let count = 0;
    for (const { where, text } of everyBody())
      for (const b of parseBlocks(text)) {
        if (b.type !== 'diagram') continue;
        count++;
        let boxes;
        try {
          boxes = layoutDiagram(parseDiagram(b.source), 272).boxes;
        } catch (e) {
          throw new Error(`${where}: ${(e as Error).message}`);
        }
        for (const x of boxes) {
          expect(x.x).toBeGreaterThanOrEqual(0);
          expect(x.x + x.width).toBeLessThanOrEqual(272.01);
        }
        for (const x of boxes) for (const y of boxes) if (x !== y && x.y === y.y) expect(x.x + x.width <= y.x || y.x + y.width <= x.x).toBe(true);
      }
    expect(count).toBeGreaterThan(20);
  });
});

it('the steps add up to a 45-minute interview, and the prompt has everything', () => {
  expect(DESIGN_STEPS.reduce((n, s) => n + s.minutes, 0)).toBe(45);
  const s = getScenario('design-live-poll')!;
  const text = interviewerPrompt(s);
  expect(text).toContain(s.prompt);
  expect(text).toContain('one question at a time');
  for (const a of RUBRIC_AREAS) expect(text).toContain(s.rubric[a.id]);
});

const press = async (label: string | RegExp) => fireEvent.press(await screen.findByLabelText(label));

it('runs a whole session offline, from first notes to a saved review', async () => {
  __setParams({ id: 'design-live-poll' });
  const first = await render(<DesignScenarioScreen />);
  await fireEvent.changeText(await screen.findByLabelText('Notes for Requirements'), 'One vote each');
  await press('Show a hint');
  expect(await screen.findByText('Hint 1')).toBeTruthy();
  await press('Next: Estimates');
  await screen.findByLabelText('Notes for Estimates');
  await waitFor(async () => expect((await getDesignSessions())[0]).toMatchObject({ step: 1, notes: { requirements: 'One vote each' }, hints: { requirements: 1 } }));
  await first.unmount();

  await render(<DesignScenarioScreen />); // picks up where it stopped
  await screen.findByLabelText('Notes for Estimates');
  for (const s of DESIGN_STEPS.slice(2)) await press(`Next: ${s.title}`);
  await press('Compare with the model answer');
  expect(await screen.findByText('One vote each')).toBeTruthy();
  const solid = await screen.findAllByText('Solid');
  const partly = await screen.findAllByText('Partly');
  for (let i = 0; i < RUBRIC_AREAS.length; i++) await fireEvent.press(i === 1 ? partly[i] : solid[i]);
  await press('Save session');
  await waitFor(() => expect(router.replace).toHaveBeenCalled());

  const [session] = await getDesignSessions();
  expect(session.status).toBe('completed');
  expect(await getActivity()).toMatchObject([{ kind: 'design', ref_id: 'design-live-poll' }]);
  expect((await getAllReviewItems()).map((r) => [r.item_id, r.kind])).toEqual([['design-live-poll:numbers', 'rubric']]);

  __setParams({ id: session.id });
  await render(<DesignSessionScreen />);
  expect(await screen.findByText('11/18')).toBeTruthy();
  expect((await openDesignSession('design-live-poll')).id).not.toBe(session.id); // a finished session is not reopened
}, 40000);

it('reviews a weak area', async () => {
  __setParams({ item: 'design-live-poll:numbers' });
  await render(<WeakAreaScreen />);
  await press('Show the model answer');
  await press('Not yet, ask me again');
  await waitFor(() => expect(router.back).toHaveBeenCalled());
});
