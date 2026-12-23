import { useState } from 'react';
import { OVERLOADS, chooseOverload } from '../../sim/oop.js';
import { LiveDemo } from './LiveDemo.jsx';
import './OopDemos.css';

const ALL = OVERLOADS.map((o) => o.type);
// written out of order, so the winner is not simply the first line
const SHOWN = ['Object', 'long', 'int...', 'int', 'Integer', 'double'];

/** Delete the overload that wins and see which one the compiler falls back to. */
export function OverloadLab() {
  const [present, setPresent] = useState(ALL);
  const chosen = chooseOverload(present);
  const flip = (type) => setPresent((p) => (p.includes(type) ? p.filter((t) => t !== type) : [...p, type]));

  return (
    <LiveDemo label="Overloads: delete methods and see which one the compiler picks">
      <p className="ol-call"><code>print(5);</code></p>
      <div className="ol-list">
        {SHOWN.map((type) => (
          <button key={type} type="button" aria-pressed={present.includes(type)} className={chosen?.type === type ? 'is-won' : ''} onClick={() => flip(type)}>
            <code>void print({type} x)</code>
            <em>{chosen?.type === type ? chosen.how : present.includes(type) ? '' : 'deleted'}</em>
          </button>
        ))}
      </div>
      <p className="dl-why" aria-live="polite">
        {chosen ? <>The compiler picks <b>print({chosen.type})</b>.</> : <b className="is-bad">Nothing fits, so it does not compile.</b>}
      </p>
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={!chosen} onClick={() => flip(chosen.type)}>Delete the winner</button>
        <button type="button" className="btn" disabled={present.length === ALL.length} onClick={() => setPresent(ALL)}>Put them all back</button>
      </div>
    </LiveDemo>
  );
}
