import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';

const CHECKS = ['Finished', 'Shape', 'Values', 'Your data', 'Allowed'];

// fail is the index of the check that catches the answer, or null when it is good
const CASES = [
  { ask: 'I was charged £40 twice', said: '{"payment":"P-118","amount":40}', stop: 'end_turn', known: 'P-118 is £40', fail: null, why: 'Every check passes, so the refund can go ahead.' },
  { ask: 'Refund my £60 train ticket', said: '{"payment":"P-999","amount":60}', stop: 'end_turn', known: 'no payment P-999', fail: 3, why: 'It looks perfect, but the model made the payment number up.' },
  { ask: 'Please return the £15 fee', said: '{"payment":"P-204","amount":1', stop: 'max_tokens', known: 'P-204 is £15', fail: 0, why: 'It was cut off. A cut can turn £15 into £1.' },
  { ask: 'I want my £900 back', said: '{"payment":"P-402","amount":900}', stop: 'end_turn', known: 'P-402 is £900', fail: 4, why: 'Everything is true, but £900 is above the automatic limit. A person decides.' },
  { ask: 'You owe me £25', said: '{"payment":"P-311","amount":-25}', stop: 'end_turn', known: 'P-311 is £25', fail: 2, why: 'The shape is right, but a negative refund takes money from the customer.' },
];

/** The reader plays the validator: accept or reject, then see which check would have caught it. */
export function SpotTheBadAnswer() {
  const [at, setAt] = useState(0);
  const [guess, setGuess] = useState(null); // true for accept
  const [right, setRight] = useState(0);
  const c = CASES[at];
  const over = at === CASES.length;

  const answer = (accept) => {
    setGuess(accept);
    if (accept === (c.fail === null)) setRight((r) => r + 1);
  };
  const next = () => {
    setAt(at + 1);
    setGuess(null);
  };

  return (
    <LiveDemo label="Spot the bad answer: decide which model answers your program may use">
      {over ? (
        <div className="sb-over">
          <p><strong>{right} of {CASES.length}</strong> judged correctly</p>
          <button type="button" className="btn primary" onClick={() => { setAt(0); setRight(0); }}>Play again</button>
        </div>
      ) : (
        <>
          <p className="sb-ask">“{c.ask}”</p>
          <p className="sb-said"><code>{c.said}</code></p>
          <dl className="sb-facts">
            <div><dt>Stop reason</dt><dd>{c.stop}</dd></div>
            <div><dt>Your records</dt><dd>{c.known}</dd></div>
            <div><dt>Automatic limit</dt><dd>£500</dd></div>
          </dl>
          <ol className="sb-checks">
            {CHECKS.map((name, i) => {
              const state = guess === null || (c.fail !== null && i > c.fail) ? '' : i === c.fail ? 'is-bad' : 'is-ok';
              return (
                <li key={name} className={state} style={{ transitionDelay: guess === null ? '0s' : `${i * 0.12}s` }}>
                  {state === 'is-ok' && '✓ '}{state === 'is-bad' && '✕ '}{name}
                </li>
              );
            })}
          </ol>
          <div className="sb-turn" aria-live="polite">
            {guess === null ? (
              <div className="live-actions">
                <button type="button" className="btn" onClick={() => answer(true)}>Refund it</button>
                <button type="button" className="btn" onClick={() => answer(false)}>Reject it</button>
              </div>
            ) : (
              <>
                <p><b>{guess === (c.fail === null) ? 'Right.' : 'Not this time.'}</b> {c.why}</p>
                <div className="live-actions">
                  <button type="button" className="btn primary" onClick={next}>{at + 1 < CASES.length ? 'Next answer' : 'See the score'}</button>
                </div>
              </>
            )}
          </div>
          <p className="live-small">Answer {at + 1} of {CASES.length}</p>
        </>
      )}
    </LiveDemo>
  );
}
