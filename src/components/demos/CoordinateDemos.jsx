import { useEffect, useState } from 'react';
import { JOBS, STEPS, claim, nightlyRuns, runSaga } from '../../sim/splitting.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './SplitDemos.css';

/** A nightly job on several servers. A lock helps, until the job outlives it. */
export function ThreeClocks() {
  const [servers, setServers] = useState(3);
  const [lock, setLock] = useState(false);
  const [lease, setLease] = useState(10);
  const [job, setJob] = useState(15);
  const [safe, setSafe] = useState(false);
  const runs = nightlyRuns({ servers, lock, lease, job });
  const paid = safe ? 1 : runs;

  return (
    <LiveDemo label="Three clocks: a nightly job on several servers">
      <p><b>At midnight every server pays £5 interest to Ada.</b> Make sure it is paid once.</p>
      <LiveStats items={[[`£${paid * 5}`, 'paid to Ada', paid === 1 ? 'ok' : 'bad'], [runs, runs === 1 ? 'run of the job' : 'runs of the job', runs === 1 ? 'ok' : 'warn']]} />
      <div className="co-clocks" aria-hidden="true">{Array.from({ length: servers }, (_, i) => <div key={i} className={i < runs ? 'is-run' : undefined}><i /><span>{i < runs ? (lock && i > 0 ? `starts at 00:${String(lease * i).padStart(2, '0')}` : 'starts at 00:00') : 'waits'}</span></div>)}</div>
      <LiveSlider label="Servers" value={servers} min={1} max={5} step={1} onChange={setServers} />
      <LiveToggle on={lock} onChange={setLock}>Take a lock first</LiveToggle>
      {lock && (
        <>
          <LiveSlider label="Lock ends after" value={lease} show={`${lease} min`} min={5} max={30} step={5} onChange={setLease} />
          <LiveSlider label="Job takes" value={job} show={`${job} min`} min={5} max={30} step={5} onChange={setJob} />
        </>
      )}
      <p className="live-verdict" aria-live="polite">{lock && runs > 1 ? <b className="live-tag is-bad">The lock ran out while the job was still running, so another server started it.</b> : lock ? 'What if the job takes longer one night?' : 'Every server has its own clock and its own copy of the job.'}</p>
      <LiveToggle on={safe} onChange={setSafe}>Skip accounts already paid today</LiveToggle>
      <p className="live-small">The waiting servers try again whenever the lock ends. ShedLock does not retry by itself, but the next scheduled run can overlap in the same way.</p>
    </LiveDemo>
  );
}

const LEAD = { leader: 'A', token: 33, frozen: false, seen: 33, data: 'written by A', tone: null, note: 'A is the leader and holds token 33.' };

/** Freeze the leader, let another take over, then wake the old one up. */
export function OldLeader() {
  const [fence, setFence] = useState(false);
  const [s, setS] = useState(LEAD);

  useEffect(() => {
    if (!s.frozen || s.leader === 'B') return undefined;
    const id = setTimeout(() => setS((x) => ({ ...x, leader: 'B', token: 34, tone: 'warn', note: 'A’s lease ran out. B is the leader now, with token 34.' })), 1800);
    return () => clearTimeout(id);
  }, [s.frozen, s.leader]);

  const write = (who) => {
    const token = who === 'A' ? 33 : 34;
    if (fence && token < s.seen) return setS({ ...s, tone: 'ok', note: `Refused: token ${token} is older than ${s.seen}.` });
    const stale = who === 'A' && s.leader === 'B';
    return setS({ ...s, seen: Math.max(s.seen, token), data: `written by ${who}`, tone: stale ? 'bad' : 'ok', note: stale ? 'A still thinks it is the leader, and has written over B’s work.' : `${who} wrote with token ${token}.` });
  };

  return (
    <LiveDemo label="Old leader: freeze a leader and wake it up">
      <p><b>Freeze A, wait for B to take over and let B write. Then wake A and let it write.</b></p>
      <LiveToggle on={fence} onChange={(v) => { setFence(v); setS(LEAD); }}>Storage refuses old tokens</LiveToggle>
      <div className="co-lead">
        <div className={s.leader === 'A' ? 'is-lead' : undefined}><b>A</b><span>{s.frozen ? 'frozen' : s.leader === 'A' ? 'leader, token 33' : 'thinks it leads, token 33'}</span>
          <button type="button" className="btn" onClick={() => setS({ ...s, frozen: !s.frozen, tone: null, note: s.frozen ? 'A is awake, and does not know that time has passed.' : 'A is frozen by a long pause.' })}>{s.frozen ? 'Wake A' : 'Freeze A'}</button>
          <button type="button" className="btn" disabled={s.frozen} onClick={() => write('A')}>A writes</button>
        </div>
        <div className={s.leader === 'B' ? 'is-lead' : undefined}><b>B</b><span>{s.leader === 'B' ? 'leader, token 34' : 'waiting'}</span>
          <button type="button" className="btn" disabled={s.leader !== 'B'} onClick={() => write('B')}>B writes</button>
        </div>
      </div>
      <p className="co-store"><b>Storage</b> {s.data}</p>
      <p className="live-verdict" aria-live="polite">{s.tone ? <b className={`live-tag is-${s.tone}`}>{s.note}</b> : s.note}</p>
      <button type="button" className="btn" onClick={() => setS(LEAD)}>Start again</button>
    </LiveDemo>
  );
}

