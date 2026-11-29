import { useId } from 'react';
import './MsStageKit.css';

// Shared parts for the microservice and distributed systems stages (QuorumStage, RaftStage, HashRingStage,
// BreakerStage, OutboxStage, StranglerStage, DbSplitStage, ContractStage). Classes start with mskit-.

export const HEAD = 9; // arrowhead length in viewBox units
export const TONES = ['ok', 'bad', 'warn', 'new', 'none'];
export const TONE_COLOR = {
  ok: 'var(--color-ok)',
  bad: 'var(--color-bad)',
  warn: 'var(--color-warn)',
  new: 'var(--color-pen)',
  none: '#7b8697',
};
export const toneOf = (t) => (TONE_COLOR[t] ? t : 'none');

/** A unique prefix for marker ids, so two stages on one page do not share markers. */
export function useMarkerId() {
  return `mskit-${useId().replace(/:/g, '')}`;
}

/** Fixed-size arrowheads (not scaled by stroke width), one per tone. The path ends at the head's base. */
export function Markers({ id }) {
  return (
    <defs>
      {TONES.map((t) => (
        <marker key={t} id={`${id}-${t}`} viewBox="0 0 10 10" refX="0" refY="5" markerWidth={HEAD} markerHeight={HEAD} markerUnits="userSpaceOnUse" orient="auto">
          <path d="M0 1L10 5L0 9z" fill={TONE_COLOR[t]} />
        </marker>
      ))}
    </defs>
  );
}

/** The bar above the picture: the current action as code and the result as a coloured pill. */
export function Bar({ line, result }) {
  if (!line && !result) return null;
  return (
    <div className="mskit-bar">
      {line && <code className="mskit-line">{line}</code>}
      {result && (
        <span className="mskit-result" style={{ background: TONE_COLOR[toneOf(result.tone)] }}>
          {result.text}
        </span>
      )}
    </div>
  );
}

/** An arrow along path d. The caller ends the path one HEAD short of the target. */
export function Arrow({ mid, d, tone = 'none', isNew, dim, dashed, label, lx, ly, anchor = 'middle', width = 2 }) {
  const t = toneOf(tone);
  return (
    <g className={`g-edge ${isNew ? 'is-new' : ''}`} opacity={dim ? 0.2 : 1}>
      <path
        d={d}
        pathLength="1"
        className="g-edge-line"
        stroke={TONE_COLOR[t]}
        strokeWidth={width}
        strokeDasharray={dashed && !isNew ? '5 4' : undefined}
        fill="none"
        markerEnd={`url(#${mid}-${t})`}
      />
      {label && (
        <text x={lx} y={ly} textAnchor={anchor} className="mskit-arrow-label" fill={TONE_COLOR[t]}>
          {label}
        </text>
      )}
    </g>
  );
}

/** A card with a title, up to a few short lines and an optional badge. */
export function Card({ x, y, w, h, tone = 'none', title, lines = [], badge, focus, dim, isNew, mono = true }) {
  const t = toneOf(tone);
  const badgeW = badge ? badge.length * 6.4 + 14 : 0;
  return (
    <g className={isNew ? 'g-pop' : ''} opacity={dim ? 0.35 : 1}>
      <rect x={x} y={y} width={w} height={h} rx="8" className={`mskit-card is-${t} ${focus ? 'is-focus' : ''}`} />
      {title && (
        <text x={x + 10} y={y + 19} className="mskit-card-title">
          {title}
        </text>
      )}
      {lines.map((ln, i) => (
        <text key={i} x={x + 10} y={y + 37 + i * 16} className={mono ? 'mskit-card-mono' : 'mskit-card-text'}>
          {ln}
        </text>
      ))}
      {badge && (
        <g transform={`translate(${x + w - badgeW - 6} ${y - 9})`}>
          <rect width={badgeW} height="18" rx="9" fill={TONE_COLOR[t]} />
          <text x={badgeW / 2} y="13" textAnchor="middle" className="mskit-badge">
            {badge}
          </text>
        </g>
      )}
    </g>
  );
}

/** A titled panel behind a group of cards. */
export function Panel({ x, y, w, h, title, dashed, tone }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="10" className={`mskit-panel ${dashed ? 'is-dashed' : ''} ${tone ? `is-${tone}` : ''}`} />
      {title && (
        <text x={x + 12} y={y + 22} className="mskit-panel-title">
          {title}
        </text>
      )}
    </g>
  );
}

/** A screen-reader list of what the picture shows. */
export function SrList({ items }) {
  return (
    <ul className="sr-only">
      {items.filter(Boolean).map((s, i) => (
        <li key={i}>{s}</li>
      ))}
    </ul>
  );
}
