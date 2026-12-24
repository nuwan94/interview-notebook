import { useState } from 'react';
import { BACK, DB0, SHARE, check, collisions, doStep, hurt, pipeline, queue } from '../../sim/delivery.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './NodeDemos.css';
import './DeliveryDemos.css';

/** Twice as long is four times as bad. */
export function MergeLate() {
  const [days, setDays] = useState(15);
  const n = collisions(days);
  const most = collisions(20);

  return (
    <LiveDemo label="Merge late: how long a branch lives">
      <p><b>You work on your own branch. The team goes on without you.</b> When do you merge?</p>
      <div className="cx-bars" aria-hidden="true">{Array.from({ length: 20 }, (_, i) => <i key={i} className={i + 1 === days ? 'is-now' : i + 1 < days ? 'is-past' : undefined} style={{ height: `${Math.max(2, (collisions(i + 1) / most) * 100)}%` }} />)}</div>
      <LiveStats items={[[n, n === 1 ? 'line in conflict' : 'lines in conflict', n > 60 ? 'bad' : n > 8 ? 'warn' : 'ok']]} />
      <LiveSlider label="Merge after" value={days} show={days === 1 ? '1 day' : `${days} days`} min={1} max={20} step={1} onChange={setDays} />
      <p className="live-verdict" aria-live="polite">{days > 1 ? `Merging every day, you would solve ${collisions(1) * days} lines in these ${days} days, one at a time.` : 'One line. You still know what you did yesterday.'}</p>
      <p className="live-small">Twice the time means about four times the conflicts, because both sides grow. You change 40 lines a day here, the team 200, in 8,000 lines.</p>
    </LiveDemo>
  );
}

const ENVS = ['Test', 'UAT', 'Production'];
/** Build once or build again for every environment. */
export function SameBox() {
  const [once, setOnce] = useState(false);
  const [n, setN] = useState(1);
  const lib = (i) => (once || i === 0 ? '2.3' : i === 1 ? '2.3' : '2.4');
  const differs = !once && n === 3;

  return (
    <LiveDemo label="Same box: build once or three times">
      <p><b>Test is green, so you bring the same commit to production.</b> Is it the same program?</p>
      <div className="cx-envs">{ENVS.map((e, i) => <div key={e} className={i >= n ? 'is-empty' : lib(i) !== '2.3' ? 'is-bad' : undefined}><small>{e}</small>{i < n ? <><b>build {once ? 41 : 41 + i}</b><span>json-lib {lib(i)}</span></> : <b>–</b>}</div>)}</div>
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={n === 3} onClick={() => setN(n + 1)}>{once ? 'Promote' : 'Build again and deploy'} to {ENVS[Math.min(n, 2)]}</button>
        <button type="button" className="btn" disabled={n === 1} onClick={() => setN(1)}>Start again</button>
      </div>
      <p className="live-verdict" aria-live="polite">{differs ? <b className="live-tag is-bad">Production got json-lib 2.4, which came out in between. Nobody ever tested that.</b> : n === 3 ? <b className="live-tag is-ok">The very same build 41 went through all three.</b> : ''}</p>
      <LiveToggle on={once} onChange={(v) => { setOnce(v); setN(1); }}>Build once and promote it</LiveToggle>
      <p className="live-small">The build file here asks for “json-lib 2.+”, the newest 2.x version.</p>
    </LiveDemo>
  );
}

/** Stages wait for everything. needs waits only for what a job uses. */
export function DontWait() {
  const [needs, setNeeds] = useState(false);
  const [split, setSplit] = useState(false);
  const { jobs, total } = pipeline({ needs, split });

  return (
    <LiveDemo label="Do not wait: a GitLab pipeline in minutes">
      <p><b>This pipeline takes 14 minutes.</b> The image waits for tests that it does not use. Make it faster.</p>
      <div className="nd-lanes is-tall" aria-hidden="true">{jobs.map(([name, a, b]) => <div key={name}><i className={name === 'slow tests' ? 'is-late cx-soft' : undefined} style={{ left: `${(a / 14) * 100}%`, width: `${((b - a) / 14) * 100}%` }} /><small style={a > 8 ? { right: `${(1 - a / 14) * 100}%`, paddingRight: '0.4rem' } : { left: `${(a / 14) * 100}%` }}>{name}</small></div>)}</div>
      <LiveStats items={[[`${total} min`, 'until it is deployed', total > 12 ? 'bad' : total > 7 ? 'warn' : 'ok']]} />
      <LiveToggle on={needs} onChange={setNeeds}>needs: [build] for the image</LiveToggle>
      <LiveToggle on={split} onChange={setSplit}>parallel: 4 for the slow tests</LiveToggle>
      <p className="live-verdict" aria-live="polite">{needs && split ? <b className="live-tag is-ok">Less than half the time, with the same tests.</b> : needs ? 'The image is ready early. Now only the slow tests hold everything up.' : split ? 'Four jobs share the slow tests. The image still waits for all of them.' : 'By default, a stage starts only when the whole stage before it is done.'}</p>
    </LiveDemo>
  );
}

