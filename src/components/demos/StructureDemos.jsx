import { useState } from 'react';
import { MAZE, bst, bucket, javaHash, search } from '../../sim/algorithms.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats } from './LiveDemo.jsx';
import './AlgorithmDemos.css';

const COSTS = [['Look up in a HashMap', 'O(1)', () => 1], ['Binary search', 'O(log n)', (n) => Math.ceil(Math.log2(n))], ['Scan a list', 'O(n)', (n) => n], ['Sort', 'O(n log n)', (n) => n * Math.log2(n)], ['Compare every pair', 'O(n²)', (n) => n * n]];
/** Time at 100 million steps a second. */
function time(steps) {
  const s = steps / 1e8;
  if (s < 1e-6) return 'under 1 µs';
  if (s < 1e-3) return `${Math.round(s * 1e6)} µs`;
  if (s < 1) return `${Math.round(s * 1e3)} ms`;
  if (s < 90) return `${Math.round(s)} s`;
  if (s < 5400) return `${Math.round(s / 60)} minutes`;
  if (s < 129600) return `${Math.round(s / 3600)} hours`;
  if (s < 3e7) return `${Math.round(s / 86400)} days`;
  return `${Math.round(s / 31557600)} years`;
}

/** Let the data grow and watch which work stays possible. */
export function GrowTheData() {
  const [p, setP] = useState(2);
  const n = 10 ** p;

  return (
    <LiveDemo label="Grow the data: how long does each kind of work take">
      <p><b>With 100 items, everything is fast.</b> Now let your data grow.</p>
      <ul className="al-times">{COSTS.map(([label, o, f]) => { const s = f(n) / 1e8; return <li key={label} className={s > 60 ? 'is-bad' : s > 1 ? 'is-warn' : undefined}><span>{label}</span><code>{o}</code><b>{time(f(n))}</b></li>; })}</ul>
      <LiveSlider label="Items" value={p} show={n.toLocaleString('en-GB')} min={1} max={9} step={1} onChange={setP} />
      <p className="live-small">At 100 million steps a second, a rough figure for simple steps.</p>
    </LiveDemo>
  );
}

const KEYS = ['Ada', 'Ben', 'Cleo', 'Dev', 'Eve', 'Finn', 'Gus', 'Hana', 'Ivy', 'Jo'];

/** Real Java hash codes in eight buckets, and what a bad hash does. */
export function FillTheBuckets() {
  const [bad, setBad] = useState(false);
  const [more, setMore] = useState('');
  const keys = more && !KEYS.includes(more) ? [...KEYS, more] : KEYS;
  const buckets = Array.from({ length: 16 }, () => []);
  for (const k of keys) buckets[bucket(bad ? k.length : javaHash(k), 16)].push(k);
  const longest = Math.max(...buckets.map((b) => b.length));

  return (
    <LiveDemo label="Fill the buckets: where a HashMap puts each key">
      <p><b>A map with 16 buckets.</b> To find a key, Java looks in one bucket only. Try your own name.</p>
      <LiveChoice label="hashCode" options={[['good', 'String.hashCode()'], ['bad', 'return length();']]} value={bad ? 'bad' : 'good'} onChange={(v) => setBad(v === 'bad')} />
      <label className="al-input"><span>Add a key</span><input value={more} maxLength={10} autoComplete="off" onChange={(e) => setMore(e.target.value.trim())} /></label>
      <div className="al-buckets">{buckets.map((b, i) => <div key={i} className={b.length > 3 ? 'is-bad' : undefined}><small>{i}</small>{b.map((k) => <span key={k} className={k === more ? 'is-new' : undefined}>{k}</span>)}</div>)}</div>
      <LiveStats items={[[longest, longest === 1 ? 'key in the fullest bucket' : 'keys in the fullest bucket', longest > 3 ? 'bad' : 'ok']]} />
      <p className="live-verdict" aria-live="polite">{bad ? <b className="live-tag is-bad">Names of the same length all share a bucket. Finding one means looking through many.</b> : `“${more || 'Ada'}”.hashCode() is ${javaHash(more || 'Ada').toLocaleString('en-GB')}.`}</p>
    </LiveDemo>
  );
}

