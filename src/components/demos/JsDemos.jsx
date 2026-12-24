import { useState } from 'react';
import { CALLS, fits, tryCall } from '../../sim/jsLive.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './JsDemos.css';

/* eslint-disable no-var */
function withVar() { const out = []; for (var i = 1; i <= 3; i++) out.push(() => i); return out; }
function withLet() { const out = []; for (let i = 1; i <= 3; i++) out.push(() => i); return out; }
const HANDLERS = { var: withVar(), let: withLet() };

/** Three handlers made in a loop, with var or let. */
export function LoopTrap() {
  const [word, setWord] = useState('var');
  const [hit, setHit] = useState(null);
  const says = hit && HANDLERS[word][hit - 1]();

  return (
    <LiveDemo label="Loop trap: three buttons made in a loop">
      <p><b>This loop made three buttons.</b> Press each one.</p>
      <LiveCode label="The loop" lines={[[`for (${word} i = 1; i <= 3; i++) {`, word === 'var' ? 'warn' : 'ok'], ['  addButton(() => say("I am " + i))'], ['}']]} />
      <div className="jl-three">{[1, 2, 3].map((n) => <button key={n} type="button" className="btn" aria-pressed={hit === n} onClick={() => setHit(n)}>{n}</button>)}</div>
      <p className="jl-say" aria-live="polite">{hit ? <b className={says === hit ? 'is-ok' : 'is-bad'}>“I am {says}”</b> : '…'}</p>
      <LiveChoice label="Declare i with" options={[['var', 'var'], ['let', 'let']]} value={word} onChange={(v) => { setWord(v); setHit(null); }} />
      <p className="live-verdict">{hit && (word === 'var' ? 'All three functions share one i. The loop left it at 4.' : 'Each turn of the loop has its own i.')}</p>
    </LiveDemo>
  );
}

/** One method, called in five ways. */
export function LostThis() {
  const [id, setId] = useState('detached');
  const [out, setOut] = useState(null);

  return (
    <LiveDemo label="Lost this: call one method in five ways">
      <p><b><code>deposit</code> does <code>this.balance += amount</code>.</b> Choose how to call it, guess, then run it.</p>
      <LiveChoice label="Call" options={[['method', 'On the object'], ['detached', 'Through a variable'], ['bound', 'With bind'], ['wrapped', 'In an arrow function'], ['other', 'With call']]} value={id} onChange={(v) => { setId(v); setOut(null); }} />
      <LiveCode label="The call" lines={CALLS[id].code.map((t, i, a) => [t, out && i === a.length - 1 ? (out.error ? 'bad' : 'ok') : undefined])} />
      <button type="button" className="btn primary" onClick={() => setOut(tryCall(id))}>Run it</button>
      <LiveStats items={[[out ? out.acc : 100, 'in acc', out && out.acc === 150 ? 'ok' : undefined], [out ? out.ben : 100, 'in Ben’s account', out && out.ben === 150 ? 'warn' : undefined]]} />
      <p className="live-verdict" aria-live="polite">{out && <>{out.error && <b className="live-tag is-bad">{out.error}</b>} {CALLS[id].why}</>}</p>
    </LiveDemo>
  );
}

const read = (own, base) => { const proto = { fee: base }; const o = Object.create(proto); if (own !== null) o.fee = own; return { fee: o.fee, own: Object.hasOwn(o, 'fee') }; };

/** Two objects look things up in one prototype. */
export function UpTheChain() {
  const [base, setBase] = useState(5);
  const [ada, setAda] = useState(null);
  const rows = [['ada', read(ada, base)], ['ben', read(null, base)]];

  return (
    <LiveDemo label="Up the chain: two objects and their prototype">
      <p><b><code>ada</code> and <code>ben</code> were made with <code>Object.create(account)</code>. Neither has a fee.</b> Read it anyway.</p>
      <div className="jl-proto">
        <div className="jl-base"><small>account</small><b>fee: {base}</b></div>
        {rows.map(([name, r]) => <div key={name} className={r.own ? 'is-own' : undefined}><small>{name}</small><b>{r.own ? `fee: ${r.fee}` : '{ }'}</b><span>{name}.fee is <b>{r.fee}</b></span></div>)}
      </div>
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setBase(base === 5 ? 9 : 5)}>account.fee = {base === 5 ? 9 : 5}</button>
        <button type="button" className="btn primary" disabled={ada !== null} onClick={() => setAda(1)}>ada.fee = 1</button>
        <button type="button" className="btn" disabled={ada === null} onClick={() => setAda(null)}>delete ada.fee</button>
      </div>
      <p className="live-verdict" aria-live="polite">{ada === null ? 'Nothing was copied. Both look it up in account each time.' : 'Writing put a fee on ada itself. It hides the one in account, and ben sees no change.'}</p>
    </LiveDemo>
  );
}

