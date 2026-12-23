import { useState } from 'react';
import { pickAt } from '../../sim/nextWord.js';
import { LiveDemo, LiveSlider } from './LiveDemo.jsx';

const SCORES = { blocked: 3, frozen: 2, sent: 1 }; // the same scores as the Java sample in the lesson
const RUNS = 20;

function oddsAt(temperature) {
  const weights = Object.entries(SCORES).map(([word, s]) => [word, Math.exp(s / temperature)]);
  const total = weights.reduce((sum, [, w]) => sum + w, 0);
  return weights.map(([word, w]) => ({ word, p: w / total }));
}

/** A slider bends the odds, and twenty real rolls pile up against them. */
export function TemperatureLab() {
  const [temperature, setTemperature] = useState(0.2);
  const [picks, setPicks] = useState([]);
  const odds = oddsAt(temperature);

  return (
    <LiveDemo label="Temperature: bend the odds, then pick twenty times">
      <LiveSlider label="Temperature" min={0.1} max={2} step={0.1} value={temperature} show={temperature.toFixed(1)} onChange={(t) => { setTemperature(t); setPicks([]); }} />
      <p className="tl-lead">Your card has been …</p>
      <div className="tl-cols">
        {odds.map((o) => {
          const hits = picks.map((w, i) => [w, i]).filter(([w]) => w === o.word);
          return (
            <div key={o.word}>
              <div className="tl-col">
                <span className="tl-bar" style={{ height: `${o.p * 100}%` }} />
                <div className="tl-pile" aria-hidden="true">
                  {hits.map(([, i]) => (
                    <i key={i} style={{ animationDelay: `${i * 45}ms` }} />
                  ))}
                </div>
              </div>
              <b>{o.word}</b>
              <span>{Math.round(o.p * 100)}%{picks.length > 0 && `, picked ${hits.length}`}</span>
            </div>
          );
        })}
      </div>
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setPicks(Array.from({ length: RUNS }, () => pickAt(odds, Math.random())))}>
          Pick {RUNS} times
        </button>
      </div>
      <p className="live-small">Columns are the odds. Dots are what chance really picked.</p>
    </LiveDemo>
  );
}
