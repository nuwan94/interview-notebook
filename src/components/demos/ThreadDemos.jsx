import { useState } from 'react';
import { RACE, canStep, countTogether, finish, queueAfter, raceStep, submit } from '../../sim/javaRuntime.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './RuntimeDemos.css';

const STEPS = ['read count', 'add 1', 'write it back'];

/** The reader is the scheduler: decide which thread takes the next step. */
export function TwoThreads() {
  const [way, setWay] = useState('plain');
  const [s, setS] = useState(RACE);
  const done = s.threads.every((t) => t.step === 3);

  return (
    <LiveDemo label="Two threads: you decide who runs next">
      <p><b>Two threads each run <code>count++</code> once.</b> You are the scheduler. Can you make the result 1?</p>
      <LiveChoice label="How they count" options={[['plain', 'int'], ['lock', 'synchronized'], ['cas', 'AtomicInteger']]} value={way} onChange={(v) => { setWay(v); setS(RACE); }} />
      <div className="th-count"><small>count</small><strong>{s.count}</strong></div>
      <div className="th-two">
        {s.threads.map((t, i) => {
          const blocked = t.step < 3 && !canStep(s, i, way);
          return (
            <div key={i} className={s.lock === i ? 'has-lock' : undefined}>
              <b>Thread {i + 1}</b>
              <ol>{STEPS.map((x, k) => <li key={x} className={k < t.step ? 'is-done' : undefined}>{x}{k < t.step && k === 0 ? `: ${t.saw}` : k < t.step && k === 1 ? ` = ${t.saw + 1}` : ''}</li>)}</ol>
              <button type="button" className="btn primary" disabled={t.step === 3 || blocked} onClick={() => setS(raceStep(s, i, way))}>{t.step === 3 ? 'Finished' : blocked ? 'Waits for the lock' : 'Next step'}</button>
              <small>{t.tries ? 'The count had changed, so it starts again.' : ' '}</small>
            </div>
          );
        })}
      </div>
      <p className="live-verdict" aria-live="polite">{done && (s.count === 1 ? <b className="live-tag is-bad">Two increments, and the count is 1. One was lost.</b> : <b className="live-tag is-ok">The count is 2.{way === 'plain' ? ' This time you were lucky. Try to break it.' : ' No order can break this.'}</b>)}</p>
      <button type="button" className="btn" onClick={() => setS(RACE)}>Start again</button>
    </LiveDemo>
  );
}

const PLAN = { usual: [['Ada', 'Ben'], ['Ben', 'Ada']], ordered: [['Ada', 'Ben'], ['Ada', 'Ben']] };

/** Two transfers take two locks. Get them stuck. */
export function LockKnot() {
  const [ordered, setOrdered] = useState(false);
  const [held, setHeld] = useState([0, 0]);
  const plan = PLAN[ordered ? 'ordered' : 'usual'];
  const owner = (acc) => [0, 1].find((i) => held[i] < 3 && plan[i].slice(0, held[i]).includes(acc));
  const next = (i) => (held[i] < 2 ? plan[i][held[i]] : null);
  const waits = (i) => next(i) && owner(next(i)) !== undefined;
  const stuck = waits(0) && waits(1);
  const finished = held.every((h) => h === 3);
  const go = (i) => setHeld(held.map((h, k) => (k === i ? h + 1 : h)));

  return (
    <LiveDemo label="Lock knot: two transfers that need two locks">
      <p><b>Two transfers run at once. Each must lock both accounts.</b> Get them stuck.</p>
      <LiveToggle on={ordered} onChange={(v) => { setOrdered(v); setHeld([0, 0]); }}>Always lock Ada first</LiveToggle>
      <div className="th-locks">{['Ada', 'Ben'].map((a) => { const o = owner(a); return <div key={a} className={o === undefined ? undefined : `is-t${o}`}><b>{a}</b><small>{o === undefined ? 'free' : `locked by transfer ${o + 1}`}</small></div>; })}</div>
      <div className="th-two">
        {['Ada pays Ben', 'Ben pays Ada'].map((title, i) => (
          <div key={title}>
            <b>Transfer {i + 1}</b><small>{title}</small>
            <button type="button" className="btn primary" disabled={held[i] === 3 || waits(i)} onClick={() => go(i)}>{held[i] === 3 ? 'Finished' : held[i] === 2 ? 'Move the money' : `${waits(i) ? 'Waits for' : 'Lock'} ${next(i)}`}</button>
          </div>
        ))}
      </div>
      <p className="live-verdict" aria-live="polite">{stuck ? <b className="live-tag is-bad">Deadlock. Each holds what the other needs, for ever.</b> : finished ? <b className="live-tag is-ok">Both finished.{ordered ? ' With one order, no knot is possible.' : ''}</b> : ''}</p>
      <button type="button" className="btn" onClick={() => setHeld([0, 0])}>Start again</button>
    </LiveDemo>
  );
}

const EMPTY = { busy: 0, queued: 0, refused: 0, done: 0 };
const ENDLESS = 9;

