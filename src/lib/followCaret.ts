// Where a page has to scroll so that the line being typed stays visible.
// Pure numbers, so that every case can be tested without a phone.

/** One laid-out line of a text, as `onTextLayout` reports it. */
export type TextLine = { text: string; y: number; height: number };
export type Span = { top: number; bottom: number };

/** Added to the measured text: it gives an empty last line a height of its own. */
export const LINE_MARK = '\u200b';

/** The line that holds the caret, from the top of the text. `index` counts characters. */
export function caretSpan(lines: readonly TextLine[], index: number): Span {
  let end = 0;
  for (const line of lines) {
    end += line.text.length;
    // At a line's end the caret already stands at the start of the next one.
    if (index < end) return { top: line.y, bottom: line.y + line.height };
  }
  const last = lines.at(-1);
  return last ? { top: last.y, bottom: last.y + last.height } : { top: 0, bottom: 24 };
}

/** The end of a selection that moved: that is where the finger or the caret is. */
export const movedEnd = (before: { start: number; end: number }, now: { start: number; end: number }): number =>
  now.start !== before.start && now.end === before.end ? now.start : now.end;

type Page = {
  /** The line to show, from the top of the page's content. */
  caret: Span;
  offset: number;
  viewHeight: number;
  contentHeight: number;
  /** How much of the view's bottom the keyboard covers. */
  covered: number;
  /** Space to keep free around the line. */
  margin: number;
};

/** The offset to scroll to, or null if the line is in view already. */
export function scrollTarget({ caret, offset, viewHeight, contentHeight, covered, margin }: Page): number | null {
  const visible = viewHeight - covered;
  if (visible <= 0) return null;
  // With very little room, the line matters more than the space around it.
  const space = Math.max(0, Math.min(margin, (visible - (caret.bottom - caret.top)) / 2));
  let to = offset;
  if (caret.bottom + space > offset + visible) to = caret.bottom + space - visible;
  else if (caret.top - space < offset) to = caret.top - space;
  to = Math.max(0, Math.min(to, contentHeight - visible));
  return Math.abs(to - offset) < 1 ? null : to;
}
