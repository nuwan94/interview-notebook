import { useEffect, useState } from 'react';
import { COLS, GOAL, ROWS, START, newTrip, stepTrip, tripOver } from '../../sim/agentLoop.js';
import { LiveDemo } from './LiveDemo.jsx';
import './AgentDemos.css';

const SAYS = {
  driving: ['', 'on the way'],
  arrived: ['ok', 'arrived'],
  stuck: ['bad', 'stuck at a closed road'],
  'gave-up': ['warn', 'stopped: no way through'],
};

/** Two vans, one town. One follows a plan made at the start, the other looks after every move. */
export function ClosedRoads() {
  const [closed, setClosed] = useState(() => new Set([10, 17, 24]));
  const [trip, setTrip] = useState(newTrip);
  const [going, setGoing] = useState(false);
  const over = tripOver(trip);
  const running = going && !over;

  useEffect(() => {
    if (!running) return undefined;
    const id = setTimeout(() => setTrip((t) => stepTrip(t, closed)), 450);
    return () => clearTimeout(id);
  }, [running, trip, closed]);

  const toggle = (cell) => {
    if (running && closed.has(cell)) return; // roads only close while the vans drive
    const next = new Set(closed);
    if (!next.delete(cell)) next.add(cell);
    setClosed(next);
    if (!running) {
      setTrip(newTrip());
      setGoing(false);
    }
  };
  const go = () => {
    setTrip(newTrip());
    setGoing(true);
  };
  const taken = (cell) => cell === START || cell === GOAL || (running && (trip.script.at === cell || trip.agent.at === cell));

  return (
    <LiveDemo label="Script or agent: close roads and see which van arrives">
      <p><b>Tap squares to close or open roads, then drive.</b> You can close more while the vans move.</p>
      <div className="cr-town" style={{ '--cols': COLS, '--rows': ROWS }}>
        {Array.from({ length: COLS * ROWS }, (_, cell) => (
          <button
            key={cell}
            type="button"
            aria-label={`Row ${Math.floor(cell / COLS) + 1}, column ${(cell % COLS) + 1}${closed.has(cell) ? ', closed' : ''}`}
            aria-pressed={closed.has(cell)}
            className={cell === GOAL ? 'is-goal' : trip.agent.known.has(cell) ? 'is-known' : ''}
            disabled={taken(cell)}
            onClick={() => toggle(cell)}
          >
            {cell === GOAL && 'Goal'}
          </button>
        ))}
        {['script', 'agent'].map((who) => (
          <i key={who} aria-hidden="true" className={`cr-van is-${who}`} style={{ '--x': trip[who].at % COLS, '--y': Math.floor(trip[who].at / COLS) }}>
            {who[0].toUpperCase()}
          </i>
        ))}
      </div>
      <dl className="cr-score" aria-live="polite">
        {[['script', 'Script: one plan'], ['agent', 'Agent: looks after each move']].map(([who, label]) => {
          const [tone, text] = SAYS[trip[who].state];
          return (
            <div key={who}>
              <dt><i aria-hidden="true" className={`is-${who}`} />{label}</dt>
              <dd>
                {going ? <b className={tone ? `live-tag is-${tone}` : 'live-tag'}>{text}</b> : <b className="live-tag">waiting</b>}{' '}
                {going && `${trip[who].calls} model ${trip[who].calls === 1 ? 'call' : 'calls'}`}
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={running} onClick={go}>{over ? 'Drive again' : 'Drive'}</button>
        <button type="button" className="btn" disabled={running} onClick={() => { setClosed(new Set()); setTrip(newTrip()); setGoing(false); }}>Open all roads</button>
      </div>
      <p className="live-small">A route finder stands in for the model. The agent learns about a closed road only when it reaches it. Those squares get an outline.</p>
    </LiveDemo>
  );
}
