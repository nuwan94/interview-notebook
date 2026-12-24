import { useState } from 'react';
import { PARTS, broken, render, rollout, spread } from '../../sim/release.js';
import { LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './ReleaseDemos.css';

const all = (v) => Object.fromEntries(PARTS.map(([id]) => [id, v]));
/** Rolling back only the prompt breaks more than it repairs. */
export function RollItBack() {
  const [p, setP] = useState(all(true));
  const bad = broken(p);

  return (
    <LiveDemo label="Roll it back: a release and its parts">
      <p><b>Yesterday’s release answers complaints rudely. The prompt is to blame, so roll back the prompt.</b> Then see what happens.</p>
      <div className="rl-parts">{PARTS.map(([id, name, old, now]) => <button key={id} type="button" aria-pressed={p[id]} onClick={() => setP({ ...p, [id]: !p[id] })}><span><b>{name}</b><small>{p[id] ? now : old}</small></span><em>{p[id] ? 'new' : 'old'}</em></button>)}</div>
      <div className="live-actions"><button type="button" className="btn" onClick={() => setP(all(false))}>Roll back the whole release</button></div>
      <ul className="rl-bad" aria-live="polite">{bad.map((b) => <li key={b}>{b}</li>)}</ul>
      <p className="live-verdict" aria-live="polite">{bad.length ? '' : p.model ? <b className="live-tag is-ok">It works, and you keep model B. You had to know three connections to find this mix. At night, take the whole release back.</b> : <b className="live-tag is-ok">Everything fits again, because these parts were tested together.</b>}</p>
    </LiveDemo>
  );
}

/** Give a new version to a share of the customers, once or for each message. */
export function WhoGetsIt() {
  const [percent, setPercent] = useState(30);
  const [sticky, setSticky] = useState(false);
  const rows = rollout(percent, sticky);
  const mixed = rows.filter((r) => r.some(Boolean) && !r.every(Boolean)).length;
  const share = rows.flat().filter(Boolean).length / 192;

  return (
    <LiveDemo label="Who gets it: a new version for some customers">
      <p><b>Each small block is one customer with four messages. The style of the bot changes in the middle of their chat.</b></p>
      <div className="rl-people" aria-hidden="true">{rows.map((r, i) => <span key={i} className={r.some(Boolean) && !r.every(Boolean) ? 'is-mixed' : undefined}>{r.map((n, m) => <i key={m} className={n ? 'is-new' : undefined} />)}</span>)}</div>
      <LiveStats items={[[mixed, 'of 48 customers get both versions', mixed ? 'bad' : 'ok'], [`${Math.round(share * 100)} %`, 'of the messages are new']]} />
      <LiveSlider label="New version for" value={percent} show={`${percent} %`} min={0} max={100} step={5} onChange={setPercent} />
      <LiveToggle on={sticky} onChange={setSticky}>Decide by customer, not by message</LiveToggle>
      <p className="live-verdict" aria-live="polite">{sticky ? <b className="live-tag is-ok">Move the slider up: customers who have the new version keep it.</b> : ''}</p>
      <p className="live-small">The decision is a real hash of the customer number. With few customers, the share is only roughly right.</p>
    </LiveDemo>
  );
}

/** A small share limits the damage, if somebody reacts. */
export function HowFarItSpreads() {
  const [step, setStep] = useState(5);
  const [auto, setAuto] = useState(false);
  const share = [0.01, 0.05, 0.1, 0.25, 0.5, 1][step];
  const r = spread(share, auto);
  const time = (h) => (h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : `${h.toFixed(1)} h`);

  return (
    <LiveDemo label="How far it spreads: a bad release">
      <p><b>The new version gives 8 bad answers in 100 instead of 2. Nobody knows this yet.</b> How many customers will feel it?</p>
      <div className="rl-crowd" aria-hidden="true">{Array.from({ length: 200 }, (_, i) => <i key={i} className={i < r.harmed / 2 ? 'is-hit' : undefined} />)}</div>
      <LiveStats items={[[r.harmed, 'extra bad answers', r.harmed > 100 ? 'bad' : r.harmed > 25 ? 'warn' : 'ok'], [time(r.see), 'until the numbers show it'], [time(r.act), 'until it is stopped']]} />
      <LiveSlider label="Share with the new version" value={step} show={`${share * 100} %`} min={0} max={5} step={1} onChange={setStep} />
      <LiveToggle on={auto} onChange={setAuto}>Stop automatically</LiveToggle>
      <p className="live-verdict" aria-live="polite">{r.harmed <= 25 && r.see < 3 ? <b className="live-tag is-ok">Little damage, and an answer on the same day.</b> : r.see > 3 ? <b className="live-tag is-warn">Little damage. But with so few answers, you wait for most of a day.</b> : auto ? '' : 'Most of the damage happens while people read a dashboard and discuss.'}</p>
      <p className="live-small">Example: 3,000 answers in an hour, 200 of them needed to see the difference, 2 hours for people to react. Each square: 2 answers.</p>
    </LiveDemo>
  );
}

const TEMPLATE = 'You help {{name}}, a {{plan}} customer.\nFees for this plan: {{fees}}\nQuestion: {{question}}';
/** A template with a hole still produces a prompt. */
export function FillInTheBlanks() {
  const [v, setV] = useState({ name: 'Ada', plan: 'Premium', fees: '', question: 'What does a transfer to Norway cost?' });
  const [strict, setStrict] = useState(false);
  const r = render(TEMPLATE, v, strict);

  return (
    <LiveDemo label="Fill in the blanks: a prompt template">
      <p><b>The service that knows the fees was down for a second. The prompt was sent anyway.</b></p>
      <div className="rl-form">{[['name', 'Name'], ['plan', 'Plan'], ['fees', 'Fees'], ['question', 'Question']].map(([k, l]) => <label key={k}><span>{l}</span><input type="text" value={v[k]} maxLength={80} placeholder="(empty)" onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>)}</div>
      <pre className={`rl-prompt ${r.error ? 'is-stop' : r.missing.length ? 'is-bad' : ''}`} aria-live="polite">{r.error ?? r.text}</pre>
      <LiveToggle on={strict} onChange={setStrict}>Refuse to send a prompt with a hole</LiveToggle>
      <p className="live-verdict" aria-live="polite">{r.error ? <b className="live-tag is-ok">An error that you see is better than a fee that the model invents.</b> : r.missing.length ? <b className="live-tag is-bad">The model does not complain about “null”. It writes a likely fee.</b> : 'Complete. This is what the model gets.'}</p>
      <p className="live-small">The template is really filled here.</p>
    </LiveDemo>
  );
}
