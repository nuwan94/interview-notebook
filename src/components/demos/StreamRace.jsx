import { useEffect, useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';

const WORDS = 'Your card was declined because the shop asked for a payment above your daily limit. You can raise the limit in the app under Cards, or pay in two parts. The change takes effect at once.'.split(' ');
const FIRST = 0.7; // seconds before the first word
const LAST = 6; // seconds until the answer is complete
const wordsAt = (t) => (t < FIRST ? 0 : Math.min(WORDS.length, 1 + Math.floor(((t - FIRST) / (LAST - FIRST)) * (WORDS.length - 1) + 1e-6)));

/** The same answer sent two ways. The reader can cut the connection part of the way through. */
export function StreamRace() {
  const [time, setTime] = useState(0);
  const [state, setState] = useState('ready'); // ready, running, cut, done
  const [from, setFrom] = useState(0);

  useEffect(() => {
    if (state !== 'running') return undefined;
    const id = setInterval(() => {
      const t = Math.min(LAST, (performance.now() - from) / 1000);
      setTime(t);
      if (t >= LAST) setState('done');
    }, 60);
    return () => clearInterval(id);
  }, [state, from]);

  const start = () => {
    setFrom(performance.now());
    setTime(0);
    setState('running');
  };
  const count = wordsAt(time);
  const running = state === 'running';

  return (
    <LiveDemo label="Streaming race: the same answer sent in pieces and all at once">
      <p className="sr-clock">{time.toFixed(1)}s</p>
      <div className="sr">
        <div>
          <b>Streamed</b>
          <p>{WORDS.slice(0, count).join(' ')}{running && <i className="sr-caret" />}</p>
          <span>
            {state === 'cut' && <em className="live-tag is-warn">{count > 0 ? 'Half an answer, and the status was 200' : 'Nothing arrived'}</em>}
            {state !== 'cut' && count > 0 && `First word after ${FIRST}s`}
          </span>
        </div>
        <div>
          <b>All at once</b>
          <p>{state === 'done' ? WORDS.join(' ') : running && <span className="sr-wait">waiting…</span>}</p>
          <span>
            {state === 'cut' && <em className="live-tag is-bad">Nothing to show</em>}
            {state === 'done' && `First word after ${LAST.toFixed(1)}s`}
          </span>
        </div>
      </div>
      <div className="live-actions">
        {running ? (
          <button type="button" className="btn primary" onClick={() => setState('cut')}>Cut the connection</button>
        ) : (
          <button type="button" className="btn primary" onClick={start}>{state === 'ready' ? 'Ask both' : 'Ask again'}</button>
        )}
      </div>
      <p className="live-small">Both finish at the same time. Example timings.</p>
    </LiveDemo>
  );
}
