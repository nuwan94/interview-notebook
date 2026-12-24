import { useState } from 'react';
import { COLD, DAY, calls, capacity, dayCost, loadAt, lost, spread } from '../../sim/cloud.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './CloudDemos.css';

const NEED = 4;
/** Spread servers over zones, then switch a zone off. */
export function LoseAZone() {
  const [servers, setServers] = useState(4);
  const [zones, setZones] = useState(2);
  const [off, setOff] = useState(null);
  const each = spread(servers, zones);
  const down = off !== null && off < zones ? off : null;
  const left = servers - (down === null ? 0 : each[down]);
  const safe = servers - Math.max(...each) >= NEED;

  return (
    <LiveDemo label="Lose a zone: servers in several data centres">
      <p><b>Your bank needs {NEED} servers to carry the traffic.</b> Press a zone to cut its power.</p>
      <div className="cu-zones">{each.map((n, i) => <button key={i} type="button" className={i === down ? 'is-off' : undefined} aria-pressed={i === down} onClick={() => setOff(i === down ? null : i)}><b>Zone {'ABC'[i]}</b><span aria-hidden="true">{Array.from({ length: n }, (_, k) => <i key={k} />)}</span><small>{i === down ? 'no power' : `${n} ${n === 1 ? 'server' : 'servers'}`}</small></button>)}</div>
      <LiveStats items={[[left, `running, ${NEED} needed`, left >= NEED ? 'ok' : 'bad'], [servers, 'paid for']]} />
      <LiveSlider label="Zones" value={zones} min={1} max={3} step={1} onChange={setZones} />
      <LiveSlider label="Servers" value={servers} min={3} max={12} step={1} onChange={setServers} />
      <p className="live-verdict" aria-live="polite">{left === 0 ? <b className="live-tag is-bad">Everything was in one building. The bank is closed.</b> : left < NEED ? <b className="live-tag is-bad">Too few servers are left. They get slow and fall over.</b> : down !== null ? <b className="live-tag is-ok">Customers notice nothing.</b> : safe ? 'It would survive any zone. Could you do it with fewer servers?' : 'All is well today. Now cut a zone.'}</p>
      <p className="live-small">Two zones need 8 servers for this, and three zones need only 6.</p>
    </LiveDemo>
  );
}

/** Fixed servers against auto scaling on a busy morning. */
export function FollowTheLoad() {
  const [auto, setAuto] = useState(false);
  const [fixed, setFixed] = useState(8);
  const [start, setStart] = useState(5);
  const [max, setMax] = useState(24);
  const caps = capacity({ auto, fixed, start, max });
  const miss = lost(caps);
  const hours = caps.reduce((s, c) => s + c, 0) / 60;

  return (
    <LiveDemo label="Follow the load: one hour on salary day">
      <p><b>Salary day. At minute 25, everybody opens the app.</b> Serve them all, and pay for little.</p>
      <div className="cu-load" aria-hidden="true">{caps.map((c, m) => <i key={m}><b style={{ height: `${(c / 24) * 100}%` }} /><u style={{ height: `${(Math.min(c, loadAt(m)) / 24) * 100}%` }} /><s style={{ bottom: `${(c / 24) * 100}%`, height: `${(Math.max(0, loadAt(m) - c) / 24) * 100}%` }} /></i>)}</div>
      <LiveStats items={[[`${miss} %`, 'of requests lost', miss ? 'bad' : 'ok'], [hours.toFixed(1), 'server hours to pay']]} />
      <LiveToggle on={auto} onChange={setAuto}>Auto scaling</LiveToggle>
      {auto ? <>
        <LiveSlider label="A server starts in" value={start} show={`${start} min`} min={1} max={15} step={1} onChange={setStart} />
        <LiveSlider label="Maximum" value={max} min={4} max={24} step={1} onChange={setMax} />
      </> : <LiveSlider label="Servers" value={fixed} min={2} max={24} step={1} onChange={setFixed} />}
      <p className="live-verdict" aria-live="polite">{!auto ? (miss ? 'Too few for the peak.' : 'Nobody is lost, but most of these servers wait for one busy half hour.') : miss ? (max < 16 ? <b className="live-tag is-bad">Your own maximum stops it.</b> : <b className="live-tag is-warn">The new servers come too late. Start them faster, or before the peak, on a schedule.</b>) : <b className="live-tag is-ok">Capacity follows the load.</b>}</p>
      <p className="live-small">Filled: served. Pale: paid but idle. Red: lost. The group aims at 70 percent use and keeps 2 servers at least.</p>
    </LiveDemo>
  );
}

