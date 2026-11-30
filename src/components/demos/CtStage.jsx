// Pictures for the container lessons (Docker, Docker Compose, Dev Containers, Kubernetes).
// One stage, four views; each frame picks its view with `view`, so one scene can mix them.
//
// Every frame: { view, line, result: { text, tone }, note, focus: ['id', ...] }   (focus: the rest is dimmed)
//
// view 'layers': stacks of layers, drawn side by side (an image, a container, a build stage, a file list).
//   stacks: [{ id, title, sub, size, tone, off, order: 'up' | 'down',
//              layers: [{ id, text, tag, tone, rw, off }] }]          // order 'up' (default): layers[0] at the bottom
//   links:  [{ from: 'stack' | 'stack/layer', to, label, tone, dashed }]  // between neighbouring stacks
//
// view 'grid': cards placed on a grid, inside nested regions (a host, a network, a cluster, a node).
//   cols, gap, vgap, regions: [{ id, title, c, r, cw, rh, d, solid }]  // d = nesting depth, 0 is the outermost
//   cards: [{ id, c, r, cw, title, sub: [lines], tone, badge, off, kind: 'file' | 'vol' | 'user' | 'box' }]
//   links: [{ from, to, label, tone, dashed, dir: 'h' | 'v', sy, ty, sx, tx, lx, ly }]
//
// view 'timeline': lanes over a time axis.
//   axis: { to, unit, ticks: [..] }, now,
//   lanes: [{ id, title, sub, segs: [{ from, to, text, tone }], marks: [{ at, text, tone, anchor }] }]
//
// view 'bars': amounts against a limit (node capacity, container memory).
//   bars: [{ id, title, sub, total, unit, segs: [{ value, text, tone }], limit: { at, text, tone } }]
//
// tone: ok | bad | warn | new | none | off

import './CtStage.css';

const W = 680;
const PAD = 12;
const HEAD = 9; // arrowhead length, fixed in user space
const TONE = {
  ok: 'var(--color-ok)',
  bad: 'var(--color-bad)',
  warn: 'var(--color-warn)',
  new: 'var(--color-pen)',
  none: '#8d9bb0',
  off: '#a3adbb',
};
const SOFT = {
  ok: 'var(--color-ok-soft)',
  bad: 'var(--color-bad-soft)',
  warn: 'var(--color-warn-soft)',
  new: 'var(--color-pen-soft)',
  none: '#ffffff',
  off: '#f5f6f8',
};
const MONO = 0.6; // width of one monospace character, as a share of the font size

const fit = (text, width, base = 12.5, char = MONO) => {
  const len = String(text || '').length || 1;
  return Math.max(11, Math.min(base, width / (len * char)));
};
const asLines = (sub) => (sub == null ? [] : Array.isArray(sub) ? sub : [sub]);

/* ---------- shared drawing ---------- */

function ArrowDefs() {
  return (
    <defs>
      {Object.entries(TONE).map(([k, c]) => (
        <marker key={k} id={`ct-arrow-${k}`} viewBox="0 0 10 10" refX="0" refY="5" markerWidth={HEAD} markerHeight={HEAD} markerUnits="userSpaceOnUse" orient="auto">
          <path d="M0 1L10 5L0 9z" fill={c} />
        </marker>
      ))}
    </defs>
  );
}

/** A path from rect A to rect B. Horizontal when the rects do not overlap in x (unless dir 'v'), else vertical.
 *  The path stops one head-length before B, so the arrowhead tip touches B's edge. */
