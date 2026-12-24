import { useEffect, useState } from 'react';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './SplitDemos.css';

const GOODS = ['tea', 'milk', 'bread', 'eggs', 'jam', 'rice'];
const SHOP = { added: 0, turn: 0, a: [], b: [], shared: [], from: 'A' };

/** Two servers take turns to answer. Does each keep the cart in its own memory? */
export function LostCart() {
  const [shared, setShared] = useState(false);
  const [s, setS] = useState(SHOP);
  const who = s.from;
  const cart = shared ? s.shared : who === 'A' ? s.a : s.b;
  const request = (item) => {
    const next = s.turn % 2 === 0 ? 'A' : 'B';
    const add = (list) => (item ? [...list, item] : list);
    setS({ ...s, turn: s.turn + 1, from: next, added: s.added + (item ? 1 : 0), a: next === 'A' ? add(s.a) : s.a, b: next === 'B' ? add(s.b) : s.b, shared: add(s.shared) });
  };

  return (
    <LiveDemo label="Lost cart: two servers that keep state in memory">
      <p><b>Two servers take turns to answer.</b> Add a few things to the cart, then restart a server.</p>
      <LiveChoice label="Where the cart lives" options={[['memory', 'In the server’s memory'], ['store', 'In a shared store']]} value={shared ? 'store' : 'memory'} onChange={(v) => { setShared(v === 'store'); setS(SHOP); }} />
      <div className="st-cart" aria-live="polite">
        <b>Your cart</b> <small>{s.turn ? `answered by server ${who}` : 'empty'}</small>
        <p>{cart.map((g, i) => <span key={i}>{g}</span>)}</p>
      </div>
      <LiveStats items={[[`${cart.length} of ${s.added}`, 'things you added are here', cart.length < s.added ? 'bad' : 'ok']]} />
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={s.added >= GOODS.length} onClick={() => request(GOODS[s.added])}>Add {GOODS[s.added] ?? 'more'}</button>
        <button type="button" className="btn" onClick={() => request(null)}>Reload the page</button>
        <button type="button" className="btn" onClick={() => setS({ ...s, a: [] })}>Restart server A</button>
        <button type="button" className="btn" onClick={() => setS(SHOP)}>Start again</button>
      </div>
    </LiveDemo>
  );
}

const TILL = { sent: 0, charged: 0, state: 'new' };

/** The payment works, but the reply gets lost. The customer presses again. */
export function PressTwice() {
  const [key, setKey] = useState(false);
  const [s, setS] = useState(TILL);
  const pay = () => {
    const again = s.sent > 0;
    setS({ sent: s.sent + 1, charged: key && again ? s.charged : s.charged + 1, state: again ? 'reply' : 'lost' });
  };

  return (
    <LiveDemo label="Press twice: retry a payment whose reply was lost">
      <p><b>Pay £20. The reply to the first try gets lost.</b> What do you do?</p>
      <LiveToggle on={key} onChange={(v) => { setKey(v); setS(TILL); }}>Send the same idempotency key with every try</LiveToggle>
      <div className="st-phone" aria-live="polite">
        <b>{{ new: 'Pay £20?', lost: 'No answer. Try again?', reply: 'Paid. Thank you!' }[s.state]}</b>
        <button type="button" className="btn primary" disabled={s.state === 'reply'} onClick={pay}>{s.state === 'lost' ? 'Try again' : 'Pay'}</button>
      </div>
      <LiveStats items={[[`£${s.charged * 20}`, 'taken from the account', s.charged > 1 ? 'bad' : undefined], [s.sent, s.sent === 1 ? 'request sent' : 'requests sent']]} />
      <p className="live-verdict" aria-live="polite">
        {s.state === 'lost' && 'The phone cannot tell a lost request from a lost reply.'}
        {s.state === 'reply' && (key ? <b className="live-tag is-ok">The server knew the key and sent the first answer again.</b> : <b className="live-tag is-bad">The server saw two payments, and took both.</b>)}
      </p>
      <button type="button" className="btn" onClick={() => setS(TILL)}>Start again</button>
    </LiveDemo>
  );
}

const EVENTS = [['Opened', 0], ['Deposited', 200], ['Withdrew', -50], ['Fee', -5], ['Deposited', 80], ['Fee', -5]];

/** Rebuild an account from its events, up to any moment. */
export function ReplayEvents() {
  const [upTo, setUpTo] = useState(EVENTS.length);
  const [view, setView] = useState('balance');
  const past = EVENTS.slice(0, upTo);
  const balance = past.reduce((s, [, n]) => s + n, 0);
  const fees = -past.filter(([k]) => k === 'Fee').reduce((s, [, n]) => s + n, 0);

  return (
    <LiveDemo label="Replay events: rebuild an account at any moment">
      <p><b>Only the events are stored.</b> Move back in time, or ask a question nobody planned for.</p>
      <ol className="st-events">
        {EVENTS.map(([kind, n], i) => <li key={i} className={`${i < upTo ? 'is-in' : ''}${view === 'fees' && kind === 'Fee' ? ' is-pick' : ''}`}><span>{kind}</span><b>{n ? `${n > 0 ? '+' : '−'}£${Math.abs(n)}` : ''}</b></li>)}
      </ol>
      <LiveChoice label="Question" options={[['balance', 'What was the balance?'], ['fees', 'How much went on fees?']]} value={view} onChange={setView} />
      <LiveStats items={[view === 'balance' ? [`£${balance}`, `after ${upTo} ${upTo === 1 ? 'event' : 'events'}`] : [`£${fees}`, `in fees after ${upTo} ${upTo === 1 ? 'event' : 'events'}`]]} />
      <LiveSlider label="Go back to event" value={upTo} min={1} max={EVENTS.length} step={1} onChange={setUpTo} />
      <p className="live-small">A table that keeps only the balance could answer the first question for today, and the second one never.</p>
    </LiveDemo>
  );
}

const VIEW = { real: 100, shown: 100, mine: 100 };

/** Write, then read at once from a view that is two seconds behind. */
export function LateView() {
  const [smart, setSmart] = useState(false);
  const [s, setS] = useState(VIEW);
  const behind = s.shown !== s.real;

  useEffect(() => {
    if (s.shown === s.real) return undefined;
    const id = setTimeout(() => setS((x) => ({ ...x, shown: x.real })), 2500);
    return () => clearTimeout(id);
  }, [s.real, s.shown]);
  const screen = smart ? s.real : s.shown;

  return (
    <LiveDemo label="Late view: read straight after a write">
      <p><b>Deposit £10 and watch the screen.</b></p>
      <div className="st-phone" aria-live="polite">
        <strong>£{screen}</strong>
        <small>{behind ? (smart ? 'last deposit pending' : ' ') : 'up to date'}</small>
        <button type="button" className="btn primary" disabled={s.real >= 200} onClick={() => setS({ ...s, real: s.real + 10 })}>Deposit £10</button>
      </div>
      <p className="live-verdict" aria-live="polite">{behind && (smart ? <b className="live-tag is-ok">The customer sees the new amount, marked as pending.</b> : <b className="live-tag is-bad">“Where is my money?” The view has not caught up.</b>)}</p>
      <LiveToggle on={smart} onChange={setSmart}>Show the command’s result as pending</LiveToggle>
      <button type="button" className="btn" onClick={() => setS(VIEW)}>Start again</button>
    </LiveDemo>
  );
}
