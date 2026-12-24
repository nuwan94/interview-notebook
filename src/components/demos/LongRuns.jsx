import { useState } from 'react';
import { stepChance, survivors } from '../../sim/agentLoop.js';
import { LiveDemo, LiveSlider } from './LiveDemo.jsx';
import './AgentDemos.css';

const RUNS = 50;

/** Fifty runs as fifty lines. Each stops at its first mistake. */
export function LongRuns() {
  const [percent, setPercent] = useState(95);
  const [steps, setSteps] = useState(20);
  const [checked, setChecked] = useState(false);
  const p = stepChance(percent / 100, checked);
  const runs = survivors(p, steps, RUNS);

  return (
    <LiveDemo label="Long runs: how small mistakes add up">
      <p className="lr-sum" aria-live="polite"><strong>{Math.round(p ** steps * 100)}%</strong> of runs finish without a mistake</p>
      <div className="lr-plot" role="img" aria-label={`${runs.filter((r) => r === steps).length} of ${RUNS} runs reach step ${steps}`}>
        {runs.map((done, i) => (
          <i key={i} className={done === steps ? 'is-ok' : 'is-bad'} style={{ width: `${Math.max(1, (done / steps) * 100)}%` }} />
        ))}
      </div>
      <div className="lr-axis"><span>start</span><span>step {steps}</span></div>
      <LiveSlider label="Each step works" value={percent} show={`${percent}%`} min={80} max={99} step={1} onChange={setPercent} />
      <LiveSlider label="Steps" value={steps} min={1} max={50} step={1} onChange={setSteps} />
      <div className="live-actions">
        <button type="button" className="chip" aria-pressed={checked} onClick={() => setChecked(!checked)}>Check each step, retry once</button>
      </div>
      <p className="live-small">Each line is one run and ends at its first mistake. This assumes that steps fail independently and that the check catches every mistake. Real checks miss some.</p>
    </LiveDemo>
  );
}