function route(A, B, l) {
  const apartX = A.x + A.w <= B.x || B.x + B.w <= A.x;
  if (apartX && l.dir !== 'v') {
    const right = B.x >= A.x + A.w;
    const x1 = right ? A.x + A.w : A.x;
    const y1 = A.y + A.h / 2 + (l.sy || 0);
    const xe = right ? B.x : B.x + B.w;
    const x2 = xe - (right ? 1 : -1) * (HEAD + 1);
    const y2 = B.y + B.h / 2 + (l.ty || 0);
    const k = Math.max(14, Math.abs(x2 - x1) / 2);
    const s = right ? 1 : -1;
    const d = Math.abs(y1 - y2) < 1 ? `M${x1} ${y1}L${x2} ${y2}` : `M${x1} ${y1}C${x1 + s * k} ${y1} ${x2 - s * k} ${y2} ${x2} ${y2}`;
    return { d, mx: (x1 + xe) / 2, my: (y1 + y2) / 2, horiz: true };
  }
  const down = B.y >= A.y + A.h - 1;
  const x1 = A.x + A.w / 2 + (l.sx || 0);
  const y1 = down ? A.y + A.h : A.y;
  const x2 = B.x + B.w / 2 + (l.tx || 0);
  const ye = down ? B.y : B.y + B.h;
  const y2 = ye - (down ? 1 : -1) * (HEAD + 1);
  const k = Math.max(12, Math.abs(y2 - y1) / 2);
  const s = down ? 1 : -1;
  const d = Math.abs(x1 - x2) < 1 ? `M${x1} ${y1}L${x2} ${y2}` : `M${x1} ${y1}C${x1} ${y1 + s * k} ${x2} ${y2 - s * k} ${x2} ${y2}`;
  return { d, mx: (x1 + x2) / 2, my: (y1 + ye) / 2, horiz: false };
}

function Links({ links = [], rectOf, prevLinks = [], dimmed }) {
  return links.map((l) => {
    const A = rectOf(l.from);
    const B = rectOf(l.to);
    if (!A || !B) return null;
    const r = route(A, B, l);
    const tone = l.tone || 'ok';
    const key = `${l.from}>${l.to}`;
    const isNew = !prevLinks.some((p) => `${p.from}>${p.to}` === key);
    const lx = r.mx + (l.lx || 0);
    const ly = r.my + (l.ly || 0) + (r.horiz ? -6 : 4);
    return (
      <g key={key} className={`g-edge ${isNew ? 'is-new' : ''} ${dimmed(l) ? 'ct-dim' : ''}`}>
        <path d={r.d} pathLength="1" className="g-edge-line" stroke={TONE[tone]} strokeWidth="2" fill="none" strokeDasharray={l.dashed ? '5 4' : undefined} markerEnd={`url(#ct-arrow-${tone})`} />
        {l.label && (
          <text x={lx} y={ly} textAnchor={r.horiz ? 'middle' : 'start'} dx={r.horiz ? 0 : 6} className="ct-link-label g-edge-label" fill={TONE[tone]}>
            {l.label}
          </text>
        )}
      </g>
    );
  });
}

function Badge({ x, y, text, tone }) {
  const w = text.length * 6.4 + 14;
  return (
    <g>
      <rect x={x - w} y={y - 9} width={w} height="18" rx="9" fill={TONE[tone] || TONE.new} />
      <text x={x - w / 2} y={y + 4} textAnchor="middle" className="ct-badge-text">{text}</text>
    </g>
  );
}

function Glyph({ kind, x, y }) {
  // small pictures, 16 x 16, top-left at (x, y)
  if (kind === 'file')
    return <path className="ct-glyph" d={`M${x + 2} ${y}h8l4 4v12h-12z M${x + 10} ${y}v4h4`} />;
  if (kind === 'vol')
    return (
      <g className="ct-glyph">
        <ellipse cx={x + 8} cy={y + 3} rx="6" ry="2.5" />
        <path d={`M${x + 2} ${y + 3}v10a6 2.5 0 0 0 12 0v-10`} />
      </g>
    );
  if (kind === 'user')
    return (
      <g className="ct-glyph">
        <circle cx={x + 8} cy={y + 4.5} r="3.5" />
        <path d={`M${x + 1.5} ${y + 16}c0-5 13-5 13 0`} />
      </g>
    );
  if (kind === 'box')
    return <path className="ct-glyph" d={`M${x + 8} ${y}l7 3.5v9l-7 3.5l-7-3.5v-9z M${x + 1} ${y + 3.5}l7 3.5l7-3.5 M${x + 8} ${y + 7}v9`} />;
  return null;
}

/* ---------- view: grid ---------- */

