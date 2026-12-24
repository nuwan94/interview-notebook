import { useEffect, useRef, useState } from 'react';
import { PUZZLES, runChain, runJobs } from '../../sim/jsLive.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './JsDemos.css';

const WORK = 2000;
const burn = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };
const DO = {
  block: async () => burn(WORK),
  chunks: async () => { for (let done = 0; done < WORK; done += 20) { burn(20); await new Promise((r) => { setTimeout(r, 0); }); } },
  worker: () => new Promise((done) => {
    const url = URL.createObjectURL(new Blob([`const end = Date.now() + ${WORK}; while (Date.now() < end); postMessage(1);`], { type: 'text/javascript' }));
    const w = new Worker(url);
    w.onmessage = w.onerror = () => { w.terminate(); URL.revokeObjectURL(url); done(); };
  }),
};

/** Really blocks this page for two seconds. */
export function FreezeThePage() {
  const [way, setWay] = useState('block');
  const [tick, setTick] = useState(0);
  const [clicks, setClicks] = useState(0);
  const [busy, setBusy] = useState(false);
  const [gap, setGap] = useState(null);
  const seen = useRef({ last: 0, max: 0 });

  useEffect(() => {
    if (!busy) return undefined;
    const t = setInterval(() => {
      const now = performance.now();
      seen.current.max = Math.max(seen.current.max, now - seen.current.last);
      seen.current.last = now;
      setTick((n) => n + 1);
    }, 50);
    return () => clearInterval(t);
  }, [busy]);

  const go = () => {
    seen.current = { last: performance.now(), max: 0 };
    setBusy(true); setGap(null); setTick(0); setClicks(0);
    setTimeout(async () => {
      await DO[way]();
      setTimeout(() => { setGap(seen.current.max); setBusy(false); }, 200);
    }, 400);
  };

  return (
    <LiveDemo label="Freeze the page: two seconds of work on this page">
      <p><b>This is real. The button keeps your browser busy for two seconds.</b> Watch the counter, and press “Click me” while it works.</p>
      <LiveChoice label="Do the work" options={[['block', 'In one go'], ['chunks', 'In small pieces'], ['worker', 'In a worker']]} value={way} onChange={(v) => { if (!busy) { setWay(v); setGap(null); } }} />
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={busy} onClick={go}>{busy ? 'Working…' : 'Start the work'}</button>
        <button type="button" className="btn" onClick={() => setClicks(clicks + 1)}>Click me</button>
      </div>
      <LiveStats items={[[tick, 'counter'], [clicks, 'clicks']]} />
      <p className="live-verdict" aria-live="polite">{gap !== null && (gap > 1000 ? <b className="live-tag is-bad">The page was dead for {(gap / 1000).toFixed(1)} s. One thread runs your code, the clicks and the drawing.</b> : <b className="live-tag is-ok">Longest pause: {Math.round(gap)} ms. {way === 'worker' ? 'Another thread did the work.' : 'Between two pieces, the page can answer you.'}</b>)}</p>
    </LiveDemo>
  );
}

function OrderPuzzle({ ids, label }) {
  const [id, setId] = useState(ids[0]);
  const [guess, setGuess] = useState([]);
  const [real, setReal] = useState(null);
  const p = PUZZLES[id];
  const letters = ['A', 'B', 'C', 'D'];
  const pick = (l) => {
    const next = [...guess, l];
    setGuess(next);
    if (next.length === letters.length) {
      const out = [];
      p.run((x) => { out.push(x); if (out.length === letters.length) setReal(out); });
    }
  };
  const reset = (v = id) => { setId(v); setGuess([]); setReal(null); };
  const right = real && real.join() === guess.join();

  return (
    <LiveDemo label={label}>
      <p><b>What does this print?</b> Press the letters in the order you expect. Then your browser runs the code.</p>
      <LiveChoice label="Puzzle" options={ids.map((k) => [k, PUZZLES[k].name])} value={id} onChange={reset} />
      <LiveCode label="The code" lines={p.code.map((t) => [t])} />
      <div className="jl-letters">{letters.map((l) => <button key={l} type="button" className="btn" disabled={guess.includes(l)} onClick={() => pick(l)}>{l}</button>)}</div>
      <dl className="jl-order"><div><dt>Your guess</dt><dd>{guess.join(' ') || '…'}</dd></div><div><dt>Real output</dt><dd>{real ? real.map((l, i) => <b key={l} className={guess[i] === l ? 'is-ok' : 'is-bad'}>{l}</b>) : '…'}</dd></div></dl>
      <p className="live-verdict" aria-live="polite">{real && <><b className={`live-tag is-${right ? 'ok' : 'warn'}`}>{right ? 'Right.' : 'Not quite.'}</b> {p.why}</>}</p>
      <button type="button" className="btn" disabled={!guess.length} onClick={() => reset()}>Try again</button>
    </LiveDemo>
  );
}
export const GuessTheOrder = () => <OrderPuzzle label="Guess the order: what does the code print" ids={['timer', 'nested']} />;
export const HarderOrder = () => <OrderPuzzle label="Harder order: promises only" ids={['executor', 'chains', 'awaited']} />;

