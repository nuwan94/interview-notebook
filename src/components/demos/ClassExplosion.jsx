import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './OopDemos.css';

const FEATURES = ['Frozen', 'Express', 'Gift', 'Insured', 'Bulk'];

/** Every combination of the features, as the subclass names inheritance would need. */
function subclasses(features) {
  return features.reduce((names, f) => [...names, ...names.map((n) => n + f)], ['']).slice(1).map((n) => `${n}Order`);
}

/** Add features and compare the subclasses needed with the parts needed. */
export function ClassExplosion() {
  const [on, setOn] = useState(['Frozen']);
  const features = FEATURES.filter((f) => on.includes(f));
  const names = subclasses(features);

  return (
    <LiveDemo label="Inheritance or composition: add features and count the classes">
      <b>An order can be any mix of these. Add another.</b>
      <div className="live-actions ce2-pick">
        {FEATURES.map((f) => (
          <button key={f} type="button" className="chip" aria-pressed={on.includes(f)} onClick={() => setOn((o) => (o.includes(f) ? o.filter((x) => x !== f) : [...o, f]))}>{f}</button>
        ))}
      </div>
      <div className="cx" aria-live="polite">
        <div>
          <p><strong className={names.length > 7 ? 'is-bad' : ''}>{names.length}</strong> subclass{names.length === 1 ? '' : 'es'} with inheritance</p>
          <div className="cx-heap">{names.map((n) => <code key={n}>{n}</code>)}</div>
        </div>
        <div>
          <p><strong className="is-ok">{features.length}</strong> part{features.length === 1 ? '' : 's'} with composition</p>
          <div className="cx-order">
            <b>Order</b>
            {features.map((f) => <code key={f}>{f}</code>)}
          </div>
        </div>
      </div>
      <p className="live-small">With inheritance, each new feature doubles the combinations. With composition, it is one more class to plug in.</p>
    </LiveDemo>
  );
}