function gridGeom(f) {
  const regions = f.regions || [];
  const cards = f.cards || [];
  const cols = f.cols || Math.max(1, ...cards.map((c) => c.c + (c.cw || 1)), ...regions.map((r) => r.c + (r.cw || 1)));
  const rows = Math.max(1, ...cards.map((c) => c.r + 1), ...regions.map((r) => r.r + (r.rh || 1)));
  const D = regions.length ? Math.max(...regions.map((r) => (r.d || 0) + 1)) : 0;
  const colW = (W - 2 * PAD) / cols;
  const mx = Math.max((f.gap ?? 44) / 2, 9 + 9 * D);
  const lines = Math.max(0, ...cards.map((c) => asLines(c.sub).length));
  const cardH = 28 + 15 * lines;
  const top = 3 + 18 * D + 6;
  const bottom = 3 + 6 * D + 6;
  const vgap = f.vgap ?? 18;
  const rowH = top + cardH + bottom + vgap;
  const H = PAD + rows * rowH - vgap + PAD;
  const colX = (c) => PAD + c * colW;
  const rowY = (r) => PAD + r * rowH;
  const cardRect = (c) => ({ x: colX(c.c) + mx, y: rowY(c.r) + top, w: (c.cw || 1) * colW - 2 * mx, h: cardH });
  const regionRect = (g) => {
    const d = g.d || 0;
    const x = colX(g.c) + 3 + 9 * d;
    const y = rowY(g.r) + 3 + 18 * d;
    return { x, y, w: (g.cw || 1) * colW - 2 * (3 + 9 * d), h: (g.rh || 1) * rowH - vgap - 3 - 18 * d - 3 - 6 * d };
  };
  return { H, cardRect, regionRect };
}

function GridView({ f, prev, H }) {
  const g = gridGeom(f);
  const focus = new Set(f.focus || []);
  const has = focus.size > 0;
  const seen = (id) => prev && (prev.cards || []).some((c) => c.id === id);
  const rectOf = (id) => {
    const c = (f.cards || []).find((x) => x.id === id);
    if (c) return g.cardRect(c);
    const r = (f.regions || []).find((x) => x.id === id);
    return r ? g.regionRect(r) : null;
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ct-svg" preserveAspectRatio="xMidYMin meet">
      <ArrowDefs />
      {(f.regions || []).map((r) => {
        const b = g.regionRect(r);
        return (
          <g key={r.id}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="9" className={`ct-region ${r.solid ? 'is-solid' : ''}`} stroke={r.tone ? TONE[r.tone] : undefined} />
            <text x={b.x + 10} y={b.y + 14} className="ct-region-title" fontSize={fit(r.title, b.w - 20, 12, 0.56)}>{r.title}</text>
          </g>
        );
      })}
      {(f.cards || []).map((c) => {
        const b = g.cardRect(c);
        const tone = c.off ? 'off' : c.tone || 'none';
        const gx = c.kind ? 24 : 0;
        const ts = fit(c.title, b.w - 20 - gx, 13);
        const dim = has && !focus.has(c.id);
        return (
          <g key={c.id} className={`${seen(c.id) ? '' : 'g-pop'} ${dim ? 'ct-dim' : ''}`}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="7" fill={SOFT[tone]} stroke={TONE[tone]} className={`ct-card ${focus.has(c.id) ? 'is-focus' : ''} ${c.off ? 'is-off' : ''}`} />
            {c.kind && <Glyph kind={c.kind} x={b.x + 9} y={b.y + 6} />}
            <text x={b.x + 10 + gx} y={b.y + 19} fontSize={ts} className={`ct-title ${c.off ? 'is-off' : ''}`}>{c.title}</text>
            {c.off && <line x1={b.x + 10 + gx} x2={b.x + 10 + gx + Math.min(b.w - 20 - gx, c.title.length * ts * MONO)} y1={b.y + 15} y2={b.y + 15} className="ct-strike" />}
            {asLines(c.sub).map((s, k) => (
              <text key={k} x={b.x + 10} y={b.y + 19 + 15 * (k + 1)} fontSize={fit(s, b.w - 20, 11.5)} className="ct-sub">{s}</text>
            ))}
            {c.badge && <Badge x={b.x + b.w - 6} y={b.y} text={c.badge} tone={c.off ? 'off' : c.tone === 'none' ? 'new' : c.tone || 'new'} />}
          </g>
        );
      })}
      <Links links={f.links} rectOf={rectOf} prevLinks={prev?.links} dimmed={(l) => has && !focus.has(l.from) && !focus.has(l.to)} />
    </svg>
  );
}

/* ---------- view: layers ---------- */

const LH = 30;
const LSTEP = 36;

