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
