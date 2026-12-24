import { useState } from 'react';
import { STRINGS, joinCost, sameObject, tryCatch } from '../../sim/javaBasics.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './JavaDemos.css';

/** Choose what goes wrong in the try block and see which lines run. */
export function WhatPrints() {
  const [thrown, setThrown] = useState('IllegalStateException');
  const [fin, setFin] = useState(true);
  const t = thrown === 'none' ? null : thrown;
  const r = tryCatch(t, fin);
  const ran = (on) => (on ? 'ok' : 'off');

  return (
    <LiveDemo label="What prints: throw an exception and follow the lines">
      <p><b>What does <code>risky()</code> throw?</b> Green lines run.</p>
      <LiveChoice label="risky() throws" options={[['none', 'nothing'], ['IOException', 'IOException'], ['IllegalStateException', 'IllegalStateException']]} value={thrown} onChange={setThrown} />
      <LiveCode label="The method" lines={[
        ['try {'],
        ['    print("A");', 'ok'],
        ['    risky();', t ? 'bad' : 'ok', t ? 'throws' : ''],
        ['    print("B");', ran(!t)],
        ['    return "try";', ran(!t)],
        ['} catch (IOException e) {'],
        ['    print("C");', ran(r.caught)],
        ['    return "catch";', ran(r.caught)],
        ['} finally {'],
        ['    print("D");', 'ok'],
        ...(fin ? [['    return "finally";', 'warn']] : []),
        ['}'],
      ]} />
      <LiveStats items={[[r.printed.join(' '), 'printed'], [r.end.value ? `"${r.end.value}"` : 'exception', r.end.value ? 'returned' : 'goes to the caller', r.end.value ? undefined : 'warn']]} />
      <p className="live-verdict" aria-live="polite">
        {r.lost ? <b className="live-tag is-bad">The {t} has vanished. The caller thinks all went well.</b> : fin ? <b className="live-tag is-warn">The return in finally replaced “{t ? 'catch' : 'try'}”.</b> : null}
      </p>
      <LiveToggle on={fin} onChange={setFin}>Return from finally</LiveToggle>
    </LiveDemo>
  );
}

const POOL = 5;

/** Failed orders that never give their connection back. */
export function LeakyPool() {
  const [auto, setAuto] = useState(false);
  const [s, setS] = useState({ leaked: 0, done: 0, failed: 0, refused: 0 });
  const free = POOL - s.leaked;
  const order = (bad) => {
    if (!free) return setS({ ...s, refused: s.refused + 1 });
    return setS(bad ? { ...s, failed: s.failed + 1, leaked: s.leaked + (auto ? 0 : 1) } : { ...s, done: s.done + 1 });
  };

  return (
    <LiveDemo label="Leaky pool: failed orders that keep their connection">
      <p><b>Five database connections for the whole shop.</b> Handle some orders, and let a few of them fail.</p>
      <LiveChoice label="How the connection is closed" options={[['last', 'close() on the last line'], ['auto', 'try-with-resources']]} value={auto ? 'auto' : 'last'} onChange={(v) => { setAuto(v === 'auto'); setS({ leaked: 0, done: 0, failed: 0, refused: 0 }); }} />
      <LiveCode label="How one order is handled" lines={auto
        ? [['try (var con = pool.getConnection()) {'], ['    save(order, con);', undefined, 'may throw'], ['}', 'ok', 'always closes']]
        : [['var con = pool.getConnection();'], ['save(order, con);', undefined, 'may throw'], ['con.close();', 'warn', 'skipped if it throws']]} />
      <div className="jv-pool" role="img" aria-label={`${free} of ${POOL} connections free`}>{Array.from({ length: POOL }, (_, i) => <i key={i} className={i < s.leaked ? 'is-bad' : undefined}>{i < s.leaked ? 'lost' : 'free'}</i>)}</div>
      <LiveStats items={[[s.done, 'saved'], [s.failed, 'failed'], [s.refused, 'found no connection', s.refused ? 'bad' : undefined]]} />
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => order(false)}>Good order</button>
        <button type="button" className="btn" onClick={() => order(true)}>Order that fails</button>
      </div>
      <p className="live-verdict" aria-live="polite">{!free && <b className="live-tag is-bad">No order can be saved any more, not even a good one.</b>}</p>
    </LiveDemo>
  );
}

