import { useEffect, useState } from 'react';
import { EDEN, OLD, handleRequests, reachable } from '../../sim/javaRuntime.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './RuntimeDemos.css';

const NODES = { main: [60, 34, 'main()'], cache: [60, 176, 'static CACHE'], order: [180, 34, 'Order'], item: [292, 34, 'Item'], customer: [236, 104, 'Customer'], a: [180, 176, 'Parent'], b: [292, 176, 'Child'] };
const LINKS = [['main', 'order', 'order variable'], ['order', 'item', 'order.item'], ['order', 'customer', 'order.customer'], ['cache', 'customer', 'cache entry'], ['cache', 'a', 'cached parent'], ['a', 'b', 'parent.child'], ['b', 'a', 'child.parent']];

/** Cut references and see what the collector may take. */
export function CutTheReference() {
  const [cut, setCut] = useState(() => new Set());
  const links = LINKS.filter((l) => !cut.has(l[2]));
  const live = reachable(['main', 'cache'], links);
  const dead = Object.keys(NODES).filter((n) => !live.has(n));
  const pair = dead.includes('a') && !cut.has('parent.child') && !cut.has('child.parent');
  const toggle = (id) => { const next = new Set(cut); if (!next.delete(id)) next.add(id); setCut(next); };

  return (
    <LiveDemo label="Cut the reference: what may the collector take">
      <p><b>Tap a reference to cut it.</b> What becomes garbage?</p>
      <svg className="jr-graph" viewBox="0 0 350 210" role="img" aria-label={`Garbage: ${dead.length ? dead.map((n) => NODES[n][2]).join(', ') : 'nothing'}`}>
        {LINKS.map(([from, to, id]) => {
          const [x1, y1] = NODES[from]; const [x2, y2] = NODES[to];
          const bend = id === 'parent.child' ? -16 : id === 'child.parent' ? 16 : 0;
          const len = Math.hypot(x2 - x1, y2 - y1); const ux = (x2 - x1) / len; const uy = (y2 - y1) / len;
          const pad = Math.abs(ux) > 0.8 ? 40 : 22;
          const ex = x2 - ux * pad; const ey = y2 - uy * pad + bend * 0.5;
          return <g key={id} className={cut.has(id) ? 'is-cut' : undefined}><path d={`M${x1 + ux * pad} ${y1 + uy * pad + bend * 0.5}L${ex} ${ey}`} /><path d={`M${ex - ux * 7 - uy * 4} ${ey - uy * 7 + ux * 4}L${ex} ${ey}L${ex - ux * 7 + uy * 4} ${ey - uy * 7 - ux * 4}`} /></g>;
        })}
        {Object.entries(NODES).map(([id, [x, y, label]]) => <g key={id} className={id === 'main' || id === 'cache' ? 'is-root' : live.has(id) ? 'is-live' : 'is-dead'}><rect x={x - 40} y={y - 17} width="80" height="34" rx="7" /><text x={x} y={y + 4}>{label}</text></g>)}
      </svg>
      <div className="live-choice">{LINKS.map(([, , id]) => <button key={id} type="button" className="chip" aria-pressed={cut.has(id)} onClick={() => toggle(id)}>{id}</button>)}</div>
      <LiveStats items={[[dead.length, dead.length === 1 ? 'object is garbage' : 'objects are garbage']]} />
      <p className="live-verdict" aria-live="polite">{pair ? 'Parent and Child still point at each other, but no root reaches them. They are garbage too.' : cut.has('order variable') && live.has('customer') ? 'The order is gone, but the static cache still holds the customer.' : ''}</p>
    </LiveDemo>
  );
}

const HEAP = { next: 1, survivors: [], old: 0, runs: 0, copied: 0, freed: 0, dead: false };

