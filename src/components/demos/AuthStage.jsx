// Picture for the authentication walk-through: the client on the left (what it holds: a credential, a cookie or a
// token), the server top right (the checks it runs), and the thing the server relies on bottom right (a policy
// table, the session store or the token issuer). Requests and responses are cards on the wires between them.
//
// Frame: { line, result: { text, tone }, focus: ['client', 'server', 'store', 'top', 'bottom', 'link'],
//          client: Party, server: Party, store: Party,
//          top: [msg], bottom: [msg],          msg = { label, text, tone, dir: 'right' | 'left' }
//          link: { label, tone, dir: 'down' | 'up' | 'none' },   the call between server and store
//          note }
// Party items use the same kinds as CryptoStage (line, check, cookie, token, table, key, doc).

import { Bar, HEAD, Markers, Party, TONE, Wire } from './CryptoStage.jsx';

const W = 640;
const H = 300;
const CLIENT = { x: 12, y: 12, w: 196, h: 276 };
const SERVER = { x: 432, y: 12, w: 196, h: 120 };
const STORE = { x: 432, y: 170, w: 196, h: 118 };
const CARD = { x: 240, w: 160 };
const TOP = { y0: 26, step: 50 };
const BOTTOM = { y0: 200, step: 46 };

export function AuthStage({ frames, index, label }) {
  const f = frames[index];
  const prev = index > 0 ? frames[index - 1] : null;
  const focus = new Set(f.focus || []);
  const dim = (slot) => focus.size > 0 && !focus.has(slot);
  const link = f.link;
  const lx = SERVER.x + SERVER.w / 2;
  const linkNew = link && !(prev && prev.link && prev.link.label === link.label);

  const wires = (list, place, prevList, slot) =>
    (list || []).map((m, i) => (
      <Wire
        key={`${slot}-${m.label}-${m.dir}-${m.text}`}
        msg={m}
        prevMsgs={prevList}
        y={place.y0 + i * place.step}
        xa={CLIENT.x + CLIENT.w}
        xb={SERVER.x}
        cx={CARD.x}
        cw={CARD.w}
        prefix="as-arrow"
        dim={dim(slot)}
      />
    ));

  return (
    <div className="g-stage cs-stage">
      <Bar f={f} />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
        <Markers prefix="as-arrow" />

        <Party party={f.client} prev={prev && prev.client} {...CLIENT} dim={dim('client')} />
        <Party party={f.server} prev={prev && prev.server} {...SERVER} dim={dim('server')} />
        <Party party={f.store} prev={prev && prev.store} {...STORE} dim={dim('store')} />

        {/* the call between the server and its store runs straight down the gap between the two panels */}
        {link && (
          <g className={`g-edge ${linkNew && link.dir !== 'none' ? 'is-new' : ''} ${dim('link') ? 'cs-dim' : ''}`}>
            {link.dir === 'none' ? (
              // no call: a dashed line with no arrowhead
              <path d={`M${lx} ${SERVER.y + SERVER.h + 2}V${STORE.y - 2}`} className="cs-tap" stroke={TONE[link.tone || 'none']} />
            ) : (
              <path
                d={link.dir === 'up' ? `M${lx} ${STORE.y}V${SERVER.y + SERVER.h + HEAD}` : `M${lx} ${SERVER.y + SERVER.h}V${STORE.y - HEAD}`}
                pathLength="1"
                className="g-edge-line"
                stroke={TONE[link.tone || 'ok']}
                fill="none"
                markerEnd={`url(#as-arrow-${link.tone || 'ok'})`}
              />
            )}
            <text x={lx - 8} y={(SERVER.y + SERVER.h + STORE.y) / 2 + 4} textAnchor="end" className="cs-link-label" fill={TONE[link.tone || 'ok']}>
              {link.label}
            </text>
          </g>
        )}

        {wires(f.top, TOP, prev && prev.top, 'top')}
        {wires(f.bottom, BOTTOM, prev && prev.bottom, 'bottom')}
      </svg>
    </div>
  );
}
