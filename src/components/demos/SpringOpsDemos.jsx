import { useState } from 'react';
import { latencies, percentile, throughput } from '../../sim/springOps.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './SpringOpsDemos.css';

const NODES = ['A', 'B', 'C'];
const FLEET = { up: { A: true, B: true, C: true }, list: NODES, turn: 0, last: null };

/** The client keeps a list of instances. One of them dies. */
export function StaleList() {
  const [retry, setRetry] = useState(false);
  const [s, setS] = useState(FLEET);
  const call = () => {
    let turn = s.turn;
    const tried = [];
    for (let i = 0; i < (retry ? s.list.length : 1); i++) {
      const to = s.list[turn % s.list.length];
      turn += 1;
      tried.push(to);
      if (s.up[to]) return setS({ ...s, turn, last: { ok: true, tried } });
    }
    return setS({ ...s, turn, last: { ok: false, tried } });
  };

  return (
    <LiveDemo label="Stale list: call a service while one instance dies">
      <p><b>Your client keeps a list of three instances and takes them in turn.</b> Stop B, then send a few requests.</p>
      <div className="so-nodes">
        {NODES.map((n) => <div key={n} className={s.up[n] ? undefined : 'is-down'}><b>{n}</b><small>{s.up[n] ? 'running' : 'stopped'}</small><small>{s.list.includes(n) ? 'on the list' : 'off the list'}</small></div>)}
      </div>
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={call}>Send a request</button>
        <button type="button" className="btn" disabled={!s.up.B} onClick={() => setS({ ...s, up: { ...s.up, B: false }, last: null })}>Stop B</button>
        <button type="button" className="btn" disabled={s.up.B || !s.list.includes('B')} onClick={() => setS({ ...s, list: ['A', 'C'], turn: 0, last: null })}>Registry notices</button>
        <button type="button" className="btn" onClick={() => setS(FLEET)}>Start again</button>
      </div>
      <p className="live-verdict" aria-live="polite">{s.last && (s.last.ok ? <b className="live-tag is-ok">{s.last.tried.length > 1 ? `${s.last.tried[0]} did not answer, so ${s.last.tried.at(-1)} did.` : `Answered by ${s.last.tried[0]}.`}</b> : <b className="live-tag is-bad">Sent to B. Nobody is there, but the list does not know yet.</b>)}</p>
      <LiveToggle on={retry} onChange={(v) => { setRetry(v); setS({ ...s, last: null }); }}>Try the next instance on failure</LiveToggle>
      <p className="live-small">A registry notices a dead instance only after some missed heartbeats, so there is always a gap like this.</p>
    </LiveDemo>
  );
}

const ORDER = { step: 0, runs: 0, acked: false, crashed: false };

/** Crash between the work and the acknowledgement. */
export function CrashInBetween() {
  const [late, setLate] = useState(false);
  const [safe, setSafe] = useState(false);
  const [s, setS] = useState(ORDER);
  const steps = late ? ['work', 'ack'] : ['ack', 'work'];
  const next = steps[s.step];
  const go = () => setS({ ...s, step: s.step + 1, crashed: false, acked: s.acked || next === 'ack', runs: next === 'work' && !(safe && s.runs) ? s.runs + 1 : s.runs });
  // after a restart the broker sends the message again unless it was acknowledged
  const crash = () => setS({ ...s, step: s.acked ? 2 : 0, crashed: true });
  const over = s.step === 2;
  const reset = (fn) => (v) => { fn(v); setS(ORDER); };

  return (
    <LiveDemo label="Crash in between: acknowledge before or after the work">
      <p><b>One message says: pay £50 to Ada.</b> Do the first step, then crash the consumer.</p>
      <LiveChoice label="Acknowledge" options={[['early', 'Acknowledge first'], ['late', 'Work first']]} value={late ? 'late' : 'early'} onChange={(v) => reset(setLate)(v === 'late')} />
      <ol className="so-steps">{steps.map((x, i) => <li key={x} className={i < s.step && !(s.crashed && over && x === 'work' && !s.runs) ? 'is-done' : undefined}>{x === 'work' ? 'Pay £50' : 'Tell the broker “done”'}</li>)}</ol>
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={over} onClick={go}>Next step</button>
        <button type="button" className="btn" disabled={s.step !== 1} onClick={crash}>Crash and restart</button>
        <button type="button" className="btn" onClick={() => setS(ORDER)}>Start again</button>
      </div>
      <LiveStats items={[[`£${s.runs * 50}`, 'paid to Ada', over ? (s.runs === 1 ? 'ok' : 'bad') : undefined]]} />
      <p className="live-verdict" aria-live="polite">
        {over && !s.runs && <b className="live-tag is-bad">Lost. The broker heard “done” and will never send it again.</b>}
        {over && s.runs === 2 && <b className="live-tag is-bad">Paid twice. The broker never heard “done”, so it sent the message again.</b>}
        {over && s.runs === 1 && <b className="live-tag is-ok">Paid once.</b>}
        {!over && s.crashed && 'The broker sends the message again.'}
      </p>
      <LiveToggle on={safe} onChange={reset(setSafe)}>Skip message ids already handled</LiveToggle>
    </LiveDemo>
  );
}

