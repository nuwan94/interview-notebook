import { useState } from 'react';
import { bits32, bucketOf, fill, looks, lookup, search, spread, stringHash } from '../../sim/hashmap.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './HashMapDemos.css';

/** Type words and look at the bits that choose the bucket. */
export function FindTheBucket() {
  const [text, setText] = useState('apple');
  const [words, setWords] = useState(['banana', 'fig']);
  const [cap, setCap] = useState(16);
  const low = Math.log2(cap);
  const at = bucketOf(stringHash(text), cap);
  const bits = bits32(spread(stringHash(text)));
  const same = words.filter((w) => w !== text && bucketOf(stringHash(w), cap) === at);

  return (
    <LiveDemo label="Find the bucket: from a word to a number">
      <p><b>Type any word. Only the last few bits of its hash choose the bucket.</b> Can you find two words for the same bucket?</p>
      <label className="hm-input">Key<input type="text" value={text} maxLength={16} onChange={(e) => setText(e.target.value)} /></label>
      <p className="hm-bits" aria-label={`Hash bits, the last ${low} choose the bucket`}><span>{bits.slice(0, 16)}</span> <span>{bits.slice(16, 32 - low)}<b>{bits.slice(32 - low)}</b></span></p>
      <p className="hm-sum"><code>hashCode() = {stringHash(text)}</code><strong>bucket {at}</strong></p>
      <div className={`hm-row ${cap > 16 ? 'is-many' : ''}`}>{Array.from({ length: cap }, (_, i) => { const n = words.filter((w) => bucketOf(stringHash(w), cap) === i).length; return <i key={i} className={`${i === at ? 'is-at' : ''} ${n > 1 ? 'is-two' : n ? 'is-one' : ''}`}>{cap === 16 ? i : ''}</i>; })}</div>
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={!text || words.includes(text) || words.length > 11} onClick={() => setWords([...words, text])}>Put it in</button>
        <button type="button" className="btn" disabled={!words.length} onClick={() => setWords([])}>Empty the map</button>
      </div>
      <LiveChoice label="Buckets" options={[[16, '16 buckets'], [32, '32'], [64, '64']]} value={cap} onChange={setCap} />
      <p className="live-verdict" aria-live="polite">{same.length ? <b className="live-tag is-warn">Same bucket as {same.join(', ')}. That is a collision.</b> : `In the map: ${words.join(', ') || 'nothing'}.`}</p>
      <p className="live-small">The bits are shown after the high half was mixed into the low half.</p>
    </LiveDemo>
  );
}

const CHAIN = ['banana', 'date', 'Aa', 'BB'];
const SAY = { skip: ['off', 'other hash, skipped'], equals: ['warn', 'same hash, equals() says no'], hit: ['ok', 'same hash, equals() says yes'] };
/** Look a key up in a map with collisions. */
export function WhoIsAsked() {
  const [key, setKey] = useState('BB');
  const r = search(CHAIN, key);
  const n = r.nodes.filter(([, w]) => w !== 'skip').length;
  const hit = r.nodes.some(([, w]) => w === 'hit');

  return (
    <LiveDemo label="Who is asked: get() in a full bucket">
      <p><b>The map holds banana, date, Aa and BB.</b> Look for a key, and see how rarely <code>equals()</code> is called.</p>
      <label className="hm-input">get(…)<input type="text" value={key} maxLength={16} onChange={(e) => setKey(e.target.value)} /></label>
      <div className="live-actions">{[...CHAIN, 'C#', 'kiwi'].map((k) => <button key={k} type="button" className="chip" aria-pressed={k === key} onClick={() => setKey(k)}>{k}</button>)}</div>
      <LiveCode label={`Bucket ${r.at}`} lines={[[`bucket ${r.at}`], ...(r.nodes.length ? r.nodes.map(([k, w]) => [`  "${k}"`, SAY[w][0], SAY[w][1]]) : [['  empty', 'off']])]} />
      <LiveStats items={[[n, n === 1 ? 'call of equals()' : 'calls of equals()'], [hit ? 'found' : 'null', 'is the result', hit ? 'ok' : undefined]]} />
      <p className="live-verdict" aria-live="polite">{key === 'C#' ? 'C# has the hash 2112 too, like Aa and BB. Only equals() can tell them apart.' : r.nodes.some(([, w]) => w === 'skip') ? 'The stored hash is compared first. That is a cheap comparison of two numbers.' : ''}</p>
    </LiveDemo>
  );
}

/** All keys in one bucket: the table grows, and then a tree appears. */
export function BadHash() {
  const [n, setN] = useState(8);
  const [trees, setTrees] = useState(true);
  const r = fill(Array.from({ length: n }, (_, i) => 1 + 64 * i), { trees });
  const steps = looks(r);

  return (
    <LiveDemo label="Bad hash: every key in the same bucket">
      <p><b>These keys all land in bucket 1.</b> Add a 9th, a 10th and an 11th key, and watch the table.</p>
      <div className={`hm-chain ${r.tree ? 'is-tree' : ''}`} aria-hidden="true">{r.tree
        ? Array.from({ length: Math.ceil(Math.log2(r.longest + 1)) }, (_, d) => <p key={d}>{Array.from({ length: Math.min(2 ** d, r.longest - 2 ** d + 1) }, (_, i) => <i key={i} />)}</p>)
        : <p>{Array.from({ length: r.longest }, (_, i) => <i key={i} />)}</p>}</div>
      <LiveStats items={[[r.cap, 'buckets in the table'], [steps, steps === 1 ? 'node to look at' : 'nodes to look at', steps > 8 ? 'bad' : r.tree ? 'ok' : undefined]]} />
      <LiveSlider label="Keys" value={n} min={1} max={40} step={1} onChange={setN} />
      <LiveToggle on={!trees} onChange={(v) => setTrees(!v)}>Java 7, without trees</LiveToggle>
      <p className="live-verdict" aria-live="polite">{!trees ? 'In the worst case, get() walks the whole chain.' : r.tree ? <b className="live-tag is-ok">More than 8 in one bucket, and at least 64 buckets: now it is a tree.</b> : r.cap > 16 && n < 11 ? <b className="live-tag is-warn">More than 8 in one bucket, but fewer than 64 buckets. So the table doubled instead.</b> : 'A plain chain. Up to 8 nodes, nothing special happens.'}</p>
      <p className="live-small">The tree is drawn perfectly balanced. A real red-black tree can be a little deeper.</p>
    </LiveDemo>
  );
}

