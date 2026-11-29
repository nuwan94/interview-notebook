import { Arrow, Bar, Card, HEAD, Markers, SrList, TONE_COLOR, useMarkerId } from './MsStageKit.jsx';
import './BreakerStage.css';

// Circuit breaker: the caller, the breaker and the ledger service on top, with the breaker's window of the last
// 10 calls drawn as cells; below, the three states as a state machine, the current state filled and the
// transition taken in this step drawn in colour.
//
// Frame: { line, result, state: 'closed' | 'open' | 'half', move: 'c-o' | 'o-h' | 'h-c' | 'h-o',
//          acc: { lines, tone }, cb: { lines, tone, badge }, led: { lines, tone }, window: ['ok' | 'bad' | null x10],
//          calls: [{ from, to, label, tone }], note }

const W = 640;
const H = 300;
const BOX = { acc: { x: 16, w: 144 }, cb: { x: 248, w: 144 }, led: { x: 480, w: 144 } };
const BY = 26;
const BH = 92;
const ST = { y: 186, h: 40, w: 124, closed: 36, open: 258, half: 480 };
const NAMES = { closed: 'CLOSED', open: 'OPEN', half: 'HALF-OPEN' };
const STATE_TONE = { closed: 'ok', open: 'bad', half: 'warn' };

export function BreakerStage({ frames, index, label }) {
  const mid = useMarkerId();
  const f = frames[index];
  const prev = index > 0 ? frames[index - 1] : null;

  const call = (c, i) => {
    const a = BOX[c.from];
    const b = BOX[c.to];
    const right = b.x > a.x;
    // forward calls run on the upper line, answers back to the caller on the lower line
    const y = right ? BY + 36 : BY + 66;
    const x1 = right ? a.x + a.w + 1 : a.x - 1;
    const x2 = right ? b.x - 1 - HEAD : b.x + b.w + 1 + HEAD;
    const isNew = !prev?.calls?.some((o) => o.from === c.from && o.to === c.to && o.label === c.label);
    return (
      <Arrow
        key={`${c.from}-${c.to}-${i}`}
        mid={mid}
        d={`M${x1} ${y} H${x2}`}
        tone={c.tone}
        isNew={isNew}
        label={c.label}
        lx={(x1 + x2) / 2}
        ly={y - 7}
      />
    );
  };

  const sx = (s) => ST[s];
  const midY = ST.y + ST.h / 2;
  const moves = {
    'c-o': { d: `M${sx('closed') + ST.w + 1} ${midY - 8} H${sx('open') - 1 - HEAD}`, lx: (sx('closed') + ST.w + sx('open')) / 2, ly: ST.y - 9, text: 'failures over 50%' },
    'o-h': { d: `M${sx('open') + ST.w + 1} ${midY - 8} H${sx('half') - 1 - HEAD}`, lx: (sx('open') + ST.w + sx('half')) / 2, ly: ST.y - 9, text: 'after 30 s' },
    'h-o': { d: `M${sx('half') - 1} ${midY + 9} H${sx('open') + ST.w + 1 + HEAD}`, lx: (sx('open') + ST.w + sx('half')) / 2, ly: ST.y + ST.h + 16, text: 'a trial fails' },
    // under the OPEN state, entering CLOSED from below
    'h-c': { d: `M${sx('half') + ST.w / 2} ${ST.y + ST.h + 1} V${H - 26} H${sx('closed') + ST.w / 2} V${ST.y + ST.h + 1 + HEAD}`, lx: W / 2, ly: H - 32, text: 'trial calls succeed' },
  };

  return (
    <div className="g-stage">
      <Bar line={f.line} result={f.result} />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
        <Markers id={mid} />

        <Card x={BOX.acc.x} y={BY} w={BOX.acc.w} h={BH} title="Account service" lines={f.acc.lines} tone={f.acc.tone} />
        <Card x={BOX.led.x} y={BY} w={BOX.led.w} h={BH} title="Ledger service" lines={f.led.lines} tone={f.led.tone} />
        <Card x={BOX.cb.x} y={BY} w={BOX.cb.w} h={BH} title="Circuit breaker" lines={[`state: ${NAMES[f.state]}`]} tone={STATE_TONE[f.state]} badge={f.cb?.badge} focus />
        {/* the sliding window: the last 10 calls the breaker has seen */}
        <text x={BOX.cb.x + 10} y={BY + 58} className="mskit-small">last 10 calls</text>
        {f.window.map((c, i) => (
          <rect key={i} x={BOX.cb.x + 10 + i * 12.4} y={BY + 64} width="10" height="16" rx="2" className={`mskit-cell is-${c || 'none'}`} />
        ))}

        {(f.calls || []).map(call)}

        {/* the state machine */}
        <text x="16" y={ST.y - 30} className="mskit-panel-title">Breaker states</text>
        {Object.entries(moves).map(([k, m]) => {
          const on = f.move === k;
          return (
            <g key={k} opacity={on ? 1 : 0.35}>
              <Arrow mid={mid} d={m.d} tone={on ? 'new' : 'none'} isNew={on && prev?.move !== k} width={on ? 2.75 : 1.5} />
              <text x={m.lx} y={m.ly} textAnchor="middle" className="mskit-arrow-label" fill={on ? TONE_COLOR.new : TONE_COLOR.none}>
                {m.text}
              </text>
            </g>
          );
        })}
        {['closed', 'open', 'half'].map((s) => {
          const on = f.state === s;
          const t = STATE_TONE[s];
          return (
            <g key={s} className={on && prev?.state !== s ? 'g-pop' : ''}>
              <rect x={sx(s)} y={ST.y} width={ST.w} height={ST.h} rx="20" className={`breaker-state is-${t} ${on ? 'is-on' : ''}`} />
              <text x={sx(s) + ST.w / 2} y={ST.y + 25} textAnchor="middle" className={`breaker-state-text ${on ? 'is-on' : ''}`}>
                {NAMES[s]}
              </text>
            </g>
          );
        })}
      </svg>
      <SrList
        items={[
          `Breaker state: ${NAMES[f.state]}`,
          `Last calls: ${f.window.filter(Boolean).join(', ') || 'none'}`,
          ...(f.calls || []).map((c) => `${c.from} to ${c.to}: ${c.label}`),
        ]}
      />
    </div>
  );
}
