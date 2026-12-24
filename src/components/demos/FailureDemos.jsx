import { useEffect, useState } from 'react';
import { callThrough, newBreaker, threadPool } from '../../sim/services.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './ServiceDemos.css';

/** One slow, unimportant service, and a pool of threads that all pages share. */
export function SlowService() {
  const [latency, setLatency] = useState(20);
  const [timeout, setTimeoutS] = useState(30);
  const [bulkhead, setBulkhead] = useState(false);
  const p = threadPool({ latency, timeout, bulkhead });
  const down = p.free < 4;

  return (
    <LiveDemo label="Slow service: how one slow dependency takes the site down">
      <p><b>The loyalty points service has become slow.</b> Every square is a thread of your web server. Keep the site up.</p>
      <LiveStats items={[[p.slow, 'threads waiting for points', p.slow > 100 ? 'bad' : undefined], [p.free, 'free for all other pages', down ? 'bad' : 'ok']]} />
      <div className="ms-threads" aria-hidden="true">{Array.from({ length: p.total }, (_, i) => <i key={i} className={i < p.slow ? 'is-bad' : undefined} />)}</div>
      <p className="live-verdict" aria-live="polite"><b className={`live-tag is-${down ? 'bad' : 'ok'}`}>{down ? 'The whole site is down, although only points is slow.' : 'Other pages still work.'}</b></p>
      <LiveSlider label="Points answers in" value={latency} show={`${latency} s`} min={1} max={30} step={1} onChange={setLatency} />
      <LiveSlider label="Your timeout" value={timeout} show={`${timeout} s`} min={1} max={30} step={1} onChange={setTimeoutS} />
      <LiveToggle on={bulkhead} onChange={setBulkhead}>Bulkhead: points may use 20 threads at most</LiveToggle>
      <p className="live-small">200 threads. 20 page views a second need points. Threads in use = views a second × seconds of waiting.</p>
    </LiveDemo>
  );
}

const LAYERS = ['App', 'Gateway', 'Payments', 'Database'];

/** Three layers that each retry. The calls multiply on their way down. */
export function RetryStorm() {
  const [tries, setTries] = useState(3);
  const [one, setOne] = useState(false);
  const calls = one ? [1, tries, tries, tries] : [1, tries, tries ** 2, tries ** 3];

  return (
    <LiveDemo label="Retry storm: three layers that each retry">
      <p><b>The database is overloaded, and one customer clicks once.</b> See what reaches it.</p>
      <LiveStats items={[[calls[3], calls[3] === 1 ? 'call hits the database' : 'calls hit the database', calls[3] > 5 ? 'bad' : 'ok']]} />
      <div className="ms-storm">
        {LAYERS.map((name, i) => (
          <div key={name}><b>{name}</b><p aria-hidden="true">{Array.from({ length: calls[i] }, (_, n) => <i key={n} />)}</p><span>{calls[i]}</span></div>
        ))}
      </div>
      <LiveSlider label="Tries per layer" value={tries} min={1} max={5} step={1} onChange={setTries} />
      <LiveToggle on={one} onChange={setOne}>Only the first layer retries</LiveToggle>
    </LiveDemo>
  );
}

const STATE = { closed: ['ok', 'Closed: calls go through'], open: ['bad', 'Open: calls are refused at once'], half: ['warn', 'Half-open: one test call is allowed'] };
const WAIT = 4000;

/** A working circuit breaker. The reader breaks the service and keeps calling. */
export function BreakerSwitch() {
  const [up, setUp] = useState(true);
  const [b, setB] = useState(newBreaker);
  const [tone, text] = STATE[b.state];
  const count = (kind) => b.log.filter((k) => k === kind).length;

  useEffect(() => {
    if (b.state !== 'open') return undefined;
    const id = setTimeout(() => setB((x) => ({ ...x, state: 'half' })), WAIT);
    return () => clearTimeout(id);
  }, [b.state]);

  return (
    <LiveDemo label="Circuit breaker: break the service and keep calling">
      <p><b>Call the card service a few times. Then break it, and keep calling.</b></p>
      <div className="ms-line">
        <span>You</span><i className={b.state === 'open' ? 'is-open' : b.state === 'half' ? 'is-half' : undefined} aria-hidden="true" /><span className={up ? 'is-up' : 'is-down'}>{up ? 'Card service' : 'Broken'}</span>
      </div>
      <p className="live-verdict" aria-live="polite"><b className={`live-tag is-${tone}`}>{text}</b></p>
      <ol className="ms-ticks is-calls" aria-label="Your last calls">{b.log.map((k, i) => <li key={i} className={k === 'ok' ? 'is-ok' : k === 'slow' ? 'is-bad' : 'is-fast'}>{k === 'ok' ? '✓' : k === 'slow' ? '5s' : '0s'}</li>)}</ol>
      <LiveStats items={[[`${count('slow') * 5} s`, 'spent waiting for a broken service', count('slow') ? 'bad' : 'ok'], [count('fast'), 'refused at once']]} />
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setB(callThrough(b, up))}>Call it</button>
        <button type="button" className="btn" onClick={() => setUp(!up)}>{up ? 'Break the service' : 'Repair the service'}</button>
        <button type="button" className="btn" onClick={() => { setB(newBreaker()); setUp(true); }}>Start again</button>
      </div>
      <p className="live-small">This one opens after 3 failures in a row and waits 4 seconds. A failed call costs a 5-second timeout. The last 14 calls are shown.</p>
    </LiveDemo>
  );
}

const ORDERS = [['save', 'Save, then send'], ['send', 'Send, then save'], ['outbox', 'Save both, send later']];
const END = {
  save: { none: ['ok', true, true, 'Fine, as long as nothing goes wrong.'], crash: ['bad', true, false, 'The transfer exists, and nobody will ever hear about it.'] },
  send: { none: ['ok', true, true, 'Fine, as long as nothing goes wrong.'], crash: ['bad', false, true, 'Everyone was told about a transfer that does not exist.'] },
  outbox: { none: ['ok', true, true, 'The event is a row in the same database, saved together with the transfer.'], crash: ['ok', true, true, 'After the restart, the relay finds the unsent row and sends it.'] },
};

/** A crash between saving a transfer and announcing it. */
export function LostEvent() {
  const [order, setOrder] = useState('save');
  const [crash, setCrash] = useState(false);
  const [tone, saved, sent, text] = END[order][crash ? 'crash' : 'none'];

  return (
    <LiveDemo label="Lost event: crash between the database and the broker">
      <p><b>Save a transfer and tell the other services.</b> Which order survives a crash in the middle?</p>
      <LiveChoice label="Order of work" options={ORDERS} value={order} onChange={setOrder} />
      <LiveToggle on={crash} onChange={setCrash}>Crash halfway</LiveToggle>
      <div className="ms-flow">
        <div className={saved ? undefined : 'is-bad'}><b>Database</b><p>{saved ? 'has the transfer' : 'knows nothing'}</p></div>
        <div className={sent ? undefined : 'is-bad'}><b>Other services</b><p>{sent ? 'were told' : 'know nothing'}</p></div>
      </div>
      <p className="live-verdict" aria-live="polite"><b className={`live-tag is-${tone}`}>{text}</b></p>
    </LiveDemo>
  );
}
