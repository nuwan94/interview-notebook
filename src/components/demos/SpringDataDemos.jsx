import { useState } from 'react';
import { commits, propagate, queries, request } from '../../sim/spring.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './SpringDemos.css';

const CALLS = {
  other: ['Another bean', 'audit.save(t);', true, 'The caller holds the proxy, not your object. The proxy starts the transaction, then calls you.'],
  self: ['this.save()', 'this.save(t);', false, '“this” is your own object. The call never leaves it, so the proxy cannot help.'],
  made: ['new AuditService()', 'new AuditService().save(t);', false, 'You made this object yourself. Only Spring makes proxies.'],
};

/** Three ways to call a transactional method. Only one goes through the proxy. */
export function ThroughTheProxy() {
  const [id, setId] = useState('self');
  const [, code, works, why] = CALLS[id];

  return (
    <LiveDemo label="Through the proxy: which call starts a transaction">
      <p><b><code>save()</code> is marked <code>@Transactional</code>.</b> Which way of calling it starts a transaction?</p>
      <LiveChoice label="Call" options={Object.entries(CALLS).map(([k, c]) => [k, c[0]])} value={id} onChange={setId} />
      <LiveCode label="The call" lines={[[code, works ? 'ok' : 'bad']]} />
      <div className={`sg-proxy is-${id}`} role="img" aria-label={works ? 'The call passes through the proxy' : 'The call does not pass through a proxy'}>
        <div className="sg-caller">{id === 'self' ? 'this' : 'caller'}</div>
        <i aria-hidden="true" />
        <div className="sg-shell">{id !== 'made' && <small>proxy: begin, commit</small>}<div>AuditService<br /><b>save()</b></div></div>
      </div>
      <LiveStats items={[[works ? 'yes' : 'no', 'transaction started', works ? 'ok' : 'bad']]} />
      <p className="live-verdict" aria-live="polite">{why}</p>
    </LiveDemo>
  );
}

/** Two aspects around one method. Their order decides if a retry can work. */
export function OrderTheAdvice() {
  const [retryOut, setRetryOut] = useState(false);
  const outer = retryOut ? 'Retry' : 'Transaction';
  const inner = retryOut ? 'Transaction' : 'Retry';

  return (
    <LiveDemo label="Order the advice: retry and transaction">
      <p><b>The first try hits a database deadlock, which ruins its transaction.</b> The second try would work. Which advice must be outside?</p>
      <div className="sg-nest"><small>{outer}</small><div><small>{inner}</small><div><b>transfer()</b></div></div></div>
      <LiveCode label="What happens" lines={retryOut
        ? [['begin transaction 1'], ['  try 1: deadlock', 'bad'], ['roll back 1'], ['begin transaction 2'], ['  try 2: works', 'ok'], ['commit 2', 'ok']]
        : [['begin transaction 1'], ['  try 1: deadlock', 'bad'], ['  try 2: same ruined transaction', 'bad'], ['roll back 1', 'bad']]} />
      <button type="button" className="btn primary" onClick={() => setRetryOut(!retryOut)}>Swap the order</button>
      <p className="live-verdict" aria-live="polite">{retryOut ? <b className="live-tag is-ok">Each try gets a fresh transaction. The money moves.</b> : <b className="live-tag is-bad">The retry sits inside the transaction, so it can never get a new one.</b>}</p>
    </LiveDemo>
  );
}

/** One page of customers: how many queries does it cost? */
export function CountTheQueries() {
  const [way, setWay] = useState('lazy');
  const [n, setN] = useState(20);
  const q = queries(way, n);

  return (
    <LiveDemo label="Count the queries: a list of customers">
      <p><b>Show a list of customers, and the number of accounts each one has.</b></p>
      <LiveCode label="The loop" lines={[[way === 'join' ? 'for (Customer c : repo.findWithAccounts())' : 'for (Customer c : repo.findAll())'], ['    print(c.getAccounts().size());', q > 10 ? 'warn' : undefined]]} />
      <LiveChoice label="Fetching" options={[['lazy', 'Lazy (default)'], ['batch', 'Batches of 50'], ['join', 'Join fetch']]} value={way} onChange={setWay} />
      <div className="sg-dots" aria-hidden="true">{Array.from({ length: Math.min(q, 201) }, (_, i) => <i key={i} className={i ? 'is-more' : undefined} />)}</div>
      <LiveStats items={[[q, q === 1 ? 'query' : 'queries', q > 10 ? 'bad' : 'ok'], [`${q * 2} ms`, 'waiting for the database']]} />
      <LiveSlider label="Customers" value={n} min={5} max={200} step={5} onChange={setN} />
      <p className="live-verdict" aria-live="polite">{{ lazy: 'One query for the list, and one more for each customer. In a test with three customers, nobody notices.', batch: 'Hibernate loads the accounts of 50 customers at a time.', join: 'One query brings everything. Do not combine it with paging.' }[way]}</p>
      <p className="live-small">Counted at 2 ms for each query.</p>
    </LiveDemo>
  );
}