const HANDLE = {
  place: { name: 'Retry in place', outage: ['ok', 'Fixed after 7 seconds of retries.', 7, 'ok'], broken: ['bad', 'Three useless retries, then the dead-letter topic.', 7, 'warn'] },
  topic: { name: 'Retry topic', outage: ['ok', 'Fixed later. But it is now handled after the messages behind it.', 0, 'ok'], broken: ['warn', 'Useless retries, but nobody waits for them.', 0, 'warn'] },
  dead: { name: 'Straight to dead letters', outage: ['bad', 'A short outage, and a person has to replay the message.', 0, 'bad'], broken: ['ok', 'Right. No retry can repair it.', 0, 'ok'] },
};

/** One failing message at the front of a partition. */
export function OneBadMessage() {
  const [error, setError] = useState('broken');
  const [way, setWay] = useState('place');
  const [, note, wait, tone] = HANDLE[way][error];

  return (
    <LiveDemo label="One bad message: what happens to the messages behind it">
      <p><b>The first message fails. Five more wait behind it.</b></p>
      <div className="so-lane" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <i key={i} className={i === 0 ? 'is-bad' : wait ? 'is-wait' : 'is-ok'}>{i + 1}</i>)}</div>
      <LiveChoice label="Why it fails" options={[['broken', 'The message is malformed'], ['outage', 'A service is down for 5 s']]} value={error} onChange={setError} />
      <LiveChoice label="Handling" options={Object.entries(HANDLE).map(([id, h]) => [id, h.name])} value={way} onChange={setWay} />
      <LiveStats items={[[`${wait} s`, 'the others wait', wait ? 'bad' : 'ok']]} />
      <p className="live-verdict" aria-live="polite"><b className={`live-tag is-${tone}`}>{note}</b></p>
      <p className="live-small">Retries here wait 1, 2 and 4 seconds.</p>
    </LiveDemo>
  );
}

const PRICE = { gold: 5, basic: 9 };

/** The cache key leaves out something that changes the answer. */
export function WrongKey() {
  const [full, setFull] = useState(false);
  const [cache, setCache] = useState({});
  const [log, setLog] = useState([]);
  const ask = (tier) => {
    const key = full ? `loan:${tier}` : 'loan';
    const hit = key in cache;
    const rate = hit ? cache[key] : PRICE[tier];
    setCache({ ...cache, [key]: rate });
    setLog([{ tier, rate, hit, id: log.length }, ...log].slice(0, 4));
  };
  const clear = () => { setCache({}); setLog([]); };

  return (
    <LiveDemo label="Wrong key: two customers and one cache entry">
      <p><b>Gold customers pay 5%, basic customers pay 9%.</b> Ask as one, then as the other.</p>
      <LiveCode label="The method" lines={[[full ? '@Cacheable("rates")' : '@Cacheable(value = "rates", key = "#product")', full ? 'ok' : 'warn'], ['int rate(String product, Tier tier)']]} />
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => ask('gold')}>Ask as gold</button>
        <button type="button" className="btn primary" onClick={() => ask('basic')}>Ask as basic</button>
        <button type="button" className="btn" onClick={clear}>Clear the cache</button>
      </div>
      <ul className="so-log">{log.map((l) => <li key={l.id} className={l.rate === PRICE[l.tier] ? 'is-ok' : 'is-bad'}><span>{l.tier}</span><b>{l.rate}%</b><small>{l.hit ? 'from the cache' : 'worked out'}</small></li>)}</ul>
      <p className="live-verdict" aria-live="polite">{log[0] && log[0].rate !== PRICE[log[0].tier] && <b className="live-tag is-bad">Wrong rate. The key does not say which kind of customer asked.</b>}</p>
      <LiveToggle on={full} onChange={(v) => { setFull(v); clear(); }}>Use all parameters as the key</LiveToggle>
    </LiveDemo>
  );
}

