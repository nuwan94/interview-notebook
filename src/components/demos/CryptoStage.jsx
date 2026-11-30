// Picture for the encryption walk-through: the sender on the left, the receiver on the right, the network in the
// middle with each message drawn as a card on the wire, and the listener (Eve, or Mallory who changes traffic)
// under the wire with a dashed tap to it. Each party holds its keys (coloured by kind) and the data it has.
//
// Frame: { line, result: { text, tone }, focus: ['left', 'wire', 'right', 'eve'],
//          left: Party, right: Party, eve: Party & { tap }, wire: [{ label, text, tone, dir: 'right' | 'left' }], note }
// Party: { name, tone, items: [Item] }
// Item kinds (shared with AuthStage):
//   { kind: 'key', text, key: 'shared' | 'secret' | 'private' | 'public', gone }   a key on the party's key ring
//   { kind: 'doc', label, text, tone }                                             a piece of data, such as a message
//   { kind: 'check', text, ok: true | false | null }                               a check and its outcome
//   { kind: 'line', text, tone }                                                   one plain sentence
//   { kind: 'cookie', text, sub }  { kind: 'token', parts, claims }  { kind: 'table', cols, widths, rows }

import './CryptoStage.css';

export const HEAD = 10; // arrowhead length
export const TONE = {
  ok: 'var(--color-ok)',
  bad: 'var(--color-bad)',
  warn: 'var(--color-warn)',
  new: 'var(--color-pen)',
  none: '#8795a8',
};
const KEY_TONE = { shared: 'new', secret: 'new', private: 'bad', public: 'ok' };
const GAP = 6;

export function Markers({ prefix }) {
  return (
    <defs>
      {Object.entries(TONE).map(([k, c]) => (
        // fixed size (not scaled by stroke width); the line stops at the head's base, the tip touches the card
        <marker key={k} id={`${prefix}-${k}`} viewBox="0 0 10 10" refX="0" refY="5" markerWidth={HEAD} markerHeight={HEAD} markerUnits="userSpaceOnUse" orient="auto">
          <path d="M0 1L10 5L0 9z" fill={c} />
        </marker>
      ))}
    </defs>
  );
}

const itemKey = (it) => it.id || `${it.kind}:${it.label || ''}:${it.text || ''}:${(it.claims || []).join()}`;

function itemHeight(it) {
  switch (it.kind) {
    case 'key':
      return 22;
    case 'doc':
    case 'cookie':
      return 40;
    case 'check':
      return 20;
    case 'token':
      return 28 + (it.claims || []).length * 16;
    case 'table':
      return 20 + Math.max(1, it.rows.length) * 20;
    default:
      return 18;
  }
}

