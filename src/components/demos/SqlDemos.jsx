import { useState } from 'react';
import { COLUMNS, KEYS, extraCopies, shardLoad } from '../../sim/database.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './DbDemos.css';

const CUSTOMERS = ['Ada', 'Ben', 'Cy'];
const ORDERS = [
  { id: 17, who: 'Ada', items: ['pen', 'ink'] },
  { id: 18, who: 'Ben', items: ['lamp'] },
  { id: 19, who: 'Ada', items: ['desk'] },
  { id: 20, who: 'Ada', items: ['pen', 'paper'] },
];
const QUESTIONS = [
  ['order', 'Show order 17'],
  ['email', 'Change Ada’s email'],
  ['cy', 'Find Cy, who never ordered'],
];
const LIGHT = {
  order: { rows: (t, k) => (t === 'customers' ? k === 'Ada' : t === 'orders' ? k === 17 : k.startsWith('17')), docs: (o) => o.id === 17, note: 'One document has the whole order. The tables need a join.' },
  email: { rows: (t, k) => t === 'customers' && k === 'Ada', docs: (o) => o.who === 'Ada', note: 'The tables store the email once. The documents store it with every order, and you must change them all.' },
  cy: { rows: (t, k) => t === 'customers' && k === 'Cy', docs: () => false, note: 'No order, so no document. You would have to add a customers collection first.' },
};

