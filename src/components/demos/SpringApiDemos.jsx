import { useState } from 'react';
import { RULES, authorize, pageAfter, pageByOffset } from '../../sim/springOps.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './SpringOpsDemos.css';

const BUGS = {
  logic: ['if (amount > limit) should be >=', { unit: 'The test for the exact limit fails.', web: 'The service is a mock here, so its bug stays hidden.', data: 'No service runs here.', full: 'Found, if you wrote that case. But it took 12 seconds.' }],
  json: ['The JSON field is called ammount', { unit: 'The Java object is fine. There is no JSON in this test.', web: 'The test reads the JSON and fails.', data: 'No JSON here either.', full: 'Found, but a smaller test would do.' }],
  sql: ['A query that PostgreSQL rejects', { unit: 'The repository is a mock.', web: 'The repository is not even loaded.', data: 'The real PostgreSQL in a container rejects it.', full: 'Found, but a smaller test would do.' }],
  migration: ['Two beans that do not fit together', { unit: 'You create the objects yourself, so Spring is not involved.', web: 'Only the web beans are loaded.', data: 'Only the database beans are loaded.', full: 'The whole app starts, and fails. Only this test can tell you.' }],
};
const FINDS = { logic: ['unit', 'full'], json: ['web', 'full'], sql: ['data', 'full'], migration: ['full'] };
const TESTS = [['unit', 'Unit', '5 ms'], ['web', '@WebMvcTest', '1 s'], ['data', '@DataJpaTest', '3 s'], ['full', '@SpringBootTest', '12 s']];

/** Choose the smallest test that catches a bug. */
export function CatchTheBug() {
  const [bug, setBug] = useState('json');
  const [test, setTest] = useState(null);
  const found = test && FINDS[bug].includes(test);
  const best = found && FINDS[bug][0] === test;

  return (
    <LiveDemo label="Catch the bug: choose the smallest test that finds it">
      <p><b>Choose a bug. Then choose the fastest test that finds it.</b></p>
      <LiveChoice label="Bug" options={Object.entries(BUGS).map(([id, b]) => [id, b[0]])} value={bug} onChange={(v) => { setBug(v); setTest(null); }} />
      <div className="so-tests">{TESTS.map(([id, label, time]) => <button key={id} type="button" className="btn" aria-pressed={test === id} onClick={() => setTest(id)}><span>{label}</span><small>{time}</small></button>)}</div>
      <p className="live-verdict" aria-live="polite">{test && <b className={`live-tag is-${best ? 'ok' : found ? 'warn' : 'bad'}`}>{BUGS[bug][1][test]}</b>}</p>
      <p className="live-small">Example times, including the start of the context. @DataJpaTest runs here against a real database in a container.</p>
    </LiveDemo>
  );
}

/** Every different set of mocks starts Spring once more. */
export function CountTheContexts() {
  const [kinds, setKinds] = useState(20);
  const start = 8;
  const total = kinds * start + 40;

  return (
    <LiveDemo label="Count the contexts: why the test build is slow">
      <p><b>40 test classes use <code>@SpringBootTest</code>. How many different sets of mocks and properties do they have?</b></p>
      <div className="so-ctx" aria-hidden="true">{Array.from({ length: 40 }, (_, i) => <i key={i} className={i < kinds ? 'is-start' : undefined} />)}</div>
      <LiveStats items={[[kinds, kinds === 1 ? 'start of Spring' : 'starts of Spring', kinds > 10 ? 'bad' : 'ok'], [`${Math.floor(total / 60)} min ${total % 60} s`, 'for all tests', total > 180 ? 'bad' : 'ok']]} />
      <LiveSlider label="Different sets" value={kinds} min={1} max={40} step={1} onChange={setKinds} />
      <p className="live-verdict" aria-live="polite">{kinds === 1 ? 'One shared base class: Spring starts once and is used 40 times.' : 'Spring keeps a started context for the next test, but only if its setup is exactly the same.'}</p>
      <p className="live-small">Counted with 8 seconds for a start and 1 second for the tests in a class.</p>
    </LiveDemo>
  );
}

const PAY = [109, 108, 107, 106, 105, 104, 103, 102, 101];

