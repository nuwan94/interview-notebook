import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './PatternDemos.css';

// the same transitions as the OrderState enum in the lesson
const NEXT = { NEW: { pay: 'PAID', cancel: 'CANCELLED' }, PAID: { ship: 'SHIPPED', cancel: 'CANCELLED' }, SHIPPED: {}, CANCELLED: {} };
const PLACE = { NEW: [70, 45], PAID: [260, 45], SHIPPED: [450, 45], CANCELLED: [165, 155] };
const PATHS = [
  ['NEW', 'pay', 'M127 45H200', [163, 36]],
  ['PAID', 'ship', 'M317 45H390', [353, 36]],
  ['NEW', 'cancel', 'M85 67L134 130', [82, 106]],
  ['PAID', 'cancel', 'M245 67L196 130', [252, 106]],
];
const FLAG = { pay: 'paid', ship: 'shipped', cancel: 'cancelled' };
const ACTIONS = ['pay', 'ship', 'cancel'];

/** What is wrong with a set of flags, if anything. */
function nonsense({ paid, shipped, cancelled }) {
  if (shipped && cancelled) return 'It is shipped and cancelled at once.';
  if (shipped && !paid) return 'It was shipped, and nobody paid.';
  return null;
}

/** The same three buttons on an order made of booleans and on an order with a state. */
export function StateMachine() {
  const [withState, setWithState] = useState(false);
  const [flags, setFlags] = useState({});
  const [state, setState] = useState('NEW');
  const [refused, setRefused] = useState(null);

  const restart = (design = withState) => {
    setWithState(design);
    setFlags({});
    setState('NEW');
    setRefused(null);
  };
  const act = (action) => {
    if (!withState) return setFlags((f) => ({ ...f, [FLAG[action]]: true }));
    const to = NEXT[state][action];
    setRefused(to ? null : `IllegalStateException: cannot ${action} in ${state}`);
    if (to) setState(to);
    return undefined;
  };
  const wrong = nonsense(flags);

  return (
    <LiveDemo label="State: try to put an order into an impossible state">
      <div className="live-actions pd-top" role="group" aria-label="Design">
        <button type="button" className="chip" aria-pressed={!withState} onClick={() => restart(false)}>three booleans</button>
        <button type="button" className="chip" aria-pressed={withState} onClick={() => restart(true)}>one state</button>
      </div>
      <p><b>Try to ship an order that nobody paid for, or that was cancelled.</b></p>
      <div className="sm-stage">
        {withState ? (
          <svg viewBox="0 0 520 190" role="img" aria-label={`The order is ${state}`}>
            <defs>
              <marker id="sm-head" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 1L9 5L0 9z" /></marker>
            </defs>
            {PATHS.map(([from, action, d, [x, y]]) => (
              <g key={from + action} className={from === state ? 'is-open' : ''}>
                <path d={d} markerEnd="url(#sm-head)" />
                <text x={x} y={y} textAnchor="middle">{action}</text>
              </g>
            ))}
            {Object.entries(PLACE).map(([name, [x, y]]) => (
              <g key={name} className={`sm-node ${name === state ? 'is-here' : ''}`}>
                <rect x={x - 56} y={y - 21} width="112" height="42" rx="10" />
                <text x={x} y={y + 5} textAnchor="middle">{name}</text>
              </g>
            ))}
          </svg>
        ) : (
          <div className="sm-flags">
            {Object.values(FLAG).map((f) => <code key={f} className={flags[f] ? 'is-on' : ''}>{f} = {String(!!flags[f])}</code>)}
          </div>
        )}
      </div>
      <div className="live-actions">
        {ACTIONS.map((a) => (
          <button key={a} type="button" className="btn primary" onClick={() => act(a)}>{a}()</button>
        ))}
        <button type="button" className="btn" onClick={() => restart()}>New order</button>
      </div>
      <p className="sm-note" aria-live="polite">
        {withState
          ? refused ? <><b className="is-ok">Refused.</b> {refused}</> : 'Only the solid arrows are possible from here.'
          : wrong ? <><b className="is-bad">Nonsense.</b> {wrong} No code stopped you.</> : 'Every flag can be set at any time.'}
      </p>
    </LiveDemo>
  );
}
