// Geometry for MsBoardStage: where each element sits and how arrows run between them.
// Kept free of React so a layout checker can use the same numbers as the picture.

export const MSB_W = 680;
export const MSB_HEAD = 9; // arrowhead length; a line stops this far before the card it points at

// text width estimates (px) used to size boxes and to check that text fits
export const textW = (s, px = 12, mono = false, bold = false) =>
  String(s).length * px * (mono ? 0.61 : bold ? 0.58 : 0.54);

export function cardRect(c) {
  const n = (c.lines || []).length;
  const extra = c.shape === 'db' ? 6 : 0;
  const w = c.w || 150;
  const h = c.h || 32 + n * 16 + extra;
  return { x: c.x, y: c.y, w, h };
}

export function stripRect(s) {
  const cell = s.cell || 44;
  const ch = s.ch || 28;
  const n = Math.max(s.slots || 0, (s.items || []).length);
  return { x: s.x, y: s.y, w: n * cell, h: ch, cell, ch, n };
}

export function tableRect(t) {
  const rh = t.rh || 22;
  const w = t.cols.reduce((a, c) => a + c.w, 0);
  return { x: t.x, y: t.y, w, h: rh * (t.rows.length + 1), rh };
}

export function gridRect(g) {
  const s = g.size || 24;
  const gap = g.gap || 6;
  const n = g.items.length;
  const rows = Math.ceil(n / g.cols);
  return { x: g.x, y: g.y, w: g.cols * (s + gap) - gap, h: rows * (s + gap) - gap, s, gap };
}

export function laneRect(l) {
  const lh = l.laneH || 30;
  return { x: l.x, y: l.y, w: l.w, h: l.lanes.length * lh + 26, lh, labelW: l.labelW || 120 };
}

// every element that arrows can attach to, by id
export function elementRects(f) {
  const r = {};
  (f.cards || []).forEach((c) => (r[c.id] = { ...cardRect(c), kind: 'card', title: false }));
  (f.strips || []).forEach((s) => (r[s.id] = { ...stripRect(s), kind: 'strip', title: !!s.title }));
  (f.tables || []).forEach((t) => (r[t.id] = { ...tableRect(t), kind: 'table', title: !!t.title }));
  (f.grids || []).forEach((g) => (r[g.id] = { ...gridRect(g), kind: 'grid', title: !!g.title }));
  (f.timelines || []).forEach((l) => (r[l.id] = { ...laneRect(l), kind: 'lanes', title: !!l.title }));
  return r;
}

const NORMAL = { r: [1, 0], l: [-1, 0], t: [0, -1], b: [0, 1] };

function anchor(rect, side, frac = 0.5) {
  if (side === 'r') return [rect.x + rect.w, rect.y + rect.h * frac];
  if (side === 'l') return [rect.x, rect.y + rect.h * frac];
  if (side === 't') return [rect.x + rect.w * frac, rect.y];
  return [rect.x + rect.w * frac, rect.y + rect.h];
}

// an arrow is { from, to, fs, ts, ff, tf, k, label, lx, ly, lt }: sides r | l | t | b and fractions along them
export function arrowGeom(a, rects) {
  const A = rects[a.from];
  const B = rects[a.to];
  if (!A || !B) return null;
  const nf = NORMAL[a.fs || 'r'];
  const nt = NORMAL[a.ts || 'l'];
  const s = anchor(A, a.fs || 'r', a.ff);
  const e = anchor(B, a.ts || 'l', a.tf);
  const p0 = [s[0] + nf[0] * 2, s[1] + nf[1] * 2];
  const p3 = [e[0] + nt[0] * (MSB_HEAD + 1), e[1] + nt[1] * (MSB_HEAD + 1)];
  const dist = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]);
  const k = a.k ?? Math.max(18, Math.min(80, dist * 0.4));
  const kt = a.kt ?? k;
  const c1 = [p0[0] + nf[0] * k, p0[1] + nf[1] * k];
  const c2 = [p3[0] + nt[0] * kt, p3[1] + nt[1] * kt];
  const d = `M${p0[0]} ${p0[1]} C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p3[0]} ${p3[1]}`;
  const at = (t) => {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1],
    ];
  };
  const m = at(a.lt ?? 0.5);
  const label = a.label ? { x: m[0] + (a.lx || 0), y: m[1] + (a.ly || 0) } : null;
  return { d, at, label };
}
