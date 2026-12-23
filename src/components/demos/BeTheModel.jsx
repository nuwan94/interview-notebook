import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../../lib/prefs.jsx';
import { MAX_WORDS, START, STOP, oddsAfter, pickAt } from '../../sim/nextWord.js';
import { LiveDemo } from './LiveDemo.jsx';

const percent = (p) => `${Math.round(p * 100)}%`;

/** The reader does the model's job: pick the next word from the odds, or let chance pick. */
export function BeTheModel() {
  const reduced = useReducedMotion();
  const [words, setWords] = useState(START);
  const [roll, setRoll] = useState(null); // where the last roll landed, 0 to 1
  const [auto, setAuto] = useState(false);
  const [past, setPast] = useState([]);
  const timer = useRef(0);

  const cut = words.length >= MAX_WORDS;
  const ended = words[words.length - 1] === STOP;
  const done = ended || cut;
  const odds = done ? [] : oddsAfter(words);

  const add = (word) => {
    const next = [...words, word];
    setWords(next);
    setRoll(null);
    if (word === STOP || next.length >= MAX_WORDS) {
      setAuto(false);
      const text = next.filter((w) => w !== STOP).join(' ') + (word === STOP ? '.' : ' …');
      setPast((p) => [{ id: Date.now(), text }, ...p].slice(0, 4));
    }
  };

  // a roll shows where it landed for a moment, then the word is added
  useEffect(() => {
    if (roll === null) return undefined;
    timer.current = setTimeout(() => add(pickAt(odds, roll)), reduced ? 250 : 650);
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roll]);

  useEffect(() => {
    if (auto && roll === null && !done) setRoll(Math.random());
  }, [auto, roll, done]);

  const rewind = (count) => {
    setAuto(false);
    setRoll(null);
    setWords((w) => w.slice(0, count));
  };
  const landed = roll === null ? null : pickAt(odds, roll);

  return (
    <LiveDemo label="Be the model: build an answer one word at a time">
      <p className="btm-text" aria-live="polite">
        {words.map((w, i) =>
          i < START.length ? (
            <span key={i}>{w} </span>
          ) : w === STOP ? (
            <span key={i} className="btm-end">end</span>
          ) : (
            <button key={i} type="button" className="btm-word" onClick={() => rewind(i)} aria-label={`${w}: go back and choose again`} title="Go back to here">
              {w}
            </button>
          ),
        )}
        {!done && <span className="btm-gap" aria-hidden="true" />}
      </p>

      <div className="btm-stage">
        {done ? (
          <p className="btm-done">
            {ended ? 'It chose to stop.' : `Cut off at ${MAX_WORDS} words. It would have gone on.`} Click any word above to change it.
          </p>
        ) : (
          <>
            <div className="btm-strip" aria-hidden="true">
              {odds.map((o) => (
                <span key={o.word} style={{ width: `${o.p * 100}%` }} />
              ))}
              {roll !== null && <i className={reduced ? '' : 'is-moving'} style={{ '--at': `${roll * 100}%` }} />}
            </div>
            {odds.map((o) => (
              <button key={o.word} type="button" className={`btm-row ${landed === o.word ? 'is-hit' : ''}`} disabled={roll !== null} onClick={() => add(o.word)}>
                <span className="btm-name">{o.word === STOP ? 'end here' : o.word}</span>
                <span className="btm-track">
                  <span style={{ width: `${o.p * 100}%` }} />
                </span>
                <span className="btm-pc">{percent(o.p)}</span>
              </button>
            ))}
          </>
        )}
      </div>

      <div className="live-actions">
        {done ? (
          <button type="button" className="btn primary" onClick={() => { rewind(START.length); setAuto(true); }}>
            Write it again
          </button>
        ) : auto ? (
          <button type="button" className="btn primary" onClick={() => { setAuto(false); setRoll(null); }}>
            Stop
          </button>
        ) : (
          <>
            <button type="button" className="btn primary" disabled={roll !== null} onClick={() => setRoll(Math.random())}>
              Let chance pick
            </button>
            <button type="button" className="btn" onClick={() => setAuto(true)}>
              Write the rest
            </button>
          </>
        )}
      </div>

      {past.length > 0 && (
        <div className="btm-past">
          <b>Same start, your answers so far</b>
          <ul>
            {past.map((x) => (
              <li key={x.id}>{x.text}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="live-small">A toy with a few made-up scores that looks only at the last word. A real model weighs all the text and many thousands of tokens.</p>
    </LiveDemo>
  );
}