const WAYS = [['plain', 'SELECT'], ['wait', 'FOR UPDATE'], ['skip', 'FOR UPDATE SKIP LOCKED']];

/** Twelve jobs in a table, and several workers who all look at it. */
export function ClaimJobs() {
  const [way, setWay] = useState('plain');
  const [workers, setWorkers] = useState(3);
  const r = claim(way, workers);

  return (
    <LiveDemo label="Claim jobs: three ways to take work from a table">
      <p><b>Twelve jobs wait in a table. Each takes one second.</b> How do the workers pick them?</p>
      <LiveChoice label="Query" options={WAYS} value={way} onChange={setWay} />
      <LiveStats items={[[`${r.seconds} s`, 'until the table is empty', way === 'skip' ? 'ok' : 'warn'], [r.done - JOBS, 'jobs done twice or more', r.done > JOBS ? 'bad' : 'ok']]} />
      <div className="co-lanes" role="img" aria-label="Which job each worker does in each second">
        {Array.from({ length: workers }, (_, w) => (
          <div key={w}>
            {Array.from({ length: JOBS }, (_, t) => {
              const job = way === 'plain' ? t + 1 : way === 'wait' ? (t % workers === w ? t + 1 : null) : t * workers + w + 1;
              const show = job && job <= JOBS;
              return <i key={t} className={show ? (way === 'plain' && w > 0 ? 'is-bad' : 'is-job') : way === 'wait' ? 'is-wait' : undefined}>{show ? job : ''}</i>;
            })}
          </div>
        ))}
      </div>
      <p className="live-verdict" aria-live="polite">{{ plain: 'Every worker sees the same first job and does it.', wait: 'No job is done twice, but each worker waits for the one before it.', skip: 'Each worker steps over locked rows and takes the next free one.' }[way]}</p>
      <LiveSlider label="Workers" value={workers} min={1} max={6} step={1} onChange={setWorkers} />
      <p className="live-small">Each worker holds the lock on its row while it does the job.</p>
    </LiveDemo>
  );
}

/** Put four steps in an order that can always be repaired. */
export function OrderTheSaga() {
  const [order, setOrder] = useState(['ticket', 'charge', 'flight', 'hotel']);
  const [fails, setFails] = useState('hotel');
  const r = runSaga(order, fails);
  const up = (i) => setOrder(order.map((s, k) => (k === i - 1 ? order[i] : k === i ? order[i - 1] : s)));
  const refund = r.undone.includes('charge');

  return (
    <LiveDemo label="Order the saga: put steps in an order you can repair">
      <p><b>One step fails, so the trip is off.</b> Move the steps until nothing is left broken.</p>
      <ol className="co-saga">
        {order.map((s, i) => {
          const state = i === r.at ? 'fail' : i > r.at ? 'skip' : STEPS[s].undo ? 'undo' : fails ? 'stuck' : 'done';
          return (
            <li key={s}>
              <button type="button" className="btn" disabled={i === 0} aria-label={`Move “${STEPS[s].name}” up`} onClick={() => up(i)}>↑</button>
              <span>{STEPS[s].name}</span>
              <b className={`live-tag is-${{ fail: 'bad', undo: 'warn', stuck: 'bad', skip: 'ok', done: 'ok' }[state]}`}>{{ fail: 'fails', undo: STEPS[s].undo, stuck: 'cannot be undone', skip: 'never started', done: 'done' }[state]}</b>
            </li>
          );
        })}
      </ol>
      <p className="live-verdict" aria-live="polite">
        {r.stuck.length
          ? <b className="live-tag is-bad">The customer holds a ticket for a trip that does not exist.</b>
          : refund
            ? <b className="live-tag is-warn">Repaired, but the customer sees a charge and a refund.</b>
            : <b className="live-tag is-ok">Repaired, and the customer noticed nothing.</b>}
      </p>
      <LiveChoice label="Which step fails" options={[['hotel', 'The hotel is full'], ['flight', 'The flight is full'], ['charge', 'The card is refused']]} value={fails} onChange={setFails} />
      <p className="live-small">The email is not in the list of failures, because it can be sent again until it works.</p>
    </LiveDemo>
  );
}
