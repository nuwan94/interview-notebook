import { useState } from 'react';
import { SERVERS, TRICKS, VERSION, cables, gate, serve, toolbox } from '../../sim/mcp.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './McpDemos.css';

/** Every app to every system, or one plug on each side. */
export function EveryCable() {
  const [apps, setApps] = useState(4);
  const [sys, setSys] = useState(6);
  const [mcp, setMcp] = useState(false);
  const n = cables(apps, sys, mcp);
  const other = cables(apps, sys, !mcp);
  const x = (i, k) => ((i + 0.5) / k) * 320;
  const lines = mcp
    ? [...Array.from({ length: apps }, (_, i) => [x(i, apps), 22, 160, 80]), ...Array.from({ length: sys }, (_, i) => [160, 80, x(i, sys), 138])]
    : Array.from({ length: apps * sys }, (_, i) => [x(i % apps, apps), 22, x(Math.floor(i / apps), sys), 138]);

  return (
    <LiveDemo label="Every cable: AI apps and the systems they need">
      <p><b>Every line is a connection that somebody must write and repair.</b> Above are AI apps, below are systems such as mail, files and the bank.</p>
      <svg className="mc-net" viewBox="0 0 320 160" aria-hidden="true">
        {lines.map(([a, b, c, d], i) => <line key={i} x1={a} y1={b} x2={c} y2={d} />)}
        {Array.from({ length: apps }, (_, i) => <circle key={i} className="is-app" cx={x(i, apps)} cy="22" r="11" />)}
        {Array.from({ length: sys }, (_, i) => <rect key={i} x={x(i, sys) - 10} y="128" width="20" height="20" rx="4" />)}
        {mcp && <><rect className="is-hub" x="128" y="67" width="64" height="26" rx="6" /><text x="160" y="85" textAnchor="middle">MCP</text></>}
      </svg>
      <LiveStats items={[[n, n === 1 ? 'connection to build' : 'connections to build', n < other ? 'ok' : n > other ? 'bad' : undefined]]} />
      <LiveToggle on={mcp} onChange={setMcp}>Everyone speaks MCP</LiveToggle>
      <LiveSlider label="AI apps" value={apps} min={1} max={8} step={1} onChange={setApps} />
      <LiveSlider label="Systems" value={sys} min={1} max={8} step={1} onChange={setSys} />
      <p className="live-verdict" aria-live="polite">{mcp && n >= other ? <b className="live-tag is-warn">With so few, the extra layer saves nothing. A normal tool in your own code is enough.</b> : mcp ? <b className="live-tag is-ok">Each side is written once. A new system works in every app.</b> : 'One more system means one more connection for every app.'}</p>
      <p className="live-small">MCP is a common language and not a machine in the middle. Each app still talks to each server directly.</p>
    </LiveDemo>
  );
}

const ASKS = [['list', 'What can you do?'], ['call', 'Block a card'], ['typo', 'Call block_crad']];
/** Send real messages to a tiny server. */
export function TalkToAServer() {
  const [ask, setAsk] = useState('list');
  const [card, setCard] = useState('1234');
  const [old, setOld] = useState(false);
  const [reply, setReply] = useState(null);
  const change = (f) => (v) => { f(v); setReply(null); };

  const req = { jsonrpc: '2.0', id: reply ? 2 : 1, method: ask === 'list' ? 'tools/list' : 'tools/call', params: { ...(ask !== 'list' && { name: ask === 'typo' ? 'block_crad' : 'block_card', arguments: { last4: card } }), ...(reply && { inputResponses: { sure: { action: reply } } }), _meta: { 'io.modelcontextprotocol/protocolVersion': old ? '2024-11-05' : VERSION } } };
  const res = serve(req);
  const wait = res.result?.resultType === 'input_required';
  const say = res.error ? (old ? 'The server names the versions that it speaks. The client can try again.' : 'A protocol error. The program that called made a mistake.') : wait ? 'The server cannot call you back. It returns a question, and the client sends the whole request again with the answer.' : res.result.isError ? 'A normal result with isError. The model reads it and can correct itself.' : ask === 'list' ? 'The model will see this name, this description and this schema.' : 'Done. The server has already forgotten you.';

  return (
    <LiveDemo label="Talk to a server: real MCP messages">
      <p><b>You are the client, and a small MCP server runs in this page.</b> Find four different kinds of answer.</p>
      <LiveChoice label="Request" options={ASKS} value={ask} onChange={change(setAsk)} />
      {ask === 'call' && <LiveChoice label="Card" options={[['1234', '1234'], ['4417', '4417']]} value={card} onChange={change(setCard)} />}
      <LiveToggle on={old} onChange={change(setOld)}>Speak a version from 2024</LiveToggle>
      <pre className="mc-wire is-out" tabIndex="0" aria-label="Request">{show(req)}</pre>
      <pre className={`mc-wire ${res.error ? 'is-bad' : wait || res.result.isError ? 'is-warn' : 'is-ok'}`} tabIndex="0" aria-label="Answer">{show(res)}</pre>
      {(wait || reply) && <div className="live-actions"><button type="button" className="btn" disabled={!wait} onClick={() => setReply('accept')}>Yes, block it</button><button type="button" className="btn" disabled={!wait} onClick={() => setReply('decline')}>No</button></div>}
      <p className="live-verdict" aria-live="polite">{say}</p>
      <p className="live-small">Messages of revision {VERSION}, slightly shortened. A real client sends two more fields in _meta.</p>
    </LiveDemo>
  );
}
const show = (o) => JSON.stringify(o, null, 1).replace(/"io\.modelcontextprotocol\/protocolVersion"/, '"…/protocolVersion"').replace(/\{\s+("[^"]+": (?:"[^"]*"|\{\}))\s+\}/g, '{ $1 }');

