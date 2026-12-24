import { useOptimistic, useState, useTransition } from 'react';
import { transfer } from '../../sim/reactLive.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './ReactDemos.css';

const START = [{ id: 0, text: 'Hi Ben!' }];
const LINES = ['Rent is paid.', 'Lunch today?', 'Call me later.'];

/** Real useOptimistic with a server that takes 1.5 seconds. */
export function ShowItNow() {
  const [guess, setGuess] = useState(false);
  const [fail, setFail] = useState(false);
  const [list, setList] = useState(START);
  const [note, setNote] = useState(null);
  const [busy, start] = useTransition();
  const [shown, add] = useOptimistic(list, (l, m) => [...l, { ...m, temp: true }]);

  const send = () => {
    const m = { id: list.length, text: LINES[(list.length - 1) % 3] };
    setNote(null);
    start(async () => {
      if (guess) add(m);
      await new Promise((r) => { setTimeout(r, 1500); });
      start(() => { if (fail) setNote('failed'); else { setList((l) => [...l, m]); setNote('ok'); } });
    });
  };

  return (
    <LiveDemo label="Show it now: an optimistic message">
      <p><b>The server needs 1.5 seconds.</b> Send a message and feel the wait. Then turn on the optimistic update.</p>
      <ul className="rx-chat">{shown.slice(-4).map((m) => <li key={m.id} className={m.temp ? 'is-temp' : undefined}>{m.text}{m.temp && <small>sending…</small>}</li>)}</ul>
      <button type="button" className="btn primary" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Send'}</button>
      <p className="live-verdict" aria-live="polite">{note === 'failed' ? <b className="live-tag is-bad">{guess ? 'The server said no, and React took the message away. Tell the user why.' : 'The server said no.'}</b> : note && (guess ? 'You saw it at once. The real list replaced the guess.' : 'It appeared after 1.5 seconds.')}</p>
      <LiveToggle on={guess} onChange={(v) => { setGuess(v); setNote(null); }}>Show it before the server answers</LiveToggle>
      <LiveToggle on={fail} onChange={(v) => { setFail(v); setNote(null); }}>Let the server refuse</LiveToggle>
    </LiveDemo>
  );
}

const MONEY = { me: 100, ben: 900 };
/** The form checks the amount. An attacker does not use the form. */
export function SkipTheForm() {
  const [amount, setAmount] = useState(-500);
  const [server, setServer] = useState(false);
  const [money, setMoney] = useState(MONEY);
  const [out, setOut] = useState(null);
  const post = () => { const r = transfer(money, amount, server); setMoney({ me: r.me, ben: r.ben }); setOut({ status: r.status }); };
  const form = () => (amount > 0 ? post() : setOut({ form: true }));

  return (
    <LiveDemo label="Skip the form: checks in the browser and on the server">
      <p><b>You send Ben minus £500.</b> Try it with the form. Then send the request yourself.</p>
      <LiveChoice label="Amount" options={[[-500, '−£500'], [50, '£50']]} value={amount} onChange={(v) => { setAmount(v); setOut(null); }} />
      <div className="live-actions">
        <button type="button" className="btn" onClick={form}>Use the form</button>
        <button type="button" className="btn primary" onClick={post}>Send without the form</button>
      </div>
      <LiveCode label="The request" lines={[['POST /api/transfers', undefined, out ? (out.form ? 'not sent' : `${out.status}`) : ''], [`{ "to": "ben", "amount": ${amount} }`]]} />
      <LiveStats items={[[`£${money.me}`, 'yours'], [`£${money.ben}`, 'Ben’s', money.ben < 900 ? 'bad' : undefined]]} />
      <p className="live-verdict" aria-live="polite">{out && (out.form ? 'The form says: enter an amount above zero.' : out.status === 400 ? <b className="live-tag is-ok">The server checked it again and refused.</b> : out.status === 422 ? 'Not enough money.' : amount < 0 ? <b className="live-tag is-bad">You took £500 from Ben. Only the form had the check, and you did not use it.</b> : 'A normal transfer.')}</p>
      <LiveToggle on={server} onChange={(v) => { setServer(v); setMoney(MONEY); setOut(null); }}>Check on the server too</LiveToggle>
    </LiveDemo>
  );
}
