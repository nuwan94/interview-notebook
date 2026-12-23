import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './OopDemos.css';

const START = { quantity: 12, bins: ['A1', 'A2', 'A3'] };
const GUARDS = [
  { id: 'hidden', text: 'Make the field private' },
  { id: 'check', text: 'Check the amount in remove()' },
  { id: 'copy', text: 'Return List.copyOf(bins)' },
];
const ATTACKS = [
  { id: 'field', code: 'stock.quantity = -5;', guard: 'hidden', change: () => ({ quantity: -5 }), hit: 'Minus five boxes. Nothing stopped it.', saved: 'Does not compile: quantity is private.' },
  { id: 'remove', code: 'stock.remove(50);', guard: 'check', change: (s) => ({ quantity: s.quantity - 50 }), hit: 'It took 50 boxes, and there were not that many.', saved: 'IllegalArgumentException: bad quantity.' },
  { id: 'bins', code: 'stock.bins().clear();', guard: 'copy', change: () => ({ bins: [] }), hit: 'The caller emptied your private list.', saved: 'UnsupportedOperationException: the copy cannot change.' },
];

/** Attack an object from outside, then switch on defences until every attack fails. */
export function StockAttack() {
  const [on, setOn] = useState({});
  const [stock, setStock] = useState(START);
  const [last, setLast] = useState(null);
  const broken = stock.quantity < 0 || stock.bins.length === 0;

  const attack = (a) => {
    setLast(a);
    setStock(on[a.guard] ? START : { ...START, ...a.change(START) });
  };
  const flip = (id) => {
    setOn((o) => ({ ...o, [id]: !o[id] }));
    setStock(START);
    setLast(null);
  };
  const safe = GUARDS.every((g) => on[g.id]);

  return (
    <LiveDemo label="Break the stock object, then protect it">
      <div className={`sa-shelf ${broken ? 'is-broken' : ''}`}>
        <div className="sa-count"><strong>{stock.quantity}</strong> boxes</div>
        <div className="sa-boxes" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => <i key={i} className={stock.quantity < 0 ? 'is-gone' : ''} />)}
        </div>
        <div className="sa-bins">{stock.bins.length ? stock.bins.map((b) => <span key={b}>bin {b}</span>) : <b>no bins left</b>}</div>
      </div>
      <p className="dl-why" aria-live="polite">
        {last ? (
          <><b className={broken ? 'is-bad' : 'is-ok'}>{broken ? 'Broken.' : 'Blocked.'}</b> {broken ? last.hit : last.saved}</>
        ) : safe ? 'All three defences are on. Try to break it now.' : 'You are the caller. Try to break this object.'}
      </p>
      <div className="sa-cols">
        <div>
          <b>Attack</b>
          {ATTACKS.map((a) => <button key={a.id} type="button" className="btn" onClick={() => attack(a)}><code>{a.code}</code></button>)}
        </div>
        <div>
          <b>Defend</b>
          {GUARDS.map((g) => <button key={g.id} type="button" className="chip" aria-pressed={!!on[g.id]} onClick={() => flip(g.id)}>{g.text}</button>)}
        </div>
      </div>
    </LiveDemo>
  );
}
