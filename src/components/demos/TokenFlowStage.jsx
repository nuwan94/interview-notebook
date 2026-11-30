import { iconComponent } from './icons.jsx';
import './TokenFlowStage.css';

// Sequence picture for the OAuth, OIDC and JWT scenes: one column (lane) per party, with a card at the top that
// lists what the party holds right now (secrets, codes, tokens, sessions) and a dashed lifeline under it.
// Messages run down the page in time order as horizontal arrows between lifelines. The messages of the current
// step are drawn in colour; earlier ones stay as grey history.
//
// Frame: { line, result: { text, tone }, lanes: [{ id, name, icon }], holds: { laneId: [text | { t, tone }] },
//          hidden: [laneId], focus: [laneId], msgs: [{ id, from, to, label, tone }], note }
//   a message with from === to is drawn as a note box on that lifeline (something the party does by itself)
//   tone: ok | bad | warn | new (default new)

const PAD = 12;
const LANE = 150; // minimum lane width
const ROW = 34; // vertical distance between messages
const HOLD = 16; // line height of the held items
const HEAD = 9; // arrowhead length
const TONE = {
  ok: 'var(--color-ok)',
  bad: 'var(--color-bad)',
  warn: 'var(--color-warn)',
  new: 'var(--color-pen)',
  old: '#a9b5c6',
};

// Builds the frames of a scene from its steps. Each step lists only the messages it adds ({ add }); earlier
// messages are kept as history, unless the step sets { reset: true } to start a new part of the story.
// m(from, to, label, tone) makes one message.
export const m = (from, to, label, tone) => ({ from, to, label, tone });
export function flowFrames(lanes, steps) {
  let msgs = [];
  let n = 0;
  return steps.map(({ add = [], reset, ...rest }) => {
    if (reset) msgs = [];
    msgs = [...msgs, ...add.map((x) => ({ ...x, id: `m${(n += 1)}` }))];
    return { lanes, msgs, ...rest };
  });
}

// squeeze text that would not fit its box (rough width estimate per character)
const fit = (text, px, room) => (String(text).length * px > room ? { textLength: room, lengthAdjust: 'spacingAndGlyphs' } : {});
const holdOf = (h) => (typeof h === 'string' ? { t: h } : h);