const NEEDS = {
  user: ['The logged-in user', 'null: the security context stays on the first thread', 'Wrap the executor with DelegatingSecurityContextExecutor.'],
  row: ['The row you just saved', 'not found: your transaction has not committed yet', 'Start the work after the commit, with @TransactionalEventListener.'],
  error: ['Its exception to reach you', 'only a line in the log: a void method has nobody to tell', 'Return a CompletableFuture and look at it.'],
  crash: ['To survive a restart', 'gone: waiting tasks live only in memory', 'Send a message to a broker, or use an outbox.'],
};

/** What an @Async task leaves behind on the first thread. */
export function LeftBehind() {
  const [id, setId] = useState('row');
  const [fixed, setFixed] = useState(false);
  const [, broken, fix] = NEEDS[id];

  return (
    <LiveDemo label="Left behind: what an async task does not take along">
      <p><b>You add <code>@Async</code> to a method that worked.</b> It now runs on another thread. What did it need?</p>
      <LiveChoice label="The task needs" options={Object.entries(NEEDS).map(([k, n]) => [k, n[0]])} value={id} onChange={(v) => { setId(v); setFixed(false); }} />
      <div className="so-threads"><div><small>request thread</small><b>{NEEDS[id][0]}</b></div><i className={fixed ? 'is-ok' : undefined} aria-hidden="true" /><div className={fixed ? 'is-ok' : 'is-bad'}><small>async thread</small><b>{fixed ? 'has it' : broken}</b></div></div>
      <button type="button" className="btn primary" onClick={() => setFixed(!fixed)}>{fixed ? 'Undo the fix' : 'Fix it'}</button>
      <p className="live-verdict" aria-live="polite">{fixed && <b className="live-tag is-ok">{fix}</b>}</p>
    </LiveDemo>
  );
}

/** A few slow requests hide in the average. */
export function AverageLies() {
  const [slow, setSlow] = useState(6);
  const l = latencies(slow);
  const avg = l.reduce((s, x) => s + x, 0) / l.length;
  const ms = (x) => (x >= 1000 ? `${(x / 1000).toFixed(1)} s` : `${Math.round(x)} ms`);

  return (
    <LiveDemo label="The average lies: slow requests and percentiles">
      <p><b>Each square is a request. Red ones took 3 seconds.</b> Which number tells you?</p>
      <div className="so-squares" aria-hidden="true">{l.map((x, i) => <i key={i} className={x > 1000 ? 'is-bad' : undefined} />)}</div>
      <LiveStats items={[[ms(avg), 'average'], [ms(percentile(l, 50)), 'p50, the middle one'], [ms(percentile(l, 95)), 'p95', percentile(l, 95) > 1000 ? 'bad' : undefined], [ms(percentile(l, 99)), 'p99', percentile(l, 99) > 1000 ? 'bad' : undefined]]} />
      <LiveSlider label="Slow requests of 200" value={slow} min={0} max={30} step={1} onChange={setSlow} />
      <p className="live-verdict" aria-live="polite">{!slow ? 'Everyone is happy.' : percentile(l, 99) < 1000 ? 'Even p99 misses two in two hundred. No single number shows everything.' : `${slow} people waited 3 seconds. The average says ${ms(avg)}, which nobody had.`}</p>
    </LiveDemo>
  );
}

const TAGS = [['status', 'Status code', 6], ['method', 'Method and route', 40], ['pod', 'Pod', 10], ['user', 'User id', 50000]];

