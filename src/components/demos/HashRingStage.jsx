import { Bar, SrList } from './MsStageKit.jsx';
import './HashRingStage.css';

// Consistent hashing: the hash ring on the left with node points and key dots, each node's range drawn as a
// coloured arc, and a key -> node table on the right that marks the keys that moved. A modulo frame shows a
// table of hash mod 3 against hash mod 4 instead.
//
// Frame (ring): { line, result, nodes: [{ id, owner, pos, isNew, down }], keys: [{ id, pos }], moved: [keyIds], note }
// Frame (modulo): { line, result, modulo: [{ k, h }], note }

const W = 640;
const H = 330;
const R = { cx: 170, cy: 168, r: 118 };
// one colour per physical node (owners A, B, C, D)
const OWNER = { A: 'var(--color-pen)', B: 'var(--color-warn)', C: 'var(--color-ok)', D: '#6a4c9c' };

const ang = (p) => p * Math.PI * 2 - Math.PI / 2;
const pt = (p, r = R.r) => ({ x: R.cx + Math.cos(ang(p)) * r, y: R.cy + Math.sin(ang(p)) * r });

/** The live node that owns a position: the first one clockwise, wrapping round to the lowest. */
function ownerOf(nodes, p) {
  const live = nodes.filter((n) => !n.down).sort((a, b) => a.pos - b.pos);
  return live.find((n) => n.pos >= p) || live[0];
}

function arc(p1, p2, r) {
  // clockwise from p1 to p2 (p2 may be smaller: wrap)
  const span = (p2 - p1 + 1) % 1 || 1;
  const a = pt(p1, r);
  const b = pt(p2, r);
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)} A${r} ${r} 0 ${span > 0.5 ? 1 : 0} 1 ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

function Modulo({ f }) {
  const rows = f.modulo;
  const x = 60;
  const col = [x, x + 130, x + 250, x + 370];
  return (
    <g>
      <text x={col[0]} y="40" className="ring-head">key</text>
      <text x={col[1]} y="40" className="ring-head">hash</text>
      <text x={col[2]} y="40" className="ring-head">3 nodes: mod 3</text>
      <text x={col[3]} y="40" className="ring-head">4 nodes: mod 4</text>
      {rows.map((r, i) => {
        const y = 66 + i * 30;
        const a = r.h % 3;
        const b = r.h % 4;
        const moved = a !== b;
        return (
          <g key={r.k}>
            <rect x={x - 12} y={y - 18} width="520" height="26" rx="4" className={moved ? 'ring-row is-moved' : 'ring-row'} />
            <text x={col[0]} y={y} className="ring-mono">{r.k}</text>
            <text x={col[1]} y={y} className="ring-mono">{r.h}</text>
            <text x={col[2]} y={y} className="ring-mono">node {a}</text>
            <text x={col[3]} y={y} className="ring-mono">node {b}</text>
            <text x={x + 496} y={y} textAnchor="end" className={moved ? 'ring-tag is-moved' : 'ring-tag'}>
              {moved ? 'moves' : 'stays'}
            </text>
          </g>
        );
      })}
    </g>
  );
}

