// Event stream picture for the event sourcing scenes: one append-only stream drawn as a row of event cards
// (oldest on the left, new events appended on the right), the parts that read or write it drawn as cards above,
// and markers under the stream for positions such as "the read model is here".
//
// Frame: { line, result: { text, tone }, stream: 'title',
//          events: [{ v, text: 'line 1\nline 2', tone, ghost, dim }],     // at most 5, slot i is fixed
//          actors: [{ id, title, lines: [], tone, badge, cx, dim }],       // cx = centre x (0..640)
//          arrows: [{ from, to, tone, label }],   // from/to: an actor id or an event index; event to actor goes up
//          marks: [{ at, label, tone }], note }

import './EsStreamStage.css';

const W = 640;
const H = 300;
const HEAD = 10;
const SLOT = { x0: 24, w: 112, gap: 8 };
const STREAM = { y: 150, h: 104 };
const EV = { y: STREAM.y + 34, h: 58 };
const ACT = { y: 14, lineH: 16 };
const TONE = {
  ok: 'var(--color-ok)',
  bad: 'var(--color-bad)',
  warn: 'var(--color-warn)',
  new: 'var(--color-pen)',
  none: '#8d9bb0',
};

const slotX = (i) => SLOT.x0 + i * (SLOT.w + SLOT.gap);
const slotCx = (i) => slotX(i) + SLOT.w / 2;
const actorH = (a) => 30 + ACT.lineH * (a.lines || []).length;
const actorW = (a) => {
  const longest = Math.max(a.title.length * 7.4, ...(a.lines || []).map((l) => l.length * 6.5));
  return Math.min(220, Math.max(120, Math.round(longest + 24)));
};

function Arrow({ d, tone, isNew, dim, label, lx, ly }) {
  return (
    <g className={`g-edge ${isNew ? 'is-new' : ''}`} opacity={dim ? 0.25 : 1}>
      <path d={d} pathLength="1" className="g-edge-line" stroke={TONE[tone] || TONE.new} strokeWidth="2.25" fill="none" markerEnd={`url(#es-arrow-${tone || 'new'})`} />
      {label && (
        <g>
          <rect x={lx - label.length * 3.3 - 7} y={ly - 10} width={label.length * 6.6 + 14} height="19" rx="9.5" className="es-pill" stroke={TONE[tone] || TONE.new} />
          <text x={lx} y={ly + 4} textAnchor="middle" className="es-pill-text">{label}</text>
        </g>
      )}
    </g>
  );
}

