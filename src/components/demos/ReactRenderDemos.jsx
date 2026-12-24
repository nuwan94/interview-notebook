import { createContext, memo, use, useEffect, useMemo, useRef, useState } from 'react';
import { PARTS, firstLoad } from '../../sim/reactLive.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import { useRenderCount } from './useRenderCount.js';
import './ReactDemos.css';

const AllContext = createContext(null);
const UserContext = createContext(null);
const ThemeContext = createContext(null);

function Reader({ label, shows, way }) {
  const from = way === 'split' ? use(shows === 'user' ? UserContext : ThemeContext) : use(AllContext)[shows];
  const n = useRenderCount();
  return <div className="rx-box"><small>{label}</small><b ref={n}>1</b><small>renders</small><span>{from}</span></div>;
}

function Providers({ way, children }) {
  const [user, setUser] = useState('Ada');
  const [theme, setTheme] = useState('light');
  const [, setOther] = useState(0);
  const [did, setDid] = useState(null);
  const stable = useMemo(() => ({ user, theme }), [user, theme]);
  const value = way === 'one' ? { user, theme } : stable;
  const text = {
    one: { theme: 'The name did not change, but its reader rendered too.', other: <b className="live-tag is-bad">Nothing changed, and both rendered. The value is a new object each time.</b> },
    memo: { theme: <b className="live-tag is-warn">Better, but the value still holds both. A new theme wakes the name’s reader.</b>, other: <b className="live-tag is-ok">Nobody rendered. It is the same object as before.</b> },
    split: { theme: <b className="live-tag is-ok">Only the reader of the theme rendered.</b>, other: <b className="live-tag is-ok">Nobody rendered.</b> },
  }[way][did];
  return (
    <AllContext value={value}><UserContext value={user}><ThemeContext value={theme}>
      {children}
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => { setTheme(theme === 'light' ? 'dark' : 'light'); setDid('theme'); }}>Change the theme</button>
        <button type="button" className="btn primary" onClick={() => { setOther((x) => x + 1); setDid('other'); }}>Change nothing they read</button>
        <button type="button" className="btn" onClick={() => { setUser(user === 'Ada' ? 'Ben' : 'Ada'); setDid(null); }}>Change the name</button>
      </div>
      <p className="live-verdict" aria-live="polite">{text}</p>
    </ThemeContext></UserContext></AllContext>
  );
}

/** Which readers of a context render, and why. */
export function WhoWakesUp() {
  const [way, setWay] = useState('one');
  return (
    <LiveDemo label="Who wakes up: readers of a context">
      <p><b>One box shows the name, the other the theme.</b> Change something and count the renders.</p>
      <Providers key={way} way={way}>
        <div className="rx-tree"><Reader label="shows the name" shows="user" way={way} /><Reader label="shows the theme" shows="theme" way={way} /></div>
      </Providers>
      <LiveChoice label="Provider" options={[['one', 'value={{ user, theme }}'], ['memo', 'value from useMemo'], ['split', 'Two contexts']]} value={way} onChange={setWay} />
    </LiveDemo>
  );
}

const burn = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };
/** Really slow: each new render keeps the browser busy. */
function SlowTable() {
  const mounted = useRef(false);
  if (mounted.current) burn(120);
  useEffect(() => { mounted.current = true; }, []);
  const n = useRenderCount();
  return <div className="rx-table"><div aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} />)}</div><span>slow table, rendered <b ref={n}>1</b> times</span></div>;
}
const MemoTable = memo(SlowTable);

function Field({ query, setQuery, cost }) {
  const t0 = useRef(null);
  useEffect(() => {
    if (t0.current === null) return;
    cost.current.textContent = `${Math.round(performance.now() - t0.current)} ms`;
    t0.current = null;
  }, [query, cost]);
  return <label className="rx-search">Search<input value={query} onChange={(e) => { t0.current = performance.now(); setQuery(e.target.value); }} placeholder="type quickly" /></label>;
}
function OwnField({ cost }) { const [q, setQ] = useState(''); return <Field query={q} setQuery={setQ} cost={cost} />; }
function TopPage({ cost, saved }) { const [q, setQ] = useState(''); return <><Field query={q} setQuery={setQ} cost={cost} />{saved ? <MemoTable /> : <SlowTable />}</>; }

/** Type into a box above a slow table. */
export function SlowTyping() {
  const [way, setWay] = useState('top');
  const cost = useRef(null);
  return (
    <LiveDemo label="Slow typing: a search box above a slow table">
      <p><b>Type a long word, fast.</b> The table is really slow, and nothing in it changes.</p>
      <div key={way}>
        {way === 'down' ? <><OwnField cost={cost} /><SlowTable /></> : <TopPage cost={cost} saved={way === 'memo'} />}
        <p className="rx-cost"><b ref={cost}>–</b> for the last letter</p>
      </div>
      <LiveChoice label="Fix" options={[['top', 'State in the page'], ['down', 'State in the search box'], ['memo', 'memo on the table']]} value={way} onChange={setWay} />
      <p className="live-verdict">{{ top: 'Each letter changes the page, and the page renders the table again.', down: 'The page does not know about the letters any more. No memo needed.', memo: 'The page renders, but the table has the same props and is skipped.' }[way]}</p>
    </LiveDemo>
  );
}

/** Which code does the first visit really need? */
export function FirstVisit() {
  const [later, setLater] = useState({});
  const [mbit, setMbit] = useState(4);
  const all = firstLoad({}, mbit);
  const now = firstLoad(later, mbit);

  return (
    <LiveDemo label="First visit: what to download at once">
      <p><b>A visitor opens the start page.</b> Which parts can wait until they are needed?</p>
      <div className="rx-parts" aria-hidden="true">{PARTS.filter(([id]) => !later[id]).map(([id, name, kb]) => <i key={id} className={id === 'core' ? 'is-core' : undefined} style={{ width: `${(kb / all.kb) * 100}%` }}>{name.split(' ')[0]}</i>)}</div>
      <LiveStats items={[[`${now.seconds.toFixed(1)} s`, 'to download', now.kb === 180 ? 'ok' : 'bad'], [`${now.kb.toLocaleString('en-GB')} KB`, 'of JavaScript']]} />
      <div className="live-choice">{PARTS.slice(1).map(([id, name, kb]) => <LiveToggle key={id} on={!!later[id]} onChange={(v) => setLater({ ...later, [id]: v })}>{name} later ({kb} KB)</LiveToggle>)}</div>
      <LiveSlider label="Connection" value={mbit} show={`${mbit} Mbit/s`} min={1} max={50} step={1} onChange={setMbit} />
      <LiveCode label="How to do it" lines={[["const Charts = lazy(() => import('./Charts'))"]]} />
      <p className="live-small">Example sizes. Running the code takes extra time, most of all on a cheap phone.</p>
    </LiveDemo>
  );
}
