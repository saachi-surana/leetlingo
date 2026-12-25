// The line being typed stays above the keyboard. The phone is played by a small
// stand-in: lines of 20 characters, 24 points high.

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { DeviceEventEmitter } from 'react-native';

import ChatScreen from '@/app/design/chat';
import DesignScreen from '@/app/design/[id]';
import StoryScreen from '@/app/stories/[id]';
import { ExerciseStep } from '@/components/exercise/exercise-step';
import { Screen } from '@/components/ui/screen';
import { getScenarios } from '@/content/design';
import type { Exercise } from '@/content/types';
import { resetDbForTests } from '@/db/schema';
import { setDeviceState } from '@/db/sessions';
import { caretSpan, LINE_MARK, movedEnd, scrollTarget, type TextLine } from '@/lib/followCaret';

const mockScroll = {
  offset: 0,
  scrollTo: jest.fn<void, [{ y: number; animated?: boolean }]>(),
  measureInWindow: (done: (x: number, y: number, w: number, h: number) => void) => done(0, 100, 400, 700),
};
jest.mock('react-native/Libraries/Components/ScrollView/ScrollView', () => {
  const React = jest.requireActual('react');
  const ScrollView = ({ ref, innerViewRef, children, ...props }: Record<string, any>) => {
    React.useImperativeHandle(ref, () => mockScroll);
    React.useImperativeHandle(innerViewRef, () => ({}));
    return React.createElement('RCTScrollView', { testID: 'page', ...props }, children);
  };
  return { __esModule: true, default: ScrollView };
});
jest.mock('@/hooks/use-confirm-leave', () => ({ useConfirmLeave: () => () => {} }));
const { __setParams } = jest.requireMock('expo-router');

const LINE = 24;
/** What `onTextLayout` would report. */
function layOut(text: string): TextLine[] {
  const parts = (text + LINE_MARK).split(/(?<=\n)/).flatMap((p) => p.match(/[^\n]{1,20}\n?|\n/g) ?? []);
  return parts.map((t, i) => ({ text: t, y: i * LINE, height: LINE }));
}

describe('the caret line', () => {
  const span = (n: number) => ({ top: n * LINE, bottom: (n + 1) * LINE });
  it('is found at the start, in the middle, at the end, and after a new line', () => {
    const lines = layOut('one\ntwo\nthree');
    expect(caretSpan(lines, 0)).toEqual(span(0));
    expect(caretSpan(lines, 3)).toEqual(span(0)); // before the line break
    expect(caretSpan(lines, 4)).toEqual(span(1)); // after it
    expect(caretSpan(lines, 13)).toEqual(span(2));
    expect(caretSpan(layOut('one\n'), 4)).toEqual(span(1));
    expect(caretSpan(layOut('one\n\n\n'), 6)).toEqual(span(3));
  });
  it('follows lines that wrap by themselves', () => {
    const lines = layOut('x'.repeat(45));
    expect(caretSpan(lines, 19)).toEqual(span(0));
    expect(caretSpan(lines, 20)).toEqual(span(1));
    expect(caretSpan(lines, 45)).toEqual(span(2));
  });
  it('copes with an empty field, a stale position and no layout yet', () => {
    expect(caretSpan(layOut(''), 0)).toEqual(span(0));
    expect(caretSpan(layOut('ab'), 99)).toEqual(span(0));
    expect(caretSpan([], 5)).toEqual({ top: 0, bottom: 24 });
  });
  it('is at the end of a selection that moved', () => {
    expect(movedEnd({ start: 5, end: 5 }, { start: 6, end: 6 })).toBe(6);
    expect(movedEnd({ start: 5, end: 9 }, { start: 2, end: 9 })).toBe(2);
    expect(movedEnd({ start: 5, end: 9 }, { start: 5, end: 12 })).toBe(12);
  });
});

describe('where the page scrolls', () => {
  const page = { offset: 0, viewHeight: 700, contentHeight: 1200, covered: 300, margin: 16 };
  const at = (top: number, over = {}) => scrollTarget({ ...page, caret: { top, bottom: top + LINE }, ...over });
  it('leaves a visible line alone', () => {
    expect(at(100)).toBeNull();
    expect(at(360)).toBeNull(); // ends 16 above the keyboard
  });
  it('moves just enough, in both directions', () => {
    expect(at(361)).toBe(1);
    expect(at(600)).toBe(240);
    expect(at(100, { offset: 400 })).toBe(84);
    expect(at(5, { offset: 400 })).toBe(0);
  });
  it('stays within the page, also after lines were deleted', () => {
    expect(at(1176)).toBe(800); // the end: no room for the margin
    expect(at(300, { offset: 280, contentHeight: 500 })).toBe(100);
  });
  it('shows the line even when the keyboard leaves little room', () => {
    expect(at(500, { covered: 670 })).toBe(497);
    expect(at(500, { covered: 700 })).toBeNull();
  });
});

