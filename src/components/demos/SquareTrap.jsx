import { useState } from 'react';
import { LiveDemo, LiveSlider } from './LiveDemo.jsx';
import './SolidDemos.css';

const UNIT = 24;
const MAX = 8;

/** The caller resizes a "rectangle" with two sliders. When the object is really a square, one slider moves both sides. */
export function SquareTrap() {
  const [square, setSquare] = useState(false);
  const [asked, setAsked] = useState({ w: 6, h: 3 }); // what the caller set, one side at a time
  const [real, setReal] = useState({ w: 6, h: 3 });

  const change = (side, value) => {
    setAsked((a) => ({ ...a, [side]: value }));
    setReal((r) => (square ? { w: value, h: value } : { ...r, [side]: value }));
  };
  const swap = (toSquare) => {
    setSquare(toSquare);
    setAsked({ w: 6, h: 3 });
    // the same two calls, setWidth(6) then setHeight(3), on the other object
    setReal(toSquare ? { w: 3, h: 3 } : { w: 6, h: 3 });
  };
  const want = asked.w * asked.h;
  const got = real.w * real.h;
  const kept = asked.w === real.w && asked.h === real.h;

  return (
    <LiveDemo label="Liskov substitution: resize a rectangle that may really be a square">
      <div className="st-code"><code>Rectangle r = new {square ? 'Square' : 'Rectangle'}();</code></div>
      <div className="live-actions sd-top" role="group" aria-label="Object">
        <button type="button" className="chip" aria-pressed={!square} onClick={() => swap(false)}>give me a Rectangle</button>
        <button type="button" className="chip" aria-pressed={square} onClick={() => swap(true)}>give me a Square</button>
      </div>
      <div className="st">
        <svg viewBox={`-4 -4 ${MAX * UNIT + 8} ${MAX * UNIT + 8}`} role="img" aria-label={`You asked for ${asked.w} by ${asked.h}. The object is ${real.w} by ${real.h}.`}>
          <rect className={kept ? 'is-ok' : 'is-bad'} width={real.w * UNIT} height={real.h * UNIT} />
          <rect className="is-asked" width={asked.w * UNIT} height={asked.h * UNIT} />
        </svg>
        <div>
          <LiveSlider label="r.setWidth" min={1} max={MAX} step={1} value={asked.w} onChange={(v) => change('w', v)} />
          <LiveSlider label="r.setHeight" min={1} max={MAX} step={1} value={asked.h} onChange={(v) => change('h', v)} />
          <p className="st-area" aria-live="polite">
            You expect area <strong>{want}</strong>. You get <strong className={got === want ? 'is-ok' : 'is-bad'}>{got}</strong>.
          </p>
          <p className="st-why">{kept ? (square ? 'It fits only while both sides are equal.' : 'Each call changes one side, as promised.') : 'The last call also changed the other side. The type said Rectangle, but the promise is broken.'}</p>
        </div>
      </div>
      <p className="live-small">The dashed line is what the caller asked for. The filled shape is the real object.</p>
    </LiveDemo>
  );
}
