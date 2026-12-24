import { useState } from 'react';
import { ASKED, CHANGES, JOBS, SAVED, answer, seconds } from '../../sim/costSpeed.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './CostSpeedDemos.css';

const BASE = answer([]).cents;
const PART = [['fixed', 'Rules and tools'], ['docs', 'Documents'], ['history', 'Conversation'], ['think', 'Thinking'], ['text', 'The answer'], ['router', 'Router']];
/** Two changes to halve the bill. */
export function TwoChanges() {
  const [on, setOn] = useState(['short']);
  const r = answer(on);
  const share = r.cents / BASE;
  const pick = (id) => setOn(on.includes(id) ? on.filter((x) => x !== id) : on.length < 2 ? [...on, id] : [on[1], id]);

  return (
    <LiveDemo label="Two changes: half the cost of an answer">
      <p><b>“Answers are too expensive. Make them shorter!” It hardly helps.</b> You have time for two changes. Halve the cost, and lose at most 1 point of quality.</p>
      <div className="cs-bill" aria-hidden="true">{PART.map(([k, name]) => (r.parts[k] ? <div key={k}><span>{name}</span><i style={{ width: `${(r.parts[k] / 3.4) * 100}%` }} /><b>{r.parts[k].toFixed(1)}</b></div> : null))}</div>
      <LiveStats items={[[`${r.cents.toFixed(1)} ct`, `for each answer, ${Math.round(share * 100)} % of before`, share <= 0.5 ? 'ok' : share > 0.8 ? 'bad' : 'warn'], [r.lost ? `−${r.lost}` : '0', 'quality points', r.lost > 1 ? 'bad' : undefined]]} />
      <div className="cs-row">{CHANGES.map(([id, t]) => <LiveToggle key={id} on={on.includes(id)} onChange={() => pick(id)}>{t}</LiveToggle>)}</div>
      <p className="live-verdict" aria-live="polite">{share <= 0.5 && r.lost <= 1 ? <b className="live-tag is-ok">Half the price, and nobody notices. The money was in what you send, again and again.</b> : share <= 0.5 ? <b className="live-tag is-bad">Cheap, but the answers got worse.</b> : share < 0.53 ? 'Very close. Another pair does it.' : 'Look at the longest bar.'}</p>
      <p className="live-small">Example: $4 for a million input tokens, $20 for output, $0.20 for cached input. Quality points are invented. In real life, an eval measures them.</p>
    </LiveDemo>
  );
}

/** What the user waits for. */
export function WhereTheSecondsGo() {
  const [words, setWords] = useState(400);
  const [think, setThink] = useState(600);
  const [stream, setStream] = useState(false);
  const [together, setTogether] = useState(false);
  const r = seconds({ words, think, stream, together });
  const bars = [['search and check', r.before, 'is-a'], ['start', r.start, 'is-b'], ['thinking', r.thinking, 'is-c'], ['writing', r.writing, 'is-d']];

  return (
    <LiveDemo label="Where the seconds go: waiting for an answer">
      <p><b>The customer looks at an empty box for {r.first.toFixed(1)} seconds.</b> Get the first word on the screen in less than 3.</p>
      <div className="cs-time" aria-hidden="true">{bars.map(([n, s, c]) => <i key={n} className={c} style={{ width: `${(s / 40) * 100}%` }} />)}<u style={{ left: `${Math.min(99, (r.first / 40) * 100)}%` }} /></div>
      <ul className="cs-key">{bars.map(([n, s, c]) => <li key={n}><i className={c} />{n} {s.toFixed(1)} s</li>)}</ul>
      <LiveStats items={[[`${r.first.toFixed(1)} s`, 'until the first word', r.first < 3 ? 'ok' : r.first > 8 ? 'bad' : 'warn'], [`${r.done.toFixed(1)} s`, 'until the last word']]} />
      <LiveToggle on={stream} onChange={setStream}>Show words as they come</LiveToggle>
      <LiveToggle on={together} onChange={setTogether}>Search and check at the same time</LiveToggle>
      <LiveChoice label="Thinking" options={[[50, 'Think little'], [600, 'Medium'], [2000, 'Think a lot']]} value={think} onChange={setThink} />
      <LiveSlider label="Length of the answer" value={words} show={`${words} words`} min={50} max={800} step={50} onChange={setWords} />
      <p className="live-verdict" aria-live="polite">{r.first < 3 ? <b className="live-tag is-ok">Fast enough to feel like a conversation.</b> : stream && r.thinking > 5 ? 'Streaming shows words early, but thinking comes before the first word.' : ''}</p>
      <p className="live-small">Line: the first word. Example speed: 80 tokens a second.</p>
    </LiveDemo>
  );
}