const MODES = {
  one: ['await in a loop', ['for (const job of jobs) {', '  await load(job)', '}']],
  all: ['Promise.all', ['await Promise.all(', '  jobs.map((job) => load(job))', ')']],
  each: ['forEach', ['jobs.forEach(async (job) => {', '  await load(job)', '})']],
};
const SPAN = 2400;

/** Three calls: one after another, together, or not waited for. */
export function WaitTogether() {
  const [mode, setMode] = useState('one');
  const [s, setS] = useState({ bars: [], after: null, busy: false });
  const run = async () => {
    const t0 = performance.now();
    const at = () => performance.now() - t0;
    let left = 3;
    setS({ bars: [], after: null, busy: true });
    await runJobs(mode, (kind, name) => {
      const t = at();
      if (kind === 'end') left -= 1;
      const over = left === 0;
      setS((x) => (kind === 'after' ? { ...x, after: t, busy: !over } : { ...x, busy: !over || x.after === null, bars: kind === 'start' ? [...x.bars, { name, from: t }] : x.bars.map((b) => (b.name === name ? { ...b, to: t } : b)) }));
    });
  };
  const pc = (t) => `${Math.min(100, (t / SPAN) * 100)}%`;

  return (
    <LiveDemo label="Wait together: three calls to a server">
      <p><b>A page needs three things from the server. Each takes under a second.</b> When does the last line run?</p>
      <LiveChoice label="Wait with" options={Object.entries(MODES).map(([k, m]) => [k, m[0]])} value={mode} onChange={(v) => { if (!s.busy) { setMode(v); setS({ bars: [], after: null, busy: false }); } }} />
      <LiveCode label="The code" lines={[...MODES[mode][1].map((t) => [t]), ['show("All loaded")', s.after !== null ? (mode === 'each' ? 'bad' : 'ok') : undefined]]} />
      <button type="button" className="btn primary" disabled={s.busy} onClick={run}>Run it</button>
      <div className="jl-time">
        {s.after !== null && <i className="jl-mark" style={{ left: pc(s.after) }} />}
        {['balance', 'limits', 'cards'].map((n) => { const b = s.bars.find((x) => x.name === n); return <div key={n}>{b && <span className={b.to ? 'is-done' : undefined} style={{ left: pc(b.from), width: b.to ? pc(b.to - b.from) : '1.2rem' }} />}<small>{n}</small></div>; })}
      </div>
      <LiveStats items={[[s.after === null ? '…' : `${(s.after / 1000).toFixed(1)} s`, 'until “All loaded”', s.after === null ? undefined : mode === 'all' ? 'ok' : mode === 'each' ? 'bad' : 'warn']]} />
      <p className="live-verdict" aria-live="polite">{s.after !== null && !s.busy && { one: 'Each call waited for the one before, for no reason.', all: 'All three ran at the same time. You wait only for the slowest.', each: <b className="live-tag is-bad">“All loaded” came first. forEach does not wait for anything.</b> }[mode]}</p>
      <p className="live-small">The server is a timer in your browser, and the times are measured.</p>
    </LiveDemo>
  );
}