const EDITS = {
  inside: ['Change it inside the transaction', [['@Transactional'], ['void rename(Long id) {'], ['  Account a = repo.findById(id).get();'], ['  a.setName("Holiday");', 'ok'], ['}', 'ok', 'UPDATE at commit']], true, 'There is no save(), and the change is still written. Hibernate watches every entity it loaded.'],
  outside: ['Change it after', [['Account a = service.load(id);', undefined, 'transaction ends'], ['a.setName("Holiday");', 'bad', 'nobody watches']], false, 'The transaction is over, so the entity is detached. The change stays in memory.'],
  save: ['Change it after, then save()', [['Account a = service.load(id);', undefined, 'transaction ends'], ['a.setName("Holiday");'], ['repo.save(a);', 'ok', 'SELECT, then UPDATE']], true, 'save() loads the row again, copies your changes onto it and writes it.'],
};

/** Is a change written without save()? */
export function ForgotToSave() {
  const [id, setId] = useState('inside');
  const [, lines, saved, why] = EDITS[id];

  return (
    <LiveDemo label="Forgot to save: when does a change reach the database">
      <p><b>Rename an account from “Savings” to “Holiday”.</b> When does it reach the database?</p>
      <LiveChoice label="Where" options={Object.entries(EDITS).map(([k, e]) => [k, e[0]])} value={id} onChange={setId} />
      <LiveCode label="The code" lines={lines} />
      <LiveStats items={[[saved ? 'Holiday' : 'Savings', 'in the database', saved ? 'ok' : 'bad']]} />
      <p className="live-verdict" aria-live="polite">{why}</p>
    </LiveDemo>
  );
}

/** Two methods, two writes, one failure. What is left in the database? */
export function WhatSurvives() {
  const [prop, setProp] = useState('REQUIRED');
  const [fails, setFails] = useState('audit');
  const r = propagate(prop, fails);
  const row = (name, ok) => <li className={ok ? 'is-ok' : 'is-bad'}><span>{name}</span><b>{ok ? 'saved' : 'gone'}</b></li>;

  return (
    <LiveDemo label="What survives: two writes and one failure">
      <p><b><code>transfer()</code> moves money, then calls <code>audit.write()</code>.</b> Something fails. What is left in the database?</p>
      <LiveCode label="The methods" lines={[
        ['@Transactional void transfer() {'],
        ['  moveMoney();'],
        ['  try { audit.write(); }', fails === 'audit' ? 'bad' : undefined, fails === 'audit' ? 'throws' : ''],
        ['  catch (Exception e) { /* go on */ }'],
        ...(fails === 'transfer' ? [['  notifyCustomer();', 'bad', 'throws']] : []),
        ['}'],
        [`@Transactional(propagation = ${prop})`, 'warn'],
        ['void write() { … }'],
      ]} />
      <ul className="sg-rows">{row('Money moved', r.transfer)}{row('Audit record', r.audit)}</ul>
      <LiveChoice label="Propagation of the audit" options={['REQUIRED', 'REQUIRES_NEW', 'NESTED'].map((x) => [x, x])} value={prop} onChange={setProp} />
      <LiveChoice label="What fails" options={[['none', 'Nothing fails'], ['audit', 'The audit fails'], ['transfer', 'A later step fails']]} value={fails} onChange={setFails} />
      <p className="live-verdict" aria-live="polite">
        {fails === 'audit' && prop === 'REQUIRED' && <b className="live-tag is-bad">You caught the exception, but both share one transaction, and it is already marked for rollback. {r.error}.</b>}
        {fails === 'audit' && prop === 'REQUIRES_NEW' && <b className="live-tag is-ok">The audit had its own transaction, so only the audit is lost.</b>}
        {fails === 'audit' && prop === 'NESTED' && <b className="live-tag is-ok">Only the work since the savepoint is undone.</b>}
        {fails === 'transfer' && (prop === 'REQUIRES_NEW' ? <b className="live-tag is-ok">The audit was already committed. You have a record of the failed try.</b> : 'Both writes belong to the outer transaction, so both are undone.')}
        {fails === 'none' && 'Without a failure, all three look the same.'}
      </p>
      <p className="live-small">NESTED needs JDBC savepoints, and usually does not work with JPA.</p>
    </LiveDemo>
  );
}

