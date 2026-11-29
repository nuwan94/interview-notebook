// A hand-placed picture for the microservice lessons (resilience, messaging, state, saga).
// Each frame places real things: service cards (or database cylinders), queues and logs drawn as strips of
// message cells, small tables with their rows, thread pools drawn as slot grids, and timelines of calls.
// Arrows join elements side to side; positions are chosen by hand so arrows never cross other cards.
//
// Frame: { line, result: { text, tone }, h, focus: [ids], panels: [{ x, y, w, h, title }],
//          cards: [{ id, x, y, w, title, lines, tone, badge, shape: 'db' }],
//          strips: [{ id, x, y, title, items: [{ t, tone }], slots, cell, sub }],
//          tables: [{ id, x, y, title, cols: [{ t, w }], rows: [{ cells, tone, strike }] }],
//          grids: [{ id, x, y, title, cols, items: [{ t, tone }] }],
//          timelines: [{ id, x, y, w, t0, t1, ticks, unit, lanes: [{ label, bars: [{ a, b, t, tone }] }], marks }],
//          arrows: [{ from, to, fs, ts, ff, tf, label, tone, dash, lx, ly }], texts: [{ x, y, t, cls, tone, anchor }],
//          note }
import './MsBoardStage.css';
import { MSB_W, MSB_HEAD, cardRect, stripRect, tableRect, gridRect, laneRect, elementRects, arrowGeom } from './msBoardGeom.js';

const TONE = {
  ok: 'var(--color-ok)',
  bad: 'var(--color-bad)',
  warn: 'var(--color-warn)',
  new: 'var(--color-pen)',
  none: '#6b7788',
};

const ids = (f) =>
  new Set([...(f.cards || []), ...(f.strips || []), ...(f.tables || []), ...(f.grids || []), ...(f.timelines || [])].map((x) => x.id));
const arrowKey = (a) => `${a.from}>${a.to}>${a.label || ''}`;

