import { useState } from 'react';
import { CHECKS, GROUPS, REPLIES, change, compare, judge, total } from '../../sim/evals.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './EvalDemos.css';

/** Forty tests of two prompts: how much of the gap is luck? */
export function IsItBetter() {
  const [step, setStep] = useState(0);
  const [better, setBetter] = useState(false);
  const n = [10, 20, 50, 100, 200, 500, 1000, 2000][step];
  const gaps = compare(n, better);
  const fooled = gaps.filter((g) => (better ? g <= 0 : Math.abs(g) >= 5)).length;
  const at = (g) => `${Math.min(98, Math.max(2, 50 + g))}%`;

  return (
    <LiveDemo label="Is it better: forty tests of two prompts">
      <p><b>The new prompt got {n === 10 ? '9 of 10, the old one 7. Ship it?' : 'a better score. Ship it?'}</b> Each dot below is one such test. {better ? 'Here the new prompt really is 5 points better.' : 'In truth, both prompts are equally good.'}</p>
      <div className="ev-field" aria-hidden="true"><u />{gaps.map((g, i) => <i key={i} className={g > 0 ? 'is-new' : g < 0 ? 'is-old' : ''} style={{ left: at(g), top: `${8 + ((i * 7) % 20) * 4.3}%` }} />)}</div>
      <p className="ev-axis" aria-hidden="true"><span>old looks better</span><span>new looks better</span></p>
      <LiveStats items={[[`${fooled} of 40`, better ? 'tests do not see the improvement' : 'tests show a gap of 5 points or more', fooled > 10 ? 'bad' : fooled > 2 ? 'warn' : 'ok']]} />
      <LiveSlider label="Examples in each test" value={step} show={String(n)} min={0} max={7} step={1} onChange={setStep} />
      <LiveToggle on={better} onChange={setBetter}>The new prompt is really better</LiveToggle>
      <p className="live-verdict" aria-live="polite">{fooled > 10 ? <b className="live-tag is-bad">With so few examples you measure luck.</b> : fooled > 2 ? <b className="live-tag is-warn">Better, but a small gap can still be luck.</b> : <b className="live-tag is-ok">Now a gap means something.</b>}</p>
      <p className="live-small">Simulated: the old prompt is right 80 times out of 100.</p>
    </LiveDemo>
  );
}

/** Choose how answers are checked, and find the checker's own mistakes. */
export function WriteTheCheck() {
  const [how, setHow] = useState('same');
  const rows = REPLIES.map(([t, good]) => ({ t, good, pass: CHECKS[how](t) }));
  const wrong = rows.filter((r) => r.good !== r.pass).length;

  return (
    <LiveDemo label="Write the check: who grades the answers?">
      <p><b>“What does a new card cost?” The right answer is 12 euros.</b> Three of these answers are good. Which check sees that?</p>
      <ul className="ev-rows" aria-live="polite">{rows.map((r) => <li key={r.t} className={r.good === r.pass ? '' : 'is-bad'}><span>{r.t}</span><b>{r.pass ? 'pass' : 'fail'}{r.good === r.pass ? '' : r.good ? ', but it is good' : ', but it is wrong'}</b></li>)}</ul>
      <LiveChoice label="Check" options={[['same', 'Same text'], ['has', 'Contains 12'], ['only', 'No other number than 12'], ['loose', 'Model: “Is it good?”'], ['rubric', 'Model with clear rules']]} value={how} onChange={setHow} />
      <p className="live-verdict" aria-live="polite">{wrong ? <b className="live-tag is-bad">The check itself is wrong {wrong} {wrong === 1 ? 'time' : 'times'}.</b> : <b className="live-tag is-ok">Rules: “Exactly one price, 12 euros, and no claim that is not in the price list.”</b>}</p>
      <p className="live-small">The first three checks really run here. The two models are examples of what a judge may answer.</p>
    </LiveDemo>
  );
}

/** A judge that always says "good" agrees with people 90 percent of the time. */
export function TrustTheJudge() {
  const [strict, setStrict] = useState(0);
  const r = judge(strict);

  return (
    <LiveDemo label="Trust the judge: compare a model with people">
      <p><b>This judge agrees with our experts on 90 of 100 answers. It says “good” to everything.</b> Make it stricter.</p>
      <div className="ev-grid" aria-hidden="true">{Array.from({ length: 100 }, (_, i) => <i key={i} className={i < 10 ? (i < r.found ? 'is-found' : 'is-missed') : i - 10 < r.rejected ? 'is-alarm' : ''} />)}</div>
      <LiveStats items={[[`${r.found} of 10`, 'bad answers found', r.found < 5 ? 'bad' : r.found > 6 ? 'ok' : 'warn'], [r.rejected, 'good answers rejected', r.rejected > 14 ? 'bad' : undefined], [`${Math.round(r.agree * 100)} %`, 'agreement'], [r.kappa.toFixed(2), 'kappa', r.kappa > 0.6 ? 'ok' : r.kappa < 0.3 ? 'bad' : 'warn']]} />
      <LiveSlider label="How strict" value={strict} min={0} max={10} step={1} onChange={setStrict} />
      <p className="live-verdict" aria-live="polite">{r.found === 0 ? <b className="live-tag is-bad">90 % agreement, and it is useless.</b> : r.kappa > 0.6 ? <b className="live-tag is-ok">It finds most bad answers and rarely complains without a reason.</b> : r.rejected > 14 ? 'It finds the bad ones, but nobody will read so many false alarms.' : 'It is still too kind.'}</p>
      <p className="live-small">Red: missed. Green: found. Orange: a good answer rejected. Kappa removes the agreement that luck alone would give: 0 is luck, 1 is perfect. Example numbers.</p>
    </LiveDemo>
  );
}

/** The total goes up while two groups fall. */
export function BehindTheAverage() {
  const [split, setSplit] = useState(false);
  const [limit, setLimit] = useState(30);
  const bad = GROUPS.filter((g) => -change(g) > limit);
  const pct = (i) => `${((total(i) / total(1)) * 100).toFixed(1)} %`;

  return (
    <LiveDemo label="Behind the average: a release and its groups">
      <p><b>The new version is better: {pct(3)} instead of {pct(2)}. The release is open.</b> Look closer before you agree.</p>
      <LiveToggle on={split} onChange={setSplit}>Show the groups</LiveToggle>
      <div className="ev-bars">{(split ? GROUPS : [['All 1,000 examples', total(1), total(2), total(3)]]).map((g) => { const d = change(g); return <div key={g[0]}><span>{g[0]}</span><b className={d < -5 ? 'is-bad' : 'is-ok'}>{d > 0 ? '+' : '−'}{Math.abs(d).toFixed(0)}</b><i style={{ width: `${(g[2] / g[1]) * 100}%` }} /><i className={d < -5 ? 'is-bad' : 'is-ok'} style={{ width: `${(g[3] / g[1]) * 100}%` }} /></div>; })}</div>
      <LiveSlider label="A group may fall by" value={limit} show={`${limit} points`} min={0} max={30} step={1} onChange={setLimit} />
      <p className="live-verdict" aria-live="polite">{bad.length ? <b className="live-tag is-ok">Release stopped by: {bad.map((g) => g[0].toLowerCase()).join(', ')}.</b> : <b className="live-tag is-bad">Released.{split ? ' Customers with a complaint now get much worse answers.' : ''}</b>}</p>
      <p className="live-small">Upper bar: old version. Lower bar: new version. Example numbers.</p>
    </LiveDemo>
  );
}