const NAMES = ['apple', 'banana', 'cherry', 'date', 'elderberry', 'fig', 'grape', 'kiwi', 'lemon', 'mango', 'nectarine', 'orange', 'papaya', 'quince', 'raspberry', 'plum', 'peach', 'pear', 'lime', 'melon', 'guava', 'olive', 'apricot', 'coconut', 'fruit', 'berry', 'cassis', 'currant', 'pomelo', 'lychee', 'medlar', 'acerola'];
const HASHES = NAMES.map(stringHash);
/** Load factor and starting size. */
export function StayOrMove() {
  const [n, setN] = useState(12);
  const [load, setLoad] = useState(0.75);
  const [cap, setCap] = useState(16);
  const opt = { cap, load };
  const r = fill(HASHES.slice(0, n), opt);
  const before = n ? fill(HASHES.slice(0, n - 1), opt) : r;
  const grew = r.cap > before.cap;
  const limit = r.cap * load;

  return (
    <LiveDemo label="Stay or move: when the table doubles">
      <p><b>12 keys in 16 buckets. Add one more.</b></p>
      <div className={`hm-table ${r.cap > 32 ? 'is-many' : ''}`} aria-hidden="true">{r.table.map((b, i) => <i key={i}>{b.map((h) => <b key={h} className={grew && i >= before.cap ? 'is-moved' : undefined} />)}</i>)}</div>
      <LiveStats items={[[r.cap, 'buckets'], [r.moved, 'nodes moved so far', r.moved ? 'warn' : 'ok'], [r.longest, 'longest chain', r.longest > 3 ? 'bad' : undefined]]} />
      <LiveSlider label="Keys" value={n} min={1} max={32} step={1} onChange={setN} />
      <LiveSlider label="Load factor" value={load} min={0.25} max={2} step={0.25} onChange={setLoad} />
      <LiveChoice label="Start with" options={[[16, 'new HashMap(16)'], [64, 'new HashMap(64)']]} value={cap} onChange={setCap} />
      <p className="live-verdict" aria-live="polite">{grew ? <b className="live-tag is-warn">Doubled. Each node stayed where it was or moved exactly {before.cap} buckets further (orange).</b> : load > 1 ? 'Saves memory, and the chains get longer.' : load < 0.5 ? `Short chains, but ${r.empty} of ${r.cap} buckets are empty.` : cap === 64 && !r.resizes ? <b className="live-tag is-ok">Big enough from the start, so nothing ever moves.</b> : `The next resize comes after key ${Math.floor(limit)}.`}</p>
    </LiveDemo>
  );
}

/** Which methods does a key class need? */
export function LoseAKey() {
  const [equals, setEquals] = useState(true);
  const [hash, setHash] = useState(false);
  const [changed, setChanged] = useState(false);
  const r = lookup({ equals, hash, changed });
  const now = changed && hash ? bucketOf(31 * (31 + 5) + 2, 16) : null;

  return (
    <LiveDemo label="Lose a key: equals and hashCode in a key class">
      <p><b>You store a value under <code>new Point(1, 2)</code>. You ask for <code>new Point(1, 2)</code>, and get null.</b></p>
      <LiveCode label="The code" lines={[['map.put(p1, "home");', undefined, `bucket ${r.stored}`], ...(changed ? [['p1.x = 5;', 'warn']] : []), ['map.get(new Point(1, 2));', r.found ? 'ok' : 'bad', `bucket ${r.asked}`], [`→ ${r.found ? '"home"' : 'null'}`, r.found ? 'ok' : 'bad']]} />
      <LiveToggle on={equals} onChange={setEquals}>Point has equals()</LiveToggle>
      <LiveToggle on={hash} onChange={setHash}>Point has hashCode()</LiveToggle>
      <LiveToggle on={changed} onChange={setChanged}>Change p1 after storing it</LiveToggle>
      <p className="live-verdict" aria-live="polite">{r.why === 'ok' ? <b className="live-tag is-ok">Same hash, same bucket, and equals() confirms it.</b> : r.why === 'bucket' ? <b className="live-tag is-bad">Two objects, two hash codes. The map looks in the wrong bucket{equals ? ', and equals() is never called' : ''}.</b> : r.why === 'equals' ? <b className="live-tag is-bad">The right bucket. But without equals(), only the very same object counts as equal.</b> : <b className="live-tag is-bad">The entry still lies in bucket {r.stored}, but its key says (5, 2) now. map.get(p1) looks in bucket {now}. Nobody finds it any more.</b>}</p>
      <p className="live-small">Without hashCode(), Java gives each object a number of its own. With bad luck, both land in the same bucket and the mistake stays hidden.</p>
    </LiveDemo>
  );
}