const makeAda = () => ({ name: 'Ada', address: { city: 'Leeds' } });
const COPY = { same: ['b = a', (a) => a], spread: ['b = { ...a }', (a) => ({ ...a })], deep: ['b = structuredClone(a)', (a) => structuredClone(a)] };

/** Three ways to "copy" an object. */
export function SharedInside() {
  const [way, setWay] = useState('spread');
  const [did, setDid] = useState({});
  const a = makeAda();
  const b = COPY[way][1](a);
  if (did.name) b.name = 'Ben';
  if (did.city) b.address.city = 'York';
  const hurt = [a.name !== 'Ada' && 'name', a.address.city !== 'Leeds' && 'city'].filter(Boolean);
  const box = (label, o, mark) => <div><small>{label}</small><b className={mark && o.name !== 'Ada' ? 'is-bad' : undefined}>{o.name}</b><b className={mark && o.address.city !== 'Leeds' ? 'is-bad' : undefined}>{o.address.city}</b></div>;

  return (
    <LiveDemo label="Shared inside: change a copy and look at the original">
      <p><b>You copy <code>a</code> and change only the copy.</b> Does <code>a</code> stay the same?</p>
      <LiveChoice label="Copy with" options={Object.entries(COPY).map(([id, c]) => [id, c[0]])} value={way} onChange={(v) => { setWay(v); setDid({}); }} />
      <div className="jl-pair">{box('a', a, true)}{box('b', b)}</div>
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={did.name} onClick={() => setDid({ ...did, name: true })}>b.name = 'Ben'</button>
        <button type="button" className="btn primary" disabled={did.city} onClick={() => setDid({ ...did, city: true })}>b.address.city = 'York'</button>
      </div>
      <p className="live-verdict" aria-live="polite">{hurt.length ? <b className="live-tag is-bad">{way === 'same' ? 'There is no copy. a and b are two names for one object.' : 'a moved to York too. Spread copies the top level, but both share one address.'}</b> : (did.name || did.city) && <b className="live-tag is-ok">a did not change.{way === 'spread' && !did.city ? ' Now try the city.' : ''}</b>}</p>
    </LiveDemo>
  );
}

const SENT = { number: ['{ "amount": 100 }', 100], text: ['{ "amount": "100" }', '100'], missing: ['{ }', undefined] };

/** The type says number. The server sends what it likes. */
export function TypesAreGone() {
  const [id, setId] = useState('text');
  const [check, setCheck] = useState(false);
  const [, value] = SENT[id];
  const total = value + 5;
  const good = id === 'number';

  return (
    <LiveDemo label="Types are gone: the server sends something else">
      <p><b>TypeScript is happy with this code.</b> Change what the server sends.</p>
      <LiveChoice label="The server sends" options={Object.entries(SENT).map(([k, s]) => [k, s[0]])} value={id} onChange={setId} />
      <LiveCode label="The code" lines={[['type Payment = { amount: number }', 'off', 'gone at run time'], [check ? 'const p = Payment.parse(await res.json())' : 'const p = (await res.json()) as Payment', check ? 'ok' : 'warn'], ['const total = p.amount + 5']]} />
      <LiveStats items={[[check && !good ? 'stopped' : typeof total === 'string' ? `"${total}"` : String(total), check && !good ? 'before the sum' : 'is the total', good || check ? 'ok' : 'bad']]} />
      <p className="live-verdict" aria-live="polite">{good ? 'Correct, because the server kept its promise.' : check ? <b className="live-tag is-ok">The schema looks at the real data and throws a clear error here.</b> : <b className="live-tag is-bad">No error anywhere. “as Payment” checks nothing.</b>}</p>
      <LiveToggle on={check} onChange={setCheck}>Check the data with a schema</LiveToggle>
    </LiveDemo>
  );
}

