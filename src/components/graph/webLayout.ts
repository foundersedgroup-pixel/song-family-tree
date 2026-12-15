import type { Core, NodeSingular } from "cytoscape";

export type WebGeometry = {
  /** Model coordinates of the center song. */
  cx: number;
  cy: number;
  /** Ring radii, one per hop from the center. */
  rings: number[];
  /** Spoke angles (radians) for the background web. */
  spokes: number[];
};

const RING_1 = 210;
const RING_STEP = 170;
const MIN_ARC = 128; // px between neighbours on a ring, so labels don't collide
const STAGGER = 64;

/**
 * Radial "spider web" layout. The center song sits in the middle and every
 * relative sits on a ring for its distance (in hops). Each branch gets a wedge
 * of the circle sized by how many songs hang off it, so branches fan out like
 * a mind map. Sources (older songs) take the top half and borrowers the bottom
 * half when a song has both. Returns positions plus the ring geometry the
 * background web is drawn from.
 */
export function computeWebLayout(cy: Core, centerId: string): { positions: Map<string, { x: number; y: number }>; geometry: WebGeometry } {
  const items = cy.nodes(".song, .more");
  const positions = new Map<string, { x: number; y: number }>();
  const geometry: WebGeometry = { cx: 0, cy: 0, rings: [], spokes: [] };
  const root = cy.$id(centerId);
  if (root.empty()) return { positions, geometry };

  // 1) BFS spanning tree over the undirected graph.
  const parent = new Map<string, string | null>([[centerId, null]]);
  const hops = new Map<string, number>([[centerId, 0]]);
  const children = new Map<string, NodeSingular[]>();
  const queue: NodeSingular[] = [root];
  const sortKey = (n: NodeSingular) => [Number(n.data("generation") ?? 0), Number(n.data("year") ?? 9999)];
  while (queue.length) {
    const cur = queue.shift()!;
    const kids = cur
      .neighborhood("node")
      .filter((n) => items.has(n) && !parent.has(n.id()))
      .toArray() as NodeSingular[];
    kids.sort((a, b) => {
      const [ga, ya] = sortKey(a);
      const [gb, yb] = sortKey(b);
      return ga - gb || ya - yb || a.id().localeCompare(b.id());
    });
    for (const k of kids) {
      parent.set(k.id(), cur.id());
      hops.set(k.id(), hops.get(cur.id())! + 1);
      queue.push(k);
    }
    children.set(cur.id(), kids);
  }
  // Disconnected leftovers (shouldn't happen, but never drop a node): hang them off the center.
  items.forEach((n) => {
    if (!parent.has(n.id())) {
      parent.set(n.id(), centerId);
      hops.set(n.id(), 1);
      children.get(centerId)!.push(n);
      children.set(n.id(), []);
    }
  });

  // 2) Leaf weights, so wedges are sized by subtree.
  const weight = new Map<string, number>();
  const w = (id: string): number => {
    if (weight.has(id)) return weight.get(id)!;
    const kids = children.get(id) ?? [];
    const v = kids.length ? kids.reduce((s, k) => s + w(k.id()), 0) : 1;
    weight.set(id, v);
    return v;
  };
  w(centerId);

  // 3) Assign wedges. Screen y grows downward, so angles in (π, 2π) are the top half.
  const angle = new Map<string, number>([[centerId, 0]]);
  const assign = (id: string, a0: number, a1: number) => {
    angle.set(id, (a0 + a1) / 2);
    const kids = children.get(id) ?? [];
    const total = kids.reduce((s, k) => s + w(k.id()), 0) || 1;
    let a = a0;
    for (const k of kids) {
      const span = ((a1 - a0) * w(k.id())) / total;
      assign(k.id(), a, a + span);
      a += span;
    }
  };
  const rootKids = children.get(centerId) ?? [];
  const ups = rootKids.filter((k) => Number(k.data("generation")) < 0);
  const downs = rootKids.filter((k) => Number(k.data("generation")) >= 0);
  const assignGroup = (group: NodeSingular[], a0: number, a1: number) => {
    const total = group.reduce((s, k) => s + w(k.id()), 0) || 1;
    let a = a0;
    for (const k of group) {
      const span = ((a1 - a0) * w(k.id())) / total;
      assign(k.id(), a, a + span);
      a += span;
    }
  };
  // Pad each half a little so the two groups don't touch at the horizon.
  const pad = 0.12;
  if (ups.length && downs.length) {
    assignGroup(ups, Math.PI + pad, 2 * Math.PI - pad); // top, oldest on the left
    assignGroup([...downs].reverse(), pad, Math.PI - pad); // bottom, oldest on the left
  } else if (ups.length || downs.length) {
    const g = ups.length ? ups : downs;
    if (g.length === 1) assignGroup(g, ups.length ? 1.25 * Math.PI : 0.25 * Math.PI, ups.length ? 1.75 * Math.PI : 0.75 * Math.PI);
    else assignGroup(g, -Math.PI / 2, (3 * Math.PI) / 2);
  }

  // 4) Ring radii: grow each ring until neighbours on it are at least MIN_ARC apart.
  const maxHop = Math.max(0, ...hops.values());
  const byRing: string[][] = Array.from({ length: maxHop + 1 }, () => []);
  for (const [id, h] of hops) byRing[h].push(id);
  const rings: number[] = [0];
  const staggered = new Set<string>();
  for (let h = 1; h <= maxHop; h++) {
    const ids = byRing[h].sort((a, b) => angle.get(a)! - angle.get(b)!);
    let minGap = Infinity;
    for (let i = 0; i < ids.length; i++) {
      const a = angle.get(ids[i])!;
      const b = i + 1 < ids.length ? angle.get(ids[i + 1])! : angle.get(ids[0])! + 2 * Math.PI;
      if (ids.length > 1) minGap = Math.min(minGap, b - a);
    }
    const base = h === 1 ? RING_1 : rings[h - 1] + RING_STEP;
    const need = Number.isFinite(minGap) && minGap > 0 ? MIN_ARC / minGap : 0;
    const r = Math.min(Math.max(base, need), base + 520);
    rings.push(r);
    // Still too tight? Push every other node outward a little.
    if (need > r) ids.forEach((id, i) => i % 2 && staggered.add(id));
  }

  for (const [id, h] of hops) {
    if (h === 0) {
      positions.set(id, { x: 0, y: 0 });
      continue;
    }
    const r = rings[h] + (staggered.has(id) ? STAGGER : 0);
    const a = angle.get(id)!;
    positions.set(id, { x: Math.cos(a) * r, y: Math.sin(a) * r });
  }

  // Spokes: one per ring-1 branch plus evenly spaced filler, for a web-like backdrop.
  const spokeSet = rootKids.map((k) => angle.get(k.id())!);
  const n = 18;
  for (let i = 0; i < n; i++) spokeSet.push((i / n) * 2 * Math.PI + 0.09);
  geometry.spokes = spokeSet.map((a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)).sort((a, b) => a - b);
  geometry.rings = rings.slice(1);
  return { positions, geometry };
}