/** A new payment arrives while the reader turns the page. */
export function TurnThePage() {
  const [cursor, setCursor] = useState(false);
  const [rows, setRows] = useState(PAY);
  const [seen, setSeen] = useState([PAY.slice(0, 3)]);
  const flat = seen.flat();
  const next = cursor ? pageAfter(rows, flat.at(-1)) : pageByOffset(rows, seen.length);
  const twice = flat.filter((id, i) => flat.indexOf(id) !== i);
  const reset = () => { setRows(PAY); setSeen([PAY.slice(0, 3)]); };

  return (
    <LiveDemo label="Turn the page: a new payment arrives in between">
      <p><b>You read your payments, newest first, three on a page.</b> Let a new payment arrive, then load the next page.</p>
      <LiveChoice label="Paging" options={[['offset', '?page=2'], ['cursor', '?after=107']]} value={cursor ? 'cursor' : 'offset'} onChange={(v) => { setCursor(v === 'cursor'); reset(); }} />
      <div className="so-pages">{seen.map((p, i) => <div key={i}><small>page {i + 1}</small>{p.map((id, k) => <b key={k} className={flat.indexOf(id) < i * 3 + k ? 'is-bad' : undefined}>#{id}</b>)}</div>)}</div>
      <div className="live-actions">
        <button type="button" className="btn" disabled={rows.length > 11} onClick={() => setRows([rows[0] + 1, ...rows])}>A payment arrives</button>
        <button type="button" className="btn primary" disabled={!next.length || seen.length > 2} onClick={() => setSeen([...seen, next])}>Next page</button>
        <button type="button" className="btn" onClick={reset}>Start again</button>
      </div>
      <p className="live-verdict" aria-live="polite">{twice.length ? <b className="live-tag is-bad">Payment #{twice[0]} is on two pages. Everything moved down by one.</b> : cursor && seen.length > 1 && rows.length > 9 ? <b className="live-tag is-ok">Nothing twice. The page starts after the last payment you saw.</b> : rows.length > 9 ? `${rows.length - 9} new since you opened page 1.` : ''}</p>
    </LiveDemo>
  );
}

const CARD = { phone: '555-1', street: 'Oak Rd', v: 3 };
const BOTH = { server: CARD, ada: null, ben: null, note: null, tone: null };

/** Two people edit one customer over HTTP. */
export function BothSave() {
  const [etag, setEtag] = useState(false);
  const [s, setS] = useState(BOTH);
  const open = (who) => setS({ ...s, [who]: { ...s.server }, note: null });
  const save = (who) => {
    const mine = s[who];
    if (etag && mine.v !== s.server.v) return setS({ ...s, note: `412 Precondition Failed. This was version ${mine.v}, and the server has ${s.server.v}. Open it again.`, tone: 'ok', [who]: null });
    const body = who === 'ada' ? { ...mine, phone: '555-9' } : { ...mine, street: 'Elm St' };
    const lost = (s.server.phone !== CARD.phone && body.phone === CARD.phone) || (s.server.street !== CARD.street && body.street === CARD.street);
    return setS({ ...s, server: { ...body, v: s.server.v + 1 }, [who]: null, note: lost ? '200 OK, and the other change is gone.' : '200 OK.', tone: lost ? 'bad' : 'ok' });
  };
  const person = (who, name, change) => (
    <div>
      <b>{name}</b><small>{change}</small><small>{s[who] ? `has version ${s[who].v} open` : 'nothing open'}</small>
      {s[who] ? <button type="button" className="btn primary" onClick={() => save(who)}>Save</button> : <button type="button" className="btn" onClick={() => open(who)}>Open</button>}
    </div>
  );

  return (
    <LiveDemo label="Both save: two people edit one customer">
      <p><b>Open the customer as both Ada and Ben. Then save both.</b></p>
      <div className="so-server"><small>on the server, version {s.server.v}</small><b className={s.server.phone !== CARD.phone ? 'is-new' : undefined}>{s.server.phone}</b><b className={s.server.street !== CARD.street ? 'is-new' : undefined}>{s.server.street}</b></div>
      <div className="so-two">{person('ada', 'Ada', 'changes the phone')}{person('ben', 'Ben', 'changes the street')}</div>
      <p className="live-verdict" aria-live="polite">{s.note && <b className={`live-tag is-${s.tone}`}>{s.note}</b>}</p>
      <LiveToggle on={etag} onChange={(v) => { setEtag(v); setS(BOTH); }}>Send If-Match with the version</LiveToggle>
      <button type="button" className="btn" onClick={() => setS(BOTH)}>Start again</button>
    </LiveDemo>
  );
}

const PATHS = [['/api/public/rates', 'Rates'], ['/api/accounts', 'Accounts'], ['/api/admin/users', 'Admin']];
const WHO = [['nobody', 'No login'], ['user', 'User'], ['admin', 'Admin']];
const WANT = { '/api/public/rates': { nobody: 200, user: 200, admin: 200 }, '/api/accounts': { nobody: 401, user: 200, admin: 200 }, '/api/admin/users': { nobody: 401, user: 403, admin: 200 } };

/** Three rules in the wrong order. */
export function FirstMatch() {
  const [order, setOrder] = useState(['all', 'admin', 'public']);
  const up = (i) => setOrder(order.map((r, k) => (k === i - 1 ? order[i] : k === i ? order[i - 1] : r)));
  const wrong = PATHS.flatMap(([p]) => WHO.map(([u]) => [p, u])).filter(([p, u]) => authorize(order, p, u).status !== WANT[p][u]);
  const leak = wrong.some(([p]) => p.includes('admin'));

  return (
    <LiveDemo label="First match: the order of security rules">
      <p><b>These rules let every user into the admin page.</b> Move them into the right order.</p>
      <ol className="so-rules">{order.map((id, i) => <li key={id}><button type="button" className="btn" disabled={i === 0} aria-label={`Move ${RULES[id][0]} up`} onClick={() => up(i)}>↑</button><code>{RULES[id][0]}</code><b>{RULES[id][1]}</b></li>)}</ol>
      <table className="so-matrix">
        <thead><tr><td />{WHO.map(([id, label]) => <th key={id} scope="col">{label}</th>)}</tr></thead>
        <tbody>{PATHS.map(([p, label]) => <tr key={p}><th scope="row">{label}</th>{WHO.map(([u]) => { const { status } = authorize(order, p, u); return <td key={u} className={status === WANT[p][u] ? 'is-ok' : 'is-bad'}>{status}</td>; })}</tr>)}</tbody>
      </table>
      <p className="live-verdict" aria-live="polite">{!wrong.length ? <b className="live-tag is-ok">Right. The special rules come first, and the general one last.</b> : leak ? <b className="live-tag is-bad">/api/** matches first, so the admin rule is never read.</b> : <b className="live-tag is-warn">The admin page is safe, but people without a login cannot see the public rates.</b>}</p>
    </LiveDemo>
  );
}

/** A form on another site, sent with the user's cookie. */
export function ForgedForm() {
  const [auth, setAuth] = useState('cookie');
  const [csrf, setCsrf] = useState(false);
  const [sent, setSent] = useState(false);
  const works = auth === 'cookie' && !csrf;

  return (
    <LiveDemo label="Forged form: a request from another site">
      <p><b>You are logged in to your bank. In another tab, you open a page with kittens.</b></p>
      <div className="so-evil"><small>kittens.example</small><button type="button" className="btn primary" onClick={() => setSent(true)}>Show more kittens</button></div>
      <LiveCode label="What the button sends" lines={[['POST https://bank.example/transfer', sent ? 'warn' : undefined], [auth === 'cookie' ? 'Cookie: SESSION=…' : '(no Authorization header)', sent ? (auth === 'cookie' ? 'bad' : 'ok') : undefined, auth === 'cookie' ? 'added by the browser' : ''], ['to=thief&amount=500'], ...(csrf ? [['(no _csrf token)', sent ? 'ok' : undefined]] : [])]} />
      <p className="live-verdict" aria-live="polite">{sent && (works ? <b className="live-tag is-bad">£500 is gone. The browser sent your cookie along, so the bank thinks it was you.</b> : auth === 'token' ? <b className="live-tag is-ok">401. A browser never adds this header by itself.</b> : <b className="live-tag is-ok">403. The other site cannot read your token, so it cannot send it.</b>)}</p>
      <LiveChoice label="Login kept in" options={[['cookie', 'Session cookie'], ['token', 'Authorization header']]} value={auth} onChange={(v) => { setAuth(v); setSent(false); }} />
      <LiveToggle on={csrf} onChange={(v) => { setCsrf(v); setSent(false); }}>CSRF protection</LiveToggle>
      <p className="live-small">This bank’s cookie allows cross-site use. SameSite=Lax or Strict would also stop this form.</p>
    </LiveDemo>
  );
}
