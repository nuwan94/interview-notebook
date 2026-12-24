import { useState } from 'react';
import { CASES, REMEDIES, ROUNDS, SHOWN, learn, learned, month } from '../../sim/tuning.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats } from './LiveDemo.jsx';
import './TuningDemos.css';

/** Choose a remedy for four problems. */
export function WhichRemedy() {
  const [pick, setPick] = useState(CASES.map(() => 'tune'));
  const right = CASES.filter(([, best], i) => pick[i] === best).length;

  return (
    <LiveDemo label="Which remedy: four problems of an assistant">
      <p><b>“Let’s train our own model!” solves everything, says the plan.</b> See what happens, and choose something better where you can.</p>
      <ul className="tn-cases">{CASES.map(([what, best, does], i) => <li key={what} className={pick[i] === best ? 'is-ok' : 'is-bad'}>
        <b>{what}</b>
        <LiveChoice label={what} options={REMEDIES} value={pick[i]} onChange={(v) => setPick(pick.map((p, j) => (j === i ? v : p)))} />
        <span aria-live="polite">{does[pick[i]]}</span>
      </li>)}</ul>
      <p className="live-verdict" aria-live="polite">{right === 4 ? <b className="live-tag is-ok">Four problems, four remedies. Training was right for one of them.</b> : `${right} of 4 solved well.`}</p>
      <p className="live-small">The percentages are examples.</p>
    </LiveDemo>
  );
}

/** Too much training: the model learns the examples by heart. */
export function ByHeart() {
  const [n, setN] = useState(14);
  const [step, setStep] = useState(8);
  const r = learn(n, ROUNDS[step]);
  const best = Math.min(...ROUNDS.map((k) => learn(n, k).fresh));
  const X = (x) => 10 + x * 300, Y = (y) => 150 - Math.max(-0.05, Math.min(1.05, y)) * 140;

  return (
    <LiveDemo label="By heart: a model that trains too long">
      <p><b>This curve is a small model. It fits its {n} training points nearly perfectly, and it is bad at new cases.</b> Train it less, or show it more.</p>
      <svg className="tn-plot" viewBox="0 0 320 160" aria-hidden="true">
        <polyline className="is-true" points={r.line.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')} />
        <polyline points={r.curve.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')} />
        {r.train.map(([x, y]) => <circle key={x} cx={X(x)} cy={Y(y)} r={n > 30 ? 2.5 : 4} />)}
      </svg>
      <LiveStats items={[[r.known.toFixed(0), 'error on its training points'], [r.fresh.toFixed(0), 'error on new cases', r.fresh <= best * 1.1 ? 'ok' : r.fresh > 9 ? 'bad' : 'warn']]} />
      <LiveSlider label="Rounds of training" value={step} show={ROUNDS[step].toLocaleString('en')} min={0} max={8} step={1} onChange={setStep} />
      <LiveChoice label="Training points" options={[[14, '14 points'], [120, '120 points']]} value={n} onChange={setN} />
      <p className="live-verdict" aria-live="polite">{r.fresh <= best * 1.1 ? <b className="live-tag is-ok">It has learned the pattern and not the noise.</b> : ROUNDS[step] < 10 ? 'Not enough. It has learned almost nothing yet.' : n > 30 ? 'Still good. With many points, too much training does far less harm.' : <b className="live-tag is-bad">It learns its examples by heart. The training error looks great, and it lies.</b>}</p>
      <p className="live-small">Dashed: the truth, which the model never sees. A real model with 25 numbers, trained in your browser. A language model has billions, and the same problem.</p>
    </LiveDemo>
  );
}

/** The model copies what the examples do. */
export function YouGetWhatYouShow() {
  const [on, setOn] = useState(SHOWN.map(() => true));
  const r = learned(on);
  const good = r.promise === 0 && r.old === 0;

  return (
    <LiveDemo label="You get what you show: training examples">
      <p><b>Eight real answers from the hotline. Train on all of them, and the model promises refunds.</b> Press the examples that must go.</p>
      <div className="tn-shown">{SHOWN.map(([t], i) => <button key={t} type="button" aria-pressed={on[i]} onClick={() => setOn(on.map((v, j) => (j === i ? !v : v)))}>{t}</button>)}</div>
      <LiveStats items={[[`${r.promise} %`, 'promise money', r.promise ? 'bad' : 'ok'], [`${r.old} %`, 'use the old product name', r.old ? 'bad' : 'ok'], [`${r.honest} %`, 'admit “I cannot see that”', r.honest ? undefined : 'bad']]} />
      <p className="live-verdict" aria-live="polite">{good && !r.honest ? <b className="live-tag is-bad">Nobody shows the model that it may say “I cannot see that”. So it will invent something.</b> : good && r.n >= 4 ? <b className="live-tag is-ok">Four clean examples are better than eight mixed ones. Now find 200 more like these.</b> : good ? 'Clean, but too few.' : 'The model does not know which of your examples were mistakes.'}</p>
      <p className="live-small">Simplified: the model does everything as often as the examples do.</p>
    </LiveDemo>
  );
}

/** When does a trained model pay off? */
export function DoesItPay() {
  const [step, setStep] = useState(2);
  const [perYear, setPerYear] = useState(1);
  const n = [10000, 50000, 200000, 500000, 1000000, 2000000, 5000000][step];
  const c = month(n, perYear);
  const rows = [['Large model, long prompt', c.large, '96 %'], ['Small model, good prompt, cache', c.small, '91 %'], ['Small model, fine-tuned', c.tuned, '95 %']];
  const max = Math.max(...rows.map((r) => r[1]));
  const usd = (x) => `$${Math.round(x).toLocaleString('en')}`;

  return (
    <LiveDemo label="Does it pay: the cost of an own model">
      <p><b>A trained small model is seven times cheaper for each request. But it is not free when nobody uses it.</b></p>
      <div className="tn-bars" aria-live="polite">{rows.map(([t, v, q]) => <div key={t}><span>{t} <small>right: {q}</small></span><b>{usd(v)}</b><i className={v === Math.min(...rows.map((r) => r[1])) ? 'is-ok' : undefined} style={{ width: `${(v / max) * 100}%` }} /></div>)}</div>
      <LiveSlider label="Requests in a month" value={step} show={n.toLocaleString('en')} min={0} max={6} step={1} onChange={setStep} />
      <LiveSlider label="Trainings in a year" value={perYear} min={1} max={6} step={1} onChange={setPerYear} />
      <p className="live-verdict" aria-live="polite">{c.tuned > c.large ? <b className="live-tag is-bad">The large model is cheaper, and somebody else looks after it.</b> : c.tuned > c.small ? <b className="live-tag is-warn">Cheaper than the large model. A good prompt for the small one costs even less, if 91 % is enough.</b> : <b className="live-tag is-ok">With this many requests, it pays off.</b>}</p>
      <p className="live-small">Example prices: $25,000 for each training with data, tests and work, and $1,500 a month for hosting.</p>
    </LiveDemo>
  );
}
