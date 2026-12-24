import { useEffect, useState } from 'react';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './DbDemos.css';

const EMPTY = { next: 1, old: [], log: [], fresh: [], crashed: false };

/** Save payments into two stores and crash in between. Then let a log carry the change. */
export function DualWrite() {
  const [mode, setMode] = useState('dual');
  const [s, setS] = useState(EMPTY);

  useEffect(() => {
    if (!s.log.length) return undefined;
    const id = setTimeout(() => setS((x) => ({ ...x, crashed: false, fresh: [...x.fresh, x.log[0]], log: x.log.slice(1) })), s.crashed ? 1800 : 700);
    return () => clearTimeout(id);
  }, [s.log, s.crashed]);

  const save = (crash) => {
    const id = s.next;
    const base = { ...s, next: id + 1, old: [...s.old, id], crashed: crash };
    if (mode === 'log') setS({ ...base, log: [...s.log, id] });
    else setS(crash ? base : { ...base, fresh: [...s.fresh, id] });
  };
  const missing = s.old.filter((id) => !s.fresh.includes(id) && !s.log.includes(id));

  return (
    <LiveDemo label="Dual write: crash between two stores">
      <p><b>Every payment must reach both stores.</b> Save a few, and crash the app halfway.</p>
      <LiveChoice label="How the new store is filled" options={[['dual', 'The app writes to both'], ['log', 'A log carries the change']]} value={mode} onChange={(m) => { setMode(m); setS(EMPTY); }} />
      <div className={mode === 'log' ? 'db-stores is-log' : 'db-stores'}>
        {[['Old store', s.old], ...(mode === 'log' ? [['Log, waiting', s.log]] : []), ['New store', s.fresh]].map(([name, list]) => (
          <div key={name}>
            <b>{name}</b>
            <p>{list.map((id) => <span key={id} className={missing.includes(id) ? 'is-lost' : undefined}>P{id}</span>)}</p>
          </div>
        ))}
      </div>
      <p className="live-verdict" aria-live="polite">
        {missing.length > 0
          ? <b className="live-tag is-bad">{missing.map((id) => `P${id}`).join(', ')} will never reach the new store, and no error says so.</b>
          : s.log.length > 0
            ? <b className="live-tag is-warn">{s.crashed ? 'The app crashed. The log still has the change.' : 'On its way.'}</b>
            : s.old.length > 0 && <b className="live-tag is-ok">Both stores agree.</b>}
      </p>
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={s.old.length >= 12} onClick={() => save(false)}>Save a payment</button>
        <button type="button" className="btn" disabled={s.old.length >= 12} onClick={() => save(true)}>Save, then crash halfway</button>
        <button type="button" className="btn" onClick={() => setS(EMPTY)}>Start again</button>
      </div>
      <p className="live-small">The log entry is saved in the same transaction as the payment, so the two cannot separate.</p>
    </LiveDemo>
  );
}

const PEOPLE = 200;
// one customer in twenty has a wrong balance in the new store, spread evenly
const isWrong = (i) => i % 20 === 7;
// visit customers in a scattered order, so a small share is not one block. 77 and 200 share no factor.
const place = (i) => (i * 77) % PEOPLE;

/** Move reads to a store with a fault nobody knows about yet. */
export function ShiftReads() {
  const [share, setShare] = useState(100);
  const [shadow, setShadow] = useState(false);
  const moved = Math.round((PEOPLE * share) / 100);
  const wrong = Array.from({ length: PEOPLE }, (_, i) => i).filter((i) => place(i) < moved && isWrong(i)).length;

  return (
    <LiveDemo label="Shift reads: how many customers see a wrong balance">
      <p><b>The new store has a fault that nobody knows about.</b> How many customers should find it for you?</p>
      <LiveStats items={[
        [shadow ? 0 : wrong, 'customers saw a wrong balance', !shadow && wrong ? 'bad' : 'ok'],
        [shadow ? wrong : 0, 'faults found by comparing', shadow && wrong ? 'ok' : undefined],
      ]} />
      <div className="db-people" aria-hidden="true">
        {Array.from({ length: PEOPLE }, (_, i) => {
          const on = place(i) < moved;
          return <i key={i} className={on ? (isWrong(i) ? (shadow ? 'is-found' : 'is-wrong') : shadow ? undefined : 'is-new') : undefined} />;
        })}
      </div>
      <LiveSlider label={shadow ? 'Reads compared' : 'Reads moved'} value={share} show={`${share}%`} min={0} max={100} step={1} onChange={setShare} />
      <LiveToggle on={shadow} onChange={setShadow}>Shadow reads: answer from the old store, compare in the background</LiveToggle>
      <p className="live-small">200 customers. The new store is wrong for 1 in 20, which is an example figure.</p>
    </LiveDemo>
  );
}
