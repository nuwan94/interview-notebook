import './LiveCode.css';

/** Code whose lines can be marked: ran, skipped, wrong. lines: [[text, tone?, note?], ...] */
export function LiveCode({ lines, label }) {
  return (
    <ol className="live-code" aria-label={label}>
      {lines.map(([text, tone, note], i) => (
        <li key={i} className={tone ? `is-${tone}` : undefined}><code>{text || ' '}</code>{note && <b>{note}</b>}</li>
      ))}
    </ol>
  );
}