const PICK = [1, 2, 3, 4, 5, 6, 7];

/** The order of insertion decides the shape of the tree. */
export function ShapeTheTree() {
  const [values, setValues] = useState([1, 2, 3, 4, 5, 6, 7]);
  const t = bst(values);
  const at = Object.fromEntries(t.nodes.map((n) => [n.v, [20 + (n.v - 1) * 45, 22 + (n.depth - 1) * 32]]));

  return (
    <LiveDemo label="Shape the tree: the order of insertion decides">
      <p><b>The numbers 1 to 7 were added in order, and the tree became a chain.</b> Clear it and build a flat one.</p>
      <svg className="al-tree" viewBox="0 0 310 236" role="img" aria-label={`Tree of height ${t.height}`}>
        {t.nodes.filter((n) => n.parent !== null).map((n) => <line key={n.v} x1={at[n.parent][0]} y1={at[n.parent][1]} x2={at[n.v][0]} y2={at[n.v][1]} />)}
        {t.nodes.map((n) => <g key={n.v}><circle cx={at[n.v][0]} cy={at[n.v][1]} r="14" /><text x={at[n.v][0]} y={at[n.v][1] + 5}>{n.v}</text></g>)}
      </svg>
      <LiveStats items={[[t.height, 'steps for the deepest number', t.height > 4 ? 'bad' : values.length === 7 && t.height === 3 ? 'ok' : undefined]]} />
      <div className="live-choice">{PICK.map((n) => <button key={n} type="button" className="chip" disabled={values.includes(n)} onClick={() => setValues([...values, n])}>Add {n}</button>)}</div>
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setValues([])}>Clear</button>
        <button type="button" className="btn" onClick={() => setValues(PICK)}>In order</button>
      </div>
      <p className="live-verdict" aria-live="polite">{values.length === 7 && (t.height === 3 ? <b className="live-tag is-ok">Perfect. Each step throws away half of the tree.</b> : t.height === 7 ? 'A search in this tree is no better than a scan. TreeMap rotates nodes to prevent it.' : 'Better. The best possible is 3. Which number belongs at the top?')}</p>
    </LiveDemo>
  );
}

/** One search with two containers: a queue or a stack. */
export function QueueOrStack() {
  const [kind, setKind] = useState('stack');
  const [step, setStep] = useState(12);
  const r = search(kind);
  const k = Math.min(step, r.order.length);
  const done = k === r.order.length;
  const seen = new Set(r.order.slice(0, k));
  const path = new Set(done ? r.path : []);
  const w = MAZE[0].length;

  return (
    <LiveDemo label="Queue or stack: two ways to search a maze">
      <p><b>The same search, with one word changed.</b> Which finds the shorter way out?</p>
      <LiveChoice label="Container" options={[['stack', 'Stack (DFS)'], ['queue', 'Queue (BFS)']]} value={kind} onChange={setKind} />
      <div className="al-maze" style={{ gridTemplateColumns: `repeat(${w}, minmax(0, 1fr))` }} role="img" aria-label={`${seen.size} squares visited`}>
        {[...MAZE.join('')].map((c, i) => <i key={i} className={c === '#' ? 'is-wall' : path.has(i) ? 'is-path' : r.order[k - 1] === i ? 'is-now' : seen.has(i) ? 'is-seen' : undefined}>{c === 'S' || c === 'E' ? c : ''}</i>)}
      </div>
      <LiveSlider label="Steps" value={k} min={1} max={r.order.length} step={1} onChange={setStep} />
      <LiveStats items={[[k, 'squares visited'], [done ? r.path.length - 1 : '?', 'steps in the way out', done ? (r.path.length - 1 === search('queue').path.length - 1 ? 'ok' : 'warn') : undefined]]} />
      <p className="live-verdict" aria-live="polite">{kind === 'stack' ? 'The stack takes the newest square first, so it runs down one path to its end.' : 'The queue takes the oldest square first, so it spreads out evenly. The first way out is the shortest.'}</p>
    </LiveDemo>
  );
}