export function EsStreamStage({ frames, index, label }) {
  const f = frames[index];
  const prev = index > 0 ? frames[index - 1] : { events: [], actors: [], arrows: [] };
  const actors = f.actors || [];
  const box = {};
  actors.forEach((a) => {
    const w = actorW(a);
    box[a.id] = { x: a.cx - w / 2, y: ACT.y, w, h: actorH(a) };
  });
  const sameArrow = (a, b) => a.from === b.from && a.to === b.to && a.tone === b.tone;

  return (
    <div className="g-stage es-stage">
      <div className="es-bar">
        {f.line && <code className="es-line">{f.line}</code>}
        {f.result && (
          <span className="es-result" style={{ background: TONE[f.result.tone] || TONE.new }}>{f.result.text}</span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
        <defs>
          {Object.entries(TONE).map(([k, c]) => (
            <marker key={k} id={`es-arrow-${k}`} viewBox="0 0 10 10" refX="0" refY="5" markerWidth={HEAD} markerHeight={HEAD} markerUnits="userSpaceOnUse" orient="auto">
              <path d="M0 1L10 5L0 9z" fill={c} />
            </marker>
          ))}
        </defs>

        {/* the stream */}
        <rect x="12" y={STREAM.y} width={W - 24} height={STREAM.h} rx="10" className="es-panel" />
        <text x="24" y={STREAM.y + 22} className="es-panel-title">{f.stream}</text>
        <text x={W - 24} y={STREAM.y + 22} textAnchor="end" className="es-hint">oldest → newest, append only</text>
        {(f.events || []).map((e, i) => {
          const x = slotX(i);
          const isNew = !(prev.events || [])[i] || prev.events[i].text !== e.text;
          const lines = String(e.text).split('\n');
          return (
            <g key={i} className={isNew ? 'g-pop' : ''} opacity={e.dim ? 0.4 : 1}>
              <rect x={x} y={EV.y} width={SLOT.w} height={EV.h} rx="7" className={`es-ev tone-${e.tone || 'none'} ${e.ghost ? 'is-ghost' : ''}`} />
              <text x={x + 9} y={EV.y + 16} className="es-ev-v">{e.v}</text>
              {lines.map((t, k) => (
                <text key={k} x={x + SLOT.w / 2} y={EV.y + 33 + k * 15} textAnchor="middle" className="es-ev-text">{t}</text>
              ))}
            </g>
          );
        })}

        {/* markers under the stream */}
        {(f.marks || []).map((m, k) => {
          const cx = slotCx(m.at);
          const y = STREAM.y + STREAM.h + 6;
          const anchor = m.at >= 3 ? 'end' : 'start';
          const tx = anchor === 'end' ? cx + 8 : cx - 8;
          return (
            <g key={`${m.at}-${m.label}`} className="g-pop">
              <path d={`M${cx} ${y} l7 12 h-14 z`} fill={TONE[m.tone] || TONE.new} />
              <text x={tx} y={y + 30} textAnchor={anchor} className="es-mark" fill={TONE[m.tone] || TONE.new}>{m.label}</text>
            </g>
          );
        })}

        {/* parts that read or write the stream */}
        {actors.map((a) => {
          const b = box[a.id];
          const isNew = !(prev.actors || []).some((p) => p.id === a.id && p.title === a.title);
          return (
            <g key={a.id} className={isNew ? 'g-pop' : ''} opacity={a.dim ? 0.4 : 1}>
              <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="8" className={`es-actor tone-${a.tone || 'none'}`} />
              <text x={b.x + 10} y={b.y + 19} className="es-actor-title">{a.title}</text>
              {(a.lines || []).map((l, k) => (
                <text key={k} x={b.x + 10} y={b.y + 37 + k * ACT.lineH} className="es-actor-line">{l}</text>
              ))}
              {a.badge && (
                <g>
                  <rect x={b.x + b.w - a.badge.length * 6.4 - 16} y={b.y - 9} width={a.badge.length * 6.4 + 12} height="17" rx="8.5" fill={TONE[a.tone] || TONE.none} />
                  <text x={b.x + b.w - 10 - (a.badge.length * 6.4) / 2} y={b.y + 3.5} textAnchor="middle" className="es-badge">{a.badge}</text>
                </g>
              )}
            </g>
          );
        })}

        {/* arrows */}
        {(f.arrows || []).map((r, k) => {
          const isNew = !(prev.arrows || []).some((p) => sameArrow(p, r));
          const fromEvent = typeof r.from === 'number';
          const toEvent = typeof r.to === 'number';
          if (fromEvent || toEvent) {
            // vertical: between an actor's bottom edge and an event's top edge
            const a = box[fromEvent ? r.to : r.from];
            const ex = slotCx(fromEvent ? r.from : r.to);
            const ax = Math.max(a.x + 14, Math.min(a.x + a.w - 14, ex));
            const ay = a.y + a.h;
            const ey = EV.y;
            const d = fromEvent
              ? `M${ex} ${ey - 1} C${ex} ${ey - 30} ${ax} ${ay + 34} ${ax} ${ay + 1 + HEAD}`
              : `M${ax} ${ay + 1} C${ax} ${ay + 30} ${ex} ${ey - 34} ${ex} ${ey - 1 - HEAD}`;
            return <Arrow key={k} d={d} tone={r.tone} isNew={isNew} label={r.label} lx={(ax + ex) / 2} ly={(ay + ey) / 2 + (r.dy || 0)} />;
          }
          // horizontal: from one actor's side to the other's
          const a = box[r.from];
          const b = box[r.to];
          const right = b.x > a.x;
          const y = Math.min(a.y + a.h, b.y + b.h) / 2 + 6;
          const x1 = right ? a.x + a.w + 1 : a.x - 1;
          const x2 = right ? b.x - 1 - HEAD : b.x + b.w + 1 + HEAD;
          return <Arrow key={k} d={`M${x1} ${y} L${x2} ${y}`} tone={r.tone} isNew={isNew} label={r.label} lx={(x1 + x2) / 2} ly={y - 16} />;
        })}
      </svg>
    </div>
  );
}
