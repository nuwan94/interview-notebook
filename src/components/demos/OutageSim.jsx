import { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from '../../lib/prefs.jsx';
import { CAPACITY, CLIENTS, DOWN_UNTIL, HORIZON, MAX_TRIES, TICK, simulateOutage } from '../../sim/outage.js';
import { LiveDemo } from './LiveDemo.jsx';

const W = 640;
const H = 210;
const COL = W / (HORIZON / TICK);
const ROW = H / (CLIENTS + 2);
const PLAY_MS = 4500;

/** Fifty clients retry against a failing service. Every mark is one simulated request. */
export function OutageSim() {
  const reduced = useReducedMotion();
  const [opts, setOpts] = useState({ backoff: false, jitter: false, fallback: false });
  const [run, setRun] = useState(0);
  const [now, setNow] = useState(HORIZON);
  const { backoff, jitter } = opts;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sim = useMemo(() => simulateOutage({ backoff, jitter }), [backoff, jitter, run]);

  useEffect(() => {
    if (reduced || run === 0) {
      setNow(HORIZON);
      return undefined;
    }
    let id = 0;
    const start = performance.now();
    const step = (t) => {
      const at = Math.min(HORIZON, ((t - start) / PLAY_MS) * HORIZON);
      setNow(at);
      if (at < HORIZON) id = requestAnimationFrame(step);
    };
    setNow(0);
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [run, reduced]);

  const flip = (key) => {
    setOpts((o) => ({ ...o, [key]: !o[key] }));
    if (key !== 'fallback') setRun((r) => r + 1);
  };
  const finished = now >= HORIZON;
  const shown = sim.calls.filter((c) => c.tick * TICK <= now);
  const answered = shown.filter((c) => c.ok).length;

  return (
    <LiveDemo label="Outage simulator: fifty clients retry against a failing model service">
      <div className="live-actions os-switches">
        {[
          ['backoff', 'Wait longer each time'],
          ['jitter', 'Add jitter'],
          ['fallback', 'Have a fallback'],
        ].map(([key, text]) => (
          <button key={key} type="button" className="chip" aria-pressed={opts[key]} onClick={() => flip(key)}>
            {text}
          </button>
        ))}
        <button type="button" className="btn" onClick={() => setRun((r) => r + 1)}>
          Run again
        </button>
      </div>

      <div className="os-plot">
        <div className="os-down" style={{ width: `${(DOWN_UNTIL / HORIZON) * 100}%` }}>
          <span>service down</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Requests over ${HORIZON} seconds. ${sim.total} requests, ${sim.answered} of ${CLIENTS} clients answered, largest burst of retries ${sim.retryPeak}.`}>
          <line x1={(DOWN_UNTIL / HORIZON) * W} x2={W} y1={H - CAPACITY * ROW} y2={H - CAPACITY * ROW} className="os-cap" />
          {shown.map((c) => (
            <rect key={`${c.tick}-${c.slot}`} x={c.tick * COL + 1.5} y={H - (c.slot + 1) * ROW + 0.6} width={COL - 3} height={ROW - 1.2} className={c.ok ? 'is-ok' : 'is-bad'} />
          ))}
          {!finished && <line x1={(now / HORIZON) * W} x2={(now / HORIZON) * W} y1="0" y2={H} className="os-now" />}
        </svg>
      </div>
      <div className="os-axis" aria-hidden="true">
        {[0, 2, 4, 6, 8].map((s) => (
          <span key={s}>{s}s</span>
        ))}
      </div>
      <div className="os-key">
        <span><i className="is-bad" />failed request</span>
        <span><i className="is-ok" />answered</span>
        <span><i className="is-cap" />most it can answer at once</span>
      </div>

      <div className="os-people" aria-hidden="true">
        {Array.from({ length: CLIENTS }, (_, i) => (
          <i key={i} className={i < answered ? 'is-ok' : finished ? (opts.fallback ? 'is-warn' : 'is-bad') : ''} />
        ))}
      </div>
      <p className="os-result" aria-live="polite">
        {finished ? (
          <>
            <strong>{sim.answered} of {CLIENTS}</strong> customers got an answer.{' '}
            {sim.gaveUp > 0 && (opts.fallback ? `${sim.gaveUp} got “a colleague will reply”.` : `${sim.gaveUp} got an error page.`)}
          </>
        ) : (
          'Running…'
        )}
      </p>
      <p className="live-small">Simulated in your browser: {CLIENTS} clients, up to {MAX_TRIES} tries each, first wait 0.5 seconds.</p>
    </LiveDemo>
  );
}
