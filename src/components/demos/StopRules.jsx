import { useState } from 'react';
import { MAX_TURNS, TASKS, runTask } from '../../sim/agentLoop.js';
import { LiveDemo, LiveSlider } from './LiveDemo.jsx';
import './AgentDemos.css';

const WHY = { done: ['ok', 'solved'], repeat: ['warn', 'stopped: repeating'], limit: ['bad', 'cut off'] };

/** Two tasks can be solved and two cannot. Find limits that finish the first two and waste little on the others. */
export function StopRules() {
  const [limit, setLimit] = useState(MAX_TURNS);
  const [stopRepeats, setStopRepeats] = useState(false);
  const runs = TASKS.map((t) => runTask(t, limit, stopRepeats));
  const solved = runs.filter((r) => r.why === 'done').length;
  const wasted = runs.filter((r) => r.why !== 'done').reduce((sum, r) => sum + r.tokens, 0);

  return (
    <LiveDemo label="Stop rules: solve the good tasks and waste little on the hopeless ones">
      <p>Two of these tasks can be solved. Solve both and waste as little as you can.</p>
      <p className="st-sum" aria-live="polite">
        <span><strong>{solved} of 2</strong> solved</span>
        <span><strong>{wasted.toLocaleString('en-GB')}</strong> tokens wasted</span>
      </p>
      <ul className="st-list">
        {TASKS.map((t, i) => {
          const [tone, text] = WHY[runs[i].why];
          return (
            <li key={t.name}>
              <span>{t.name}</span>
              <b className={`live-tag is-${tone}`}>{text}, turn {runs[i].turns}</b>
              <div aria-hidden="true">
                {Array.from({ length: MAX_TURNS }, (_, n) => <i key={n} className={n < runs[i].turns ? `is-${tone}` : ''} />)}
              </div>
            </li>
          );
        })}
      </ul>
      <LiveSlider label="Turn limit" value={limit} min={1} max={MAX_TURNS} step={1} onChange={setLimit} />
      <div className="live-actions">
        <button type="button" className="chip" aria-pressed={stopRepeats} onClick={() => setStopRepeats(!stopRepeats)}>Stop after the same call 3 times</button>
      </div>
      <p className="live-small">Example sizes: 2,000 tokens in the first request, and 500 more in each later one, because the history is sent again.</p>
    </LiveDemo>
  );
}