function layerGeom(f) {
  const n = f.stacks.length;
  const gap = f.gap ?? 84;
  let colW = (W - 2 * PAD - gap * (n - 1)) / n;
  if (n === 1) colW = Math.min(colW, 460);
  const x0 = n === 1 ? (W - colW) / 2 : PAD;
  const head = (s) => (s.sub ? 50 : 34);
  const panelH = (s) => head(s) + s.layers.length * LSTEP + (s.size ? 24 : 6);
  const H = PAD + Math.max(...f.stacks.map(panelH)) + PAD;
  const stackRect = (i) => ({ x: x0 + i * (colW + gap), y: PAD, w: colW, h: panelH(f.stacks[i]) });
  const layerRect = (i, j) => {
    const s = f.stacks[i];
    const pos = s.order === 'down' ? j : s.layers.length - 1 - j;
    const r = stackRect(i);
    return { x: r.x + 10, y: r.y + head(s) + pos * LSTEP, w: r.w - 20, h: LH };
  };
  return { H, stackRect, layerRect };
}

function LayerView({ f, prev, H }) {
  const g = layerGeom(f);
  const focus = new Set(f.focus || []);
  const has = focus.size > 0;
  const prevIds = new Set(prev ? prev.stacks.flatMap((s) => [s.id, ...s.layers.map((l) => `${s.id}/${l.id}`)]) : []);
  const rectOf = (ref) => {
    const [sid, lid] = ref.split('/');
    const i = f.stacks.findIndex((s) => s.id === sid);
    if (i < 0) return null;
    if (!lid) return g.stackRect(i);
    const j = f.stacks[i].layers.findIndex((l) => l.id === lid);
    return j < 0 ? null : g.layerRect(i, j);
  };
  const inFocus = (ref) => focus.has(ref) || focus.has(ref.split('/')[0]);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ct-svg" preserveAspectRatio="xMidYMin meet">
      <ArrowDefs />
      {f.stacks.map((s, i) => {
        const r = g.stackRect(i);
        return (
          <g key={s.id} className={prevIds.has(s.id) ? '' : 'g-pop'}>
            <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="10" className={`ct-panel ${s.off ? 'is-off' : ''}`} stroke={s.tone ? TONE[s.tone] : undefined} strokeWidth={s.tone ? 2 : undefined} />
            <text x={r.x + 12} y={r.y + 22} className="ct-panel-title" fontSize={fit(s.title, r.w - 24, 15, 0.5)}>{s.title}</text>
            {s.off && <line x1={r.x + 12} x2={r.x + 12 + Math.min(r.w - 24, s.title.length * 7.5)} y1={r.y + 17} y2={r.y + 17} className="ct-strike" />}
            {s.sub && <text x={r.x + 12} y={r.y + 40} className="ct-sub" fontSize={fit(s.sub, r.w - 24, 11.5)}>{s.sub}</text>}
            {s.layers.map((l, j) => {
              const b = g.layerRect(i, j);
              const tone = l.off ? 'off' : l.tone || 'none';
              const tagW = l.tag ? l.tag.length * 6.4 + 14 : 0;
              const ts = fit(l.text, b.w - 20 - (tagW ? tagW + 6 : 0), 12.5);
              const ref = `${s.id}/${l.id}`;
              const dim = has && !inFocus(ref);
              return (
                <g key={l.id} className={`${prevIds.has(ref) ? '' : 'g-pop'} ${dim ? 'ct-dim' : ''}`}>
                  <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="5" fill={SOFT[tone]} stroke={TONE[tone]} strokeDasharray={l.rw || l.off ? '5 4' : undefined} className={`ct-card ${focus.has(ref) ? 'is-focus' : ''}`} />
                  <text x={b.x + 10} y={b.y + 19.5} fontSize={ts} className={`ct-title ${l.off ? 'is-off' : ''}`}>{l.text}</text>
                  {l.off && <line x1={b.x + 10} x2={b.x + 10 + Math.min(b.w - 20, l.text.length * ts * MONO)} y1={b.y + 15} y2={b.y + 15} className="ct-strike" />}
                  {l.tag && (
                    <g>
                      <rect x={b.x + b.w - 6 - tagW} y={b.y + 6} width={tagW} height="18" rx="9" fill={TONE[tone === 'none' ? 'new' : tone]} />
                      <text x={b.x + b.w - 6 - tagW / 2} y={b.y + 19} textAnchor="middle" className="ct-badge-text">{l.tag}</text>
                    </g>
                  )}
                </g>
              );
            })}
            {s.size && (
              <text x={r.x + r.w - 12} y={r.y + r.h - 8} textAnchor="end" className="ct-sub" fontSize="12" fontWeight="700">{s.size}</text>
            )}
          </g>
        );
      })}
      <Links links={f.links} rectOf={rectOf} prevLinks={prev?.links} dimmed={(l) => has && !inFocus(l.from) && !inFocus(l.to)} />
    </svg>
  );
}