/** Build an object and see if the compiler accepts it as a Payment. */
export function DoesItFit() {
  const [s, setS] = useState({ id: true, amount: 'number', note: true, direct: true });
  const set = (k) => (v) => setS({ ...s, [k]: v });
  const wrong = fits(s);
  const body = [s.id && 'id: "p1"', s.amount !== 'none' && `amount: ${s.amount === 'text' ? '"100"' : '100'}`, s.note && 'note: "rent"'].filter(Boolean).join(', ');
  const object = `{ ${body} }`;

  return (
    <LiveDemo label="Does it fit: an object and a type">
      <p><b>This object never says it is a Payment. Does it fit?</b> Change it until it does.</p>
      <LiveCode label="The code" lines={[['type Payment = { id: string; amount: number }'], ...(s.direct ? [[`const p: Payment = ${object}`, wrong.length ? 'bad' : 'ok']] : [[`const x = ${object}`], ['const p: Payment = x', wrong.length ? 'bad' : 'ok']])]} />
      <p className="live-verdict" aria-live="polite">{wrong.length ? <b className="live-tag is-bad">Error: {wrong.join('; ')}.</b> : <b className="live-tag is-ok">It fits.{s.note ? ' The extra note is fine when it comes from a variable.' : ' Only the shape counts, not the name.'}</b>}</p>
      <LiveChoice label="amount" options={[['number', 'amount: 100'], ['text', 'amount: "100"'], ['none', 'no amount']]} value={s.amount} onChange={set('amount')} />
      <LiveToggle on={s.id} onChange={set('id')}>Has an id</LiveToggle>
      <LiveToggle on={s.note} onChange={set('note')}>Has an extra note</LiveToggle>
      <LiveToggle on={!s.direct} onChange={(v) => set('direct')(!v)}>Put it in a variable first</LiveToggle>
    </LiveDemo>
  );
}

const STATES = [['loading', 'loading'], ['error', 'error'], ['ok', 'ok']];

/** Three flags allow states that make no sense. A union does not. */
export function ImpossibleStates() {
  const [union, setUnion] = useState(false);
  const [f, setF] = useState({ loading: true, error: true, ok: false });
  const [status, setStatus] = useState('loading');
  const on = union ? { [status]: true } : f;
  const n = Object.values(on).filter(Boolean).length;

  return (
    <LiveDemo label="Impossible states: three flags or one union">
      <p><b>A screen loads payments.</b> Its state is three flags. Turn them on and off.</p>
      <div className="jl-screen">
        {on.loading && <span>Loading…</span>}
        {on.error && <span className="is-bad">Could not load your payments.</span>}
        {on.ok && <span className="is-ok">3 payments</span>}
        {!n && <span className="jl-empty">(nothing at all)</span>}
      </div>
      {union
        ? <LiveChoice label="status" options={STATES} value={status} onChange={setStatus} />
        : <div className="live-choice">{[['loading', 'isLoading'], ['error', 'error'], ['ok', 'data']].map(([k, t]) => <LiveToggle key={k} on={f[k]} onChange={(v) => setF({ ...f, [k]: v })}>{t}</LiveToggle>)}</div>}
      <LiveStats items={[[union ? 3 : 8, 'states the type allows', union ? 'ok' : 'bad'], [3, 'states that make sense']]} />
      <p className="live-verdict" aria-live="polite">{union ? <b className="live-tag is-ok">One status at a time. The wrong combinations cannot be written.</b> : n === 1 ? 'This one makes sense. Five of the eight do not.' : <b className="live-tag is-bad">This makes no sense, but the compiler accepts it.</b>}</p>
      <LiveToggle on={union} onChange={setUnion}>Use a union with a status</LiveToggle>
    </LiveDemo>
  );
}