export function HashRingStage({ frames, index, label }) {
  const f = frames[index];
  if (f.modulo) {
    const moved = f.modulo.filter((r) => r.h % 3 !== r.h % 4).length;
    return (
      <div className="g-stage">
        <Bar line={f.line} result={f.result} />
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
          <Modulo f={f} />
        </svg>
        <SrList items={[`${moved} of ${f.modulo.length} keys move when the node count changes from 3 to 4.`]} />
      </div>
    );
  }

  const nodes = [...f.nodes].sort((a, b) => a.pos - b.pos);
  const live = nodes.filter((n) => !n.down);
  const moved = new Set(f.moved || []);
  const owners = [...new Set(nodes.map((n) => n.owner))].sort();

  return (
    <div className="g-stage">
      <Bar line={f.line} result={f.result} />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
        {/* the ring and each live node's range: from the previous live point (exclusive) to its own point */}
        <circle cx={R.cx} cy={R.cy} r={R.r} className="ring-base" />
        {live.map((n, i) => {
          const before = live[(i - 1 + live.length) % live.length];
          return <path key={`arc-${n.id}`} d={arc(before.pos, n.pos, R.r)} stroke={OWNER[n.owner]} className="ring-arc" fill="none" />;
        })}
        <text x={R.cx} y={R.cy - 6} textAnchor="middle" className="ring-center">hash ring</text>
        <text x={R.cx} y={R.cy + 12} textAnchor="middle" className="ring-center-sub">keys go clockwise</text>
        <text x={R.cx} y={R.cy + 27} textAnchor="middle" className="ring-center-sub">to the next node</text>
        <text x={R.cx} y={R.cy - R.r - 16} textAnchor="middle" className="ring-small">0.0</text>

        {/* keys: small dots just inside the ring, filled with the colour of their owner */}
        {f.keys.map((k) => {
          const o = ownerOf(nodes, k.pos);
          const p = pt(k.pos, R.r - 20);
          const t = pt(k.pos, R.r - 40);
          return (
            <g key={k.id} className={moved.has(k.id) ? 'g-pop' : ''}>
              <circle cx={p.x} cy={p.y} r={moved.has(k.id) ? 7 : 5.5} fill={OWNER[o.owner]} className={moved.has(k.id) ? 'ring-key is-moved' : 'ring-key'} />
              <text x={t.x} y={t.y + 4} textAnchor="middle" className="ring-key-text">{k.id}</text>
            </g>
          );
        })}

        {/* node points on the ring, labelled outside it */}
        {nodes.map((n) => {
          const p = pt(n.pos);
          const t = pt(n.pos, R.r + 22);
          return (
            <g key={n.id} className={n.isNew ? 'g-pop' : ''} opacity={n.down ? 0.45 : 1}>
              <circle cx={p.x} cy={p.y} r={n.isNew ? 10 : 8} fill="#fff" stroke={OWNER[n.owner]} strokeWidth="3.5" />
              {n.down && <path d={`M${p.x - 6} ${p.y - 6}L${p.x + 6} ${p.y + 6}M${p.x + 6} ${p.y - 6}L${p.x - 6} ${p.y + 6}`} stroke="var(--color-bad)" strokeWidth="2.5" />}
              <text x={t.x} y={t.y + 4} textAnchor="middle" className="ring-node-text" fill={OWNER[n.owner]}>
                {n.id}
              </text>
            </g>
          );
        })}

        {/* the table: which node owns each key now */}
        <rect x="350" y="14" width="276" height={H - 28} rx="10" className="mskit-panel" />
        <text x="364" y="38" className="mskit-panel-title">Which node owns each key</text>
        {f.keys.map((k, i) => {
          const o = ownerOf(nodes, k.pos);
          const y = 64 + i * 26;
          const mv = moved.has(k.id);
          return (
            <g key={`row-${k.id}`}>
              {mv && <rect x="358" y={y - 16} width="260" height="23" rx="4" className="ring-row is-moved" />}
              <text x="368" y={y} className="ring-mono">{k.id}</text>
              <text x="410" y={y} className="ring-small">at {k.pos.toFixed(2)}</text>
              <circle cx="478" cy={y - 4} r="6" fill={OWNER[o.owner]} />
              <text x="490" y={y} className="ring-mono">node {o.owner}</text>
              {mv && <text x="610" y={y} textAnchor="end" className="ring-tag is-moved">moved</text>}
            </g>
          );
        })}
        <g>
          {owners.map((o, i) => {
            const n = nodes.filter((x) => x.owner === o);
            const down = n.every((x) => x.down);
            return (
              <g key={o} opacity={down ? 0.45 : 1}>
                <circle cx={368 + i * 64} cy={H - 30} r="6" fill={OWNER[o]} />
                <text x={378 + i * 64} y={H - 26} className="ring-small">
                  {o}: {n.length} pt{n.length > 1 ? 's' : ''}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      <SrList items={f.keys.map((k) => `${k.id} at ${k.pos}: node ${ownerOf(nodes, k.pos).owner}${moved.has(k.id) ? ' (moved)' : ''}`)} />
    </div>
  );
}