/** Which exceptions roll back? */
export function CommitAnyway() {
  const [thrown, setThrown] = useState('checked');
  const [rollbackFor, setRollbackFor] = useState(false);
  const [caught, setCaught] = useState(false);
  const c = commits({ thrown, rollbackFor, caught });
  const type = thrown === 'checked' ? 'IOException' : 'IllegalStateException';

  return (
    <LiveDemo label="Commit anyway: which exceptions roll back">
      <p><b>£100 left Ada’s account. Then the next line throws.</b> Is the money put back?</p>
      <LiveCode label="The method" lines={[[rollbackFor ? '@Transactional(rollbackFor = Exception.class)' : '@Transactional', rollbackFor ? 'ok' : undefined], ['void pay() throws Exception {'], ['  debit(ada, 100);'], [caught ? `  try { throw new ${type}(); } catch (…) {}` : `  throw new ${type}();`, 'bad'], ['}']]} />
      <LiveStats items={[[c ? 'committed' : 'rolled back', c ? 'and Ada has lost £100' : 'and the money is back', c ? 'bad' : 'ok']]} />
      <LiveChoice label="Exception" options={[['checked', 'IOException'], ['unchecked', 'IllegalStateException']]} value={thrown} onChange={setThrown} />
      <div className="live-choice"><LiveToggle on={rollbackFor} onChange={setRollbackFor}>rollbackFor = Exception.class</LiveToggle><LiveToggle on={caught} onChange={setCaught}>Catch it inside the method</LiveToggle></div>
      <p className="live-verdict" aria-live="polite">{caught ? 'The proxy only sees what leaves the method. It saw nothing.' : thrown === 'unchecked' ? 'Unchecked exceptions roll back by default.' : rollbackFor ? 'Now checked exceptions roll back too.' : 'By default, a checked exception does not roll back. Many people are surprised by this.'}</p>
    </LiveDemo>
  );
}

const STOPS = ['Security filter', 'Find the method', 'Read the JSON', 'Validate', 'Your method'];
const GOOD = { token: false, path: '/accounts', method: 'POST', body: 'good' };

/** Build a request and see how far it gets. */
export function SendARequest() {
  const [q, setQ] = useState(GOOD);
  const r = request(q);
  const set = (k) => (v) => setQ({ ...q, [k]: v });

  return (
    <LiveDemo label="Send a request: how far does it get">
      <p><b>Get this request all the way to your method.</b> Then break it in other ways.</p>
      <ol className="sg-stops">{STOPS.map((s, i) => <li key={s} className={i < r.at || r.status === 201 ? 'is-ok' : i === r.at ? 'is-bad' : undefined}>{s}</li>)}</ol>
      <LiveStats items={[[r.status, { 201: 'Created', 400: 'Bad Request', 401: 'Unauthorized', 404: 'Not Found', 405: 'Method Not Allowed' }[r.status], r.status === 201 ? 'ok' : 'bad']]} />
      <p className="live-verdict" aria-live="polite">{r.why}</p>
      <LiveToggle on={q.token} onChange={set('token')}>Send a valid token</LiveToggle>
      <LiveChoice label="Method" options={[['POST', 'POST'], ['DELETE', 'DELETE']]} value={q.method} onChange={set('method')} />
      <LiveChoice label="Path" options={[['/accounts', '/accounts'], ['/acounts', '/acounts']]} value={q.path} onChange={set('path')} />
      <LiveChoice label="Body" options={[['good', '{"deposit": 50}'], ['negative', '{"deposit": -5}'], ['broken', '{"deposit": 50']]} value={q.body} onChange={set('body')} />
    </LiveDemo>
  );
}