const ACCOUNTS = [['Production', 8], ['Test', 8], ['Logs', 4], ['Backups', 4]];
/** One stolen admin key, in one account or in four. */
export function BlastRadius() {
  const [split, setSplit] = useState(false);
  const [leak, setLeak] = useState(null);
  const hit = (name) => leak && (!split || leak === name);
  const n = ACCOUNTS.reduce((s, [name, c]) => s + (hit(name) ? c : 0), 0);

  return (
    <LiveDemo label="Blast radius: a stolen key and AWS accounts">
      <p><b>A test key with administrator rights lands on GitHub.</b> How much can a stranger delete?</p>
      <div className={`cu-accounts ${split ? 'is-split' : ''}`}>{ACCOUNTS.map(([name, c]) => <div key={name} className={hit(name) ? 'is-hit' : undefined}><small>{name}</small><span aria-hidden="true">{Array.from({ length: c }, (_, i) => <i key={i} />)}</span></div>)}</div>
      <div className="live-actions">
        <button type="button" className="btn" onClick={() => setLeak('Test')}>Leak a test key</button>
        <button type="button" className="btn" onClick={() => setLeak('Production')}>Leak a production key</button>
      </div>
      <p className="live-verdict" aria-live="polite">{!leak ? '' : !split ? <b className="live-tag is-bad">All {n}. Also the production system, the logs that show what happened, and the backups.</b> : leak === 'Test' ? <b className="live-tag is-ok">{n} test resources. Customers notice nothing.</b> : <b className="live-tag is-warn">Production is hit. But the logs and the backups are safe, so you can see what happened and restore.</b>}</p>
      <LiveToggle on={split} onChange={setSplit}>One account for each</LiveToggle>
    </LiveDemo>
  );
}

const LAYERS = [['app', 'Container'], ['cache', 'Cache'], ['db', 'Database']];
/** Switch parts of a web application off. */
export function SwitchOneOff() {
  const [two, setTwo] = useState(false);
  const [off, setOff] = useState([]);
  const cols = two ? ['A', 'B'] : ['A'];
  const up = (id) => cols.some((z) => !off.includes(id + z));
  const flip = (k) => setOff(off.includes(k) ? off.filter((x) => x !== k) : [...off, k]);
  const any = cols.some((z) => LAYERS.some(([id]) => off.includes(id + z)));

  return (
    <LiveDemo label="Switch one off: the parts of a web application">
      <p><b>Press a part to break it.</b> What do the customers see?</p>
      <div className="cu-app">
        <div className="cu-lb">load balancer</div>
        <div className="cu-cols">{cols.map((z) => <div key={z}><small>Zone {z}</small>{LAYERS.map(([id, name]) => { const o = off.includes(id + z); return <button key={id} type="button" aria-pressed={o} className={o ? 'is-off' : undefined} onClick={() => flip(id + z)}>{id === 'db' && z === 'B' ? 'Standby' : name}{o ? ' ✗' : ''}</button>; })}</div>)}</div>
      </div>
      <p className="live-verdict" aria-live="polite">{!any ? 'Everything works.' : !up('app') ? <b className="live-tag is-bad">Error 503. The load balancer has nobody to send requests to.</b> : !up('db') ? <b className="live-tag is-bad">The page opens, but no balance and no payment works.</b> : !up('cache') ? <b className="live-tag is-warn">It works, but slower. Every read goes to the database now.</b> : <b className="live-tag is-ok">Nobody notices. The other zone takes over.</b>}</p>
      <LiveToggle on={two} onChange={(v) => { setTwo(v); setOff([]); }}>Use two zones</LiveToggle>
      <p className="live-small">When the database fails over to the standby, there is a break of one to two minutes. The load balancer itself already runs in several zones.</p>
    </LiveDemo>
  );
}