describe('on a page', () => {
  const native = jest.requireActual('@react-native/jest-preset/jest/MockNativeMethods').default;
  /** Where the field starts in the page. */
  let top: number;
  /** Its padding and border. */
  let edge: number;
  /** What is below the field. */
  let below: number;
  let written: string;

  const scroller = () => screen.getByTestId('page', { includeHiddenElements: true });
  const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 40))));
  const contentHeight = () => top + 2 * edge + layOut(written).length * LINE + below;
  const sized = () => act(async () => scroller().props.onContentSizeChange(400, contentHeight()));
  /** The page is 700 high and starts 100 from the top of an 800 high phone. */
  const keyboard = async (height: number) => {
    await act(async () => {
      DeviceEventEmitter.emit(height ? 'keyboardWillChangeFrame' : 'keyboardWillHide', { endCoordinates: { screenX: 0, screenY: 800 - height, width: 400, height } });
    });
    await settle();
  };
  const field = (label: RegExp) => screen.findByLabelText(label);
  const caretAt = async (label: RegExp, n: number) => {
    await fireEvent(await field(label), 'selectionChange', { nativeEvent: { selection: { start: n, end: n } } });
    await settle();
  };
  /** Type, with the caret after the new text or at `caret`. */
  async function type(label: RegExp, text: string, caret = text.length) {
    written = text;
    await fireEvent.changeText(await field(label), text);
    await fireEvent(await field(label), 'selectionChange', { nativeEvent: { selection: { start: caret, end: caret } } });
    const copies = screen.getAllByText(text + LINE_MARK, { includeHiddenElements: true, normalizer: (t) => t });
    await fireEvent(copies.at(-1)!, 'textLayout', { nativeEvent: { lines: layOut(text) } });
    await sized();
    await settle();
  }
  const drag = (y: number) =>
    act(async () => {
      scroller().props.onScrollBeginDrag();
      scroller().props.onScroll({ nativeEvent: { contentOffset: { x: 0, y } } });
      mockScroll.offset = y;
    });
  const lines = (n: number) => Array.from({ length: n }, (_, i) => `line ${i}`).join('\n');
  /** Whether a line of the field is in view, 16 clear of the keyboard. */
  const visible = (line: number, covered: number) => {
    const y = top + edge + line * LINE - mockScroll.offset;
    return y >= 0 && y + LINE + 16 <= 700 - covered;
  };
  async function open(page: ReactElement) {
    await render(page);
    await act(async () => scroller().props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 700 } } }));
  }
  const LAST = /^What you do differently now/;

  beforeEach(() => {
    resetDbForTests();
    [top, edge, below, written] = [600, 17, 300, ''];
    mockScroll.offset = 0;
    mockScroll.scrollTo.mockReset().mockImplementation(({ y }) => {
      mockScroll.offset = y;
      scroller().props.onScroll({ nativeEvent: { contentOffset: { x: 0, y } } });
    });
    native.measureLayout.mockImplementation((_to: unknown, done: (x: number, y: number, w: number, h: number) => void) => done(20, top, 360, 100));
    __setParams({ id: 'new' });
  });

  it('keeps every new line above the keyboard', async () => {
    await open(<StoryScreen />);
    await fireEvent(await field(LAST), 'focus');
    await keyboard(300);
    expect(scroller().props).toMatchObject({ automaticallyAdjustKeyboardInsets: false, contentInset: { bottom: 300 } });
    for (let n = 1; n <= 30; n++) {
      await type(LAST, lines(n));
      expect([n, visible(n - 1, 300)]).toEqual([n, true]);
    }
    await type(LAST, `${lines(30)}\n`); // an empty line at the end counts too
    expect(visible(30, 300)).toBe(true);
  });

  it('stays with the caret in the middle of a long text', async () => {
    await open(<StoryScreen />);
    await fireEvent(await field(LAST), 'focus');
    await keyboard(300);
    const text = lines(40);
    await type(LAST, text);
    await drag(top + 5 * LINE);
    mockScroll.scrollTo.mockClear();
    const middle = text.indexOf('line 9') + 6;
    await caretAt(LAST, middle);
    await type(LAST, `${text.slice(0, middle)}!${text.slice(middle)}`, middle + 1);
    expect(mockScroll.scrollTo).not.toHaveBeenCalled(); // that line was in view
    await type(LAST, `${text.slice(0, middle)}!\n\n${text.slice(middle)}`, middle + 3);
    expect(visible(11, 300)).toBe(true);
    expect(visible(40, 300)).toBe(false);
  });

  it('lets the user scroll away, and comes back at the next key', async () => {
    await open(<StoryScreen />);
    await fireEvent(await field(LAST), 'focus');
    await keyboard(300);
    await type(LAST, lines(20));
    mockScroll.scrollTo.mockClear();
    await drag(0);
    await sized();
    await keyboard(340);
    await settle();
    expect(mockScroll.scrollTo).not.toHaveBeenCalled();
    await type(LAST, `${lines(20)}.`);
    expect(visible(19, 340)).toBe(true);
  });

  it('follows deleted lines back up, without empty space below the page', async () => {
    await open(<StoryScreen />);
    await fireEvent(await field(LAST), 'focus');
    await keyboard(300);
    await type(LAST, lines(40));
    await type(LAST, lines(3));
    expect(visible(2, 300)).toBe(true);
    expect(mockScroll.offset).toBeLessThanOrEqual(contentHeight() - 400);
  });

  it('keeps the line in view when the keyboard grows, and frees the space when it closes', async () => {
    await open(<StoryScreen />);
    await fireEvent(await field(LAST), 'focus');
    await keyboard(300);
    await type(LAST, lines(12));
    await keyboard(380);
    expect(visible(11, 380)).toBe(true);
    await fireEvent(await field(LAST), 'blur');
    await keyboard(0);
    expect(scroller().props.contentInset).toEqual({ bottom: 0 });
  });

  it('shows the field you move to, and leaves the page alone after you left', async () => {
    await open(<StoryScreen />);
    top = 100;
    await fireEvent(await field(/^Headline/), 'focus');
    await keyboard(300);
    await fireEvent.changeText(await field(/^Headline/), 'A very long headline '.repeat(10));
    await settle();
    expect(mockScroll.scrollTo).not.toHaveBeenCalled(); // one line, in view already
    await fireEvent(await field(/^Headline/), 'blur');
    top = 380;
    await fireEvent(await field(/^The problem/), 'focus');
    await type(/^The problem/, 'Slow');
    expect(visible(0, 300)).toBe(true);
    await fireEvent(await field(/^The problem/), 'blur');
    mockScroll.scrollTo.mockClear();
    top = 2000;
    await sized();
    await settle();
    expect(mockScroll.scrollTo).not.toHaveBeenCalled();
  });

  it('works for design notes and written answers too', async () => {
    __setParams({ id: getScenarios()[0].id });
    await open(<DesignScreen />);
    await fireEvent(await field(/^Notes for/), 'focus');
    await keyboard(300);
    await type(/^Notes for/, lines(15));
    expect(visible(14, 300)).toBe(true);
    await screen.unmount();

    mockScroll.offset = 0;
    edge = 9;
    const question = { id: 'x', kind: 'short-answer', prompt: 'Why?', modelAnswer: 'Because.', checklist: ['a'] } as unknown as Exercise;
    await open(
      <Screen>
        <ExerciseStep exercise={question} seed={1} result={undefined} onAnswer={() => {}} onNext={() => {}} nextLabel="Next" />
      </Screen>,
    );
    await fireEvent(await field(/^Your answer/), 'focus');
    await keyboard(300);
    await type(/^Your answer/, lines(15));
    expect(visible(14, 300)).toBe(true);
  });

  it('leaves a field in a footer to the footer, which stands above the keyboard', async () => {
    const id = getScenarios()[0].id;
    __setParams({ id });
    await setDeviceState(`chat-${id}`, [{ role: 'interviewer', text: 'Hello' }]);
    await open(<ChatScreen />);
    await fireEvent(await field(/^Your answer to the interviewer/), 'focus');
    await keyboard(300);
    await fireEvent.changeText(await field(/^Your answer to the interviewer/), lines(30));
    await settle();
    expect(mockScroll.scrollTo).not.toHaveBeenCalled();
    expect(scroller().props.contentInset).toBeUndefined();
  });
});