export function MsBoardStage({ frames, index, label }) {
  const f = frames[index];
  const prev = index > 0 ? frames[index - 1] : {};
  const H = f.h || 320;
  const before = ids(prev);
  const prevArrows = new Set((prev.arrows || []).map(arrowKey));
  const focus = new Set(f.focus || []);
  const hasFocus = focus.size > 0;
  const dim = (id) => (hasFocus && !focus.has(id) ? 0.38 : 1);
  const pop = (id) => (before.has(id) ? '' : 'g-pop');
  const rects = elementRects(f);
  const prevStrip = (id) => (prev.strips || []).find((s) => s.id === id);
  const prevTable = (id) => (prev.tables || []).find((t) => t.id === id);

  return (
    <div className="g-stage msb-stage">
      {(f.line || f.result) && (
        <div className="msb-bar">
          {f.line && <code className="msb-line">{f.line}</code>}
          {f.result && (
            <span className="msb-result" style={{ background: TONE[f.result.tone] || TONE.new }}>
              {f.result.text}
            </span>
          )}
        </div>
      )}
      <svg viewBox={`0 0 ${MSB_W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
        <defs>
          {Object.entries(TONE).map(([k, c]) => (
            // fixed size (not scaled by stroke width); the line stops at the head's base, the tip touches the card
            <marker key={k} id={`msb-arrow-${k}`} viewBox="0 0 10 10" refX="0" refY="5" markerWidth={MSB_HEAD} markerHeight={MSB_HEAD} markerUnits="userSpaceOnUse" orient="auto">
              <path d="M0 1L10 5L0 9z" fill={c} />
            </marker>
          ))}
        </defs>

        {(f.panels || []).map((p) => (
          <g key={`panel-${p.title}-${p.x}`}>
            <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="10" className={`msb-panel ${p.tone ? `is-${p.tone}` : ''}`} />
            {p.title && <text x={p.x + 12} y={p.y + 22} className="msb-panel-title">{p.title}</text>}
          </g>
        ))}

        {(f.timelines || []).map((l) => {
          const r = laneRect(l);
          const span = r.w - r.labelW - 10;
          const tx = (t) => r.x + r.labelW + ((t - l.t0) / (l.t1 - l.t0)) * span;
          const axisY = r.y + l.lanes.length * r.lh + 4;
          return (
            <g key={l.id} className={pop(l.id)} opacity={dim(l.id)}>
              {l.title && <text x={r.x} y={r.y - 8} className="msb-title">{l.title}</text>}
              {l.lanes.map((ln, i) => {
                const y = r.y + i * r.lh;
                return (
                  <g key={ln.label}>
                    <rect x={r.x + r.labelW} y={y + 3} width={span} height={r.lh - 6} rx="4" className="msb-lane" />
                    <text x={r.x + r.labelW - 8} y={y + r.lh / 2 + 4} textAnchor="end" className="msb-lane-label">{ln.label}</text>
                    {ln.bars.map((b, j) => {
                      const x1 = tx(b.a);
                      const x2 = Math.max(tx(b.b), x1 + 3);
                      return (
                        <g key={j}>
                          <rect x={x1} y={y + 6} width={x2 - x1} height={r.lh - 12} rx="3" className={`msb-bar-rect is-${b.tone || 'none'}`} />
                          {b.t && <text x={(x1 + x2) / 2} y={y + r.lh / 2 + 4} textAnchor="middle" className="msb-bar-text">{b.t}</text>}
                        </g>
                      );
                    })}
                  </g>
                );
              })}
              <line x1={r.x + r.labelW} y1={axisY} x2={r.x + r.labelW + span} y2={axisY} className="msb-axis" />
              {(l.ticks || []).map((t) => (
                <g key={t}>
                  <line x1={tx(t)} y1={axisY} x2={tx(t)} y2={axisY + 4} className="msb-axis" />
                  <text x={tx(t)} y={axisY + 16} textAnchor="middle" className="msb-tick">{t}{l.unit || ''}</text>
                </g>
              ))}
              {(l.marks || []).map((m) => (
                <g key={m.label}>
                  <line x1={tx(m.at)} y1={r.y - 2} x2={tx(m.at)} y2={axisY} className="msb-mark" stroke={TONE[m.tone || 'bad']} />
                  <text x={tx(m.at) + 4} y={r.y + 10 + (m.dy || 0)} className="msb-mark-text" fill={TONE[m.tone || 'bad']}>{m.label}</text>
                </g>
              ))}
            </g>
          );
        })}

        {(f.tables || []).map((t) => {
          const r = tableRect(t);
          const old = prevTable(t.id);
          const oldRows = new Set((old ? old.rows : []).map((row) => row.cells.join('|')));
          let cx = r.x;
          const colX = t.cols.map((c) => {
            const x = cx;
            cx += c.w;
            return x;
          });
          return (
            <g key={t.id} className={pop(t.id)} opacity={dim(t.id)}>
              {t.title && <text x={r.x} y={r.y - 8} className="msb-title">{t.title}</text>}
              <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="6" className="msb-table" />
              <rect x={r.x} y={r.y} width={r.w} height={r.rh} rx="6" className="msb-thead" />
              {t.cols.map((c, i) => (
                <text key={c.t} x={colX[i] + 8} y={r.y + 15} className="msb-th">{c.t}</text>
              ))}
              {t.rows.map((row, ri) => {
                const y = r.y + (ri + 1) * r.rh;
                const isNew = old && !oldRows.has(row.cells.join('|'));
                return (
                  <g key={ri} className={isNew ? 'g-pop' : ''}>
                    <rect x={r.x + 1} y={y} width={r.w - 2} height={r.rh} className={`msb-row is-${row.tone || 'none'}`} />
                    {row.cells.map((c, ci) => (
                      <text key={ci} x={colX[ci] + 8} y={y + 15} className="msb-td">{c}</text>
                    ))}
                    {row.strike && <line x1={r.x + 6} y1={y + 11} x2={r.x + r.w - 6} y2={y + 11} className="msb-strike" />}
                  </g>
                );
              })}
              {t.sub && <text x={r.x} y={r.y + r.h + 16} className="msb-sub">{t.sub}</text>}
            </g>
          );
        })}

        {(f.strips || []).map((s) => {
          const r = stripRect(s);
          const old = prevStrip(s.id);
          return (
            <g key={s.id} className={pop(s.id)} opacity={dim(s.id)}>
              {s.title && <text x={r.x} y={r.y - 8} className="msb-title">{s.title}</text>}
              {Array.from({ length: r.n }, (_, i) => {
                const it = s.items[i];
                const x = r.x + i * r.cell;
                const changed = old && it && (!old.items[i] || old.items[i].t !== it.t || old.items[i].tone !== it.tone);
                return (
                  <g key={i} className={changed ? 'g-pop' : ''}>
                    <rect x={x + 2} y={r.y} width={r.cell - 4} height={r.ch} rx="5" className={it ? `msb-cell is-${it.tone || 'none'}` : 'msb-cell is-empty'} />
                    {it && <text x={x + r.cell / 2} y={r.y + r.ch / 2 + 4} textAnchor="middle" className="msb-cell-text">{it.t}</text>}
                  </g>
                );
              })}
              {s.sub && <text x={r.x} y={r.y + r.h + 16} className="msb-sub">{s.sub}</text>}
            </g>
          );
        })}

        {(f.grids || []).map((g) => {
          const r = gridRect(g);
          return (
            <g key={g.id} className={pop(g.id)} opacity={dim(g.id)}>
              {g.title && <text x={r.x} y={r.y - 8} className="msb-title">{g.title}</text>}
              {g.items.map((it, i) => {
                const x = r.x + (i % g.cols) * (r.s + r.gap);
                const y = r.y + Math.floor(i / g.cols) * (r.s + r.gap);
                return (
                  <g key={i}>
                    <rect x={x} y={y} width={r.s} height={r.s} rx="4" className={`msb-slot is-${it.tone || 'free'}`} />
                    {it.t && <text x={x + r.s / 2} y={y + r.s / 2 + 4} textAnchor="middle" className="msb-slot-text">{it.t}</text>}
                  </g>
                );
              })}
              {g.sub && <text x={r.x} y={r.y + r.h + 16} className="msb-sub">{g.sub}</text>}
            </g>
          );
        })}

        {(f.cards || []).map((c) => {
          const r = cardRect(c);
          const db = c.shape === 'db';
          const top = db ? r.y + 6 : r.y;
          const ty = top + 21;
          return (
            <g key={c.id} className={pop(c.id)} opacity={dim(c.id)}>
              {db ? (
                <>
                  <path
                    d={`M${r.x} ${r.y + 6} a${r.w / 2} 6 0 0 1 ${r.w} 0 V${r.y + r.h - 4} a${r.w / 2} 6 0 0 1 ${-r.w} 0 Z`}
                    className={`msb-card is-${c.tone || 'none'} ${focus.has(c.id) ? 'is-focus' : ''}`}
                  />
                  <path d={`M${r.x} ${r.y + 6} a${r.w / 2} 6 0 0 0 ${r.w} 0`} className={`msb-card-rim is-${c.tone || 'none'}`} />
                </>
              ) : (
                <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="8" className={`msb-card is-${c.tone || 'none'} ${focus.has(c.id) ? 'is-focus' : ''}`} />
              )}
              <text x={r.x + 10} y={ty} className="msb-card-title">{c.title}</text>
              {(c.lines || []).map((ln, i) => (
                <text key={i} x={r.x + 10} y={ty + 16 * (i + 1)} className="msb-card-line">{ln}</text>
              ))}
              {c.badge && (
                <g>
                  <rect x={r.x + r.w - c.badge.length * 6.4 - 18} y={r.y - 9} width={c.badge.length * 6.4 + 12} height="17" rx="8.5" fill={TONE[c.tone || 'new']} />
                  <text x={r.x + r.w - 6 - (c.badge.length * 6.4 + 12) / 2} y={r.y + 3.5} textAnchor="middle" className="msb-badge">{c.badge}</text>
                </g>
              )}
            </g>
          );
        })}

        {(f.arrows || []).map((a) => {
          const g = arrowGeom(a, rects);
          if (!g) return null;
          const tone = a.tone || 'ok';
          const isNew = !prevArrows.has(arrowKey(a));
          const faded = hasFocus && !(focus.has(a.from) && focus.has(a.to)) ? 0.25 : 1;
          return (
            <g key={arrowKey(a)} className={`g-edge ${isNew ? 'is-new' : ''}`} opacity={faded}>
              <path
                d={g.d}
                pathLength="1"
                className="g-edge-line"
                stroke={TONE[tone]}
                strokeDasharray={a.dash ? '0.02 0.015' : undefined}
                fill="none"
                markerEnd={`url(#msb-arrow-${tone})`}
              />
              {g.label && (
                <text x={g.label.x} y={g.label.y + 4} textAnchor="middle" className="g-edge-label msb-edge-label" fill={TONE[tone]}>
                  {a.label}
                </text>
              )}
            </g>
          );
        })}

        {(f.texts || []).map((t) => (
          <text
            key={`${t.x}-${t.y}`}
            x={t.x}
            y={t.y}
            textAnchor={t.anchor || 'start'}
            className={`msb-text is-${t.cls || 'sub'}`}
            style={t.tone ? { fill: TONE[t.tone] } : undefined}
          >
            {t.t}
          </text>
        ))}
      </svg>
    </div>
  );
}