/** Handle requests and see how few objects a young collection has to copy. */
export function DieYoung() {
  const [leak, setLeak] = useState(false);
  const [h, setH] = useState(HEAP);

  return (
    <LiveDemo label="Die young: what a young collection copies">
      <p><b>Each round makes {EDEN} new objects and fills eden. Then the collector runs.</b></p>
      <LiveToggle on={leak} onChange={(v) => { setLeak(v); setH(HEAP); }}>Keep every object in a static list</LiveToggle>
      <div className="jr-heap">
        <div><small>survivors</small><p>{Array.from({ length: 4 }, (_, i) => <i key={i} className={i < h.survivors.length ? 'is-on' : undefined}>{h.survivors[i]?.age}</i>)}</p></div>
        <div><small>old generation</small><p>{Array.from({ length: OLD }, (_, i) => <i key={i} className={i < h.old ? (h.dead ? 'is-bad' : 'is-old') : undefined} />)}</p></div>
      </div>
      <LiveStats items={[[h.freed, 'dead, at no cost', 'ok'], [h.copied, 'copied', h.copied > 8 ? 'bad' : undefined], [h.runs, h.runs === 1 ? 'collection' : 'collections']]} />
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={h.dead} onClick={() => setH(handleRequests(h, leak))}>Handle a round</button>
        <button type="button" className="btn" onClick={() => setH(HEAP)}>Start again</button>
      </div>
      <p className="live-verdict" aria-live="polite">{h.dead ? <b className="live-tag is-bad">OutOfMemoryError. Nothing died, so nothing could be freed.</b> : h.runs && !leak ? 'The collector copies only what is alive. It never touches the dead ones.' : ''}</p>
      <p className="live-small">The number in a survivor is its age. Here objects move to the old generation at age 3, or when the survivor space is full.</p>
    </LiveDemo>
  );
}

const BODY = { field: 'o.qty = 5;', replace: 'o = new Order(5);', number: 'count = 5;' };