/** Which jobs may wait for half the price. */
export function WhoCanWait() {
  const [batch, setBatch] = useState([]);
  const cost = JOBS.reduce((s, [n, d]) => s + (batch.includes(n) ? d / 2 : d), 0);
  const late = JOBS.filter(([n, , ok]) => batch.includes(n) && !ok);
  const open = JOBS.filter(([n, , ok]) => !batch.includes(n) && ok);

  return (
    <LiveDemo label="Who can wait: half the price for patience">
      <p><b>A batch costs half, and the results come some time within 24 hours.</b> Which of today’s jobs do you put into it?</p>
      <ul className="cs-jobs">{JOBS.map(([n, d, ok, what]) => { const b = batch.includes(n); return <li key={n} className={b ? (ok ? 'is-ok' : 'is-bad') : ''}><button type="button" aria-pressed={b} onClick={() => setBatch(b ? batch.filter((x) => x !== n) : [...batch, n])}><span>{n}</span><b>${b ? d / 2 : d}</b></button><small>{b ? what : ''}</small></li>; })}</ul>
      <LiveStats items={[[`$${cost.toLocaleString('en')}`, 'today, instead of $1,870', !late.length && !open.length ? 'ok' : undefined]]} />
      <p className="live-verdict" aria-live="polite">{late.length ? <b className="live-tag is-bad">{late.length} {late.length === 1 ? 'job comes' : 'jobs come'} too late.</b> : open.length ? '' : <b className="live-tag is-ok">More than a third saved, and not one word of a prompt was changed.</b>}</p>
    </LiveDemo>
  );
}

/** Reuse an answer for similar questions, until it is wrong. */
export function CloseEnough() {
  const [limit, setLimit] = useState(90);
  const hits = ASKED.filter(([, s]) => s * 100 >= limit);
  const wrong = hits.filter(([, , ok]) => !ok).length;

  return (
    <LiveDemo label="Close enough: reuse a saved answer">
      <p><b>Saved: “{SAVED[0]}” “{SAVED[1]}.”</b> Similar questions get this answer for free. How similar must they be?</p>
      <ul className="cs-ask" aria-live="polite">{ASKED.map(([t, s, ok]) => { const hit = s * 100 >= limit; return <li key={t} className={hit ? (ok ? 'is-ok' : 'is-bad') : ''}><span>{t}</span><b>{hit ? (ok ? 'reused' : 'reused, wrong') : 'asks the model'}</b></li>; })}</ul>
      <LiveSlider label="Similarity of at least" value={limit} show={`${limit} %`} min={75} max={100} step={1} onChange={setLimit} />
      <p className="live-verdict" aria-live="polite">{wrong ? <b className="live-tag is-bad">{wrong} {wrong === 1 ? 'customer gets' : 'customers get'} a wrong answer, and no model was even asked.</b> : hits.length > 1 ? <b className="live-tag is-ok">Two are free, and nothing is wrong. With these seven questions.</b> : 'Safe, and it saves almost nothing.'}</p>
      <p className="live-small">Example values for the similarity. “At home” and “abroad” are opposites, and still very similar for a computer.</p>
    </LiveDemo>
  );
}
