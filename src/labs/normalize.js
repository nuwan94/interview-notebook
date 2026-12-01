// Lab authoring helpers shared by the app and `pnpm check:labs`.
//
// A node can be placed in two ways:
//   at: [gx, gy]      a tile of the isometric grid (full control)
//   col, row          screen cells: col runs left to right, row runs top to bottom (half steps allowed).
//                     This is the easy way: three rows and five columns fit a scene.
// Screen x = (gx - gy) * 64 and screen y = (gx + gy) * 32, so one column is 204.8 px and one row is 128 px.
const COL = 3.2;   // gx - gy per column
const ROW = 4;     // gx + gy per row

export function placeOf(n) {
  if (Array.isArray(n.at)) return n.at;
  const x = (n.col ?? 0) * COL;
  const y = (n.row ?? 0) * ROW;
  return [(x + y) / 2, (y - x) / 2];
}

/** Gives every node an `at` and every step flow `path` its default tone, so the player only deals with one shape. */
export function normalizeLab(lab) {
  const nodes = Object.fromEntries(Object.entries(lab.nodes ?? {}).map(([id, n]) => [id, { ...n, at: placeOf(n) }]));
  return { ...lab, nodes: lab.layout === 'fixed' ? nodes : compactNodes(nodes) };
}

// ---- compaction ----
// Many labs are drawn as one long row, which the stage shrinks to fit: small blocks and a lot of empty space. A layout wider than
// MAX_ASPECT is squeezed sideways and the blocks that would then touch step up or down (a zigzag), so the scene gets taller and
// the blocks bigger. Left-to-right order is kept. A lab can opt out with `layout: 'fixed'`.
const MAX_ASPECT = 2.4;
const TARGET_ASPECT = 2.0;
const PAD_X = 224;
const PAD_Y = 190;
const NEAR_X = 168;   // blocks closer than this sideways must not also be close vertically
const NEAR_Y = 138;

const toScreen = (g) => [(g[0] - g[1]) * 64, (g[0] + g[1]) * 32];
const toGrid = (x, y) => [(x / 64 + y / 32) / 2, (y / 32 - x / 64) / 2];

export function compactNodes(nodes) {
  const ids = Object.keys(nodes);
  if (ids.length < 3) return nodes;
  const P = ids.map((id) => {
    const [x, y] = toScreen(nodes[id].at);
    return { id, x, y };
  });
  const span = (key) => Math.max(...P.map((p) => p[key])) - Math.min(...P.map((p) => p[key]));
  const w = span('x') + PAD_X;
  const h = span('y') + PAD_Y;
  if (w / h <= MAX_ASPECT) return nodes;

  // squeeze sideways towards the aspect we want
  const f = Math.min(1, Math.max(0.5, (TARGET_ASPECT * h - PAD_X) / (w - PAD_X)));
  const cx = (Math.max(...P.map((p) => p.x)) + Math.min(...P.map((p) => p.x))) / 2;
  for (const p of P) p.x = cx + (p.x - cx) * f;

  // blocks that now sit close together step up or down so their bodies and labels stay apart
  const order = [...P].sort((a, b) => a.x - b.x || a.y - b.y);
  const placed = [];
  for (const p of order) {
    for (let pass = 0; pass < 4; pass++) {
      const hit = placed.find((q) => Math.abs(p.x - q.x) < NEAR_X && Math.abs(p.y - q.y) < NEAR_Y);
      if (!hit) break;
      const dir = p.y > hit.y || (p.y === hit.y && placed.length % 2 === 0) ? 1 : -1;
      p.y = hit.y + dir * NEAR_Y;
    }
    placed.push(p);
  }
  const out = {};
  for (const p of P) out[p.id] = { ...nodes[p.id], at: toGrid(p.x, p.y) };
  return out;
}

// ---- per-step contraction ----
// The authored layout holds every block of the lab, so early steps (few blocks) would be spread across the whole scene with long
// empty lines. For one step, the gaps between the blocks that are on stage are cut down to MAX_GAP_X / MAX_GAP_Y: blocks stay in
// the same order and alignment, and the space opens up only where a later step puts a block in between.
const MAX_GAP_X = 270;
const MAX_GAP_Y = 190;
const ALIGN = 30;   // coordinates this close count as one column or row

/** @param {Array<{ id: string, at: number[] }>} list  @returns {Map<string, number[]>} id -> grid position */
export function contractNodes(list) {
  const pts = list.map((p) => {
    const [x, y] = toScreen(p.at);
    return { id: p.id, x, y };
  });
  for (const [key, max] of [['x', MAX_GAP_X], ['y', MAX_GAP_Y]]) {
    const sorted = [...pts].sort((a, b) => a[key] - b[key]);
    const groups = [];
    for (const p of sorted) {
      const g = groups[groups.length - 1];
      if (g && p[key] - g.last < ALIGN) {
        g.pts.push(p);
        g.last = p[key];
      } else groups.push({ pts: [p], last: p[key], first: p[key] });
    }
    let prevOld = null;
    let prevNew = null;
    for (const g of groups) {
      const old = g.first;
      const next = prevOld === null ? old : prevNew + Math.min(old - prevOld, max);
      for (const p of g.pts) p[key] += next - old;
      prevOld = old;
      prevNew = next;
    }
  }
  return new Map(pts.map((p) => [p.id, toGrid(p.x, p.y)]));
}