function Item({ it, x, y, w }) {
  const tone = it.tone || 'none';
  switch (it.kind) {
    case 'key': {
      const c = TONE[it.tone || KEY_TONE[it.key] || 'new'];
      return (
        <g opacity={it.gone ? 0.75 : 1}>
          <rect x={x} y={y} width={w} height={22} rx="11" className="cs-key-chip" stroke={c} strokeDasharray={it.gone ? '4 3' : undefined} />
          <circle cx={x + 13} cy={y + 11} r="4.5" fill="none" stroke={c} strokeWidth="2" />
          <path d={`M${x + 17.5} ${y + 11}H${x + 29}M${x + 25} ${y + 11}v4M${x + 29} ${y + 11}v4`} fill="none" stroke={c} strokeWidth="2" />
          <text x={x + 36} y={y + 15} className={`cs-key-text ${it.gone ? 'is-gone' : ''}`}>{it.text}</text>
        </g>
      );
    }
    case 'doc':
      return (
        <g>
          <rect x={x} y={y} width={w} height={40} rx="6" className={`cs-box tone-${tone}`} />
          <text x={x + 9} y={y + 14} className="cs-label">{it.label}</text>
          <text x={x + 9} y={y + 32} className="cs-mono">{it.text}</text>
        </g>
      );
    case 'check': {
      const c = it.ok === true ? TONE.ok : it.ok === false ? TONE.bad : TONE.none;
      return (
        <g>
          <circle cx={x + 9} cy={y + 10} r="8.5" fill={c} />
          <text x={x + 9} y={y + 14} textAnchor="middle" className="cs-mark">{it.ok === true ? '✓' : it.ok === false ? '✗' : '?'}</text>
          <text x={x + 24} y={y + 14.5} className={`cs-text ${it.ok === false ? 'tone-bad' : ''}`}>{it.text}</text>
        </g>
      );
    }
    case 'cookie':
      return (
        <g>
          <rect x={x} y={y} width={w} height={40} rx="8" className={`cs-box tone-${it.tone || 'warn'}`} />
          <circle cx={x + 14} cy={y + 20} r="8.5" fill="#d9a25b" stroke="#a8742f" strokeWidth="1.5" />
          <circle cx={x + 11} cy={y + 17} r="1.6" fill="#6b4419" />
          <circle cx={x + 17} cy={y + 16} r="1.4" fill="#6b4419" />
          <circle cx={x + 15} cy={y + 23} r="1.6" fill="#6b4419" />
          <text x={x + 28} y={y + 17} className="cs-mono">{it.text}</text>
          <text x={x + 28} y={y + 33} className="cs-label">{it.sub}</text>
        </g>
      );
    case 'token': {
      const seg = w / 3;
      const tones = ['bad', 'new', 'ok'];
      const names = ['header', 'claims', 'signature'];
      return (
        <g>
          {it.parts.map((p, i) => (
            <g key={names[i]}>
              <rect x={x + i * seg} y={y} width={seg} height={22} className={`cs-box tone-${it.tone && i === 2 ? it.tone : tones[i]}`} />
              <text x={x + i * seg + seg / 2} y={y + 15} textAnchor="middle" className="cs-mono is-small">{p}</text>
            </g>
          ))}
          {(it.claims || []).map((c, i) => (
            <text key={c} x={x + seg + 4} y={y + 38 + i * 16} className="cs-mono is-small">{c}</text>
          ))}
          {(it.claims || []).length > 0 && (
            <path d={`M${x + seg} ${y + 22}V${y + 26 + it.claims.length * 16}`} stroke={TONE.new} strokeWidth="2" />
          )}
          {(it.claims || []).length > 0 && (
            <text x={x + 2} y={y + 38} className="cs-label">claims:</text>
          )}
        </g>
      );
    }
    case 'table': {
      const widths = it.widths || it.cols.map(() => 1 / it.cols.length);
      const xs = widths.reduce((acc, wd, i) => [...acc, acc[i] + wd * w], [x]);
      return (
        <g>
          {it.cols.map((c, i) => (
            <text key={c} x={xs[i] + 6} y={y + 14} className="cs-th">{c}</text>
          ))}
          <line x1={x} x2={x + w} y1={y + 19.5} y2={y + 19.5} className="cs-rule" />
          {it.rows.length === 0 && (
            <text x={x + 6} y={y + 35} className="cs-empty">{it.empty || '(empty)'}</text>
          )}
          {it.rows.map((r, ri) => (
            <g key={r.id || r.cells.join()}>
              <rect x={x} y={y + 20 + ri * 20} width={w} height={20} rx="3" className={`cs-row tone-${r.tone || 'none'}`} />
              {r.cells.map((c, ci) => (
                <text key={ci} x={xs[ci] + 6} y={y + 34 + ri * 20} className={`cs-mono is-small ${r.gone ? 'is-gone' : ''}`}>{c}</text>
              ))}
            </g>
          ))}
        </g>
      );
    }
    default:
      return (
        <text x={x + 2} y={y + 13} className={`cs-text tone-${tone}`}>{it.text}</text>
      );
  }
}

// A party: a panel with a title and a column of items. Items that were not in the previous frame pop in.
export function Party({ party, prev, x, y, w, h, dim }) {
  if (!party) return null;
  const before = new Set(((prev && prev.items) || []).map(itemKey));
  let cy = y + 34;
  return (
    <g className={dim ? 'cs-dim' : ''}>
      <rect x={x} y={y} width={w} height={h} rx="10" className={`cs-panel tone-${party.tone || 'none'}`} />
      <text x={x + 12} y={y + 22} className={`cs-panel-title tone-${party.tone || 'none'}`}>{party.name}</text>
      {party.items.map((it) => {
        const top = cy;
        cy += itemHeight(it) + GAP;
        const isNew = prev && !before.has(itemKey(it));
        return (
          <g key={itemKey(it)} className={isNew ? 'g-pop' : ''}>
            <Item it={it} x={x + 10} y={top} w={w - 20} />
          </g>
        );
      })}
    </g>
  );
}