/** Put a wrong thing into a list, with and without generics. */
export function WrongBox() {
  const [typed, setTyped] = useState(false);
  const [wrong, setWrong] = useState(true);
  const bad = wrong && 'bad';

  return (
    <LiveDemo label="Wrong box: where a type mistake shows up">
      <p><b>Someone puts a number into a list of names.</b> When do you find out?</p>
      <LiveChoice label="The list" options={[['raw', 'List'], ['typed', 'List<String>']]} value={typed ? 'typed' : 'raw'} onChange={(v) => setTyped(v === 'typed')} />
      <LiveCode label="The program" lines={typed
        ? [['List<String> names = new ArrayList<>();'], ['names.add("Ada");'], [wrong ? 'names.add(42);' : 'names.add("Ben");', bad || 'ok', wrong ? 'does not compile' : ''], ['String s = names.get(1);', wrong ? 'off' : 'ok']]
        : [['List names = new ArrayList();'], ['names.add("Ada");', 'ok'], [wrong ? 'names.add(42);' : 'names.add("Ben");', wrong ? 'warn' : 'ok', wrong ? 'accepted' : ''], ['String s = (String) names.get(1);', bad || 'ok', wrong ? 'crashes here' : '']]} />
      <p className="live-verdict" aria-live="polite">
        {!wrong ? <b className="live-tag is-ok">Both versions work when nobody makes a mistake.</b> : typed ? <b className="live-tag is-ok">You find out while typing, on the line with the mistake.</b> : <b className="live-tag is-bad">A customer finds out: ClassCastException, far from the line with the mistake.</b>}
      </p>
      <LiveToggle on={wrong} onChange={setWrong}>Make the mistake</LiveToggle>
    </LiveDemo>
  );
}

const PARAMS = [['exact', 'List<Number>'], ['extends', 'List<? extends Number>'], ['super', 'List<? super Integer>']];
const LISTS = ['List<Integer>', 'List<Number>', 'List<Double>', 'List<Object>'];
const FITS = { exact: ['List<Number>'], extends: ['List<Integer>', 'List<Number>', 'List<Double>'], super: ['List<Integer>', 'List<Number>', 'List<Object>'] };
const BODY = {
  exact: [true, true, 'You can read and add, but callers may pass one kind of list only.'],
  extends: [true, false, 'Java cannot know if the list holds Integers or Doubles, so adding is not safe. Use it for lists you read from.'],
  super: [false, true, 'An Integer fits in all of these lists, but what you read could be any Object. Use it for lists you fill.'],
};

/** Pick a parameter type. See which lists fit and what the method may do. */
export function WhichListFits() {
  const [p, setP] = useState('exact');
  const [read, add, note] = BODY[p];

  return (
    <LiveDemo label="Which list fits: wildcards in a parameter">
      <p><b>Choose the type of a method’s parameter.</b> Which lists may a caller pass, and what may the method do?</p>
      <LiveChoice label="Parameter type" options={PARAMS} value={p} onChange={setP} />
      <ul className="jv-fits">
        {LISTS.map((l) => <li key={l} className={FITS[p].includes(l) ? 'is-ok' : undefined}><code>{l}</code>{FITS[p].includes(l) ? 'fits' : 'refused'}</li>)}
      </ul>
      <LiveCode label="Inside the method" lines={[
        ['Number n = list.get(0);', read ? 'ok' : 'bad', read ? '' : 'does not compile'],
        ['list.add(7);', add ? 'ok' : 'bad', add ? '' : 'does not compile'],
      ]} />
      <p className="live-verdict" aria-live="polite">{note}</p>
    </LiveDemo>
  );
}

const METHODS = [['adds', 'addsNumbers'], ['helper', 'buildAccount'], ['refuses', 'refusesOverdraft']];