/** What a method can and cannot change for its caller. */
export function PassACopy() {
  const [line, setLine] = useState('field');
  const [back, setBack] = useState(false);
  const qty = line === 'field' ? 5 : 1;

  return (
    <LiveDemo label="Pass a copy: what a method can change for its caller">
      <p><b><code>main</code> calls <code>ship(o, count)</code>.</b> Which line inside <code>ship</code> does <code>main</code> notice?</p>
      <LiveChoice label="Line in ship" options={Object.entries(BODY)} value={line} onChange={setLine} />
      <div className="jr-mem">
        <div><small>stack</small>
          {!back && <section><b>ship</b><span>o → {line === 'replace' ? '#2' : '#1'}</span><span>count = {line === 'number' ? 5 : 1}</span></section>}
          <section className="is-main"><b>main</b><span>o → #1</span><span>count = 1</span></section>
        </div>
        <div><small>heap</small>
          {line === 'replace' && <section className={back ? 'is-dead' : undefined}><b>#2 Order</b><span>qty = 5</span></section>}
          <section className={line === 'field' ? 'is-new' : undefined}><b>#1 Order</b><span>qty = {qty}</span></section>
        </div>
      </div>
      <button type="button" className="btn primary" onClick={() => setBack(!back)}>{back ? 'Call ship again' : 'Return from ship'}</button>
      <LiveStats items={[[`qty ${qty}`, 'seen by main', qty === 5 ? 'ok' : undefined], ['count 1', 'seen by main']]} />
      <p className="live-verdict" aria-live="polite">{{ field: 'Both variables point at the same object, so main sees the change.', replace: back ? 'Only ship’s own variable was moved. Nothing points at #2 any more, so it is garbage.' : 'Only ship’s own variable was moved. main still points at #1.', number: 'ship changed its own copy of the number.' }[line]}</p>
    </LiveDemo>
  );
}

const LOOP = { running: true, turns: 0 };

/** A worker that never sees the flag change. */
export function StaleFlag() {
  const [vol, setVol] = useState(false);
  const [s, setS] = useState(LOOP);
  const [on, setOn] = useState(false);
  const sees = vol ? s.running : true;

  useEffect(() => {
    if (!on || !sees) return undefined;
    const id = setInterval(() => setS((x) => ({ ...x, turns: x.turns + 1 })), 250);
    return () => clearInterval(id);
  }, [on, sees]);
  const reset = () => { setS(LOOP); setOn(false); };

  return (
    <LiveDemo label="Stale flag: stop a thread that does not look">
      <p><b>Start the worker, then stop it.</b></p>
      <LiveCode label="The code" lines={[[`${vol ? 'volatile ' : ''}boolean running = true;`, vol ? 'ok' : undefined], ['while (running) { work(); }']]} />
      <div className="th-two">
        <div><b>Memory</b><span className="jr-flag">running = {String(s.running)}</span></div>
        <div><b>Worker sees</b><span className={`jr-flag${sees !== s.running ? ' is-bad' : ''}`}>running = {String(sees)}</span></div>
      </div>
      <LiveStats items={[[s.turns, 'turns of the loop']]} />
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={on} onClick={() => setOn(true)}>Start</button>
        <button type="button" className="btn" disabled={!on || !s.running} onClick={() => setS({ ...s, running: false })}>running = false</button>
        <button type="button" className="btn" onClick={reset}>Start again</button>
      </div>
      <p className="live-verdict" aria-live="polite">{!s.running && (sees ? <b className="live-tag is-bad">It keeps going. The worker read the flag once and kept its own copy.</b> : <b className="live-tag is-ok">It stopped. A volatile field is always read fresh.</b>)}</p>
      <LiveToggle on={vol} onChange={(v) => { setVol(v); reset(); }}>Make it volatile</LiveToggle>
      <p className="live-small">On a real machine the plain version may also stop. Java only promises it for the volatile one.</p>
    </LiveDemo>
  );
}

const TOOLS = [['dumps', 'Three thread dumps'], ['heap', 'A heap dump'], ['native', 'Native memory report'], ['restart', 'Restart it']];
const CASES = [
  { name: 'Requests hang', signs: [['CPU', 3], ['Heap', 40], ['Pod memory', 45]], right: 'dumps', seen: 'All 200 request threads wait in HikariPool.getConnection. The connection pool is empty.' },
  { name: 'Memory climbs', signs: [['CPU', 35], ['Heap after GC', 92], ['Pod memory', 80]], right: 'heap', seen: 'One static map holds 1.6 GB of sessions that were never removed.' },
  { name: 'Pod gets killed', signs: [['CPU', 30], ['Heap', 45], ['Pod memory', 99]], right: 'native', seen: 'The heap is fine. Thread stacks and direct buffers use the rest of the pod’s memory.' },
];
const WRONG = { dumps: 'The threads look healthy. This does not show where the memory goes.', heap: 'The objects on the heap look normal, and the JVM was paused while you copied them.', native: 'Native memory looks normal.', restart: 'It works again, for now. The evidence is gone, and it will come back.' };

/** On call: one incident and one chance to take evidence. */
export function PickTheEvidence() {
  const [n, setN] = useState(0);
  const [pick, setPick] = useState(null);
  const c = CASES[n];

  return (
    <LiveDemo label="Pick the evidence: read the signs of an incident">
      <p><b>You are on call. Look at the signs, and choose what to take first.</b></p>
      <LiveChoice label="Incident" options={CASES.map((x, i) => [i, x.name])} value={n} onChange={(v) => { setN(v); setPick(null); }} />
      <div className="jr-signs">{c.signs.map(([label, v]) => <div key={label}><span>{label}</span><i><b className={v > 85 ? 'is-bad' : undefined} style={{ width: `${v}%` }} /></i><b>{v}%</b></div>)}</div>
      <div className="live-actions">{TOOLS.map(([id, label]) => <button key={id} type="button" className="btn" aria-pressed={pick === id} onClick={() => setPick(id)}>{label}</button>)}</div>
      <p className="live-verdict" aria-live="polite">{pick && (pick === c.right ? <b className="live-tag is-ok">Found it. {c.seen}</b> : <b className="live-tag is-bad">{WRONG[pick]}</b>)}</p>
    </LiveDemo>
  );
}

const TOP = [[4371, 'http-nio-8080-exec-3', 2, 'java.net.SocketInputStream.read'], [4377, 'retry-worker-1', 98, 'com.bank.pay.RetryJob.run(RetryJob.java:42)'], [4380, 'G1 Conc#0', 4, '(no Java stack)']];

/** Match a busy thread in top with the same thread in a dump. */
export function FindTheThread() {
  const [old, setOld] = useState(true);
  const [picked, setPicked] = useState(null);
  const nid = (id) => (old ? `0x${id.toString(16)}` : String(id));

  return (
    <LiveDemo label="Find the thread: from top to the line of code">
      <p><b><code>top -H</code> shows one busy thread, number 4377.</b> Which thread is it in the dump?</p>
      <div className="jr-top">{TOP.map(([id, , cpu]) => <div key={id} className={cpu > 50 ? 'is-hot' : undefined}><code>{id}</code><i><b style={{ width: `${cpu}%` }} /></i><span>{cpu}%</span></div>)}</div>
      <LiveChoice label="Java version" options={[['old', 'Java 17'], ['new', 'Java 25']]} value={old ? 'old' : 'new'} onChange={(v) => { setOld(v === 'old'); setPicked(null); }} />
      <div className="jr-dump">{[TOP[2], TOP[0], TOP[1]].map(([id]) => <button key={id} type="button" className="btn" aria-pressed={picked === id} onClick={() => setPicked(id)}><code>nid={nid(id)}</code></button>)}</div>
      <p className="live-verdict" aria-live="polite">{picked === 4377 ? <b className="live-tag is-ok">Yes: {TOP[1][1]}, at {TOP[1][3]}. A retry with no pause.</b> : picked ? <b className="live-tag is-bad">That is {picked}. Look again.</b> : old ? 'Java 17 writes the number in hexadecimal. 4377 = 273 × 16 + 9, so it ends in 9.' : 'Java 25 writes the same decimal number as top.'}</p>
    </LiveDemo>
  );
}

const DUMP = [['byte[]', 890, 890], ['String', 48, 930], ['HashMap$Node', 64, 1610], ['Session', 96, 1540], ['SessionCache', 0.001, 1640], ['Thread', 1, 40]];

/** Sort a heap dump by the wrong column, then by the right one. */
export function SortTheDump() {
  const [by, setBy] = useState('shallow');
  const col = by === 'shallow' ? 1 : 2;
  const rows = [...DUMP].sort((a, b) => b[col] - a[col]).slice(0, 5);
  const size = (mb) => (mb < 0.01 ? '<0.01 MB' : `${mb.toLocaleString('en-GB')} MB`);

  return (
    <LiveDemo label="Sort the dump: shallow and retained size">
      <p><b>The heap is full. Who is to blame?</b> Sort the dump both ways.</p>
      <LiveChoice label="Sort by" options={[['shallow', 'Own size (shallow)'], ['retained', 'What it keeps alive (retained)']]} value={by} onChange={setBy} />
      <ol className="jr-rows">{rows.map((r, i) => <li key={r[0]} className={i === 0 ? (by === 'retained' ? 'is-ok' : 'is-warn') : undefined}><code>{r[0]}</code><i style={{ width: `${Math.max(0.6, (r[col] / rows[0][col]) * 100)}%` }} /><b>{size(r[col])}</b></li>)}</ol>
      <p className="live-verdict" aria-live="polite">{by === 'shallow' ? <b className="live-tag is-warn">byte[] is at the top of every dump. It is only the text inside your strings.</b> : <b className="live-tag is-ok">SessionCache is tiny, but remove it and 1.6 GB can go. That is the leak.</b>}</p>
      <p className="live-small">Example dump. Retained sizes overlap, because a cache also retains everything its sessions retain.</p>
    </LiveDemo>
  );
}