/** Commit to some servers, pay full price for the rest. */
export function BuyTheMix() {
  const [base, setBase] = useState(0);
  const r = dayCost(base);
  const full = dayCost(0).total;
  const save = Math.round((1 - r.total / full) * 100);
  const best = Math.max(...Array.from({ length: 17 }, (_, i) => Math.round((1 - dayCost(i).total / full) * 100)));

  return (
    <LiveDemo label="Buy the mix: a savings plan and on-demand servers">
      <p><b>A savings plan makes a server 40 percent cheaper. But you pay for it all day.</b> How many do you commit to?</p>
      <div className="cu-day" aria-hidden="true">{DAY.map((n, h) => <i key={h}>{Array.from({ length: 16 }, (_, k) => <b key={k} className={k < base ? (k < n ? 'is-plan' : 'is-idle') : k < n ? 'is-full' : undefined} />)}</i>)}</div>
      <LiveStats items={[[`${Math.abs(save)} %`, save < 0 ? 'more than without a plan' : 'saved', save < 0 ? 'bad' : save === best ? 'ok' : undefined], [r.idle, 'paid hours not used', r.idle > 60 ? 'warn' : undefined]]} />
      <LiveSlider label="Servers in the plan" value={base} min={0} max={16} step={1} onChange={setBase} />
      <p className="live-verdict" aria-live="polite">{save === best ? <b className="live-tag is-ok">The best mix. A few unused hours at night are cheaper than full price by day.</b> : save < 0 ? <b className="live-tag is-bad">You bought the peak for the whole day.</b> : base === 0 ? 'Every hour at full price.' : 'You save something. Is there more?'}</p>
      <p className="live-small">Left to right: one day. Green: plan. Orange: on-demand. Hollow: paid, not used.</p>
    </LiveDemo>
  );
}

/** Several calls at the same time, on environments that may be cold. */
export function ColdAndWarm() {
  const [n, setN] = useState(3);
  const [mode, setMode] = useState('none');
  const [warm, setWarm] = useState(0);
  const [ran, setRan] = useState(null);
  const send = () => { setRan(calls(n, warm, mode)); setWarm(Math.max(warm, n)); };
  const cold = ran ? ran.filter((t) => t > 40).length : 0;

  return (
    <LiveDemo label="Cold and warm: calls to a Java Lambda function">
      <p><b>Send the calls. Then send them again.</b></p>
      <div className="cu-calls" aria-hidden="true">{(ran ?? Array(n).fill(0)).map((t, i) => <i key={i} className={t > 40 ? 'is-cold' : undefined} style={{ width: `${t ? Math.max(2, (t / 6000) * 100) : 0}%` }} />)}</div>
      <LiveStats items={[[ran ? `${Math.max(...ran) / 1000} s` : '–', 'for the slowest call', ran ? (Math.max(...ran) > 1000 ? 'bad' : cold ? 'warn' : 'ok') : undefined]]} />
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={send}>Send {n} {n === 1 ? 'call' : 'calls'} at once</button>
        <button type="button" className="btn" disabled={!warm} onClick={() => { setWarm(0); setRan(null); }}>Wait an hour</button>
      </div>
      <LiveSlider label="Calls at once" value={n} min={1} max={12} step={1} onChange={(v) => { setN(v); setRan(null); }} />
      <LiveChoice label="Against cold starts" options={[['none', 'Nothing'], ['snap', 'SnapStart'], ['keep', 'Keep 5 ready']]} value={mode} onChange={(v) => { setMode(v); setWarm(0); setRan(null); }} />
      <p className="live-verdict" aria-live="polite">{!ran ? (warm ? `${warm} environments are warm.` : 'No environment is running.') : cold === 0 ? <b className="live-tag is-ok">All warm. Each call found an environment that was ready.</b> : mode === 'snap' ? `${cold} started from a snapshot, which is much faster.` : `${cold} of ${ran.length} had to start Java and Spring first. One environment serves one call at a time.`}</p>
      <p className="live-small">Example times: {COLD.none / 1000} s for a cold start with Spring, {COLD.snap / 1000} s from a snapshot, 0.04 s warm.</p>
    </LiveDemo>
  );
}
