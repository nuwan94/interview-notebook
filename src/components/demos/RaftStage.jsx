import { Arrow, Bar, HEAD, Markers, SrList, TONE_COLOR, toneOf, useMarkerId } from './MsStageKit.jsx';
import './RaftStage.css';

// Raft: five nodes in a row. Each card shows the node's role, its term and its log as cells.
// Messages leave the sender's bottom edge, run along their own lane under the cards and enter the receiver from
// below, so no arrow crosses a card. A partition is drawn as a dashed wall between two groups.
//
// Frame: { line, result, msg: { text, tone }, nodes: [{ id, name, role, term, log: [{ t, tone }], status, tone }],
//          arrows: [{ from, to, tone }], split: index of the first node on the right side, note }

const W = 680;
const H = 262;
const C = { x0: 18, step: 132, w: 116, y: 22, h: 120 };
const LANE0 = C.y + C.h + 18;
const LANE_STEP = 14;
const ROLE_TONE = { leader: 'ok', candidate: 'warn', follower: 'none', crashed: 'bad' };

const cx = (i) => C.x0 + i * C.step + C.w / 2;

/** Lanes: the nearest receiver on each side gets the top lane and the drop closest to it, so lanes never cross. */
function route(arrows, idx) {
  const out = [];
  const bySender = new Map();
  arrows.forEach((a) => {
    if (!bySender.has(a.from)) bySender.set(a.from, []);
    bySender.get(a.from).push(a);
  });
  for (const [from, list] of bySender) {
    const s = idx[from];
    for (const dir of [1, -1]) {
      const side = list.filter((a) => Math.sign(idx[a.to] - s) === dir).sort((a, b) => Math.abs(idx[a.to] - s) - Math.abs(idx[b.to] - s));
      side.forEach((a, rank) => {
        const drop = cx(s) + dir * (10 + (side.length - 1 - rank) * 9);
        const lane = LANE0 + rank * LANE_STEP;
        const entry = cx(idx[a.to]) - dir * 12;
        const bottom = C.y + C.h + 1;
        out.push({ a, lane, d: `M${drop} ${bottom} V${lane} H${entry} V${bottom + HEAD}` });
      });
    }
  }
  return out;
}

export function RaftStage({ frames, index, label }) {
  const mid = useMarkerId();
  const f = frames[index];
  const prev = index > 0 ? frames[index - 1] : null;
  const idx = Object.fromEntries(f.nodes.map((n, i) => [n.id, i]));
  const routes = route(f.arrows || [], idx);
  const lanes = routes.length ? Math.max(...routes.map((r) => r.lane)) : LANE0;
  const msgY = Math.max(lanes + 26, LANE0 + 40);

  return (
    <div className="g-stage">
      <Bar line={f.line} result={f.result} />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
        <Markers id={mid} />

        {f.split != null && (
          <g className="g-pop">
            <line x1={C.x0 + f.split * C.step - 8} y1="8" x2={C.x0 + f.split * C.step - 8} y2={H - 8} className="raft-wall" />
            <text x={C.x0 + f.split * C.step - 14} y={H - 14} textAnchor="end" className="raft-side">
              minority: {f.split} nodes
            </text>
            <text x={C.x0 + f.split * C.step - 2} y={H - 14} className="raft-side">
              majority: {f.nodes.length - f.split} nodes
            </text>
          </g>
        )}

        {f.nodes.map((n, i) => {
          const x = C.x0 + i * C.step;
          const tone = toneOf(n.tone || ROLE_TONE[n.role]);
          const before = prev?.nodes.find((p) => p.id === n.id);
          const changed = !before || before.role !== n.role;
          return (
            <g key={n.id} className={changed ? 'g-pop' : ''}>
              <rect x={x} y={C.y} width={C.w} height={C.h} rx="8" className={`mskit-card is-${tone} ${n.role === 'leader' ? 'is-focus' : ''}`} />
              <text x={x + 10} y={C.y + 19} className="mskit-card-title">
                {n.name}
              </text>
              <rect x={x + 10} y={C.y + 27} width={n.role.length * 7 + 14} height="18" rx="9" fill={TONE_COLOR[toneOf(ROLE_TONE[n.role])]} />
              <text x={x + 17} y={C.y + 40} className="mskit-badge">
                {n.role}
              </text>
              <text x={x + 10} y={C.y + 62} className="mskit-card-mono">
                term {n.term}
              </text>
              <text x={x + 10} y={C.y + 80} className="mskit-small">
                {n.status || ''}
              </text>
              <text x={x + 10} y={C.y + 102} className="mskit-small">
                log
              </text>
              {(n.log || []).map((c, k) => (
                <g key={k}>
                  <rect x={x + 34 + k * 40} y={C.y + 89} width="36" height="20" rx="3" className={`mskit-cell is-${toneOf(c.tone)}`} />
                  <text x={x + 52 + k * 40} y={C.y + 103} textAnchor="middle" className="raft-cell-text">
                    {c.t}
                  </text>
                </g>
              ))}
              {(!n.log || n.log.length === 0) && (
                <rect x={x + 34} y={C.y + 89} width="36" height="20" rx="3" className="raft-empty" />
              )}
            </g>
          );
        })}

        {routes.map(({ a, d }) => {
          const before = prev?.arrows?.some((o) => o.from === a.from && o.to === a.to);
          return <Arrow key={`${a.from}-${a.to}`} mid={mid} d={d} tone={a.tone} isNew={!before || prev?.msg?.text !== f.msg?.text} />;
        })}

        {f.msg && (
          <text x={f.split != null ? 14 : W / 2} y={msgY} textAnchor={f.split != null ? 'start' : 'middle'} className="raft-msg" fill={TONE_COLOR[toneOf(f.msg.tone)]}>
            {f.msg.text}
          </text>
        )}
      </svg>
      <SrList items={[...f.nodes.map((n) => `${n.name}: ${n.role}, term ${n.term}${n.status ? `, ${n.status}` : ''}, log ${(n.log || []).map((c) => c.t).join(' ') || 'empty'}`), f.msg?.text]} />
    </div>
  );
}
