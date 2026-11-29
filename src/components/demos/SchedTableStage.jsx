// Picture for the distributed scheduler scenes: the instances (or workers) on the left, the shared tables they
// coordinate through on the right (a lock row, a lease, a task table), and arrows from an instance to the row it
// writes. A clock in the bar shows the time of each step.
//
// Frame: { clock, line, result: { text, tone }, nodesTitle,
//          nodes: [{ id, title, lines: [], tone, badge, dim }],
//          tables: [{ id, title, cols: [{ h, w }], rows: [{ id, cells: [], tone }] }],   // w = column width
//          arrows: [{ from: nodeId, to: rowId, tone, label }], note }

import './SchedTableStage.css';

const W = 640;
const HEAD = 10;
const NODE = { x: 24, w: 166, y0: 50, gap: 14, lineH: 16 };
const TAB = { x: 312, w: 312, titleH: 24, headH: 24, rowH: 28, gap: 22, y0: 44 };
const TONE = {
  ok: 'var(--color-ok)',
  bad: 'var(--color-bad)',
  warn: 'var(--color-warn)',
  new: 'var(--color-pen)',
  none: '#8d9bb0',
};

const nodeH = (n) => 30 + NODE.lineH * (n.lines || []).length;
const frameBottom = (f) => {
  const left = (f.nodes || []).reduce((y, n) => y + nodeH(n) + NODE.gap, NODE.y0);
  const right = (f.tables || []).reduce((y, t) => y + TAB.titleH + TAB.headH + Math.max(1, t.rows.length) * TAB.rowH + TAB.gap, TAB.y0);
  return Math.max(left, right);
};

