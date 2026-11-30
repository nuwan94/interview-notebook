import './JwtPartsStage.css';

// Picture of one JWT: the compact string at the top split into its three Base64URL parts, each part decoded in a
// card underneath (header, payload, signature), and the receiver's checks at the bottom as a row of results.
//
// Frame: { line, result: { text, tone }, strip: [header, payload, signature] (encoded text, '' for none),
//          header: [{ k, v, tone }], payload: [{ k, v, tone }], sig: { lines: [text], tone, empty },
//          tags: { header, payload, sig } (short caption per card), checks: { title, items: [{ t, s }] },
//          focus: ['header' | 'payload' | 'sig' | 'checks'], note }
//   row and signature tone: none | new | ok | warn | bad;  check s: ok | bad | wait

const W = 640;
const HEAD = 9;
const PART = [
  { key: 'header', title: 'Header', x: 20, w: 160 },
  { key: 'payload', title: 'Payload (claims)', x: 200, w: 240 },
  { key: 'sig', title: 'Signature', x: 460, w: 160 },
];
const STRIP_Y = 14;
const STRIP_H = 32;
const CARD_Y = 72;
const ROW = 18;
const TONE = {
  ok: 'var(--color-ok)',
  bad: 'var(--color-bad)',
  warn: 'var(--color-warn)',
  new: 'var(--color-pen)',
  wait: '#8d9bb0',
};
const MARK = { ok: '✓', bad: '✗', wait: '…', warn: '!' };

const fit = (text, px, room) => (String(text).length * px > room ? { textLength: room, lengthAdjust: 'spacingAndGlyphs' } : {});
const rowsOf = (fr, key) => (key === 'sig' ? fr.sig?.lines || [] : fr[key] || []);