/* ---------- view: timeline ---------- */

const TX0 = 176;
const TX1 = W - 26;
const laneH = (l) => ((l.marks || []).length ? 64 : 48);

function timelineHeight(f) {
  return PAD + f.lanes.reduce((h, l) => h + laneH(l), 0) + 34;
}

function TimelineView({ f, prev, H }) {
  const sx = (t) => TX0 + (t / f.axis.to) * (TX1 - TX0);
  const focus = new Set(f.focus || []);
  const has = focus.size > 0;
  const prevLanes = new Map((prev?.lanes || []).map((l) => [l.id, l]));
  let y = PAD;
  const lanes = f.lanes.map((l) => {
    const top = y;
    y += laneH(l);
    return { l, top };
  });
  const axisY = y + 6;
  const ticks = f.axis.ticks || [0, f.axis.to];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ct-svg" preserveAspectRatio="xMidYMin meet">
      {lanes.map(({ l, top }) => {
        const dim = has && !focus.has(l.id);
        const before = prevLanes.get(l.id);
        return (
          <g key={l.id} className={dim ? 'ct-dim' : ''}>
            <text x={PAD + 2} y={top + 24} className="ct-lane-title" fontSize={fit(l.title, TX0 - PAD - 12, 12.5, 0.55)}>{l.title}</text>
            {l.sub && <text x={PAD + 2} y={top + 39} className="ct-lane-sub" fontSize={fit(l.sub, TX0 - PAD - 12, 11, 0.5)}>{l.sub}</text>}
            <rect x={TX0} y={top + 8} width={TX1 - TX0} height="26" rx="5" className="ct-track" />
            {(l.segs || []).map((s, k) => {
              const x1 = sx(s.from);
              const x2 = sx(s.to);
              const tone = s.tone || 'ok';
              const isNew = !before || !(before.segs || []).some((p) => p.from === s.from && p.to === s.to && p.text === s.text);
              const w = x2 - x1;
              const ts = fit(s.text, w - 10, 12, 0.56);
              const fits = s.text && s.text.length * ts * 0.56 <= w - 8;
              return (
                <g key={k} className={isNew ? 'g-pop' : ''}>
                  <rect x={x1} y={top + 8} width={w} height="26" rx="5" fill={SOFT[tone]} stroke={TONE[tone]} strokeWidth="1.75" strokeDasharray={tone === 'off' ? '5 4' : undefined} />
                  {fits && <text x={x1 + w / 2} y={top + 25.5} textAnchor="middle" fontSize={ts} className="ct-lane-title">{s.text}</text>}
                </g>
              );
            })}
            {(l.marks || []).map((m, k) => {
              const x = sx(m.at);
              const tone = m.tone || 'new';
              const isNew = !before || !(before.marks || []).some((p) => p.at === m.at && p.text === m.text);
              const anchor = m.anchor || (x < TX0 + 40 ? 'start' : x > TX1 - 40 ? 'end' : 'middle');
              return (
                <g key={k} className={isNew ? 'g-pop' : ''}>
                  <line x1={x} x2={x} y1={top + 3} y2={top + 39} stroke={TONE[tone]} strokeWidth="2.5" />
                  <path d={`M${x - 5} ${top + 3}h10l-5 6z`} fill={TONE[tone]} />
                  <text x={x} y={top + 54} textAnchor={anchor} className="ct-mark-label" fill={TONE[tone]}>{m.text}</text>
                </g>
              );
            })}
          </g>
        );
      })}
      {f.now != null && <line x1={sx(f.now)} x2={sx(f.now)} y1={PAD} y2={axisY} className="ct-now" />}
      <line x1={TX0} x2={TX1} y1={axisY} y2={axisY} className="ct-axis" />
      {ticks.map((t) => (
        <g key={t}>
          <line x1={sx(t)} x2={sx(t)} y1={axisY} y2={axisY + 5} className="ct-axis" />
          <text x={sx(t)} y={axisY + 18} textAnchor="middle" className="ct-tick">{`${t}${f.axis.unit || ''}`}</text>
        </g>
      ))}
    </svg>
  );
}

