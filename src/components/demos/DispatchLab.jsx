import { useState } from 'react';
import { CLASSES, MEMBERS, dispatch } from '../../sim/oop.js';
import { LiveDemo } from './LiveDemo.jsx';
import './OopDemos.css';

const NAMES = CLASSES.map((c) => c.name);
const ERROR = 'error';
// a tour of the cases people get wrong; the menus reach every other one
const PUZZLES = [
  ['Product', 'FrozenProduct', 'price()'],
  ['Product', 'FrozenProduct', 'describe()'],
  ['Product', 'PerishableProduct', 'daysLeft()'],
  ['Product', 'FrozenProduct', 'unit'],
  ['Product', 'PerishableProduct', 'label()'],
  ['PerishableProduct', 'FrozenProduct', 'daysLeft()'],
];

function reason({ member, declared, actual, result }) {
  if (result.error) return result.error;
  const kind = MEMBERS[member];
  if (kind !== 'method') return `A ${kind} is chosen from the declared type, ${declared}. The object is not asked.`;
  const start = `The search starts at the real object, ${actual}`;
  return result.winner === actual ? `${start}, and finds ${member} at once.` : `${start}, and climbs until a class has ${member}.`;
}

/** The reader predicts which class answers a call, then sees where Java searched. */
export function DispatchLab() {
  const [at, setAt] = useState(0);
  const [[declared, actual, member], setCall] = useState(PUZZLES[0]);
  const [guess, setGuess] = useState(null);
  const result = dispatch(declared, actual, member);
  const answer = result.error ? ERROR : result.winner;

  const load = (call) => {
    setCall(call);
    setGuess(null);
  };
  const next = () => {
    const i = (at + 1) % PUZZLES.length;
    setAt(i);
    load(PUZZLES[i]);
  };
  const menu = (label, value, options, onPick) => (
    <select aria-label={label} value={value} onChange={(e) => onPick(e.target.value)}>
      {options.map((o) => <option key={o}>{o}</option>)}
    </select>
  );

  return (
    <LiveDemo label="Which one runs? Predict the class that answers a call">
      <div className="dl-code">
        <div>{menu('Declared type', declared, NAMES, (v) => load([v, actual, member]))} p = new {menu('Class of the object', actual, NAMES, (v) => load([declared, v, member]))}();</div>
        <div>p.{menu('Member', member, Object.keys(MEMBERS), (v) => load([declared, actual, v]))};</div>
      </div>
      <p className="dl-ask"><b>Which class answers?</b> Pick one.</p>
      <div className="dl-ladder">
        {CLASSES.map((c, i) => {
          const step = guess === null ? -1 : result.searched.indexOf(c.name);
          const won = guess !== null && c.name === answer;
          return (
            <button key={c.name} type="button" disabled={guess !== null} onClick={() => setGuess(c.name)}
              className={`${won ? 'is-won' : step >= 0 ? 'is-seen' : ''} ${guess === c.name ? 'is-guess' : ''}`}
              style={{ '--in': i, transitionDelay: step >= 0 ? `${step * 0.35}s` : '0s' }}>
              <b>{c.name}</b>
              <span>
                {c.declares.map((m) => <code key={m} className={m === member ? 'is-asked' : ''}>{m}</code>)}
              </span>
              <em>{won ? 'this one' : step >= 0 ? 'not here, go up' : ''}</em>
            </button>
          );
        })}
        <button type="button" disabled={guess !== null} onClick={() => setGuess(ERROR)} className={`dl-error ${guess !== null && answer === ERROR ? 'is-won' : ''} ${guess === ERROR ? 'is-guess' : ''}`}>
          <b>It does not compile</b>
        </button>
      </div>
      <p className="dl-why" aria-live="polite">
        {guess !== null && <><b>{guess === answer ? 'Right.' : 'Not this time.'}</b> {reason({ member, declared, actual, result })}</>}
      </p>
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={next}>Next call</button>
        <button type="button" className="btn" disabled={guess === null} onClick={() => setGuess(null)}>Try this one again</button>
      </div>
      <p className="live-small">Each class lists only what it declares itself. unit is a field and label() is static. Change the code to test your own idea.</p>
    </LiveDemo>
  );
}