const PASS = [['none', 'Nothing'], ['cache', 'Cache'], ['artifact', 'Artifact']];
/** Send the jar to the deploy job, and the libraries to the next pipeline. */
export function PassItOn() {
  const [jar, setJar] = useState('cache');
  const [libs, setLibs] = useState('none');
  const [same, setSame] = useState(true);
  const jarOk = jar === 'artifact' || (jar === 'cache' && same);
  const fast = libs === 'cache' && same;

  return (
    <LiveDemo label="Pass it on: artifacts and cache">
      <p><b>Every job starts in an empty container. The deploy job needs the jar.</b> How does it get there?</p>
      <p className="cx-label">app.jar, for the deploy job</p>
      <LiveChoice label="Pass the jar by" options={PASS} value={jar} onChange={setJar} />
      <p className="cx-label">Downloaded libraries, for the next pipeline</p>
      <LiveChoice label="Pass the libraries by" options={PASS} value={libs} onChange={setLibs} />
      <LiveCode label="What happens" lines={[['deploy job', jarOk ? 'ok' : 'bad', jarOk ? 'finds app.jar' : 'app.jar not found'], ['next build', fast ? 'ok' : 'warn', fast ? '40 s' : '4 min, downloads again']]} />
      <p className="live-verdict" aria-live="polite">{!jarOk ? <b className="live-tag is-bad">{jar === 'cache' ? 'This runner has no cache, so there is no jar. A cache may always be empty.' : 'The container of the build job is gone, and the jar with it.'}</b> : jar === 'cache' ? <b className="live-tag is-warn">Works today. Try it on another runner.</b> : libs === 'cache' ? <b className="live-tag is-ok">Right. The result travels as an artifact, the shortcut as a cache.</b> : libs === 'artifact' ? 'Artifacts go to later jobs of this pipeline, not to the next pipeline.' : 'The deploy is safe. The next build could still be faster.'}</p>
      <LiveToggle on={!same} onChange={(v) => setSame(!v)}>The jobs land on another runner</LiveToggle>
    </LiveDemo>
  );
}

/** Twelve builds at nine o'clock. */
export function NineOClock() {
  const [n, setN] = useState(2);
  const [pods, setPods] = useState(false);
  const rows = queue(12, n, pods);
  const last = Math.max(...rows.map(([, b]) => b));
  const idle = pods ? 0 : n;

  return (
    <LiveDemo label="Nine o’clock: builds that wait for an executor">
      <p><b>At nine, twelve people push. Each build takes 6 minutes.</b> How many executors do you need?</p>
      <div className="nd-lanes" aria-hidden="true">{rows.map(([a, b], i) => <div key={i}><i className={a > 1 ? 'is-late' : undefined} style={{ left: `${(a / 72) * 100}%`, width: `${((b - a) / 72) * 100}%` }} /></div>)}</div>
      <LiveStats items={[[`${last} min`, 'until the last one is done', last > 24 ? 'bad' : last > 12 ? 'warn' : 'ok'], [idle, 'executors idle all night', idle > 6 ? 'warn' : undefined]]} />
      {!pods && <LiveSlider label="Executors" value={n} min={1} max={12} step={1} onChange={setN} />}
      <p className="live-verdict" aria-live="polite">{pods ? <b className="live-tag is-ok">Each build gets its own fresh pod and gives it back. Nothing runs at night.</b> : n < 6 ? 'The orange builds wait in the queue.' : 'Fast at nine. But you keep and pay for these machines all day.'}</p>
      <LiveToggle on={pods} onChange={setPods}>One Kubernetes pod per build</LiveToggle>
      <p className="live-small">A new pod needs half a minute here, and the cluster has room for twelve.</p>
    </LiveDemo>
  );
}