export function JwtPartsStage({ frames, index, label }) {
  const f = frames[index];
  const prev = index > 0 ? frames[index - 1] : null;
  const focus = new Set(f.focus || []);
  const dim = (k) => focus.size > 0 && !focus.has(k);

  const maxRows = Math.max(...frames.map((x) => Math.max(...PART.map((p) => rowsOf(x, p.key).length))));
  const cardH = 34 + maxRows * ROW;
  const checkY = CARD_Y + cardH + 34;
  // lay the check chips out in rows that fit the panel
  const chips = [];
  let cx = 32;
  let row = 0;
  (f.checks?.items || []).forEach((it) => {
    const w = it.t.length * 7.2 + 30;
    if (cx + w > W - 30) {
      cx = 32;
      row += 1;
    }
    chips.push({ ...it, x: cx, y: checkY + 34 + row * 32, w });
    cx += w + 10;
  });
  const maxChipRows = Math.max(1, ...frames.map((x) => {
    let c = 32;
    let r = 1;
    (x.checks?.items || []).forEach((it) => {
      const w = it.t.length * 7.2 + 30;
      if (c + w > W - 30) {
        c = 32;
        r += 1;
      }
      c += w + 10;
    });
    return r;
  }));
  const checkH = 34 + maxChipRows * 32 + 6;
  const H = checkY + checkH + 12;
  const stripChanged = (i) => prev && prev.strip?.[i] !== f.strip?.[i];

  return (
    <div className="g-stage jp-stage">
      <div className="jp-bar">
        {f.line && <code className="jp-line">{f.line}</code>}
        {f.result && (
          <span className="jp-result" style={{ background: TONE[f.result.tone] || TONE.new }}>
            {f.result.text}
          </span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
        <defs>
          <marker id="jp-arrow" viewBox="0 0 10 10" refX="0" refY="5" markerWidth={HEAD} markerHeight={HEAD} markerUnits="userSpaceOnUse" orient="auto">
            <path d="M0 1L10 5L0 9z" fill="#6b7687" />
          </marker>
        </defs>

        {/* the token as it travels: three encoded parts joined by dots */}
        {PART.map((p, i) => {
          const text = f.strip?.[i] || '';
          return (
            <g key={`strip-${p.key}`} opacity={dim(p.key) ? 0.45 : 1} className={stripChanged(i) ? 'g-pop' : ''}>
              <rect x={p.x} y={STRIP_Y} width={p.w} height={STRIP_H} rx="6" className={`jp-seg jp-seg-${p.key} ${text ? '' : 'is-empty'}`} />
              <text x={p.x + p.w / 2} y={STRIP_Y + 21} textAnchor="middle" className={`jp-seg-text ${text ? '' : 'is-empty'}`} {...fit(text || '(empty)', 7.3, p.w - 16)}>
                {text || '(empty)'}
              </text>
              {i < 2 && (
                <text x={p.x + p.w + 10} y={STRIP_Y + 24} textAnchor="middle" className="jp-dot">.</text>
              )}
              {/* a short link from the encoded part to its decoded card */}
              <line x1={p.x + p.w / 2} y1={STRIP_Y + STRIP_H + 2} x2={p.x + p.w / 2} y2={CARD_Y - 2} className="jp-link" />
            </g>
          );
        })}

        {/* decoded cards */}
        {PART.map((p) => {
          const rows = p.key === 'sig' ? (f.sig?.lines || []).map((t) => ({ t, tone: f.sig?.tone })) : (f[p.key] || []).map((r) => ({ t: `${r.k}: ${r.v}`, tone: r.tone }));
          const tag = f.tags?.[p.key];
          const empty = p.key === 'sig' && f.sig?.empty;
          return (
            <g key={p.key} opacity={dim(p.key) ? 0.45 : 1}>
              <rect x={p.x} y={CARD_Y} width={p.w} height={cardH} rx="8" className={`jp-card jp-card-${p.key} ${focus.has(p.key) ? 'is-focus' : ''} ${empty ? 'is-empty' : ''}`} />
              <text x={p.x + 10} y={CARD_Y + 20} className="jp-card-title">{p.title}</text>
              {tag && (
                <text x={p.x + p.w - 10} y={CARD_Y + 20} textAnchor="end" className={`jp-tag tone-${tag.tone || 'none'}`}>
                  {tag.text}
                </text>
              )}
              {rows.map((r, k) => {
                const y = CARD_Y + 30 + k * ROW;
                const before = prev ? rowsOf(prev, p.key) : [];
                const beforeText = before.map((b) => (typeof b === 'string' ? b : `${b.k}: ${b.v}`));
                const fresh = prev && !beforeText.includes(r.t);
                return (
                  <g key={r.t} className={fresh ? 'g-pop' : ''}>
                    {r.tone && r.tone !== 'none' && (
                      <rect x={p.x + 5} y={y} width={p.w - 10} height={ROW - 2} rx="4" className={`jp-row-bg tone-${r.tone}`} />
                    )}
                    <text x={p.x + 10} y={y + 12.5} className={`jp-row tone-${r.tone || 'none'}`} {...fit(r.t, 7.1, p.w - 20)}>
                      {r.t}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* the receiver and its checks */}
        <g opacity={dim('checks') ? 0.45 : 1}>
          {f.checks && (
            <path d={`M${W / 2} ${CARD_Y + cardH + 4} L${W / 2} ${checkY - 2 - HEAD}`} className="jp-flow" markerEnd="url(#jp-arrow)" />
          )}
          <rect x="14" y={checkY} width={W - 28} height={checkH} rx="10" className={`jp-panel ${f.checks ? '' : 'is-empty'}`} />
          <text x="30" y={checkY + 22} className="jp-panel-title">{f.checks?.title || 'Not sent to anyone yet'}</text>
          {chips.map((c) => (
            <g key={c.t} className={prev && !(prev.checks?.items || []).some((p) => p.t === c.t && p.s === c.s) ? 'g-pop' : ''}>
              <rect x={c.x} y={c.y} width={c.w} height={24} rx="12" className={`jp-chip tone-${c.s}`} />
              <text x={c.x + 12} y={c.y + 16.5} className={`jp-chip-mark tone-${c.s}`}>{MARK[c.s] || ''}</text>
              <text x={c.x + 26} y={c.y + 16.5} className="jp-chip-text">{c.t}</text>
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
