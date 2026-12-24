// Architecture diagrams written as text, laid out in rows from top to bottom:
//
//   Phone {client}
//   API | Worker
//   Cache {store} | Database {store}
//   ---
//   Phone -> API: HTTPS
//   API -> Database
//
// An arrow joins boxes in the same row (next to each other) or in neighbouring
// rows, so lines never cross a box and the picture fits a phone.

export type NodeKind = 'service' | 'client' | 'store' | 'queue' | 'external';
export type DiagramNode = { name: string; kind: NodeKind; row: number; column: number; columns: number };
export type DiagramEdge = { from: string; to: string; label?: string };
export type Diagram = { nodes: DiagramNode[]; edges: DiagramEdge[]; rows: number };

const KINDS: NodeKind[] = ['service', 'client', 'store', 'queue', 'external'];
const MAX_COLUMNS = 3;

/** Throws with a readable message when the text is not a valid diagram. */
export function parseDiagram(source: string): Diagram {
  const [boxes, arrows = ''] = source.split(/^---$/m);
  const nodes: DiagramNode[] = [];
  const rows = boxes.split('\n').filter((l) => l.trim());
  rows.forEach((line, row) => {
    const cells = line.split('|');
    if (cells.length > MAX_COLUMNS) throw new Error(`row ${row + 1} has more than ${MAX_COLUMNS} boxes`);
    cells.forEach((cell, column) => {
      const m = /^(.+?)(?:\s*\{(\w+)\})?$/.exec(cell.trim());
      if (!m) throw new Error(`empty box in row ${row + 1}`);
      const kind = (m[2] ?? 'service') as NodeKind;
      if (!KINDS.includes(kind)) throw new Error(`unknown kind {${m[2]}}`);
      if (nodes.some((n) => n.name === m[1])) throw new Error(`two boxes are called "${m[1]}"`);
      nodes.push({ name: m[1], kind, row, column, columns: cells.length });
    });
  });
  const edges = arrows
    .split('\n')
    .filter((l) => l.trim())
    .map((line) => {
      const m = /^(.+?)\s*->\s*(.+?)(?::\s*(.+))?$/.exec(line.trim());
      if (!m) throw new Error(`bad arrow "${line.trim()}"`);
      const [from, to] = [m[1], m[2]].map((name) => {
        const node = nodes.find((n) => n.name === name);
        if (!node) throw new Error(`no box called "${name}"`);
        return node;
      });
      const apart = Math.abs(from.row - to.row);
      if (apart > 1 || (apart === 0 && Math.abs(from.column - to.column) !== 1)) throw new Error(`"${from.name}" and "${to.name}" are not next to each other`);
      return { from: from.name, to: to.name, ...(m[3] ? { label: m[3] } : {}) };
    });
  if (nodes.length === 0) throw new Error('no boxes');
  return { nodes, edges, rows: rows.length };
}

export const BOX_HEIGHT = 52;
export const ROW_GAP = 46;
const COLUMN_GAP = 20;
/** Room for an arrow between boxes in the same row. */
const MAX_BOX = 190;

export type Box = { name: string; kind: NodeKind; x: number; y: number; width: number; height: number };
export type Line = { x1: number; y1: number; x2: number; y2: number; label?: string };

export function layoutDiagram(d: Diagram, width: number): { boxes: Box[]; lines: Line[]; height: number } {
  const boxes = d.nodes.map((n) => {
    const slot = (width - COLUMN_GAP * (n.columns - 1)) / n.columns;
    const w = Math.min(MAX_BOX, slot);
    return { name: n.name, kind: n.kind, width: w, height: BOX_HEIGHT, x: n.column * (slot + COLUMN_GAP) + (slot - w) / 2, y: n.row * (BOX_HEIGHT + ROW_GAP) };
  });
  const lines = d.edges.map((e) => {
    const a = boxes.find((b) => b.name === e.from)!;
    const b = boxes.find((x) => x.name === e.to)!;
    const middle = (x: Box) => x.x + x.width / 2;
    if (a.y === b.y) {
      const right = b.x > a.x;
      return { x1: right ? a.x + a.width : a.x, y1: a.y + a.height / 2, x2: right ? b.x : b.x + b.width, y2: b.y + b.height / 2, label: e.label };
    }
    const down = b.y > a.y;
    return { x1: middle(a), y1: down ? a.y + a.height : a.y, x2: middle(b), y2: down ? b.y : b.y + b.height, label: e.label };
  });
  return { boxes, lines, height: d.rows * BOX_HEIGHT + (d.rows - 1) * ROW_GAP };
}

/** The same information in words, for screen readers. */
export function describeDiagram(d: Diagram): string {
  const links = d.edges.map((e) => `${e.from} to ${e.to}${e.label ? `: ${e.label}` : ''}`);
  return `Diagram of ${d.nodes.map((n) => n.name).join(', ')}.${links.length ? ` Connections: ${links.join('; ')}.` : ''}`;
}