const TEAMS = 12;
const REPO = { lib: false, pin: false, fixed: Array(TEAMS).fill(false), bad: false, steps: 0 };
/** Fix the same line in twelve pipelines, or in one library. */
export function TwelveCopies() {
  const [s, setS] = useState(REPO);
  const done = s.fixed.filter(Boolean).length;
  const fixAll = () => setS({ ...s, fixed: s.fixed.map(() => true), steps: s.steps + 1 });
  const fixOne = (i) => setS({ ...s, fixed: s.fixed.map((f, k) => f || k === i), steps: s.steps + 1 });
  const change = (k) => (v) => setS({ ...REPO, lib: s.lib, pin: s.pin, [k]: v });
  const broken = s.lib && s.bad && !s.pin;

  return (
    <LiveDemo label="Twelve copies: a shared library for Jenkins">
      <p><b>The security scan in your pipeline has a mistake. Twelve services have a copy of it.</b> Fix them all.</p>
      <div className="cx-repos">{s.fixed.map((f, i) => <button key={i} type="button" disabled={f || s.lib} className={broken ? 'is-bad' : f ? 'is-ok' : undefined} onClick={() => fixOne(i)}>service {i + 1}<small>{broken ? 'broken' : f ? 'fixed' : s.lib ? 'old' : 'fix it'}</small></button>)}</div>
      {s.lib && <div className="live-actions">
        <button type="button" className="btn primary" disabled={done === TEAMS} onClick={fixAll}>Fix the library</button>
        <button type="button" className="btn" disabled={s.bad} onClick={() => setS({ ...s, bad: true })}>Publish a broken change</button>
      </div>}
      <p className="live-verdict" aria-live="polite">{broken ? <b className="live-tag is-bad">All twelve teams are stopped. They use whatever is newest in the library.</b> : s.bad && s.lib ? <b className="live-tag is-ok">Nobody noticed. Every service asks for a fixed version, @v3.</b> : done === TEAMS ? (s.lib ? <b className="live-tag is-ok">One change, twelve services.</b> : `Done, with ${s.steps} changes in ${s.steps} repositories. Until the next mistake.`) : done ? `${TEAMS - done} left.` : ''}</p>
      <LiveToggle on={s.lib} onChange={change('lib')}>Use a shared library</LiveToggle>
      {s.lib && <LiveToggle on={s.pin} onChange={change('pin')}>Ask for a fixed version</LiveToggle>}
      {s.lib && s.pin && <p className="live-small">With a fixed version, a fix arrives when a team moves to the new version. Here all of them do it at once.</p>}
    </LiveDemo>
  );
}

const SECRET = 'tok-7Qx2';
const PRINTS = {
  plain: ['echo $TOKEN', '****', true],
  b64: ['echo $TOKEN | base64', btoa(`${SECRET}\n`), false],
  split: ['echo ${TOKEN:0:4} ${TOKEN:4}', `${SECRET.slice(0, 4)} ${SECRET.slice(4)}`, false],
  none: ['curl -H @token-header.txt …', '200 OK', true],
};
/** Jenkins hides a secret only in the exact form it knows. */
export function StarsAreThin() {
  const [id, setId] = useState('plain');
  const [ran, setRan] = useState(false);
  const [cmd, out, safe] = PRINTS[id];

  return (
    <LiveDemo label="Stars are thin: masked secrets in a build log">
      <p><b>Jenkins replaces your token with stars in the log.</b> Can you still get it out?</p>
      <LiveChoice label="Step" options={Object.entries(PRINTS).map(([k, p]) => [k, { plain: 'Print it', b64: 'Encode it', split: 'Cut it in two', none: 'Do not print it' }[k]])} value={id} onChange={(v) => { setId(v); setRan(false); }} />
      <LiveCode label="The log" lines={[[`+ ${cmd}`], [ran ? out : '', ran ? (safe ? 'ok' : 'bad') : undefined]]} />
      <button type="button" className="btn primary" onClick={() => setRan(true)}>Run the step</button>
      <p className="live-verdict" aria-live="polite">{ran && { plain: 'Hidden. Jenkins looks for exactly this text.', b64: <b className="live-tag is-bad">Anybody who reads the log can decode this in a second.</b>, split: <b className="live-tag is-bad">Two halves do not match, so both are printed.</b>, none: <b className="live-tag is-ok">The only safe secret is one that never reaches the log.</b> }[id]}</p>
    </LiveDemo>
  );
}