// A message on the wire between two panels: a horizontal arrow from one edge to the other, with the message card
// sitting on it. The arrow stops one head-length before the target panel.
export function Wire({ msg, prevMsgs, y, xa, xb, cx, cw, prefix, dim }) {
  const isNew = !(prevMsgs || []).some((p) => p.text === msg.text && p.dir === msg.dir && p.label === msg.label);
  const tone = msg.tone || 'ok';
  const right = msg.dir !== 'left';
  const x1 = right ? xa : xb;
  const x2 = right ? xb - HEAD : xa + HEAD;
  const mid = y + 20;
  return (
    <g className={dim ? 'cs-dim' : ''}>
      <g className={`g-edge ${isNew ? 'is-new' : ''}`}>
        <path d={`M${x1} ${mid}H${x2}`} pathLength="1" className="g-edge-line" stroke={TONE[tone]} fill="none" markerEnd={`url(#${prefix}-${tone})`} />
      </g>
      <g className={isNew ? 'g-pop' : ''}>
        <rect x={cx} y={y} width={cw} height={40} rx="6" className={`cs-box tone-${msg.cardTone || (tone === 'bad' ? 'bad' : 'none')}`} />
        <text x={cx + 9} y={y + 14} className="cs-label">{msg.label} {right ? '→' : '←'}</text>
        <text x={cx + 9} y={y + 32} className="cs-mono">{msg.text}</text>
      </g>
    </g>
  );
}

export function Bar({ f }) {
  return (
    <div className="cs-bar">
      {f.line && <code className="cs-line">{f.line}</code>}
      {f.result && (
        <span className="cs-result" style={{ background: TONE[f.result.tone] || TONE.new }}>
          {f.result.text}
        </span>
      )}
    </div>
  );
}

const W = 640;
const H = 300;
const LEFT = { x: 12, y: 12, w: 196, h: 276 };
const RIGHT = { x: 432, y: 12, w: 196, h: 276 };
const EVE = { x: 236, y: 156, w: 168, h: 132 };
const PACKET = { x: 240, w: 160, y0: 44, step: 52 };

export function CryptoStage({ frames, index, label }) {
  const f = frames[index];
  const prev = index > 0 ? frames[index - 1] : null;
  const focus = new Set(f.focus || []);
  const dim = (slot) => focus.size > 0 && !focus.has(slot);
  const wire = f.wire || [];
  const lastBottom = wire.length ? PACKET.y0 + (wire.length - 1) * PACKET.step + 40 : 0;
  const eveTone = (f.eve && f.eve.tone) || 'warn';

  return (
    <div className="g-stage cs-stage">
      <Bar f={f} />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
        <Markers prefix="cs-arrow" />
        <text x={W / 2} y={30} textAnchor="middle" className="cs-zone">Network: anyone can see it</text>

        <Party party={f.left} prev={prev && prev.left} {...LEFT} dim={dim('left')} />
        <Party party={f.right} prev={prev && prev.right} {...RIGHT} dim={dim('right')} />

        {/* the listener taps the wire from below, so the tap never crosses a message card */}
        {f.eve && wire.length > 0 && f.eve.tap !== false && (
          <path d={`M${W / 2} ${lastBottom + 2}V${EVE.y - 2}`} className={`cs-tap ${dim('eve') ? 'cs-dim' : ''}`} stroke={TONE[eveTone]} />
        )}
        <Party party={f.eve} prev={prev && prev.eve} {...EVE} dim={dim('eve')} />

        {wire.map((m, i) => (
          <Wire
            key={`${m.label}-${m.dir}-${m.text}`}
            msg={m}
            prevMsgs={prev && prev.wire}
            y={PACKET.y0 + i * PACKET.step}
            xa={LEFT.x + LEFT.w}
            xb={RIGHT.x}
            cx={PACKET.x}
            cw={PACKET.w}
            prefix="cs-arrow"
            dim={dim('wire')}
          />
        ))}
      </svg>
    </div>
  );
}
