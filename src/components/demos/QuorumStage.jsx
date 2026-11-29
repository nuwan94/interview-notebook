import { Arrow, Bar, Card, HEAD, Markers, SrList, TONE_COLOR, useMarkerId } from './MsStageKit.jsx';

// Quorum reads and writes: a coordinator on top, three replicas below with their value and version, and the
// write set and the read set drawn as brackets under the replicas, so the overlap is visible.
//
// Frame: { line, result, coord: { lines, tone, badge }, replicas: [{ id, name, val, ver, tone, badge }],
//          arrows: [{ to, label, tone, up }], write: [ids], read: [ids], note }

const W = 640;
const H = 318;
const CO = { x: 220, y: 14, w: 200, h: 64 };
const RE = { y: 172, w: 168, h: 66, x0: 26, step: 204 };
const SET_Y = { write: 258, read: 288 };

export function QuorumStage({ frames, index, label }) {
  const mid = useMarkerId();
  const f = frames[index];
  const prev = index > 0 ? frames[index - 1] : null;
  const pos = Object.fromEntries(f.replicas.map((r, i) => [r.id, RE.x0 + i * RE.step]));
  const both = f.replicas.filter((r) => f.write?.includes(r.id) && f.read?.includes(r.id)).map((r) => r.id);
  const touched = new Set([...(f.write || []), ...(f.read || []), ...(f.arrows || []).map((a) => a.to)]);
  const anyFocus = touched.size > 0;

  const bracket = (kind, ids, tone, text) => {
    if (!ids?.length) return null;
    const xs = ids.map((id) => pos[id]);
    const x1 = Math.min(...xs) + 6;
    const x2 = Math.max(...xs) + RE.w - 6;
    const y = SET_Y[kind];
    const isNew = !prev || JSON.stringify(prev[kind]) !== JSON.stringify(ids);
    return (
      <g className={isNew ? 'g-pop' : ''}>
        <path d={`M${x1} ${y - 10} V${y} H${x2} V${y - 10}`} fill="none" stroke={TONE_COLOR[tone]} strokeWidth="2.5" />
        <text x={(x1 + x2) / 2} y={y + 4} textAnchor="middle" className="mskit-arrow-label" fill={TONE_COLOR[tone]}>
          {text}
        </text>
      </g>
    );
  };

  return (
    <div className="g-stage">
      <Bar line={f.line} result={f.result} />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
        <Markers id={mid} />
        <Card {...CO} title="Coordinator" lines={f.coord.lines} tone={f.coord.tone} badge={f.coord.badge} />

        {f.replicas.map((r) => (
          <Card
            key={r.id}
            x={pos[r.id]}
            y={RE.y}
            w={RE.w}
            h={RE.h}
            title={r.name}
            lines={[`x = ${r.val}`, `version ${r.ver}`]}
            tone={r.tone}
            badge={both.includes(r.id) ? 'in both sets' : r.badge}
            focus={both.includes(r.id)}
            dim={anyFocus && !touched.has(r.id)}
          />
        ))}

        {(f.arrows || []).map((a, i) => {
          // from the coordinator's bottom edge to the replica's top edge (or back, for a reply)
          const cx = pos[a.to] + RE.w / 2;
          const sx = CO.x + CO.w / 2 + (cx - (CO.x + CO.w / 2)) * 0.35;
          const top = { x: sx, y: CO.y + CO.h + 1 };
          const bot = { x: cx, y: RE.y - 1 };
          const [p, q] = a.up ? [bot, top] : [top, bot];
          const len = Math.hypot(q.x - p.x, q.y - p.y);
          const ex = q.x - ((q.x - p.x) / len) * HEAD;
          const ey = q.y - ((q.y - p.y) / len) * HEAD;
          const lx = (top.x + bot.x) / 2;
          const side = cx < CO.x + CO.w / 2 - 10 ? 'end' : cx > CO.x + CO.w / 2 + 10 ? 'start' : 'start';
          const before = prev?.arrows?.find((o) => o.to === a.to && o.up === a.up && o.label === a.label);
          return (
            <Arrow
              key={`${a.to}-${a.up ? 'u' : 'd'}-${i}`}
              mid={mid}
              d={`M${p.x} ${p.y} L${ex.toFixed(1)} ${ey.toFixed(1)}`}
              tone={a.tone}
              isNew={!before}
              label={a.label}
              lx={lx + (side === 'end' ? -8 : 8)}
              ly={(top.y + bot.y) / 2 + 4}
              anchor={side}
            />
          );
        })}

        {bracket('write', f.write, 'new', `write set: W = ${f.write?.length ?? 0}`)}
        {bracket('read', f.read, 'warn', `read set: R = ${f.read?.length ?? 0}`)}
      </svg>
      <SrList
        items={[
          `Coordinator: ${f.coord.lines.join(', ')}`,
          ...f.replicas.map((r) => `${r.name}: x = ${r.val}, version ${r.ver}`),
          f.write?.length ? `Write set: ${f.write.join(', ')}` : null,
          f.read?.length ? `Read set: ${f.read.join(', ')}` : null,
        ]}
      />
    </div>
  );
}
