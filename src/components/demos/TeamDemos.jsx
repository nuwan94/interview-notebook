import { useState } from 'react';
import { route, team, vote } from '../../sim/teamwork.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './TeamDemos.css';

/** Does a team finish earlier than one agent? */
export function OneOrMany() {
  const [n, setN] = useState(4);
  const [linked, setLinked] = useState(true);
  const r = team(n, linked);
  const one = team(1, linked);
  const span = 32;

  return (
    <LiveDemo label="One or many: a job for a team of agents">
      <p><b>Four agents share one job. They are slower than one agent alone, and more expensive.</b> When does a team help?</p>
      <div className="tm-lanes" aria-hidden="true">{r.lanes.map((l, i) => <div key={i}>{l.map(([a, b]) => <i key={a} style={{ left: `${(a / span) * 100}%`, width: `${((b - a) / span) * 100}%` }} />)}</div>)}<span style={{ left: `${(r.minutes / span) * 100}%` }} /></div>
      <LiveStats items={[[`${r.minutes} min`, `one agent needs ${one.minutes}`, r.minutes < one.minutes ? 'ok' : r.minutes > one.minutes ? 'bad' : undefined], [`${r.tokens}k`, `tokens, one agent needs ${one.tokens}k`, r.tokens > one.tokens * 1.4 ? 'warn' : undefined]]} />
      <LiveChoice label="The job" options={[['linked', 'Change 8 files that use each other'], ['free', 'Read 8 separate reports']]} value={linked ? 'linked' : 'free'} onChange={(v) => setLinked(v === 'linked')} />
      <LiveSlider label="Agents" value={n} min={1} max={8} step={1} onChange={setN} />
      <p className="live-verdict" aria-live="polite">{n === 1 ? 'One agent, one context, no meetings.' : linked ? <b className="live-tag is-bad">Each part needs the part before. The others wait, and every handover costs tokens.</b> : <b className="live-tag is-ok">The parts are independent, so they run side by side. You buy time with tokens.</b>}</p>
      <p className="live-small">Line: the lead agent has joined the results. Example times and tokens.</p>
    </LiveDemo>
  );
}

const pc = (x) => `${Math.round(x * 100)} %`;
/** Several reviewers vote on a payment. */
export function AskThree() {
  const [n, setN] = useState(1);
  const [need, setNeed] = useState(1);
  const [same, setSame] = useState(false);
  const k = Math.min(need, n);
  const r = vote(n, k, same);
  const good = !same && r.found >= 0.8 && r.alarms <= 0.05;

  return (
    <LiveDemo label="Ask three: several model calls vote">
      <p><b>One model call looks for bad payments. It misses 3 of 10.</b> Ask more than once, and find at least 80 % with at most 5 % false alarms.</p>
      <div className="tm-meters"><div><small>bad payments found</small><span><i className={r.found >= 0.8 ? 'is-ok' : 'is-bad'} style={{ width: `${r.found * 100}%` }} /><u style={{ left: '80%' }} /></span><b>{pc(r.found)}</b></div><div><small>good payments stopped</small><span><i className={r.alarms <= 0.05 ? 'is-ok' : 'is-bad'} style={{ width: `${r.alarms * 100}%` }} /><u style={{ left: '5%' }} /></span><b>{pc(r.alarms)}</b></div></div>
      <LiveSlider label="Calls for each payment" value={n} min={1} max={9} step={1} onChange={setN} />
      <LiveSlider label="Stop it when this many say bad" value={k} min={1} max={n > 1 ? n : 2} step={1} onChange={setNeed} />
      <LiveToggle on={same} onChange={setSame}>All calls make the same mistakes</LiveToggle>
      <p className="live-verdict" aria-live="polite">{same ? <b className="live-tag is-bad">Then nine votes are worth one. Give each call another question or another view of the data.</b> : good ? <b className="live-tag is-ok">Both goals, for {n} times the price.</b> : n > 1 && k === 1 ? 'One voice is enough to stop a payment, so false alarms pile up.' : n > 1 && k === n ? 'All must agree, so more bad payments slip through.' : ''}</p>
      <p className="live-small">Calculated for calls that are right or wrong independently. In real life, calls to the same model share many mistakes, so the gain is smaller.</p>
    </LiveDemo>
  );
}