const KINDS = [['recreate', 'Recreate'], ['rolling', 'Rolling'], ['bluegreen', 'Blue-green'], ['canary', 'Canary']];
/** A broken release under four strategies. */
export function BadRelease() {
  const [kind, setKind] = useState('rolling');
  const [notice, setNotice] = useState(8);
  const n = hurt(kind, notice);
  const back = BACK[kind];
  const at = (t) => (t <= notice ? SHARE[kind](t) ?? 1 : kind === 'rolling' ? Math.max(0, SHARE.rolling(notice) * (1 - (t - notice) / back)) : t < notice + back ? 1 : 0);

  return (
    <LiveDemo label="Bad release: how many people meet the bug">
      <p><b>The new version is broken, and nobody knows it yet.</b> 1,000 people use the site each minute.</p>
      <div className="cx-area" aria-hidden="true">{Array.from({ length: 90 }, (_, i) => { const t = i / 2; const down = kind === 'recreate' && (t < 2 || (t > notice && t < notice + back)); return <i key={i} className={down ? 'is-down' : undefined} style={{ height: `${at(t) * 100}%` }} />; })}<span style={{ left: `${(notice / 45) * 100}%` }} /></div>
      <LiveStats items={[[n.toLocaleString('en-GB'), 'people meet an error', n > 8000 ? 'bad' : n > 1000 ? 'warn' : 'ok'], [back ? `${back} min` : 'seconds', 'to go back', back ? 'warn' : 'ok']]} />
      <LiveChoice label="Strategy" options={KINDS} value={kind} onChange={setKind} />
      <LiveSlider label="You notice after" value={notice} show={`${notice} min`} min={1} max={35} step={1} onChange={setNotice} />
      <p className="live-verdict" aria-live="polite">{{ recreate: 'Everybody gets the new version, and the site is closed twice on top.', rolling: 'More people get it every two minutes. Going back is another rolling update.', bluegreen: 'Everybody gets it at once. But one switch brings the old version back.', canary: notice >= 30 ? <b className="live-tag is-bad">You looked too late, so the canary became the release. Watching it is the whole point.</b> : 'Only a small group gets it while you watch the numbers.' }[kind]}</p>
      <p className="live-small">Height: share of people with an error. Line: the moment you notice. All steps and times are examples.</p>
    </LiveDemo>
  );
}

/** Rename a column while two versions use it. */
export function RenameTheColumn() {
  const [s, setS] = useState(DB0);
  const wrong = check(s);
  const go = (step) => () => setS(doStep(s, step));
  const done = s.dropped && s.stage === 2 && !wrong.length;
  const versions = [s.stage < 2 && 1, s.stage > 0 && 2].filter(Boolean);

  return (
    <LiveDemo label="Rename the column: a database change without downtime">
      <p><b>Rename <code>name</code> to <code>full_name</code> while customers use the bank.</b> Press the steps in an order that never breaks.</p>
      <div className="cx-db">
        <div><small>running</small>{versions.map((v) => <b key={v} className={`cx-v${v}`}>version {v}</b>)}</div>
        <div><small>columns</small>{!s.dropped && <b>name</b>}{s.add && <b className={s.copied === 'full' ? 'is-full' : 'is-part'}>full_name</b>}</div>
      </div>
      <div className="cx-steps">
        <button type="button" className="btn" disabled={s.add} onClick={go('add')}>Add full_name</button>
        <button type="button" className="btn" disabled={!s.add || s.copied === 'full' || s.dropped} onClick={go('copy')}>Copy old names</button>
        <button type="button" className="btn" disabled={s.stage === 2} onClick={go('roll')}>{s.stage ? 'Finish the rollout' : 'Start the rollout'}</button>
        <button type="button" className="btn" disabled={s.dropped} onClick={go('drop')}>Drop name</button>
      </div>
      <p className="live-verdict" aria-live="polite">{wrong.length ? <b className="live-tag is-bad">{wrong[0]}</b> : done ? <b className={`live-tag is-${s.broke ? 'warn' : 'ok'}`}>{s.broke ? 'Renamed, but customers saw errors on the way. Try again.' : 'Renamed, and nobody noticed.'}</b> : s.stage === 1 ? 'Both versions run now, and both work.' : ''}</p>
      <button type="button" className="btn" onClick={() => setS(DB0)}>Start again</button>
      <p className="live-small">Version 1 reads and writes name. Version 2 writes full_name, and reads name when full_name is empty and the old column still exists.</p>
    </LiveDemo>
  );
}