/* ---------- view: bars ---------- */

const BAR_H = 76;
const barsHeight = (f) => PAD + f.bars.length * BAR_H + PAD - 8;

function BarsView({ f, prev, H }) {
  const focus = new Set(f.focus || []);
  const has = focus.size > 0;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ct-svg" preserveAspectRatio="xMidYMin meet">
      {f.bars.map((b, i) => {
        const top = PAD + i * BAR_H;
        const sum = b.segs.reduce((a, s) => a + s.value, 0);
        const max = Math.max(b.total, sum, b.limit ? b.limit.at : 0);
        const sx = (v) => TX0 + (v / max) * (TX1 - TX0);
        const before = prev?.bars?.find((p) => p.id === b.id);
        let acc = 0;
        const dim = has && !focus.has(b.id);
        return (
          <g key={b.id} className={dim ? 'ct-dim' : ''}>
            <text x={PAD + 2} y={top + 38} className="ct-lane-title" fontSize={fit(b.title, TX0 - PAD - 12, 12.5, 0.55)}>{b.title}</text>
            {b.sub && <text x={PAD + 2} y={top + 53} className="ct-lane-sub" fontSize={fit(b.sub, TX0 - PAD - 12, 11, 0.5)}>{b.sub}</text>}
            <rect x={TX0} y={top + 22} width={sx(b.total) - TX0} height="30" rx="5" className="ct-track" />
            {b.segs.map((s, k) => {
              const x1 = sx(acc);
              acc += s.value;
              const x2 = sx(acc);
              const tone = s.tone || 'ok';
              const w = x2 - x1;
              const ts = fit(s.text, w - 8, 12, 0.56);
              const fits = s.text && s.text.length * ts * 0.56 <= w - 6;
              const isNew = !before || !before.segs.some((p) => p.text === s.text && p.value === s.value);
              return (
                <g key={k} className={isNew ? 'g-pop' : ''}>
                  <rect x={x1} y={top + 22} width={w} height="30" rx="4" fill={SOFT[tone]} stroke={TONE[tone]} strokeWidth="1.75" />
                  {fits && <text x={x1 + w / 2} y={top + 41.5} textAnchor="middle" fontSize={ts} className="ct-lane-title">{s.text}</text>}
                </g>
              );
            })}
            <text x={TX0} y={top + 67} className="ct-tick">0</text>
            <text x={sx(b.total)} y={top + 67} textAnchor="end" className="ct-tick">{`${b.total} ${b.unit || ''}`}</text>
            {b.limit && (
              <g>
                <line x1={sx(b.limit.at)} x2={sx(b.limit.at)} y1={top + 14} y2={top + 58} stroke={TONE[b.limit.tone || 'bad']} strokeWidth="2.5" strokeDasharray="5 3" />
                <text x={sx(b.limit.at)} y={top + 10} textAnchor={sx(b.limit.at) > TX1 - 60 ? 'end' : 'middle'} className="ct-mark-label" fill={TONE[b.limit.tone || 'bad']}>{b.limit.text}</text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- the stage ---------- */

const VIEWS = {
  grid: { C: GridView, h: (f) => gridGeom(f).H },
  layers: { C: LayerView, h: (f) => layerGeom(f).H },
  timeline: { C: TimelineView, h: timelineHeight },
  bars: { C: BarsView, h: barsHeight },
};

export function CtStage({ frames, index, label }) {
  const f = frames[index];
  const before = index > 0 ? frames[index - 1] : null;
  const prev = before && before.view === f.view ? before : null;
  const H = Math.max(...frames.map((fr) => VIEWS[fr.view].h(fr)));
  const V = VIEWS[f.view].C;
  return (
    <div className="g-stage ct-stage" role="img" aria-label={label}>
      <div className="ct-bar">
        {f.line && <code className="ct-line">{f.line}</code>}
        {f.result && (
          <span className="ct-result" style={{ background: TONE[f.result.tone] || TONE.new }}>
            {f.result.text}
          </span>
        )}
      </div>
      <V key={f.view} f={f} prev={prev} H={H} />
    </div>
  );
}
