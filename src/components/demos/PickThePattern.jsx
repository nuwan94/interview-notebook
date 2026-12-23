import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './PatternDemos.css';

const CASES = [
  { need: 'The bank’s old library takes dollars as a double. Your code uses Money everywhere.', options: ['Decorator', 'Adapter', 'Facade', 'Factory'], pick: 'Adapter', why: 'The interfaces do not fit, so you translate between them.' },
  { need: 'There are two shipping prices. They have not changed in five years.', options: ['Strategy', 'Abstract factory', 'State', 'A plain if'], pick: 'A plain if', why: 'Nothing varies, so a pattern would only add classes. This is the answer people forget.' },
  { need: 'Placing an order calls stock, tax, payment and shipping. The controller should make one call.', options: ['Facade', 'Observer', 'Proxy', 'Builder'], pick: 'Facade', why: 'One simple entrance to a complicated subsystem.' },
  { need: 'Users want to undo their last five changes to the cart.', options: ['Strategy', 'Singleton', 'Command', 'Adapter'], pick: 'Command', why: 'Each change becomes an object that knows how to undo itself.' },
  { need: 'Load a customer’s orders only if somebody really looks at them.', options: ['Proxy', 'Decorator', 'Template method', 'Builder'], pick: 'Proxy', why: 'A stand-in controls access and loads the real thing when needed. Hibernate does this.' },
  { need: 'A search request has two required fields and eleven optional ones.', options: ['Factory', 'Builder', 'Composite', 'A constructor'], pick: 'Builder', why: 'Named steps are readable. A constructor with thirteen parameters is not.' },
];

/** A problem, four options, one answer. Sometimes the answer is no pattern. */
export function PickThePattern() {
  const [at, setAt] = useState(0);
  const [guess, setGuess] = useState(null);
  const [right, setRight] = useState(0);
  const c = CASES[at];

  if (!c) {
    return (
      <LiveDemo label="Pick the pattern">
        <div className="pp-over">
          <p><strong>{right} of {CASES.length}</strong> on the first try</p>
          <button type="button" className="btn primary" onClick={() => { setAt(0); setRight(0); }}>Play again</button>
        </div>
      </LiveDemo>
    );
  }
  const choose = (o) => {
    setGuess(o);
    if (o === c.pick) setRight(right + 1);
  };
  return (
    <LiveDemo label="Pick the pattern that fits the problem">
      <p className="pp-need">{c.need}</p>
      <div className="pp-options">
        {c.options.map((o) => (
          <button key={o} type="button" disabled={guess !== null} onClick={() => choose(o)} className={guess === null ? '' : o === c.pick ? 'is-right' : o === guess ? 'is-wrong' : ''}>{o}</button>
        ))}
      </div>
      <div className="pp-why" aria-live="polite">
        {guess !== null && (
          <>
            <p><b>{guess === c.pick ? 'Right.' : `${c.pick} fits better.`}</b> {c.why}</p>
            <button type="button" className="btn primary" onClick={() => { setAt(at + 1); setGuess(null); }}>{at + 1 < CASES.length ? 'Next problem' : 'See the score'}</button>
          </>
        )}
      </div>
      <p className="live-small">Problem {at + 1} of {CASES.length}</p>
    </LiveDemo>
  );
}
