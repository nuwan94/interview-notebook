import { useState } from 'react';
import { SIGNALS, SPANS, TROUBLE, mask, slice } from '../../sim/llmOps.js';
import { LiveChoice, LiveDemo, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './LlmOpsDemos.css';

/** Five problems, and only some of them can be seen. */
export function AllGreen() {
  const [on, setOn] = useState(['http']);
  const seen = TROUBLE.filter(([, s]) => on.includes(s)).length;

  return (
    <LiveDemo label="All green: what your monitoring sees">
      <p><b>The dashboard is green: no errors, normal speed on average. Yet five things went wrong this week.</b> Record more.</p>
      <div className="lo-row">{SIGNALS.map(([id, t]) => <LiveToggle key={id} on={on.includes(id)} onChange={(v) => setOn(v ? [...on, id] : on.filter((x) => x !== id))}>{t}</LiveToggle>)}</div>
      <ul className="lo-list" aria-live="polite">{TROUBLE.map(([what, s, how]) => <li key={what} className={on.includes(s) ? 'is-ok' : ''}><b>{on.includes(s) ? what : '?'}</b><span>{on.includes(s) ? how : 'You learn it from an angry customer.'}</span></li>)}</ul>
      <p className="live-verdict" aria-live="polite">{seen === 5 ? <b className="live-tag is-ok">All five are visible. Only the first one was an ordinary technical problem.</b> : `${seen} of 5 can be seen.`}</p>
    </LiveDemo>
  );
}

/** Find the first cause of a wrong answer in a trace. */
export function FindTheCause() {
  const [open, setOpen] = useState('run');
  const [said, setSaid] = useState(null);
  const span = SPANS.find(([id]) => id === open);
  const say = { tool: ['ok', 'Yes. The tool failed quietly, and all that follows is a reaction to it. A clear error with isError, and a rule “say so if you cannot see the card”, repair it.'], c3: ['warn', 'The bad sentence is written here, but the model had no better facts. Go back in time.'], find: ['warn', 'The search did its job. But why did the model have to search at all?'] }[said] ?? ['warn', 'This part did what it should. Look at the others.'];

  return (
    <LiveDemo label="Find the cause: the trace of a wrong answer">
      <p><b>A customer was told a limit of 1,000 euros. It is 2,500.</b> Press the bars, read them, and find where it began.</p>
      <div className="lo-trace">{SPANS.map(([id, name, a, len, depth]) => <button key={id} type="button" aria-pressed={open === id} onClick={() => { setOpen(id); setSaid(null); }}><span style={{ paddingLeft: `${depth * 0.8}rem` }}>{name}</span><small>{len.toFixed(1)} s</small><i style={{ marginLeft: `${(a / 7.4) * 100}%`, width: `${(len / 7.4) * 100}%` }} /></button>)}</div>
      <p className="lo-note" aria-live="polite">{span[5]}</p>
      <div className="live-actions"><button type="button" className="btn primary" disabled={open === 'run'} onClick={() => setSaid(open)}>It began here</button></div>
      <p className="live-verdict" aria-live="polite">{said && <b className={`live-tag is-${say[0]}`}>{say[1]}</b>}</p>
    </LiveDemo>
  );
}

const DIMS = [['region', 'Region'], ['model', 'Model'], ['feature', 'Feature'], ['version', 'Prompt version'], ['day', 'Day']];
/** Slice the cost until one group stands out. */
export function SliceTheBill() {
  const [by, setBy] = useState('region');
  const [only, setOnly] = useState({});
  const rows = slice(by, only);
  const max = Math.max(...rows.map((r) => r.each), 3);
  const picked = Object.entries(only);
  const found = only.feature === 'letter' && (only.version === 'v15' || (by === 'version' && rows.length > 1));

  return (
    <LiveDemo label="Slice the bill: find the expensive answers">
      <p><b>This week costs far more than last week, with the same number of answers.</b> Choose a view, press a bar to look inside, and find the reason.</p>
      <LiveChoice label="View" options={DIMS} value={by} onChange={setBy} />
      <div className="lo-bill" aria-live="polite">{rows.map((r) => <button key={r.name} type="button" onClick={() => setOnly({ ...only, [by]: r.name })}><span>{r.name} <small>{r.n} answers</small></span><b>{r.each.toFixed(1)} ct each</b><i style={{ width: `${(r.each / max) * 100}%` }} className={r.each > 4 ? 'is-bad' : undefined} /></button>)}</div>
      <div className="live-actions"><button type="button" className="btn" disabled={!picked.length} onClick={() => setOnly({})}>{picked.length ? `Remove filter: ${picked.map(([, v]) => v).join(', ')}` : 'No filter'}</button></div>
      <p className="live-verdict" aria-live="polite">{found ? <b className="live-tag is-ok">Letters with prompt version 15. Each one costs about 12 times as much as before.</b> : by === 'region' ? 'The regions look the same. That is an answer too.' : ''}</p>
      <p className="live-small">600 generated answers. The view only works because each call was saved with these labels.</p>
    </LiveDemo>
  );
}

/** What stays in a log after simple masking. */
export function HideTheNames() {
  const [text, setText] = useState('I am Ada Moreno, ada@example.com. I sent 90 euros from DE89 3704 0044 0532 0130 00 to my doctor for the cancer test.');
  const [on, setOn] = useState([]);
  const out = mask(text, on);

  return (
    <LiveDemo label="Hide the names: what goes into the log">
      <p><b>You want to save real questions for debugging. This is one.</b> Mask it, or type your own.</p>
      <textarea className="lo-text" aria-label="Message" rows={4} value={text} onChange={(e) => setText(e.target.value.slice(0, 300))} />
      <div className="lo-row">{[['mail', 'Mask emails'], ['iban', 'Mask IBANs'], ['card', 'Mask card numbers']].map(([id, t]) => <LiveToggle key={id} on={on.includes(id)} onChange={(v) => setOn(v ? [...on, id] : on.filter((x) => x !== id))}>{t}</LiveToggle>)}</div>
      <p className="lo-note" aria-live="polite"><small>In the log</small>{out}</p>
      <p className="live-verdict">{on.length === 3 ? <b className="live-tag is-warn">Patterns find numbers. They do not find a name, a doctor or an illness. So the log needs access rights and a deletion date as well.</b> : ''}</p>
      <p className="live-small">The masking runs here in your browser. Nothing is sent.</p>
    </LiveDemo>
  );
}