export function SchedTableStage({ frames, index, label }) {
  const f = frames[index];
  const prev = index > 0 ? frames[index - 1] : { nodes: [], tables: [], arrows: [] };

  // node boxes, stacked
  const nb = {};
  let y = NODE.y0;
  (f.nodes || []).forEach((n) => {
    nb[n.id] = { x: NODE.x, y, w: NODE.w, h: nodeH(n) };
    y += nodeH(n) + NODE.gap;
  });
  const leftBottom = y;

  // table rows, stacked
  const rb = {};
  const tb = [];
  let ty = TAB.y0;
  (f.tables || []).forEach((t) => {
    const rows = t.rows.length || 1;
    const h = TAB.titleH + TAB.headH + rows * TAB.rowH;
    tb.push({ t, y: ty, h });
    t.rows.forEach((r, i) => (rb[r.id] = { y: ty + TAB.titleH + TAB.headH + i * TAB.rowH }));
    ty += h + TAB.gap;
  });
  // one height for the whole scene, so the picture does not jump between steps
  const H = Math.max(leftBottom, ty, ...frames.map(frameBottom)) + 14;

  // several arrows into one row arrive at slightly different heights
  const incoming = {};
  (f.arrows || []).forEach((a) => (incoming[a.to] = (incoming[a.to] || 0) + 1));
  const seenIn = {};
  const prevRow = (id) => (prev.tables || []).flatMap((t) => t.rows).find((r) => r.id === id);

  return (
    <div className="g-stage sched-stage">
      <div className="sched-bar">
        {f.clock && <span className="sched-clock">{f.clock}</span>}
        {f.line && <code className="sched-line">{f.line}</code>}
        {f.result && (
          <span className="sched-result" style={{ background: TONE[f.result.tone] || TONE.new }}>{f.result.text}</span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
        <defs>
          {Object.entries(TONE).map(([k, c]) => (
            <marker key={k} id={`sched-arrow-${k}`} viewBox="0 0 10 10" refX="0" refY="5" markerWidth={HEAD} markerHeight={HEAD} markerUnits="userSpaceOnUse" orient="auto">
              <path d="M0 1L10 5L0 9z" fill={c} />
            </marker>
          ))}
        </defs>

        <rect x="12" y="10" width="190" height={H - 20} rx="10" className="sched-panel" />
        <text x="24" y="34" className="sched-panel-title">{f.nodesTitle || 'Instances'}</text>
        <rect x="300" y="10" width="328" height={H - 20} rx="10" className="sched-panel" />
        <text x="312" y="34" className="sched-panel-title">Shared store</text>

        {(f.nodes || []).map((n) => {
          const b = nb[n.id];
          const isNew = !(prev.nodes || []).some((p) => p.id === n.id);
          return (
            <g key={n.id} className={isNew ? 'g-pop' : ''} opacity={n.dim ? 0.4 : 1}>
              <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="8" className={`sched-node tone-${n.tone || 'none'}`} />
              <text x={b.x + 10} y={b.y + 19} className="sched-node-title">{n.title}</text>
              {(n.lines || []).map((l, k) => (
                <text key={k} x={b.x + 10} y={b.y + 37 + k * NODE.lineH} className="sched-node-line">{l}</text>
              ))}
              {n.badge && (
                <g>
                  <rect x={b.x + b.w - n.badge.length * 6.4 - 16} y={b.y - 9} width={n.badge.length * 6.4 + 12} height="17" rx="8.5" fill={TONE[n.tone] || TONE.none} />
                  <text x={b.x + b.w - 10 - (n.badge.length * 6.4) / 2} y={b.y + 3.5} textAnchor="middle" className="sched-badge">{n.badge}</text>
                </g>
              )}
            </g>
          );
        })}

        {tb.map(({ t, y: y0 }) => {
          let cx = TAB.x;
          const colX = t.cols.map((c) => {
            const x = cx;
            cx += c.w;
            return x;
          });
          return (
            <g key={t.id}>
              <text x={TAB.x} y={y0 + 15} className="sched-table-title">{t.title}</text>
              <rect x={TAB.x} y={y0 + TAB.titleH} width={TAB.w} height={TAB.headH} className="sched-head" />
              {t.cols.map((c, i) => (
                <text key={c.h} x={colX[i] + 7} y={y0 + TAB.titleH + 16} className="sched-head-text">{c.h}</text>
              ))}
              {t.rows.length === 0 && (
                <text x={TAB.x + 8} y={y0 + TAB.titleH + TAB.headH + 19} className="sched-empty">(no rows yet)</text>
              )}
              {t.rows.map((r) => {
                const ry = rb[r.id].y;
                const before = prevRow(r.id);
                const changed = !before || before.cells.join('|') !== r.cells.join('|') || before.tone !== r.tone;
                return (
                  <g key={r.id} className={changed ? 'g-pop' : ''}>
                    <rect x={TAB.x} y={ry} width={TAB.w} height={TAB.rowH} className={`sched-row tone-${r.tone || 'none'}`} />
                    {r.cells.map((c, i) => (
                      <text key={i} x={colX[i] + 7} y={ry + 19} className="sched-cell">{c}</text>
                    ))}
                  </g>
                );
              })}
              <rect x={TAB.x} y={y0 + TAB.titleH} width={TAB.w} height={TAB.headH + Math.max(1, t.rows.length) * TAB.rowH} className="sched-frame" />
            </g>
          );
        })}

        {(f.arrows || []).map((a, k) => {
          const n = nb[a.from];
          const r = rb[a.to];
          if (!n || !r) return null;
          const count = incoming[a.to];
          const i = (seenIn[a.to] = (seenIn[a.to] || 0) + 1) - 1;
          const x1 = n.x + n.w + 1;
          const y1 = n.y + n.h / 2;
          const x2 = TAB.x - 1 - HEAD;
          const y2 = r.y + TAB.rowH / 2 + (count > 1 ? (i - (count - 1) / 2) * 8 : 0);
          const d = `M${x1} ${y1} C${x1 + 50} ${y1} ${x2 - 40} ${y2} ${x2} ${y2}`;
          const isNew = !(prev.arrows || []).some((p) => p.from === a.from && p.to === a.to && p.tone === a.tone);
          const lx = (x1 + x2) / 2;
          const ly = (y1 + y2) / 2;
          const tone = a.tone || 'new';
          return (
            <g key={k} className={`g-edge ${isNew ? 'is-new' : ''}`}>
              <path d={d} pathLength="1" className="g-edge-line" stroke={TONE[tone]} strokeWidth="2.25" fill="none" markerEnd={`url(#sched-arrow-${tone})`} />
              {a.label && (
                <g>
                  <rect x={lx - a.label.length * 3.3 - 7} y={ly - 10} width={a.label.length * 6.6 + 14} height="19" rx="9.5" className="sched-pill" stroke={TONE[tone]} />
                  <text x={lx} y={ly + 4} textAnchor="middle" className="sched-pill-text">{a.label}</text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
