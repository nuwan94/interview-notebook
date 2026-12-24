import { useState } from 'react';
import { IN_FLIGHT, LEFT_OPEN, LIMIT_MB, fanOut, finish, hashAll, jobTimes, killedAt, pass, waiting } from '../../sim/nodeOps.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './NodeDemos.css';

/** Hashes on the libuv thread pool. */
export function FifthLogin() {
  const [n, setN] = useState(5);
  const [size, setSize] = useState(4);
  const jobs = hashAll(n, size);
  const last = Math.round(Math.max(...jobs.map(([, e]) => e)));

  return (
    <LiveDemo label="Fifth login: password hashes and the thread pool">
      <p><b>Some people log in at the same moment. Each password hash needs 100 ms of CPU.</b> The machine has 4 cores.</p>
      <div className="nd-lanes" aria-hidden="true">{jobs.map(([a, b], i) => <div key={i}><i className={a > 0 ? 'is-late' : undefined} style={{ left: `${a / 3.2}%`, width: `${(b - a) / 3.2}%` }} /></div>)}</div>
      <LiveStats items={[[`${last} ms`, 'until the last person is in', last > 100 ? 'warn' : 'ok']]} />
      <LiveSlider label="People" value={n} min={1} max={12} step={1} onChange={setN} />
      <LiveChoice label="Thread pool" options={[[4, '4 threads (the default)'], [8, '8 threads']]} value={size} onChange={setSize} />
      <p className="live-verdict" aria-live="polite">{n <= 4 ? 'Four hashes run at once, although your JavaScript has one thread. Node hands them to its thread pool.' : size === 4 ? 'The pool has 4 threads. Everybody else waits for one to be free.' : 'More threads, but still 4 cores. They share the CPU, so each hash is slower.'}</p>
    </LiveDemo>
  );
}

/** A fast disk and a slow phone, with and without backpressure. */
export function FillTheMemory() {
  const [client, setClient] = useState(20);
  const [t, setT] = useState(1);
  const [wait, setWait] = useState(false);
  const dead = !wait && killedAt(client);
  const gone = dead && t >= dead;
  const mb = waiting({ client, t: gone ? dead : t, wait });

  return (
    <LiveDemo label="Fill the memory: a fast disk and a slow phone">
      <p><b>A phone downloads a 2 GB file. The disk reads 400 MB a second.</b> Move the time forward.</p>
      <div className="nd-tank" aria-hidden="true"><i className={gone ? 'is-bad' : undefined} style={{ height: `${Math.max(1, (mb / LIMIT_MB) * 100)}%` }} /><span>limit 1 GB</span></div>
      <LiveStats items={[[mb < 1 ? 'about 0.1 MB' : `${Math.round(mb)} MB`, 'waiting in memory', gone ? 'bad' : mb > 100 ? 'warn' : 'ok']]} />
      <LiveSlider label="Time" value={t} show={`${t.toFixed(1)} s`} min={0} max={5} step={0.1} onChange={setT} />
      <LiveSlider label="Phone downloads" value={client} show={`${client} MB/s`} min={1} max={400} step={1} onChange={setClient} />
      <p className="live-verdict" aria-live="polite">{gone ? <b className="live-tag is-bad">Killed after {dead.toFixed(1)} s, out of memory. One slow phone was enough.</b> : wait ? <b className="live-tag is-ok">The disk now waits for the phone. Memory stays flat for any file size.</b> : client >= 400 ? 'The phone is as fast as the disk, so nothing piles up.' : 'What the phone has not taken yet must stay somewhere.'}</p>
      <LiveToggle on={wait} onChange={setWait}>Stop reading while the buffer is full</LiveToggle>
    </LiveDemo>
  );
}

/** What stays open when one end of the pipe breaks. */
export function WhatStaysOpen() {
  const [how, setHow] = useState('pipe');
  const [what, setWhat] = useState(null);
  const open = what ? LEFT_OPEN[how][what] : [true, true, true];
  const leaks = what && open.some(Boolean);

  return (
    <LiveDemo label="What stays open: pipe and pipeline">
      <p><b>A file goes through gzip to a browser.</b> Break one end.</p>
      <LiveChoice label="Join with" options={[['pipe', 'file.pipe(gzip).pipe(res)'], ['pipeline', 'pipeline(file, gzip, res)']]} value={how} onChange={(v) => { setHow(v); setWhat(null); }} />
      <div className="nd-pipe">{['file', 'gzip', 'response'].map((s, i) => <div key={s} className={!open[i] ? 'is-closed' : what ? 'is-leak' : undefined}><b>{s}</b><small>{!open[i] ? 'closed' : what ? 'still open' : 'open'}</small></div>)}</div>
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setWhat('read')}>The disk fails</button>
        <button type="button" className="btn primary" onClick={() => setWhat('leave')}>The browser leaves</button>
        <button type="button" className="btn" disabled={!what} onClick={() => setWhat(null)}>Start again</button>
      </div>
      <p className="live-verdict" aria-live="polite">{what && (leaks ? <b className="live-tag is-bad">{what === 'read' ? 'The response is never ended, so the browser waits for ever.' : 'The file stays open for nobody. After many of these, the server has no file handles left.'}</b> : <b className="live-tag is-ok">One end broke, and everything was closed.</b>)}</p>
    </LiveDemo>
  );
}

