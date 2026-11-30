import { iconComponent } from './icons.jsx';
import './OidcTokensStage.css';

// Picture for "ID token vs access token": the two decoded tokens on the left, the three receivers on the right
// (the web app, the photo API and the provider's userinfo endpoint), and an arrow for each token sent this step.
// Every arrow runs through the empty middle column, so it never crosses a card.
//
// Frame: { line, result: { text, tone }, tokens: { id: [{ k, v, hl }], at: [{ k, v, hl }] },
//          recv: { app: { lines, tone }, api: { lines, tone }, idp: { lines, tone } },
//          sends: [{ from: 'id' | 'at', to: 'app' | 'api' | 'idp', label, tone }], focus: [ids], note }

const W = 640;
const HEAD = 9;
const ROW = 17;
const TOK = { x: 16, w: 236 };
const RECV = { x: 424, w: 200, h: 74 };
const TONE = {
  ok: 'var(--color-ok)',
  bad: 'var(--color-bad)',
  warn: 'var(--color-warn)',
  new: 'var(--color-pen)',
};
const TOKENS = [
  { id: 'id', title: 'ID token', tag: 'who logged in' },
  { id: 'at', title: 'Access token', tag: 'what the app may do' },
];
const RECEIVERS = [
  { id: 'app', title: 'Web app', icon: 'Web app' },
  { id: 'api', title: 'Photo API', icon: 'Photo API' },
  { id: 'idp', title: 'Identity provider', icon: 'Identity provider' },
];

const fit = (text, px, room) => (String(text).length * px > room ? { textLength: room, lengthAdjust: 'spacingAndGlyphs' } : {});

export function OidcTokensStage({ frames, index, label }) {
  const f = frames[index];
  const prev = index > 0 ? frames[index - 1] : null;
  const focus = new Set(f.focus || []);
  (f.sends || []).forEach((s) => {
    focus.add(s.from);
    focus.add(s.to);
  });
  const dim = (id) => focus.size > 0 && !focus.has(id);

  // token cards: heights from the longest claim list in the scene
  const tokH = TOKENS.map((t) => 34 + Math.max(...frames.map((x) => (x.tokens?.[t.id] || []).length)) * ROW + 6);
  const tokY = [16, 16 + tokH[0] + 26];
  const H = Math.max(tokY[1] + tokH[1], 16 + 3 * RECV.h + 2 * 22) + 16;
  const gap = (H - 32 - 3 * RECV.h) / 2;
  const recvY = RECEIVERS.map((_, i) => 16 + i * (RECV.h + gap));
  const tokMid = (id) => {
    const i = TOKENS.findIndex((t) => t.id === id);
    return tokY[i] + tokH[i] / 2;
  };
  const recvMid = (id) => recvY[RECEIVERS.findIndex((r) => r.id === id)] + RECV.h / 2;

  return (
    <div className="g-stage ot-stage">
      <div className="ot-bar">
        {f.line && <code className="ot-line">{f.line}</code>}
        {f.result && (
          <span className="ot-result" style={{ background: TONE[f.result.tone] || TONE.new }}>
            {f.result.text}
          </span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
        <defs>
          {Object.entries(TONE).map(([k, c]) => (
            <marker key={k} id={`ot-arrow-${k}`} viewBox="0 0 10 10" refX="0" refY="5" markerWidth={HEAD} markerHeight={HEAD} markerUnits="userSpaceOnUse" orient="auto">
              <path d="M0 1L10 5L0 9z" fill={c} />
            </marker>
          ))}
        </defs>

        {TOKENS.map((t, i) => {
          const claims = f.tokens?.[t.id] || [];
          return (
            <g key={t.id} opacity={dim(t.id) ? 0.4 : 1}>
              <rect x={TOK.x} y={tokY[i]} width={TOK.w} height={tokH[i]} rx="8" className={`ot-token ot-token-${t.id} ${focus.has(t.id) ? 'is-focus' : ''}`} />
              <text x={TOK.x + 10} y={tokY[i] + 20} className="ot-title">{t.title}</text>
              <text x={TOK.x + TOK.w - 10} y={tokY[i] + 20} textAnchor="end" className="ot-tag">{t.tag}</text>
              {claims.map((c, k) => {
                const y = tokY[i] + 30 + k * ROW;
                const text = `${c.k}: ${c.v}`;
                return (
                  <g key={c.k}>
                    {c.hl && <rect x={TOK.x + 5} y={y} width={TOK.w - 10} height={ROW - 2} rx="4" className={`ot-hl tone-${c.hl}`} />}
                    <text x={TOK.x + 10} y={y + 12} className={`ot-claim ${c.hl ? `tone-${c.hl}` : ''}`} {...fit(text, 7.1, TOK.w - 20)}>
                      {text}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}

        {RECEIVERS.map((r, i) => {
          const info = f.recv?.[r.id] || { lines: [] };
          const Icon = iconComponent(r.icon);
          return (
            <g key={r.id} opacity={dim(r.id) ? 0.4 : 1}>
              <rect x={RECV.x} y={recvY[i]} width={RECV.w} height={RECV.h} rx="8" className={`ot-recv tone-${info.tone || 'none'}`} />
              {Icon && <Icon x={RECV.x + 8} y={recvY[i] + 6} size={18} className="ot-icon" aria-hidden="true" focusable="false" />}
              <text x={RECV.x + 32} y={recvY[i] + 20} className="ot-title">{r.title}</text>
              {info.lines.map((ln, k) => (
                <text key={ln} x={RECV.x + 10} y={recvY[i] + 40 + k * 16} className={`ot-recv-line tone-${info.tone || 'none'}`} {...fit(ln, 6.6, RECV.w - 20)}>
                  {ln}
                </text>
              ))}
            </g>
          );
        })}

        {/* the tokens sent in this step; the curve stays in the empty middle column */}
        {(f.sends || []).map((s) => {
          const x1 = TOK.x + TOK.w + 4;
          const y1 = tokMid(s.from);
          const x2 = RECV.x - 1 - HEAD;
          const y2 = recvMid(s.to);
          const tone = s.tone || 'ok';
          const fresh = !prev || !(prev.sends || []).some((p) => p.from === s.from && p.to === s.to);
          return (
            <g key={`${s.from}-${s.to}`} className={`g-edge ${fresh ? 'is-new' : ''}`}>
              <circle cx={x1} cy={y1} r="3.5" fill={TONE[tone]} />
              <path d={`M${x1} ${y1} C${x1 + 70} ${y1} ${x2 - 70} ${y2} ${x2} ${y2}`} pathLength="1" className="g-edge-line" stroke={TONE[tone]} strokeWidth="2.5" fill="none" markerEnd={`url(#ot-arrow-${tone})`} />
              <text x={(x1 + x2) / 2} y={Math.min(y1, y2) - 8} textAnchor="middle" className="ot-label" {...fit(s.label, 6.7, x2 - x1 - 8)}>
                {s.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
