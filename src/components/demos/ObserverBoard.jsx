import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './PatternDemos.css';

const LISTENERS = [
  { id: 'email', name: 'Email', done: 'confirmation sent' },
  { id: 'points', name: 'Loyalty points', done: 'points added' },
  { id: 'stock', name: 'Stock', done: 'items reserved' },
  { id: 'stats', name: 'Analytics', done: 'sale counted' },
];

/** Who hears about the order, given who is subscribed, who is failing and whether errors are caught. */
function publish(subscribed, failing, guarded) {
  let stopped = false;
  return Object.fromEntries(LISTENERS.map(({ id }) => {
    if (!subscribed.includes(id)) return [id, 'off'];
    if (stopped) return [id, 'skipped'];
    if (!failing.includes(id)) return [id, 'done'];
    if (!guarded) stopped = true;
    return [id, 'failed'];
  }));
}

/** Subscribe listeners, break one of them, and see what happens to the ones after it. */
export function ObserverBoard() {
  const [subscribed, setSubscribed] = useState(LISTENERS.map((l) => l.id));
  const [failing, setFailing] = useState(['points']);
  const [guarded, setGuarded] = useState(false);
  const [heard, setHeard] = useState(null);

  const flip = (set, id) => {
    set((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
    setHeard(null);
  };
  const skipped = heard ? LISTENERS.filter((l) => heard[l.id] === 'skipped') : [];
  const anyFailed = heard && Object.values(heard).includes('failed');

  return (
    <LiveDemo label="Observer: publish an order and see which listeners hear it">
      <div className="ob">
        <div className="ob-source">
          <b>OrderService</b>
          <code>{guarded ? 'for each listener: try, catch' : 'for each listener: call'}</code>
          <button type="button" className="btn primary" onClick={() => setHeard(publish(subscribed, failing, guarded))}>Place an order</button>
        </div>
        <ul className="ob-list">
          {LISTENERS.map((l, i) => {
            const state = heard?.[l.id];
            const on = subscribed.includes(l.id);
            return (
              <li key={l.id} className={`${on ? '' : 'is-off'} ${state ? `is-${state}` : ''}`} style={{ transitionDelay: heard ? `${i * 0.2}s` : '0s' }}>
                <div><b>{l.name}</b><span>{state === 'done' ? l.done : state === 'failed' ? 'threw an exception' : state === 'skipped' ? 'never called' : on ? 'listening' : 'not subscribed'}</span></div>
                <button type="button" className="chip" aria-pressed={on} aria-label={`${l.name} subscribed`} onClick={() => flip(setSubscribed, l.id)}>{on ? 'on' : 'off'}</button>
                <button type="button" className="chip" aria-pressed={failing.includes(l.id)} aria-label={`${l.name} fails`} disabled={!on} onClick={() => flip(setFailing, l.id)}>fails</button>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="ob-note" aria-live="polite">
        {skipped.length > 0 ? <><b className="is-bad">The error stopped the loop.</b> {skipped.map((l) => l.name).join(' and ')} never heard about the order, and OrderService got the exception.</>
          : anyFailed ? <><b className="is-ok">Contained.</b> Only the failing listener was affected.</>
            : heard ? 'OrderService did not need to know who was listening.' : 'One listener is broken. What happens to the ones after it?'}
      </p>
      <div className="live-actions">
        <button type="button" className="chip" aria-pressed={guarded} onClick={() => { setGuarded(!guarded); setHeard(null); }}>Catch errors for each listener</button>
      </div>
    </LiveDemo>
  );
}