const STEPS = [['load', '.then(loadAmount)'], ['convert', '.then(double)'], ['catch', ''], ['show', '.then(show)']];

/** Throw in one step and see which steps still run. */
export function WhereItLands() {
  const [breaks, setBreaks] = useState('load');
  const [recover, setRecover] = useState(true);
  const [out, setOut] = useState(null);
  const change = (fn) => (v) => { fn(v); setOut(null); };
  const line = ([id, code]) => {
    const text = id === 'catch' ? (recover ? '.catch(() => 0)' : '.catch((e) => { log(e); throw e })') : code;
    if (!out) return [text];
    const s = out.seen[id];
    return s === 'threw' ? [text, 'bad', 'threw'] : s ? [text, id === 'catch' ? 'warn' : 'ok', 'ran'] : [text, 'off', 'skipped'];
  };

  return (
    <LiveDemo label="Where it lands: an error in a promise chain">
      <p><b>One step throws an error. Which steps still run?</b> Guess, then run the chain.</p>
      <LiveChoice label="The error is in" options={[['load', 'loadAmount'], ['convert', 'double'], ['show', 'show'], ['none', 'No step']]} value={breaks} onChange={change(setBreaks)} />
      <LiveCode label="The chain" lines={[['start()'], ...STEPS.map(line)]} />
      <button type="button" className="btn primary" onClick={async () => setOut(await runChain(breaks, recover))}>Run the chain</button>
      <p className="live-verdict" aria-live="polite">{out && (out.end.ok ? <b className="live-tag is-ok">The chain ends well, with {out.end.v}.{out.seen.catch ? ' The catch repaired it, so show ran.' : ''}</b> : <b className="live-tag is-bad">The chain ends with the error.{breaks === 'show' ? ' The catch stands before show, so it cannot see this.' : ' The catch threw it again.'}</b>)}</p>
      <LiveToggle on={!recover} onChange={(v) => change(setRecover)(!v)}>Throw the error again in catch</LiveToggle>
    </LiveDemo>
  );
}

/** A chain that forgot to return its promise. */
export function ForgottenReturn() {
  const [ret, setRet] = useState(false);
  const [fail, setFail] = useState(false);
  const [log, setLog] = useState([]);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    const t0 = performance.now();
    const say = (text, tone) => setLog((l) => [...l, { text, tone, at: ((performance.now() - t0) / 1000).toFixed(1) }]);
    setLog([]); setBusy(true);
    const save = () => new Promise((ok, no) => { setTimeout(() => { if (fail) { say('the save failed', 'bad'); no(new Error('disk full')); } else { say('really saved'); ok(); } }, 900); });
    let lost;
    // without the return, the error reaches nobody. We catch it here only to keep your console clean
    await Promise.resolve().then(() => { const p = save(); if (ret) return p; lost = p.catch(() => say('nobody hears about it', 'bad')); return undefined; })
      .then(() => say('screen says: Saved!', fail ? 'bad' : ret ? 'ok' : 'warn')).catch(() => say('screen says: Could not save', 'ok'));
    await lost;
    setBusy(false);
  };
  const change = (fn) => (v) => { if (!busy) { fn(v); setLog([]); } };

  return (
    <LiveDemo label="Forgotten return: a chain that does not wait">
      <p><b>The screen should say “Saved!” when the save is done.</b> Run it and compare the times.</p>
      <LiveCode label="The code" lines={[[`.then(() => { ${ret ? 'return ' : ''}save() })`, ret ? 'ok' : 'warn'], ['.then(() => show("Saved!"))'], ['.catch(() => show("Could not save"))']]} />
      <button type="button" className="btn primary" disabled={busy} onClick={run}>Run it</button>
      <ul className="jl-log" aria-live="polite">{log.map((l, i) => <li key={i} className={l.tone ? `is-${l.tone}` : undefined}><small>{l.at} s</small>{l.text}</li>)}</ul>
      <LiveToggle on={ret} onChange={change(setRet)}>Add the return</LiveToggle>
      <LiveToggle on={fail} onChange={change(setFail)}>Let the save fail</LiveToggle>
    </LiveDemo>
  );
}