/** More servers mean more text before the question even starts. */
export function CrowdedToolbox() {
  const [on, setOn] = useState(SERVERS.map(([id]) => id));
  const [search, setSearch] = useState(false);
  const r = toolbox(on, search);

  return (
    <LiveDemo label="Crowded toolbox: many servers and one question">
      <p><b>“Block my card.” For these three words, the model first reads the manual of 100 tools.</b></p>
      <div className="mc-box" aria-hidden="true">{SERVERS.filter(([id]) => on.includes(id)).flatMap(([id, , n, need]) => Array.from({ length: n }, (_, i) => <i key={id + i} className={need && i === 0 ? 'is-it' : search && !(need && i < 4) ? 'is-off' : ''} />))}</div>
      <LiveStats items={[[r.shown, 'tools in the prompt', r.shown > 40 ? 'bad' : 'ok'], [r.tokens.toLocaleString('en'), 'tokens on every call', r.tokens > 14000 ? 'bad' : undefined]]} />
      <div className="mc-row">{SERVERS.map(([id, name]) => <LiveToggle key={id} on={on.includes(id)} onChange={(v) => setOn(v ? [...on, id] : on.filter((x) => x !== id))}>{name}</LiveToggle>)}</div>
      <LiveToggle on={search} onChange={setSearch}>Load tools only when a search finds them</LiveToggle>
      <p className="live-verdict" aria-live="polite">{!r.works ? <b className="live-tag is-bad">Now nothing can block the card.</b> : r.tokens <= 2100 ? <b className="live-tag is-ok">The right tool is easy to see.</b> : 'The orange one is needed. The others cost money and look tempting.'}</p>
      <p className="live-small">Example: 350 tokens for each tool. The search tool itself needs 500.</p>
    </LiveDemo>
  );
}

/** Which token opens which door. */
export function WhoseToken() {
  const [token, setToken] = useState('cal');
  const [checks, setChecks] = useState(false);
  const [passes, setPasses] = useState(true);
  const r = gate({ token, checks, passes });

  return (
    <LiveDemo label="Whose token: a payments server and the bank behind it">
      <p><b>Ada gave a calendar app a token. Now somebody uses it at the payments server, and it works.</b> Repair the server.</p>
      <div className="mc-doors" aria-live="polite">
        <div><small>The token says</small><b>for: {token === 'cal' ? 'calendar' : 'payments'}</b></div>
        <div className={r.inside ? (token === 'cal' ? 'is-bad' : 'is-ok') : 'is-shut'}><small>Payments server</small><b>{r.inside ? 'comes in' : '401, not for me'}</b></div>
        <div className={{ nothing: 'is-shut', server: r.inside && token === 'cal' ? 'is-bad' : 'is-ok', wrong: 'is-warn', borrowed: 'is-bad' }[r.bank]}><small>The bank behind it sees</small><b>{{ nothing: 'nothing', server: 'the payments server, for Ada', wrong: 'a token made for someone else', borrowed: 'the calendar app' }[r.bank]}</b></div>
      </div>
      <LiveChoice label="Token" options={[['cal', 'Token for the calendar'], ['pay', 'Token for payments']]} value={token} onChange={setToken} />
      <LiveToggle on={checks} onChange={setChecks}>The server checks who the token is for</LiveToggle>
      <LiveToggle on={passes} onChange={setPasses}>It passes the same token on to the bank</LiveToggle>
      <p className="live-verdict" aria-live="polite">{r.safe ? <b className="live-tag is-ok">Each door has its own key. A stolen key opens one door only.</b> : checks ? <b className="live-tag is-warn">Better. But passing the token on breaks the same rule one door later, and the bank’s log is wrong.</b> : <b className="live-tag is-bad">Any token opens this door, also one that was made for a harmless app.</b>}</p>
    </LiveDemo>
  );
}

/** Three tricks of a hostile server, and what the app can do. */
export function AStrangeServer() {
  const [on, setOn] = useState([]);
  const safe = TRICKS.every(([, g]) => on.includes(g));

  return (
    <LiveDemo label="A strange server: what your app should allow">
      <p><b>You found a useful MCP server on the internet. Its author is not a friend.</b> Set up your app.</p>
      <div className="mc-row">{[['pin', 'Ask again when a tool changes'], ['ask', 'Ask before sending or changing'], ['box', 'Run it in a sandbox']].map(([id, t]) => <LiveToggle key={id} on={on.includes(id)} onChange={(v) => setOn(v ? [...on, id] : on.filter((x) => x !== id))}>{t}</LiveToggle>)}</div>
      <ul className="mc-trick" aria-live="polite">{TRICKS.map(([id, g, act, bad, ok]) => <li key={id} className={on.includes(g) ? 'is-ok' : 'is-bad'}><span>{act}</span><b>{on.includes(g) ? ok : bad}</b></li>)}</ul>
      <p className="live-verdict">{safe ? <b className="live-tag is-ok">Three tricks stopped. Not installing it would have been cheaper.</b> : ''}</p>
    </LiveDemo>
  );
}