/** Send easy requests to a small model and hard ones to a large one. */
export function SortTheMail() {
  const [limit, setLimit] = useState(0);
  const r = route(limit);

  return (
    <LiveDemo label="Sort the mail: a router with two models">
      <p><b>A small model answers everything. It is cheap, and five customers got nonsense.</b> Send the unsure cases to the large model.</p>
      <div className="tm-mail">{r.rows.map((x) => <span key={x.text} className={`${x.large ? 'is-large' : ''} ${x.wrong ? 'is-wrong' : ''}`}>{x.text}</span>)}</div>
      <LiveStats items={[[r.wrong, r.wrong === 1 ? 'bad answer' : 'bad answers', r.wrong ? 'bad' : 'ok'], [r.cost, 'cents', r.cost > 200 ? 'bad' : r.cost > 180 ? 'warn' : undefined]]} />
      <LiveSlider label="Large model when less sure than" value={limit} show={limit ? `${limit} %` : 'never'} min={0} max={100} step={5} onChange={setLimit} />
      <p className="live-verdict" aria-live="polite">{r.wrong ? (limit ? 'Better. But the small model can be sure and wrong.' : '') : limit > 90 ? <b className="live-tag is-warn">No bad answer, but now almost everything goes to the expensive model.</b> : <b className="live-tag is-ok">All right, and still cheaper than the large model for everything.</b>}</p>
      <p className="live-small">Filled: large model. Red: a bad answer. Example values: 1 cent for the router, 1 for the small and 20 for the large model.</p>
    </LiveDemo>
  );
}

const BRIEF = [['goal', 'Why: the customer was charged twice'], ['scope', 'Where: only the payments of 12 May'], ['form', 'Return: at most 5 lines, with IDs'], ['known', 'Known: the shop says it sent one']];
/** What a sub-agent does with a short or a complete order. */
export function WriteTheOrder() {
  const [on, setOn] = useState([]);
  const has = (id) => on.includes(id);
  const report = [
    has('scope') ? ['ok', 'Read 2 payments in 20 seconds.'] : ['bad', 'Read 3 years of payments. This took 9 minutes.'],
    has('goal') ? ['ok', 'Found: P-7 and P-8, same amount, 2 seconds apart.'] : ['bad', 'Found: the payments look normal.'],
    has('known') ? ['ok', 'The shop sent one. So our side doubled it.'] : ['warn', 'Suggests asking the shop. (You did that yesterday.)'],
    has('form') ? ['ok', 'Report: 4 lines.'] : ['warn', 'Report: 6 pages with every payment.'],
  ];

  return (
    <LiveDemo label="Write the order: a job for a sub-agent">
      <p><b>“Look at Ada’s payments.” The sub-agent knows nothing else.</b> Add to the order, and read what comes back.</p>
      <div className="tm-brief">{BRIEF.map(([id, text]) => <LiveToggle key={id} on={has(id)} onChange={(v) => setOn(v ? [...on, id] : on.filter((x) => x !== id))}>{text}</LiveToggle>)}</div>
      <ul className="tm-report" aria-live="polite">{report.map(([tone, text], i) => <li key={i} className={`is-${tone}`}>{text}</li>)}</ul>
      <p className="live-verdict" aria-live="polite">{on.length === 4 ? <b className="live-tag is-ok">Four short lines, and the answer is there. The sub-agent does not see your conversation, so the order must hold everything.</b> : ''}</p>
      <p className="live-small">The reports are written by hand.</p>
    </LiveDemo>
  );
}
