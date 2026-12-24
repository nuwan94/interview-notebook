import { useState } from 'react';
import { PRICE_CHANGES, ask, cacheMinute, newCache, victim } from '../../sim/database.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './DbDemos.css';

/** One minute of reads. The time limit trades wrong answers against database work. */
export function StaleOrSlow() {
  const [ttl, setTtl] = useState(60);
  const [del, setDel] = useState(false);
  const minute = cacheMinute(ttl, del);
  const count = (kind) => minute.filter((k) => k === kind).length;

  return (
    <LiveDemo label="Stale or slow: choose how long a cached price lives">
      <p><b>One price is read every second and changes three times.</b> How long may the cache keep it?</p>
      <LiveStats items={[[count('stale'), 'wrong prices shown', count('stale') ? 'bad' : 'ok'], [count('miss'), count('miss') === 1 ? 'database read' : 'database reads', count('miss') > 30 ? 'bad' : undefined]]} />
      <div className="db-minute" role="img" aria-label="Sixty reads: from the cache, from the database, or out of date">
        {minute.map((kind, t) => <i key={t} className={`is-${kind}${PRICE_CHANGES.includes(t) ? ' is-change' : ''}`} />)}
      </div>
      <p className="db-key"><span><i className="is-hit" />from the cache</span><span><i className="is-miss" />from the database</span><span><i className="is-stale" />out of date</span><span>▼ price changes</span></p>
      <LiveSlider label="Keep for (TTL)" value={ttl} show={`${ttl} s`} min={0} max={60} step={1} onChange={setTtl} />
      <LiveToggle on={del} onChange={setDel}>Delete the key when the price changes</LiveToggle>
    </LiveDemo>
  );
}

const PAGES = ['rates', 'news', 'help', 'offers', 'map'];
const SCRIPT = ['rates', 'rates', 'rates', 'rates', 'news', 'help', 'offers', 'rates'];

/** Three places and five pages. Choose which rule throws things out. */
export function SmallCache() {
  const [policy, setPolicy] = useState('lru');
  const [cache, setCache] = useState(newCache);
  const [log, setLog] = useState([]);
  const next = cache.slots.length === 3 ? victim(cache.slots, policy).key : null;
  const visit = (key) => {
    const c = ask(cache, key, policy);
    setCache(c);
    setLog([...log, c.last].slice(-8));
  };
  const play = (p = policy) => {
    let c = newCache();
    setLog(SCRIPT.map((k) => { c = ask(c, k, p); return c.last; }));
    setCache(c);
  };
  const clear = () => { setCache(newCache()); setLog([]); };

  return (
    <LiveDemo label="Small cache: three places for five pages">
      <p><b>The cache has room for three pages.</b> Open pages, or play the busy day, and see what is thrown out.</p>
      <LiveChoice label="Eviction rule" options={[['lru', 'LRU: oldest use goes'], ['lfu', 'LFU: fewest uses goes']]} value={policy} onChange={(p) => { setPolicy(p); if (log.length) play(p); }} />
      <div className="db-three">
        {[0, 1, 2].map((i) => {
          const s = cache.slots[i];
          return (
            <div key={i} className={`db-card${s && s.key === next ? ' is-next' : ''}`}>
              <b>{s?.key ?? 'empty'}</b>
              <small>{s ? `${s.uses} ${s.uses === 1 ? 'use' : 'uses'}, ${cache.time - s.used === 0 ? 'just now' : `${cache.time - s.used} ago`}` : ''}</small>
              <small>{s && s.key === next ? 'goes next' : ''}</small>
            </div>
          );
        })}
      </div>
      <ol className="db-log" aria-live="polite">
        {log.map((l, i) => <li key={i} className={l.hit ? 'is-hit' : 'is-miss'}>{l.key}<small>{l.hit ? 'hit' : l.out ? `miss, ${l.out} out` : 'miss'}</small></li>)}
      </ol>
      <div className="live-actions">
        {PAGES.map((p) => <button key={p} type="button" className="btn" onClick={() => visit(p)}>{p}</button>)}
      </div>
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => play()}>Play the busy day</button>
        <button type="button" className="btn" onClick={clear}>Empty it</button>
      </div>
      <p className="live-small">The busy day opens rates four times, then three other pages, then rates again. Real Redis only samples a few keys, so its choice is approximate.</p>
    </LiveDemo>
  );
}

const SHOWN = 400;
const LIMIT = 100;

/** A popular key expires. Every request that arrives before it is rebuilt goes to the database. */
export function Stampede() {
  const [rate, setRate] = useState(300);
  const [time, setTime] = useState(1);
  const [lock, setLock] = useState(false);
  const queries = lock ? 1 : Math.max(1, Math.round(rate * time));

  return (
    <LiveDemo label="Stampede: one popular key expires">
      <p><b>The most popular key has just expired.</b> Every dot is the same query, running at the same time.</p>
      <LiveStats items={[[queries.toLocaleString('en-GB'), queries === 1 ? 'query on the database' : 'equal queries on the database', queries > LIMIT ? 'bad' : 'ok']]} />
      <div className="db-crowd" aria-hidden="true">
        {Array.from({ length: Math.min(queries, SHOWN) }, (_, i) => <i key={i} className={i >= LIMIT ? 'is-bad' : undefined} />)}
      </div>
      <p className="live-verdict" aria-live="polite">
        {queries > LIMIT
          ? <b className="live-tag is-bad">The database can run {LIMIT} at once. The rest pile up.{queries > SHOWN && ` (${SHOWN} dots shown)`}</b>
          : <b className="live-tag is-ok">{lock ? 'One request rebuilds the value. The others wait for it, or get the old one.' : 'The database can handle this.'}</b>}
      </p>
      <LiveSlider label="Requests a second" value={rate} min={10} max={1000} step={10} onChange={setRate} />
      <LiveSlider label="Time to rebuild" value={time} show={`${time.toFixed(1)} s`} min={0.1} max={3} step={0.1} onChange={setTime} />
      <LiveToggle on={lock} onChange={setLock}>Let only one request rebuild it</LiveToggle>
    </LiveDemo>
  );
}