/** Send tasks to a pool and see where each one lands. */
export function FillThePool() {
  const [max, setMax] = useState(4);
  const [slots, setSlots] = useState(3);
  const [p, setP] = useState(EMPTY);
  const endless = slots === ENDLESS;
  const cfg = { core: 2, max, room: endless ? Infinity : slots };

  return (
    <LiveDemo label="Fill the pool: where does each task go">
      <p><b>Send tasks one by one.</b> Two core threads. When does the third thread start?</p>
      <div className="th-pool">
        <div><small>threads</small><p>{Array.from({ length: max }, (_, i) => <i key={i} className={i < p.busy ? (i < 2 ? 'is-core' : 'is-extra') : undefined} />)}</p></div>
        <div><small>queue{endless ? ', no limit' : ''}</small><p>{Array.from({ length: endless ? Math.max(6, Math.min(p.queued, 24)) : slots }, (_, i) => <i key={i} className={i < p.queued ? 'is-wait' : undefined} />)}</p></div>
      </div>
      <LiveStats items={[[p.busy, 'running'], [p.queued, 'waiting', p.queued > 8 ? 'warn' : undefined], [p.refused, 'refused', p.refused ? 'bad' : undefined]]} />
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setP(submit(p, cfg))}>Send a task</button>
        <button type="button" className="btn" disabled={!p.busy} onClick={() => setP(finish(p))}>One finishes</button>
        <button type="button" className="btn" onClick={() => setP(EMPTY)}>Empty it</button>
      </div>
      <p className="live-verdict" aria-live="polite">{p.refused ? <b className="live-tag is-bad">All threads are busy and the queue is full, so the task is refused.</b> : endless && p.queued > 5 ? <b className="live-tag is-warn">The queue never fills, so a third thread never starts.</b> : p.busy > 2 ? 'Extra threads start only when the queue is full.' : p.queued ? 'Both core threads are busy, so tasks wait in the queue.' : ''}</p>
      <LiveSlider label="Maximum threads" value={max} min={2} max={6} step={1} onChange={(v) => { setMax(v); setP(EMPTY); }} />
      <LiveSlider label="Queue size" value={slots} show={endless ? 'no limit' : String(slots)} min={1} max={ENDLESS} step={1} onChange={(v) => { setSlots(v); setP(EMPTY); }} />
    </LiveDemo>
  );
}

const COUNTERS = [['hash', 'HashMap', 'map.put(word, map.get(word) + 1)'], ['chm', 'ConcurrentHashMap', 'map.put(word, map.get(word) + 1)'], ['merge', 'ConcurrentHashMap + merge', 'map.merge(word, 1, Integer::sum)']];

/** Four threads count the same word. A safe map alone does not help. */
export function CountTogether() {
  const [way, setWay] = useState('chm');
  const [got, setGot] = useState(null);
  const code = COUNTERS.find(([id]) => id === way)[2];

  return (
    <LiveDemo label="Count together: four threads and one map">
      <p><b>Four threads each count the word “tea” 1,000 times.</b> The answer should be 4,000.</p>
      <LiveChoice label="The map" options={COUNTERS.map(([id, label]) => [id, label])} value={way} onChange={(v) => { setWay(v); setGot(null); }} />
      <p><code>{code}</code></p>
      <LiveStats items={[[got === null ? '?' : got.toLocaleString('en-GB'), 'counted', got === null ? undefined : got === 4000 ? 'ok' : 'bad']]} />
      <button type="button" className="btn primary" onClick={() => setGot(countTogether(way === 'merge'))}>{got === null ? 'Run' : 'Run again'}</button>
      <p className="live-verdict" aria-live="polite">{got !== null && (way === 'merge' ? <b className="live-tag is-ok">merge reads and writes in one step.</b> : way === 'chm' ? <b className="live-tag is-bad">The map is safe, but get and put are two calls. Another thread came in between.</b> : <b className="live-tag is-bad">Counts get lost, and a real HashMap can also break inside.</b>)}</p>
      <p className="live-small">A simulation in your browser. The number lost differs on every run, as it does in Java.</p>
    </LiveDemo>
  );
}

/** A fast producer and slow consumers, with and without a limit. */
export function FullQueue() {
  const [bounded, setBounded] = useState(false);
  const [t, setT] = useState(60);
  const q = queueAfter(t, bounded ? 100 : Infinity);

  return (
    <LiveDemo label="Full queue: a producer faster than its consumers">
      <p><b>Ten payments arrive each second. The workers handle four.</b> Move the time forward.</p>
      <LiveChoice label="Queue" options={[['none', 'No limit'], ['hundred', 'Limit of 100']]} value={bounded ? 'hundred' : 'none'} onChange={(v) => setBounded(v === 'hundred')} />
      <div className="th-bar"><i className={q.waiting > 200 ? 'is-bad' : undefined} style={{ width: `${Math.max(0.5, q.waiting / 18)}%` }} /></div>
      <LiveStats items={[[q.waiting.toLocaleString('en-GB'), 'in the queue', q.waiting > 200 ? 'bad' : undefined], [`${Math.round(q.wait)} s`, 'wait for a new payment', q.wait > 60 ? 'bad' : undefined], [`${q.producer} a second`, 'let in']]} />
      <LiveSlider label="After" value={t} show={`${t} s`} min={0} max={300} step={5} onChange={setT} />
      <p className="live-verdict" aria-live="polite">{bounded ? (q.full ? 'put() now makes the producer wait, so it slows down to the speed of the workers.' : '') : t >= 60 ? <b className="live-tag is-bad">Nothing tells the producer to slow down. In the end, memory runs out.</b> : ''}</p>
    </LiveDemo>
  );
}
