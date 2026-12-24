import { useState } from 'react';
import { NON_HEAP, STEPS, compose, connect, jvm, rebuild } from '../../sim/containers.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './NodeDemos.css';
import './ContainerDemos.css';

/** Reorder a Dockerfile so that a code change rebuilds little. */
export function ReorderTheFile() {
  const [order, setOrder] = useState(['pom', 'src', 'deps', 'build']);
  const [changed, setChanged] = useState('code');
  const up = (i) => setOrder(order.map((r, k) => (k === i - 1 ? order[i] : k === i ? order[i - 1] : r)));
  const r = rebuild(order, changed);
  const time = r.seconds >= 60 ? `${Math.floor(r.seconds / 60)} min ${r.seconds % 60} s` : `${r.seconds} s`;

  return (
    <LiveDemo label="Reorder the file: a Dockerfile and its cache">
      <p><b>You changed one line of code, and the build takes almost four minutes.</b> Move the steps to make it fast.</p>
      <ol className="nd-order dk-file">
        <li><span className="dk-gap" /><code>FROM maven:3-eclipse-temurin-21</code><small className="is-ok">cached</small></li>
        {order.map((id, i) => <li key={id}><button type="button" className="btn" disabled={i === 0} aria-label={`Move ${STEPS[id][0]} up`} onClick={() => up(i)}>↑</button><code>{STEPS[id][0]}</code><small className={r.problem ? undefined : i < r.first ? 'is-ok' : 'is-bad'}>{r.problem ? '' : i < r.first ? 'cached' : `${STEPS[id][1]} s`}</small></li>)}
      </ol>
      <LiveStats items={[[r.problem ? '–' : time, 'for this build', r.problem ? undefined : r.seconds > 60 ? 'bad' : 'ok']]} />
      <LiveChoice label="You changed" options={[['code', 'The code'], ['pom', 'pom.xml'], [null, 'Nothing']]} value={changed} onChange={setChanged} />
      <p className="live-verdict" aria-live="polite">{r.problem ? <b className="live-tag is-bad">{r.problem}</b> : changed === 'code' ? (r.seconds < 60 ? <b className="live-tag is-ok">The slow download comes from the cache. It stands before the code now.</b> : 'After the first changed step, Docker runs every later step again. The download is one of them.') : changed === 'pom' ? 'New dependencies, so the download is really needed. This happens rarely.' : 'Every step comes from the cache.'}</p>
      <p className="live-small">Example times.</p>
    </LiveDemo>
  );
}

/** A heap that leaves no room for the rest of the JVM. */
export function RoomForTheRest() {
  const [limit, setLimit] = useState(1024);
  const [percent, setPercent] = useState(90);
  const r = jvm(limit, percent);
  const scale = 100 / (2048 * 1.13);

  return (
    <LiveDemo label="Room for the rest: heap and container limit">
      <p><b>The heap fits into the container. The container is killed anyway.</b> Find a setting that lives.</p>
      <div className="dk-mem" aria-hidden="true">
        <i className="is-heap" style={{ width: `${r.heap * scale}%` }}>heap</i><i className="is-rest" style={{ width: `${NON_HEAP * scale}%` }}>rest</i>
        <span style={{ left: `${limit * scale}%` }} />
      </div>
      <LiveStats items={[[`${r.total} MB`, 'needed', r.killed ? 'bad' : 'ok'], [`${limit} MB`, 'allowed']]} />
      <LiveSlider label="MaxRAMPercentage" value={percent} show={`${percent} %`} min={25} max={100} step={5} onChange={setPercent} />
      <LiveSlider label="Memory limit" value={limit} show={`${limit} MB`} min={512} max={2048} step={128} onChange={setLimit} />
      <p className="live-verdict" aria-live="polite">{r.killed ? <b className="live-tag is-bad">OOMKilled, exit code 137. There is no Java error in the log, because Linux ended the process.</b> : percent < 50 ? 'It lives, but you pay for memory that the heap may not use.' : <b className="live-tag is-ok">It lives. The heap leaves room for threads, classes and buffers.</b>}</p>
      <p className="live-small">The rest is {NON_HEAP} MB here, with a full heap. A real app needs more or less. Measure yours.</p>
    </LiveDemo>
  );
}

/** The app starts before the database can answer. */
export function StartedNotReady() {
  const [ready, setReady] = useState(8);
  const [healthy, setHealthy] = useState(false);
  const [retry, setRetry] = useState(false);
  const r = compose({ ready, healthy, retry });
  const pc = (t) => `${(t / 20) * 100}%`;
  const end = r.connected ?? r.first;

  return (
    <LiveDemo label="Started, not ready: the app and its database">
      <p><b><code>depends_on: db</code> starts the database first. The app still crashes.</b> Find two ways to fix it.</p>
      <div className="nd-lanes is-tall" aria-hidden="true">
        <div><i className="is-late dk-soft" style={{ left: 0, width: pc(ready) }} /><i className="is-ok" style={{ left: pc(ready), width: pc(20 - ready) }} /><small className="is-name">db</small></div>
        <div><i style={{ left: pc(r.start), width: pc(end - r.start) }} />{r.connected ? <i className="is-ok" style={{ left: pc(end), width: pc(20 - end) }} /> : <i className="is-bad" style={{ left: pc(end), width: '4%' }} />}<small className="is-name">app</small></div>
      </div>
      <LiveSlider label="Database needs" value={ready} show={`${ready} s`} min={2} max={15} step={1} onChange={setReady} />
      <LiveToggle on={healthy} onChange={setHealthy}>Wait for service_healthy</LiveToggle>
      <LiveToggle on={retry} onChange={setRetry}>The app tries again</LiveToggle>
      <p className="live-verdict" aria-live="polite">{r.connected === null ? <b className="live-tag is-bad">Connection refused after {r.first} s. The database container runs, but it does not answer yet.</b> : healthy ? <b className="live-tag is-ok">The app starts when the health check is green, after {ready} s.</b> : r.connected > r.first ? <b className="live-tag is-ok">The app was too early, but it tried again until {r.connected} s.</b> : <b className="live-tag is-warn">It works, by luck. On a slower laptop it will not.</b>}</p>
      <p className="live-small">The app needs 3 seconds before it opens its first connection.</p>
    </LiveDemo>
  );
}