const HANDLERS = {
  good: ['Answers', ['(req, res) => {', '  res.json(account)', '}'], ['ok', '200. A response was sent, so the request is over.'], null],
  forgot: ['Forgets next()', ['(req, res, next) => {', '  req.start = Date.now()', '}'], ['bad', 'It hangs. No answer and no next(), so the browser waits until it gives up.'], null],
  throws: ['Throws', ['(req, res) => {', '  throw new Error("boom")', '}'], ['ok', '500. Express catches it and calls the error handler.'], null],
  async: ['Throws in async', ['async (req, res) => {', '  await load(req.params.id)', '  // load throws', '}'], ['ok', '500. Express 5 waits for the promise and calls the error handler.'], ['bad', 'It hangs. Express 4 does not look at the promise, so nobody handles the error.']],
  twice: ['Forgets return', ['(req, res, next) => {', '  if (!req.user) res.sendStatus(401)', '  next()', '}'], ['bad', '401, but the next handler runs too. It works without a user, and then fails with “headers already sent”.'], null],
};

/** Will this handler answer the request? */
export function WillItAnswer() {
  const [id, setId] = useState('forgot');
  const [v, setV] = useState(5);
  const [show, setShow] = useState(false);
  const [, code, five, four] = HANDLERS[id];
  const [tone, text] = v === 4 && four ? four : five;

  return (
    <LiveDemo label="Will it answer: five Express handlers">
      <p><b>A request reaches this handler. Will the browser get a proper answer?</b> Decide, then send it.</p>
      <LiveChoice label="Handler" options={Object.entries(HANDLERS).map(([k, h]) => [k, h[0]])} value={id} onChange={(k) => { setId(k); setShow(false); }} />
      <LiveCode label="The handler" lines={code.map((t) => [t])} />
      <button type="button" className="btn primary" onClick={() => setShow(true)}>Send a request</button>
      <p className="live-verdict" aria-live="polite">{show && <b className={`live-tag is-${tone}`}>{text}</b>}</p>
      <LiveChoice label="Version" options={[[5, 'Express 5'], [4, 'Express 4']]} value={v} onChange={(x) => { setV(x); }} />
    </LiveDemo>
  );
}

const NAMES = { logger: 'logger', cors: 'cors()', auth: 'authenticate', json: 'express.json()', route: "post('/transfers')" };
const REQS = [
  ['Browser asks first (OPTIONS)', { method: 'OPTIONS' }, 204],
  ['No token', { method: 'POST', json: true }, 401],
  ['A good transfer', { method: 'POST', token: true, json: true }, 201],
];
/** Put five layers into an order in which all three requests work. */
export function StackTheLayers() {
  const [order, setOrder] = useState(['auth', 'cors', 'route', 'json', 'logger']);
  const up = (i) => setOrder(order.map((r, k) => (k === i - 1 ? order[i] : k === i ? order[i - 1] : r)));
  const res = REQS.map(([name, req, want]) => ({ name, want, ...pass(order, req) }));
  const bad = res.filter((r) => r.status !== r.want);
  const silent = res.filter((r) => !r.logged).length;
  const hint = bad.find((r) => r.want === 204) ? 'The browser’s first question carries no token. authenticate must not see it.' : bad.find((r) => r.status === 500) ? 'The route ran before express.json(), so req.body is undefined.' : bad.length ? 'The route answers before anybody asks for a token.' : silent ? 'All answers are right, but some requests are missing in the log.' : null;

  return (
    <LiveDemo label="Stack the layers: the order of middleware">
      <p><b>The same five layers, in a bad order.</b> Move them until all three requests work and are in the log.</p>
      <ol className="nd-order">{order.map((id, i) => <li key={id}><button type="button" className="btn" disabled={i === 0} aria-label={`Move ${NAMES[id]} up`} onClick={() => up(i)}>↑</button><code>{NAMES[id]}</code></li>)}</ol>
      <ul className="nd-reqs">{res.map((r) => <li key={r.name} className={r.status === r.want ? 'is-ok' : 'is-bad'}><span>{r.name}</span><b>{r.status}</b><small>{r.logged ? 'in the log' : 'not in the log'}</small></li>)}</ul>
      <p className="live-verdict" aria-live="polite">{hint ? <b className={`live-tag is-${bad.length ? 'bad' : 'warn'}`}>{hint}</b> : <b className="live-tag is-ok">All right. Each layer stands before the ones that need it.</b>}</p>
    </LiveDemo>
  );
}

