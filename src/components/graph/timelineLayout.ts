import type { Core, NodeSingular } from "cytoscape";

export const ROW_H = 132;
export const COL_W = 176;

/**
 * Timeline layout: dagre decides the left-to-right order (fewest crossings),
 * then every song is moved onto a row for its release year, oldest at the top.
 * Ancestors are older than the songs that borrowed from them, so they land
 * above the center and descendants land below it. Year labels go down the left.
 */
export function applyTimelineLayout(cy: Core, centerId: string) {
  cy.nodes(".year-label").remove();
  const items = cy.nodes(".song, .more");
  if (items.empty()) return;

  items
    .union(items.edgesWith(items))
    .layout({ name: "dagre", rankDir: "TB", nodeSep: 24, rankSep: 70, animate: false, fit: false } as never)
    .run();

  // 1) Year for each song; infer missing years from neighbours.
  const key = new Map<string, number>();
  items.filter(".song").forEach((n) => {
    const y = n.data("year");
    if (typeof y === "number") key.set(n.id(), y);
  });
  for (let pass = 0; pass < 4; pass++) {
    items.filter(".song").forEach((n) => {
      if (key.has(n.id())) return;
      const older = n.incomers("node").map((m) => key.get(m.id())).filter((v): v is number => v !== undefined);
      const newer = n.outgoers("node").map((m) => key.get(m.id())).filter((v): v is number => v !== undefined);
      if (older.length) key.set(n.id(), Math.max(...older) + 0.5);
      else if (newer.length) key.set(n.id(), Math.min(...newer) - 0.5);
    });
  }
  const fallback = key.get(centerId) ?? 2000;
  items.filter(".song").forEach((n) => {
    if (!key.has(n.id())) key.set(n.id(), fallback);
  });
  const songKeys = [...key.values()];
  const minK = Math.min(...songKeys);
  const maxK = Math.max(...songKeys);
  items.filter(".more").forEach((n) => {
    key.set(n.id(), n.data("moreDir") === "up" ? minK - 0.5 : maxK + 0.5);
  });

  // 2) Rows by distinct year, so big gaps between years don't waste space.
  const rows = [...new Set(key.values())].sort((a, b) => a - b);
  const rowOf = new Map(rows.map((k, i) => [k, i]));

  const byRow = new Map<number, NodeSingular[]>();
  items.forEach((n) => {
    const r = rowOf.get(key.get(n.id())!)!;
    if (!byRow.has(r)) byRow.set(r, []);
    byRow.get(r)!.push(n);
  });

  // 3) Place rows outward from the center's row. Each song wants to sit under
  //    (or over) the songs it's connected to in rows already placed; dagre's x
  //    is the tie-breaker. Then spread the row so nothing overlaps.
  const centerRow = rowOf.get(key.get(centerId) ?? rows[0]) ?? 0;
  const order = [...byRow.keys()].sort((a, b) => Math.abs(a - centerRow) - Math.abs(b - centerRow) || a - b);
  const placed = new Map<string, number>();
  const placedRow = new Map<string, number>();

  // Would a straight edge from (px, pr) to (x, r) run through a box placed in a row in between?
  const hitsBox = (px: number, pr: number, x: number, r: number) => {
    for (const [id, qx] of placed) {
      const qr = placedRow.get(id)!;
      if (qr <= Math.min(pr, r) || qr >= Math.max(pr, r)) continue;
      const sx = px + ((x - px) * (qr - pr)) / (r - pr);
      if (Math.abs(sx - qx) < COL_W / 2 + 8) return true;
    }
    return false;
  };

  let minX = Infinity;
  for (const r of order) {
    const nodes = byRow.get(r)!;
    const desired = new Map<string, number>();
    for (const n of nodes) {
      const anchors = n
        .neighborhood("node")
        .map((m) => m.id())
        .filter((id) => placed.has(id));
      const xs = anchors.map((id) => placed.get(id)!);
      let want = n.id() === centerId ? 0 : xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : n.position("x");
      // Shift sideways (in half-column steps) until no incoming edge crosses another song's box.
      if (anchors.length) {
        const clear = (x: number) => anchors.every((id) => !hitsBox(placed.get(id)!, placedRow.get(id)!, x, r));
        if (!clear(want)) {
          for (let k = 1; k <= 12; k++) {
            const step = (Math.ceil(k / 2) * (k % 2 ? 1 : -1) * COL_W) / 2;
            if (clear(want + step)) {
              want += step;
              break;
            }
          }
        }
      }
      desired.set(n.id(), want);
    }
    nodes.sort((a, b) => desired.get(a.id())! - desired.get(b.id())! || a.position("x") - b.position("x"));
    const want = nodes.map((n) => desired.get(n.id())!);
    const xs: number[] = [];
    want.forEach((x, i) => xs.push(i === 0 ? x : Math.max(x, xs[i - 1] + COL_W)));
    const shift = want.reduce((s, x) => s + x, 0) / xs.length - xs.reduce((s, x) => s + x, 0) / xs.length;
    nodes.forEach((n, i) => {
      const x = xs[i] + shift;
      placed.set(n.id(), x);
      placedRow.set(n.id(), r);
      minX = Math.min(minX, x);
      n.position({ x, y: r * ROW_H });
    });
  }

  // 4) Year labels down the left edge.
  rows.forEach((k, i) => {
    if (!Number.isInteger(k)) return;
    cy.add({
      group: "nodes",
      data: { id: `year-${k}`, label: String(k) },
      classes: "year-label",
      position: { x: minX - COL_W / 2 - 30, y: i * ROW_H },
      selectable: false,
      grabbable: false,
    });
  });
}