/** Every new label multiplies the number of time series. */
export function LabelExplosion() {
  const [on, setOn] = useState({ status: true, method: true });
  const n = TAGS.reduce((p, [id, , k]) => (on[id] ? p * k : p), 1);

  return (
    <LiveDemo label="Label explosion: tags on one metric">
      <p><b>One metric: the number of requests.</b> Which tags do you add to it?</p>
      <div className="live-choice">{TAGS.map(([id, label, k]) => <LiveToggle key={id} on={!!on[id]} onChange={(v) => setOn({ ...on, [id]: v })}>{label} ({k.toLocaleString('en-GB')} values)</LiveToggle>)}</div>
      <LiveStats items={[[n.toLocaleString('en-GB'), n === 1 ? 'time series to store' : 'time series to store, at most', n > 100000 ? 'bad' : 'ok']]} />
      <p className="live-verdict" aria-live="polite">{on.user ? <b className="live-tag is-bad">The user id multiplies everything by 50,000. Put it in the logs or the trace instead.</b> : 'Tags multiply. Each one is fine as long as it has few values.'}</p>
    </LiveDemo>
  );
}

/** The database goes away. What does Kubernetes do with your pods? */
export function WrongProbe() {
  const [live, setLive] = useState(true);
  const [down, setDown] = useState(false);
  const state = !down ? 'ready' : live ? 'restarting' : 'not ready';

  return (
    <LiveDemo label="Wrong probe: a database check in liveness or readiness">
      <p><b>Your health check also asks the database.</b> Stop the database for a minute.</p>
      <LiveChoice label="Database check in" options={[['live', 'Liveness probe'], ['ready', 'Readiness probe']]} value={live ? 'live' : 'ready'} onChange={(v) => setLive(v === 'live')} />
      <div className="so-nodes">{['Pod 1', 'Pod 2', 'Pod 3'].map((p) => <div key={p} className={!down ? undefined : live ? 'is-down' : 'is-idle'}><b>{p}</b><small>{state}</small></div>)}</div>
      <button type="button" className="btn primary" onClick={() => setDown(!down)}>{down ? 'Start the database' : 'Stop the database'}</button>
      <p className="live-verdict" aria-live="polite">{down ? (live ? <b className="live-tag is-bad">Kubernetes restarts all three pods, again and again. That does not repair a database.</b> : <b className="live-tag is-warn">No traffic is sent to the pods, and they wait. They are ready again as soon as the database is.</b>) : ''}</p>
      <p className="live-small">Even readiness is not always right for a shared database: all pods leave at once, also the pages that need no database.</p>
    </LiveDemo>
  );
}

const WAYS = [['pool', '200 threads'], ['virtual', 'Virtual threads'], ['flux', 'WebFlux']];

/** Threads that only wait limit a service whose CPU is idle. */
export function IdleAndFull() {
  const [model, setModel] = useState('pool');
  const [wait, setWait] = useState(500);
  const [db, setDb] = useState(false);
  const t = throughput({ model, wait, db });

  return (
    <LiveDemo label="Idle and full: threads that wait">
      <p><b>4,000 requests arrive each second. Each one mostly waits for another service.</b></p>
      <LiveChoice label="Model" options={WAYS} value={model} onChange={setModel} />
      <div className="so-meter"><i className={t.rate < 4000 ? 'is-bad' : undefined} style={{ width: `${Math.max(1, t.rate / 40)}%` }} /></div>
      <LiveStats items={[[t.rate.toLocaleString('en-GB'), 'answered each second', t.rate < 4000 ? 'bad' : 'ok']]} />
      <LiveSlider label="Wait per request" value={wait} show={`${wait} ms`} min={20} max={1000} step={20} onChange={setWait} />
      <LiveToggle on={db} onChange={setDb}>Also use one of 20 database connections for 20 ms</LiveToggle>
      <p className="live-verdict" aria-live="polite">{{ none: 'Nothing is in the way.', threads: <b className="live-tag is-bad">All 200 threads are waiting. The CPU has nothing to do, and new requests still queue.</b>, db: <b className="live-tag is-warn">Now the 20 connections are the limit. More threads of any kind do not help.</b> }[t.limit]}</p>
      <p className="live-small">Threads ÷ waiting time gives the most requests a second. The model leaves out CPU work.</p>
    </LiveDemo>
  );
}