/** A tiny test runner that finds methods by their annotation. */
export function TinyRunner() {
  const [marked, setMarked] = useState({});
  const [keep, setKeep] = useState(true);
  const [found, setFound] = useState(null);
  // this really is what the runner does: walk over the methods and look for the mark
  const scan = () => setFound(METHODS.filter(([id]) => keep && marked[id]).map(([, name]) => name));
  const change = (fn) => { fn(); setFound(null); };

  return (
    <LiveDemo label="Tiny runner: annotations found by reflection">
      <p><b>A test runner knows nothing about your class.</b> Tap methods to mark them with <code>@Test</code>, then run it.</p>
      <div className="jv-class">
        <code>class AccountTest {'{'}</code>
        {METHODS.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={!!marked[id]} onClick={() => change(() => setMarked({ ...marked, [id]: !marked[id] }))}>
            <code className="jv-mark">{marked[id] ? '@Test' : ' '}</code><code>void {name}()</code>
          </button>
        ))}
        <code>{'}'}</code>
      </div>
      <div className="live-actions"><button type="button" className="btn primary" onClick={scan}>Run the tests</button></div>
      <p className="live-verdict" aria-live="polite">
        {found && (found.length
          ? <b className="live-tag is-ok">The runner called {found.join(' and ')}.</b>
          : <b className="live-tag is-warn">{keep || !Object.values(marked).some(Boolean) ? 'No tests found. An annotation does nothing until someone looks for it.' : 'No tests found. The marks were thrown away by the compiler.'}</b>)}
      </p>
      <LiveChoice label="How long the annotation is kept" options={[['runtime', '@Retention(RUNTIME)'], ['source', '@Retention(SOURCE)']]} value={keep ? 'runtime' : 'source'} onChange={(v) => change(() => setKeep(v === 'runtime'))} />
    </LiveDemo>
  );
}

/** Two variables, five ways to make the text. Same object or not? */
export function SameOrEqual() {
  const [a, setA] = useState('literal');
  const [b, setB] = useState('created');
  const same = sameObject(a, b);
  const options = Object.entries(STRINGS).map(([id, s]) => [id, s.code]);

  return (
    <LiveDemo label="Same or equal: two strings that both say tea">
      <p><b>Both variables say “tea”.</b> Are they the same object?</p>
      <div className="jv-pick">
        {[['a', a, setA], ['b', b, setB]].map(([name, value, set]) => (
          <label key={name}><code>String {name} =</code>
            <select value={value} onChange={(e) => set(e.target.value)}>{options.map(([id, code]) => <option key={id} value={id}>{code}</option>)}</select>
          </label>
        ))}
      </div>
      <div className="jv-heap" aria-hidden="true">
        <div className="is-pool"><small>string pool</small>{STRINGS[a].pooled || STRINGS[b].pooled ? <span>tea <b>{[STRINGS[a].pooled && 'a', STRINGS[b].pooled && 'b'].filter(Boolean).join(' ')}</b></span> : <span className="is-idle">tea</span>}</div>
        <div><small>rest of the heap</small>{!STRINGS[a].pooled && <span>tea <b>a</b></span>}{!STRINGS[b].pooled && <span>tea <b>b</b></span>}</div>
      </div>
      <LiveStats items={[[String(same), 'for a == b', same ? 'ok' : 'bad'], ['true', 'for a.equals(b)', 'ok']]} />
      <p className="live-small"><code>te</code> is an ordinary variable that holds “te”, so that text is joined while the program runs. The compiler joins <code>"te" + "a"</code> itself.</p>
    </LiveDemo>
  );
}

/** Count the characters copied while a loop builds a long text. */
export function CopyCost() {
  const [n, setN] = useState(100);
  const c = joinCost(n);
  const show = (x) => x.toLocaleString('en-GB');

  return (
    <LiveDemo label="Copy cost: join many parts into one text">
      <p><b>Join many parts of five characters.</b> How many characters does Java copy?</p>
      <div className="jv-bars">
        <div><code>s = s + part</code><i className="is-bad" style={{ width: '100%' }} /><b>{show(c.plus)}</b></div>
        <div><code>sb.append(part)</code><i style={{ width: `${Math.max(0.5, (c.builder / c.plus) * 100)}%` }} /><b>{show(c.builder)}</b></div>
      </div>
      <LiveSlider label="Parts" value={n} show={show(n)} min={10} max={2000} step={10} onChange={setN} />
      <p className="live-verdict" aria-live="polite">With +, Java copies <b>{Math.round(c.plus / c.builder)} times</b> as much. Double the parts, and that number doubles too.</p>
      <p className="live-small">The builder count includes moving to a bigger buffer, which starts at 16 characters and doubles.</p>
    </LiveDemo>
  );
}