export function TokenFlowStage({ frames, index, label }) {
  const f = frames[index];
  const prev = index > 0 ? frames[index - 1] : null;
  const lanes = f.lanes;
  const n = lanes.length;
  const W = Math.max(640, n * LANE + 2 * PAD);
  const laneW = (W - 2 * PAD) / n;
  const cardW = laneW - 12;
  const cx = (i) => PAD + laneW * (i + 0.5);
  const at = Object.fromEntries(lanes.map((l, i) => [l.id, i]));

  // the same height for every step of the scene, so the picture does not jump
  const maxHolds = Math.max(1, ...frames.map((x) => Math.max(0, ...x.lanes.map((l) => (x.holds?.[l.id] || []).length))));
  const headH = 34 + maxHolds * HOLD;
  const maxMsgs = Math.max(1, ...frames.map((x) => x.msgs.length));
  const y0 = PAD + headH + 30;
  const H = y0 + (maxMsgs - 1) * ROW + 20;

  const hidden = new Set(f.hidden || []);
  const isNewMsg = (m) => !prev || !prev.msgs.some((p) => p.id === m.id);
  const active = new Set(f.focus || []);
  f.msgs.filter(isNewMsg).forEach((m) => {
    active.add(m.from);
    active.add(m.to);
  });

  return (
    <div className="g-stage tf-stage">
      <div className="tf-bar">
        {f.line && <code className="tf-line">{f.line}</code>}
        {f.result && (
          <span className="tf-result" style={{ background: TONE[f.result.tone] || TONE.new }}>
            {f.result.text}
          </span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
        <defs>
          {Object.entries(TONE).map(([k, c]) => (
            // fixed size (not scaled by the line width); the line stops at the head's base, the tip touches the lifeline
            <marker key={k} id={`tf-arrow-${k}`} viewBox="0 0 10 10" refX="0" refY="5" markerWidth={HEAD} markerHeight={HEAD} markerUnits="userSpaceOnUse" orient="auto">
              <path d="M0 1L10 5L0 9z" fill={c} />
            </marker>
          ))}
        </defs>

        {/* lifelines first, so cards and notes sit on top of them */}
        {lanes.map((l, i) =>
          hidden.has(l.id) ? null : (
            <line key={`life-${l.id}`} x1={cx(i)} y1={PAD + headH} x2={cx(i)} y2={H - 6} className="tf-life" />
          ),
        )}

        {/* one card per party: name and what it holds now */}
        {lanes.map((l, i) => {
          if (hidden.has(l.id)) return null;
          const x = cx(i) - cardW / 2;
          const Icon = iconComponent(l.icon || l.name);
          const holds = (f.holds?.[l.id] || []).map(holdOf);
          const before = (prev?.holds?.[l.id] || []).map((h) => holdOf(h).t);
          const appeared = prev && (prev.hidden || []).includes(l.id);
          const dim = active.size > 0 && !active.has(l.id);
          return (
            <g key={l.id} className={appeared ? 'g-pop' : ''} opacity={dim ? 0.5 : 1}>
              <rect x={x} y={PAD} width={cardW} height={headH} rx="8" className={`tf-card ${active.has(l.id) ? 'is-active' : ''}`} />
              {Icon && <Icon x={x + 8} y={PAD + 7} size={18} className="tf-icon" aria-hidden="true" focusable="false" />}
              <text x={x + (Icon ? 32 : 10)} y={PAD + 21} className="tf-name" {...fit(l.name, 7.2, cardW - (Icon ? 40 : 18))}>
                {l.name}
              </text>
              {holds.map((h, k) => {
                const fresh = prev && !before.includes(h.t);
                return (
                  <text
                    key={h.t}
                    x={x + 10}
                    y={PAD + 40 + k * HOLD}
                    className={`tf-hold tone-${h.tone || 'none'} ${fresh ? 'is-fresh' : ''}`}
                    {...fit(h.t, 6.3, cardW - 18)}
                  >
                    {h.t}
                  </text>
                );
              })}
            </g>
          );
        })}

        {/* messages in time order */}
        {f.msgs.map((m, k) => {
          const y = y0 + k * ROW;
          const fresh = isNewMsg(m);
          const tone = fresh ? m.tone || 'new' : 'old';
          const i1 = at[m.from];
          const i2 = at[m.to];
          if (i1 === i2) {
            const w = Math.min(laneW * 1.7, m.label.length * 6.6 + 22);
            return (
              <g key={m.id} className={fresh ? 'g-pop' : ''}>
                <rect x={cx(i1) - w / 2} y={y - 12} width={w} height={22} rx="5" className={`tf-self ${fresh ? '' : 'is-old'}`} style={{ stroke: TONE[tone] }} />
                <text x={cx(i1)} y={y + 3} textAnchor="middle" className={`tf-self-text ${fresh ? '' : 'is-old'}`} {...fit(m.label, 6.6, w - 12)}>
                  {m.label}
                </text>
              </g>
            );
          }
          const dir = i2 > i1 ? 1 : -1;
          const x1 = cx(i1) + dir * 4;
          const x2 = cx(i2) - dir * HEAD; // the head fills the last HEAD units, its tip on the lifeline
          const room = Math.abs(cx(i2) - cx(i1)) + laneW * 0.5;
          return (
            <g key={m.id} className={`g-edge ${fresh ? 'is-new' : ''}`}>
              <circle cx={cx(i1)} cy={y} r="3.5" fill={TONE[tone]} />
              <path d={`M${x1} ${y} L${x2} ${y}`} pathLength="1" className="g-edge-line" stroke={TONE[tone]} strokeWidth={fresh ? 2.5 : 1.75} fill="none" markerEnd={`url(#tf-arrow-${tone})`} />
              <text x={(cx(i1) + cx(i2)) / 2} y={y - 7} textAnchor="middle" className={`tf-label ${fresh ? '' : 'is-old'}`} {...fit(m.label, 6.7, room)}>
                {m.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