const WHY = {
  ok: ['ok', 'Connected.'],
  self: ['bad', 'Refused. In a container, localhost is the container itself, and the app has no database inside.'],
  wrongPort: ['bad', 'Refused. Between containers you use the port of the database, 5432. The 5433 exists only on your laptop.'],
  noName: ['bad', 'Unknown host. Only containers on the same network know the name db.'],
  notPublished: ['bad', 'Refused. On your laptop, the database is published on port 5433.'],
};
/** Which address works from where? */
export function FindTheDatabase() {
  const [from, setFrom] = useState('app');
  const [host, setHost] = useState('localhost');
  const [port, setPort] = useState(5432);
  const [tone, text] = WHY[connect(from, host, port)];

  return (
    <LiveDemo label="Find the database: from a container and from your laptop">
      <p><b>One database, two places to connect from.</b> Find the address that works for each.</p>
      <LiveCode label="compose.yaml" lines={[['services:'], ['  db:'], ['    ports: ["5433:5432"]']]} />
      <LiveChoice label="Connect from" options={[['app', 'The app container'], ['laptop', 'A tool on your laptop']]} value={from} onChange={setFrom} />
      <LiveChoice label="Host" options={[['localhost', 'localhost'], ['db', 'db']]} value={host} onChange={setHost} />
      <LiveChoice label="Port" options={[[5432, '5432'], [5433, '5433']]} value={port} onChange={setPort} />
      <LiveCode label="The address" lines={[[`jdbc:postgresql://${host}:${port}/bank`, tone]]} />
      <p className="live-verdict" aria-live="polite"><b className={`live-tag is-${tone}`}>{text}</b></p>
    </LiveDemo>
  );
}

const LAPTOPS = [['Ada', 21], ['Ben', 17], ['Cleo', 25], ['Build server', 21]];
/** Four machines, with and without one shared environment. */
export function OnMyMachine() {
  const [shared, setShared] = useState(false);
  const [file, setFile] = useState(21);
  const [needs, setNeeds] = useState(21);
  const rows = LAPTOPS.map(([n, v]) => ({ n, v: shared ? file : v }));
  const red = rows.filter((r) => r.v < needs).length;

  return (
    <LiveDemo label="On my machine: one project on four computers">
      <p><b>Ada uses a new Java feature and pushes it. Her tests are green.</b></p>
      <div className="dk-grid">{rows.map((r) => <div key={r.n} className={r.v < needs ? 'is-bad' : 'is-ok'}><small>{r.n}</small><b>Java {r.v}</b><span>{r.v < needs ? 'does not compile' : 'green'}</span></div>)}</div>
      <LiveChoice label="The code needs" options={[[17, 'Needs Java 17'], [21, 'Needs Java 21'], [25, 'Needs Java 25']]} value={needs} onChange={setNeeds} />
      <LiveToggle on={shared} onChange={setShared}>Everybody works in the dev container</LiveToggle>
      {shared && <LiveChoice label="devcontainer.json says" options={[[17, 'java:17'], [21, 'java:21'], [25, 'java:25']]} value={file} onChange={setFile} />}
      <p className="live-verdict" aria-live="polite">{shared ? (red ? <b className="live-tag is-warn">Red for all four, so you see it at once. Change one line in the file.</b> : <b className="live-tag is-ok">The same result everywhere. The version is in Git, next to the code.</b>) : red ? <b className="live-tag is-bad">“It works on my machine.” Each computer has its own Java.</b> : 'Green for now. The next feature can break it again.'}</p>
    </LiveDemo>
  );
}

const HOOKS = { postAttachCommand: [12, 'every time an editor connects'], postStartCommand: [5, 'every time the container starts'], postCreateCommand: [1, 'once, after the container is created'], prebuild: [0, 'in CI, before you open it'] };
/** Put a slow command into the right moment. */
export function WhenToRunIt() {
  const [hook, setHook] = useState('postAttachCommand');
  const [times, when] = HOOKS[hook];
  const s = times * 90;

  return (
    <LiveDemo label="When to run it: a slow command in a dev container">
      <p><b>Downloading the dependencies takes 90 seconds.</b> Where do you put the command?</p>
      <LiveChoice label="Run it in" options={Object.keys(HOOKS).map((k) => [k, k])} value={hook} onChange={setHook} />
      <div className="nd-squares dk-waits" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} className={i < times ? 'is-bad' : undefined} />)}</div>
      <LiveStats items={[[s ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}` : '0 s', 'of waiting in a week', s > 300 ? 'bad' : s ? 'warn' : 'ok']]} />
      <p className="live-verdict" aria-live="polite">It runs {when}.</p>
      <p className="live-small">Your week here: one new container, 5 starts and 12 connections.</p>
    </LiveDemo>
  );
}
