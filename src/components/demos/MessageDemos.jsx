import { useState } from 'react';
import { PARTS, payment, runQueue } from '../../sim/services.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './ServiceDemos.css';

const FRESH = { queue: [1, 2, 3], next: 4, paid: [], seen: [], note: '' };

/** Handle payments from a queue, and crash at the worst moment. */
export function TwiceDelivered() {
  const [remember, setRemember] = useState(false);
  const [s, setS] = useState(FRESH);
  const id = s.queue[0];
  const handle = (crash) => {
    const skip = remember && s.seen.includes(id);
    const paid = skip ? s.paid : [...s.paid, id];
    const note = skip ? `P${id} was already handled, so it is skipped.` : crash ? `P${id} was paid, but the queue never heard so. It will send it again.` : `P${id} paid and confirmed.`;
    setS({ ...s, paid, seen: [...s.seen, id], queue: crash ? s.queue : s.queue.slice(1), note });
  };
  const twice = s.paid.filter((p, i) => s.paid.indexOf(p) !== i).length;

  return (
    <LiveDemo label="Delivered twice: crash before confirming a message">
      <p><b>Each message pays out £10.</b> Handle one, and crash before you confirm it.</p>
      <LiveToggle on={remember} onChange={(v) => { setRemember(v); setS(FRESH); }}>Remember the IDs of handled messages</LiveToggle>
      <div className="ms-flow">
        <div><b>Queue</b><p>{s.queue.map((q) => <span key={q}>P{q}</span>)}</p></div>
        <div><b>Paid out</b><p>{s.paid.map((q, i) => <span key={i} className={s.paid.indexOf(q) !== i ? 'is-bad' : 'is-ok'}>P{q}</span>)}</p></div>
      </div>
      <LiveStats items={[[`£${twice * 10}`, 'paid twice', twice ? 'bad' : 'ok']]} />
      <p className="live-verdict" aria-live="polite">{id ? s.note : 'The queue is empty.'}</p>
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={!id} onClick={() => handle(false)}>Pay and confirm</button>
        <button type="button" className="btn" disabled={!id || s.paid.length > 11} onClick={() => handle(true)}>Pay, then crash</button>
        <button type="button" className="btn" onClick={() => setS(FRESH)}>Start again</button>
      </div>
    </LiveDemo>
  );
}

/** One message can never succeed. The number of tries decides whether the others get through. */
export function PoisonMessage() {
  const [tries, setTries] = useState(0);
  const run = runQueue(tries);

  return (
    <LiveDemo label="Poison message: how many times to retry">
      <p><b>Message 3 is broken and will never work.</b> How often should the consumer try it?</p>
      <LiveStats items={[[`${run.done} of 7`, 'good messages handled', run.done === 7 ? 'ok' : 'bad'], [run.dead.length, 'set aside for a person', run.dead.length ? 'warn' : undefined]]} />
      <ol className="ms-ticks">
        {Array.from({ length: 16 }, (_, i) => {
          const t = run.ticks[i];
          return <li key={i} className={t ? (t.ok ? 'is-ok' : 'is-bad') : undefined}>{t?.msg ?? ''}</li>;
        })}
      </ol>
      <LiveSlider label="Tries" value={tries} show={tries ? String(tries) : 'for ever'} min={0} max={8} step={1} onChange={setTries} />
      <p className="live-small">Each square is one attempt. After the last try, the message moves to the dead-letter queue.</p>
    </LiveDemo>
  );
}

/** Choose which services the payment waits for. */
export function WaitOrNot() {
  const [called, setCalled] = useState(() => Object.fromEntries(PARTS.map((p) => [p.id, true])));
  const r = payment(called);
  const missing = PARTS.filter((p) => p.needed && !called[p.id]);
  const extra = PARTS.filter((p) => !p.needed && called[p.id]).length;

  return (
    <LiveDemo label="Wait or not: which services must a payment wait for">
      <p><b>A payment waits for five services, one after another.</b> Which can hear about it later?</p>
      <LiveStats items={[[`${r.ms} ms`, 'until the customer sees an answer', r.ms > 500 ? 'bad' : 'ok'], [`${(r.up * 100).toFixed(1)}%`, 'of payments get through', extra ? 'warn' : 'ok']]} />
      <ul className="ms-list">
        {PARTS.map((p) => (
          <li key={p.id}>
            <span><b>{p.name}</b><i style={{ width: `${p.ms / 4}%` }} className={called[p.id] ? undefined : 'is-off'} /></span>
            <button type="button" className="chip" aria-pressed={called[p.id]} aria-label={`${p.name}: ${called[p.id] ? 'wait for it' : 'send an event'}`} onClick={() => setCalled({ ...called, [p.id]: !called[p.id] })}>{called[p.id] ? 'wait for it' : 'send an event'}</button>
          </li>
        ))}
      </ul>
      <p className="live-verdict" aria-live="polite">
        {missing.length > 0
          ? <b className="live-tag is-bad">{missing[0].id === 'fraud' ? 'The payment is accepted before anyone checks it for fraud.' : 'The customer is told “paid” before the money has moved.'}</b>
          : extra === 0
            ? <b className="live-tag is-ok">Only the answers that the customer needs now are awaited.</b>
            : 'If an email server is down, should the payment fail?'}
      </p>
      <p className="live-small">Example times. Each service is up 99% of the time.</p>
    </LiveDemo>
  );
}

const CHANGES = [['add', 'Add a currency field'], ['rename', 'Rename amount to total'], ['type', 'Send amount as text'], ['both', 'Send amount and total']];
const answer = (c) => ({
  start: { id: 7, amount: 40 },
  add: { id: 7, amount: 40, currency: 'GBP' },
  rename: { id: 7, total: 40 },
  type: { id: 7, amount: '40' },
  both: { id: 7, amount: 40, total: 40 },
}[c]);
const NOTES = {
  start: 'The old app adds a £2 fee and shows the sum.',
  add: 'It ignores the field it does not know.',
  rename: 'Its field has gone.',
  type: 'Text plus a number joins them, and nobody gets an error.',
  both: 'Old apps read amount and new ones read total. Remove amount when nobody reads it any more.',
};

/** Change an API response while an old app still reads it. The old app is real code. */
export function BreakTheClient() {
  const [change, setChange] = useState('start');
  const body = answer(change);
  // this is the old app: it was written for { amount: number } and is never updated
  const shown = `You pay £${body.amount + 2}`;
  const good = shown === 'You pay £42';

  return (
    <LiveDemo label="Break the client: change an API under an old app">
      <p><b>An old phone app still calls your API.</b> Change the answer without breaking the app.</p>
      <LiveChoice label="Your change" options={CHANGES} value={change} onChange={setChange} />
      <div className="ms-api">
        <pre>{JSON.stringify(body, null, 2)}</pre>
        <div className={good ? undefined : 'is-bad'}><small>Old app</small><b>{shown}</b></div>
      </div>
      <p className="live-verdict" aria-live="polite"><b className={`live-tag is-${good ? 'ok' : 'bad'}`}>{good ? 'Still works.' : 'Broken.'}</b> {NOTES[change]}</p>
      <p className="live-small">The app runs <code>amount + 2</code> in JavaScript. A Java client would usually fail with an error, or read a missing number as 0.</p>
    </LiveDemo>
  );
}