const LIMITS = [1, 2, 5, 10, 20, 50, 80, 100, 150, 200];
/** How many queries should run at once? */
export function HowManyAtOnce() {
  const [k, setK] = useState(9);
  const limit = LIMITS[k];
  const r = fanOut(limit);

  return (
    <LiveDemo label="How many at once: 200 queries and 10 connections">
      <p><b>You need 200 queries. The pool has 10 connections.</b> How many do you start at once?</p>
      <div className="nd-squares" aria-hidden="true">{Array.from({ length: 200 }, (_, i) => <i key={i} className={i < r.failed ? 'is-bad' : undefined} />)}</div>
      <LiveStats items={[[`${(r.ms / 1000).toFixed(1)} s`, 'for all', r.failed ? undefined : r.ms > 1500 ? 'warn' : 'ok'], [r.failed, 'failed', r.failed ? 'bad' : 'ok'], [r.waiting, 'waiting in line']]} />
      <LiveSlider label="Started at once" value={k} show={limit === 200 ? 'all 200' : `${limit}`} min={0} max={LIMITS.length - 1} step={1} onChange={setK} />
      <p className="live-verdict" aria-live="polite">{r.failed ? <b className="live-tag is-bad">{r.failed} queries waited too long for a connection and failed.</b> : limit < 10 ? 'Safe but slow. Some connections have nothing to do.' : limit === 10 ? <b className="live-tag is-ok">As fast as it gets, and nobody waits.</b> : 'Not faster than 10. The rest only stand in line.'}</p>
      <p className="live-small">A query takes 50 ms here. Waiting more than 400 ms for a connection is an error.</p>
    </LiveDemo>
  );
}

/** Sleep in a test: slow or flaky. */
export function SleepyTest() {
  const [sleep, setSleep] = useState(100);
  const [times, setTimes] = useState(() => jobTimes());
  const [event, setEvent] = useState(false);
  const failed = event ? 0 : times.filter((t) => t > sleep).length;
  const total = event ? times.reduce((s, t) => s + t, 0) : sleep * 100;

  return (
    <LiveDemo label="Sleepy test: the same test, 100 times">
      <p><b>A job takes 40 to 220 ms. The test sleeps, then looks at the result.</b> The code is correct. Here are 100 runs.</p>
      <LiveCode label="The test" lines={[['startJob()'], [event ? 'await once(job, "done")' : `await sleep(${sleep})`, event ? 'ok' : 'warn'], ['assert.equal(job.status, "done")']]} />
      <div className="nd-squares is-runs" aria-hidden="true">{times.map((t, i) => <i key={i} className={!event && t > sleep ? 'is-bad' : undefined} />)}</div>
      <LiveStats items={[[failed, 'red without a bug', failed ? 'bad' : 'ok'], [`${(total / 1000).toFixed(1)} s`, 'for 100 runs', total > 15000 ? 'warn' : undefined]]} />
      {!event && <LiveSlider label="Sleep" value={sleep} show={`${sleep} ms`} min={40} max={300} step={10} onChange={setSleep} />}
      <p className="live-verdict" aria-live="polite">{event ? <b className="live-tag is-ok">Never red, and it waits only as long as the job needs.</b> : failed ? 'A longer sleep makes it fail less often.' : 'Not red this time, but every run is slow now. And a busy machine can still be slower.'}</p>
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setTimes(jobTimes())}>Run it 100 times again</button>
      </div>
      <LiveToggle on={event} onChange={setEvent}>Wait for the event, not the clock</LiveToggle>
    </LiveDemo>
  );
}

/** SIGTERM with six requests in progress. */
export function StopTheServer() {
  const [graceful, setGraceful] = useState(false);
  const [grace, setGrace] = useState(30);
  const ok = finish(graceful, grace);
  const lost = ok.filter((x) => !x).length;

  return (
    <LiveDemo label="Stop the server: a new version arrives">
      <p><b>You deploy a new version. Six requests are still running on the old one.</b> The bars show how long they still need.</p>
      <div className="nd-lanes is-tall" aria-hidden="true">
        {graceful && <span className="nd-line" style={{ left: `${(grace / 60) * 100}%` }} />}
        {IN_FLIGHT.map((s, i) => <div key={s}><i className={ok[i] ? 'is-ok' : 'is-bad'} style={{ left: 0, width: `${(Math.min(s, graceful ? grace : 0.8) / 60) * 100}%` }} /><small style={{ left: `${(s / 60) * 100}%` }}>{ok[i] ? 'done' : 'cut off'}</small></div>)}
      </div>
      <LiveStats items={[[lost, lost === 1 ? 'request lost' : 'requests lost', lost ? 'bad' : 'ok']]} />
      <LiveToggle on={graceful} onChange={setGraceful}>Handle SIGTERM: stop taking new requests, finish the old ones</LiveToggle>
      {graceful && <LiveSlider label="Grace period" value={grace} show={`${grace} s`} min={5} max={60} step={5} onChange={setGrace} />}
      <p className="live-verdict" aria-live="polite">{!graceful ? <b className="live-tag is-bad">The process ends at once, and six people see an error.</b> : lost ? `After ${grace} s, SIGKILL ends the process, ready or not. 30 s is the default.` : <b className="live-tag is-ok">Nobody noticed the deployment.</b>}</p>
    </LiveDemo>
  );
}