/** The same small shop in tables and in documents. A question lights up what must be touched. */
export function AskTheStore() {
  const [q, setQ] = useState('order');
  const lit = LIGHT[q];
  const items = ORDERS.flatMap((o) => o.items.map((it) => ({ key: `${o.id}-${it}`, text: it })));
  const rows = [...CUSTOMERS.map((c) => lit.rows('customers', c)), ...ORDERS.map((o) => lit.rows('orders', o.id)), ...items.map((i) => lit.rows('items', i.key))].filter(Boolean).length;
  const docs = ORDERS.filter(lit.docs).length;
  const cell = (on) => (on ? 'is-on' : undefined);

  return (
    <LiveDemo label="Tables or documents: see what each question touches">
      <p><b>The same shop, stored in two ways.</b> Ask a question and see what lights up.</p>
      <LiveChoice label="Question" options={QUESTIONS} value={q} onChange={setQ} />
      <div className="db-two is-top">
        <div>
          <p className="db-head"><b>Tables</b> {rows} {rows === 1 ? 'row' : 'rows'}</p>
          <div className="db-tables">
            <ul>{CUSTOMERS.map((c) => <li key={c} className={cell(lit.rows('customers', c))}>{c} ✉</li>)}</ul>
            <ul>{ORDERS.map((o) => <li key={o.id} className={cell(lit.rows('orders', o.id))}>#{o.id} {o.who}</li>)}</ul>
            <ul>{items.map((i) => <li key={i.key} className={cell(lit.rows('items', i.key))}>{i.text}</li>)}</ul>
          </div>
        </div>
        <div>
          <p className="db-head"><b>Documents</b> {docs} {docs === 1 ? 'document' : 'documents'}</p>
          <ul className="db-docs">
            {ORDERS.map((o) => <li key={o.id} className={cell(lit.docs(o))}><b>#{o.id}</b> {o.who} ✉<br />{o.items.join(', ')}</li>)}
          </ul>
        </div>
      </div>
      <p className="live-verdict" aria-live="polite">{lit.note}</p>
      <p className="live-small">✉ marks a stored email address. Real document stores can also keep customers in their own collection.</p>
    </LiveDemo>
  );
}

const SHARD_KEYS = [['date', 'by date'], ['country', 'by country'], ['customer', 'by customer ID']];
const SHARD_NOTE = {
  date: 'All of today’s writes go to one server. The other three wait.',
  country: 'Most customers live in one country, so one server does most of the work.',
};

/** Four servers and a choice of shard key. The busiest server decides how much the group can take. */
export function ShardKey() {
  const [key, setKey] = useState('date');
  const [big, setBig] = useState(0);
  const load = shardLoad(key, big / 100);
  const speed = 1 / Math.max(...load);

  return (
    <LiveDemo label="Shard key: spread writes over four servers">
      <p><b>You bought four servers.</b> Choose how to split the payments between them.</p>
      <LiveChoice label="Shard key" options={SHARD_KEYS} value={key} onChange={setKey} />
      <LiveStats items={[[`${speed.toFixed(1)}×`, 'the writes of one server', speed > 3 ? 'ok' : speed > 1.9 ? 'warn' : 'bad']]} />
      <div className="db-cols" role="img" aria-label={`Load per server: ${load.map((l) => `${Math.round(l * 100)}%`).join(', ')}`}>
        {load.map((l, i) => <div key={i}><span>{Math.round(l * 100)}%</span><i className={l > 0.4 ? 'is-bad' : l > 0.3 ? 'is-warn' : ''} style={{ height: `${l * 80}%` }} /><b>{i + 1}</b></div>)}
      </div>
      {key === 'customer' && <LiveSlider label="One giant customer" value={big} show={`${big}%`} min={0} max={60} step={5} onChange={setBig} />}
      <p className="live-verdict">{SHARD_NOTE[key] ?? (big >= 20 ? 'One key cannot be split, so a giant customer makes one server hot again.' : 'Many different values, spread evenly. Now make one customer much bigger.')}</p>
    </LiveDemo>
  );
}

const ROWS = [
  { customer: 'Alice', email: 'alice@old', branch: 'Orchard', amount: 500 },
  { customer: 'Alice', email: 'alice@old', branch: 'Orchard', amount: 120 },
  { customer: 'Bob', email: 'bob@mail', branch: 'Orchard', amount: 80 },
  { customer: 'Carol', email: 'carol@mail', branch: 'Marina', amount: 300 },
];
const ACTIONS = [['update', 'Change Alice’s email'], ['delete', 'Delete Carol’s transfer'], ['insert', 'Open a branch in Kandy']];
const DAMAGE = {
  wide: { update: 'Only one of Alice’s rows was changed. Which email is right?', delete: 'Carol’s email and the Marina branch are gone too.', insert: 'A branch needs a transfer, so you must invent a row full of holes.' },
  split: { update: 'The email is stored once, so it changed once.', delete: 'Only the transfer is gone.', insert: 'A branch is its own row.' },
};

function Table({ name, cols, rows }) {
  return (
    <table className="db-table">
      <caption>{name}</caption>
      <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className={r.gone ? 'is-gone' : undefined}>{cols.map((c) => <td key={c} className={r.mark?.[c] ? `is-${r.mark[c]}` : undefined}>{r[c] ?? '?'}</td>)}</tr>)}</tbody>
    </table>
  );
}

/** Three ordinary changes, tried on one wide table and on three small ones. */
export function BreakTheTable() {
  const [shape, setShape] = useState('wide');
  const [act, setAct] = useState(null);
  const pick = (s) => { setShape(s); setAct(null); };
  const wide = ROWS.map((r, i) => {
    if (act === 'update' && i === 0) return { ...r, email: 'alice@new', mark: { email: 'bad' } };
    if (act === 'update' && i === 1) return { ...r, mark: { email: 'bad' } };
    if (act === 'delete' && i === 3) return { ...r, gone: true };
    return r;
  });
  if (act === 'insert') wide.push({ branch: 'Kandy', mark: { customer: 'bad', email: 'bad', amount: 'bad' } });
  const customers = [{ customer: 'Alice', email: act === 'update' ? 'alice@new' : 'alice@old', mark: act === 'update' ? { email: 'ok' } : null }, { customer: 'Bob', email: 'bob@mail' }, { customer: 'Carol', email: 'carol@mail' }];
  const branches = [{ branch: 'Orchard' }, { branch: 'Marina' }, ...(act === 'insert' ? [{ branch: 'Kandy', mark: { branch: 'ok' } }] : [])];
  const transfers = ROWS.map((r, i) => ({ ...r, gone: act === 'delete' && i === 3 }));

  return (
    <LiveDemo label="Break the table: try three changes on two designs">
      <p><b>Do one ordinary change, and look at what else it breaks.</b></p>
      <LiveChoice label="Design" options={[['wide', 'One wide table'], ['split', 'Three small tables']]} value={shape} onChange={pick} />
      <div className="db-stage">
        {shape === 'wide'
          ? <Table name="transfers" cols={['customer', 'email', 'branch', 'amount']} rows={wide} />
          : (<>
            <Table name="customers" cols={['customer', 'email']} rows={customers} />
            <Table name="branches" cols={['branch']} rows={branches} />
            <Table name="transfers" cols={['customer', 'branch', 'amount']} rows={transfers} />
          </>)}
      </div>
      <p className="live-verdict" aria-live="polite">{act && <b className={`live-tag is-${shape === 'wide' ? 'bad' : 'ok'}`}>{DAMAGE[shape][act]}</b>}</p>
      <LiveChoice label="Change" options={ACTIONS} value={act} onChange={setAct} />
    </LiveDemo>
  );
}

/** Put each column with the key that decides it, until no fact is stored twice. */
export function WhoOwnsIt() {
  const [home, setHome] = useState(() => Object.fromEntries(COLUMNS.map((c) => [c.name, 'both'])));
  const costs = COLUMNS.map((c) => extraCopies(c, home[c.name]));
  const wrong = costs.filter((c) => c === null).length;
  const extra = costs.reduce((a, b) => a + (b ?? 0), 0);

  return (
    <LiveDemo label="Who owns it: give each column to the key that decides it">
      <p><b>What must you know to look up each value?</b> Move every column to that key.</p>
      <LiveStats items={[[extra, 'repeated facts', extra ? 'bad' : wrong ? 'warn' : 'ok']]} />
      <ul className="db-owns">
        {COLUMNS.map((c, i) => (
          <li key={c.name}>
            <label><code>{c.name}</code>
              <select value={home[c.name]} onChange={(e) => setHome({ ...home, [c.name]: e.target.value })}>
                {Object.entries(KEYS).map(([id, [name]]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            <b className={`live-tag is-${costs[i] === null ? 'warn' : costs[i] ? 'bad' : 'ok'}`}>{costs[i] === null ? 'this key does not decide it' : costs[i] ? `${costs[i]} extra copies` : 'stored once'}</b>
          </li>
        ))}
      </ul>
      <p className="live-verdict" aria-live="polite">{!extra && !wrong ? <b className="live-tag is-ok">Four tables, and every fact in one place. This is 3NF.</b> : 'At the start, everything sits in one table with the key account + fund.'}</p>
      <p className="live-small">Counted for 4 accounts at 2 branches, each holding the same 3 funds.</p>
    </LiveDemo>
  );
}
