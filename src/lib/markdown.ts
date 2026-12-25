// The Markdown subset lesson bodies use. See docs/TRACKS.md.

export type Inline = { text: string; bold?: boolean; italic?: boolean; code?: boolean };
export type Block =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'note'; text: string }
  | { type: 'table'; head: string[]; rows: string[][] }
  | { type: 'code'; lang: string; source: string }
  | { type: 'diagram'; source: string };

const LIST = /^(?:-|(\d+)\.)\s+(.*)$/;
const cells = (line: string) =>
  line
    .replace(/^\s*\||\|\s*$/g, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, '|'));

export function parseBlocks(source: string): Block[] {
  const lines = source.split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === '') {
      i++;
    } else if (line.startsWith('```')) {
      const lang = line.slice(3).trim();
      const body: string[] = [];
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) body.push(lines[i]);
      i++;
      const source = body.join('\n');
      blocks.push(lang === 'diagram' ? { type: 'diagram', source } : { type: 'code', lang, source });
    } else if (/^#{1,3} /.test(line)) {
      blocks.push({ type: 'heading', text: line.replace(/^#+ /, '').trim() });
      i++;
    } else if (line.startsWith('>')) {
      const body: string[] = [];
      for (; i < lines.length && lines[i].startsWith('>'); i++) body.push(lines[i].replace(/^>\s?/, ''));
      blocks.push({ type: 'note', text: body.join(' ') });
    } else if (line.startsWith('|')) {
      const table: string[][] = [];
      for (; i < lines.length && lines[i].startsWith('|'); i++) table.push(cells(lines[i]));
      const [head, ...rows] = table;
      blocks.push({ type: 'table', head, rows: rows.filter((r) => !r.every((c) => /^:?-+:?$/.test(c))) });
    } else if (LIST.test(line)) {
      const ordered = LIST.exec(line)![1] !== undefined;
      const items: string[] = [];
      for (; i < lines.length; i++) {
        const m = LIST.exec(lines[i]);
        if (m && (m[1] !== undefined) === ordered) items.push(m[2]);
        else if (!m && /^\s{2,}\S/.test(lines[i]) && items.length > 0) items[items.length - 1] += ` ${lines[i].trim()}`;
        else break;
      }
      blocks.push({ type: 'list', ordered, items });
    } else {
      const body: string[] = [];
      const ends = (l: string) => l.trim() === '' || /^(```|#{1,3} |>|\|)/.test(l) || LIST.test(l);
      for (; i < lines.length && (body.length === 0 || !ends(lines[i])); i++) body.push(lines[i].trim());
      blocks.push({ type: 'paragraph', text: body.join(' ') });
    }
  }
  return blocks;
}

/** Split text into plain, **bold**, *italic* and `code` runs. Unmatched marks,
 *  and stars used for multiplying, stay as they are. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /`([^`]+)`|\*\*(.+?)\*\*|(?<![\w*])\*(?![\s*])([^*\n]*[^*\s])\*(?![\w*])/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ text: m[1], code: true });
    else if (m[2] !== undefined) out.push({ text: m[2], bold: true });
    else out.push({ text: m[3], italic: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** Text with the marks removed, for search and screen readers. */
export const plainText = (text: string): string => parseInline(text).map((r) => r.text).join('');
