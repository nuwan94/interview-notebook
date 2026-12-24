import { useLayoutEffect, useRef } from 'react';
import './LiveDemo.css';

/** The paper frame for a hands-on demo that has no player: the reader changes something and sees what follows. */
export function LiveDemo({ label, children }) {
  const ref = useRef(null);

  // keep the ruled lines of the page registered with the text after the figure
  useLayoutEffect(() => {
    const el = ref.current;
    const fit = () => {
      const lh = parseFloat(getComputedStyle(document.documentElement).fontSize) * 2;
      el.style.marginBottom = '0px';
      const h = el.getBoundingClientRect().height;
      el.style.marginBottom = `${lh + Math.ceil(h / lh) * lh - h}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <figure ref={ref} className="demo live" data-noread aria-label={label}>
      <div className="live-body">{children}</div>
    </figure>
  );
}

/** A labelled slider with its value beside it. */
export function LiveSlider({ label, value, show = String(value), ...range }) {
  return (
    <label className="live-slider">
      <span>{label}</span>
      <input type="range" value={value} aria-valuetext={show} {...range} onChange={(e) => range.onChange(Number(e.target.value))} />
      <output>{show}</output>
    </label>
  );
}

/** A row of choices where exactly one is on. options: [[id, label], ...] */
export function LiveChoice({ label, options, value, onChange }) {
  return (
    <div className="live-choice" role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} type="button" className="chip" aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>
      ))}
    </div>
  );
}

/** One on/off switch. */
export function LiveToggle({ on, onChange, children }) {
  return <button type="button" className="chip live-toggle" aria-pressed={on} onClick={() => onChange(!on)}>{children}</button>;
}

/** The big numbers that answer "what changed?". items: [[value, label, tone?], ...] */
export function LiveStats({ items }) {
  return (
    <p className="live-stats" aria-live="polite">
      {items.map(([value, label, tone], i) => (
        <span key={i}><strong className={tone ? `is-${tone}` : undefined}>{value}</strong> {label}</span>
      ))}
    </p>
  );
}
