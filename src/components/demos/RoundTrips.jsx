import { useState } from 'react';
import { LOOKUPS, plan } from '../../sim/roundTrips.js';
import { LiveDemo, LiveSlider } from './LiveDemo.jsx';
import './ToolDemos.css';

const MODES = [
  ['single', 'one call per reply'],
  ['queue', 'three calls, run in order'],
  ['together', 'three calls, run together'],
];

/** The same three lookups, drawn to scale against the slowest way of doing them. */
export function RoundTrips() {
  const [mode, setMode] = useState('single');
  const [modelTime, setModelTime] = useState(2);
  const [toolTime, setToolTime] = useState(1);
  const now = plan(mode, modelTime, toolTime);
  const width = plan('single', modelTime, toolTime).total;

  return (
    <LiveDemo label="Round trips: run three lookups in different ways">
      <div className="live-actions rt-top" role="group" aria-label="How the lookups run">
        {MODES.map(([id, label]) => (
          <button key={id} type="button" className="chip" aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
        ))}
      </div>
      <p className="rt-sum" aria-live="polite">
        <strong>{now.total.toFixed(1)} s</strong> {now.modelCalls} model calls, {now.tokens.toLocaleString('en-GB')} input tokens
      </p>
      <div className="rt-plot">
        {['model', ...LOOKUPS].map((name, row) => (
          <div key={name} className="rt-row">
            <span>{name}</span>
            <div>
              {now.bars.filter((b) => b.row === row).map((b, i) => (
                <i key={i} className={`rt-${b.kind}`} style={{ left: `${(b.from / width) * 100}%`, width: `${((b.to - b.from) / width) * 100}%` }} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <LiveSlider label="Model reply" value={modelTime} show={`${modelTime.toFixed(1)} s`} min={0.5} max={5} step={0.5} onChange={setModelTime} />
      <LiveSlider label="Each lookup" value={toolTime} show={`${toolTime.toFixed(1)} s`} min={0.1} max={5} step={0.1} onChange={setToolTime} />
      <p className="live-small">Example sizes: 2,000 tokens in the first request, and 300 more for each call with its result.</p>
    </LiveDemo>
  );
}
