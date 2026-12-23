import { useEffect, useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';

const CATEGORIES = ['card', 'cards', 'banana'];
const URGENCIES = [2, 7];
const TRIES = 3;

/** The same rules, in the same order, as the Triage record in the lesson. */
function problemWith({ category, urgency }) {
  if (!['card', 'payment', 'other'].includes(category)) return 'category must be one of [card, payment, other]';
  if (urgency < 1 || urgency > 3) return 'urgency must be 1, 2 or 3';
  return null;
}

/** Every line of the exchange. The scripted model fixes only what it is told about. */
function converse(first, explain) {
  const lines = [];
  let answer = first;
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    lines.push({ who: 'model', text: JSON.stringify(answer) });
    const problem = problemWith(answer);
    if (!problem) return [...lines, { who: 'end', tone: 'ok', text: `Accepted on attempt ${attempt}` }];
    if (attempt === TRIES) break;
    lines.push({ who: 'code', text: explain ? `Rejected: ${problem}. Answer again.` : 'Rejected. Answer again.' });
    if (explain) answer = problem.startsWith('category') ? { ...answer, category: 'card' } : { ...answer, urgency: 2 };
  }
  return [...lines, { who: 'end', tone: 'bad', text: `Still wrong after ${TRIES} attempts. Sent to a person.` }];
}

/** Break an answer, then watch the reason go back to the model until it is fixed or the tries run out. */
export function RepairSim() {
  const [answer, setAnswer] = useState({ category: 'cards', urgency: 7 });
  const [explain, setExplain] = useState(true);
  const [shown, setShown] = useState(0);
  const lines = converse(answer, explain);

  useEffect(() => {
    if (shown === 0 || shown >= lines.length) return undefined;
    const id = setTimeout(() => setShown(shown + 1), 850);
    return () => clearTimeout(id);
  }, [shown, lines.length]);

  const set = (change) => {
    setAnswer((a) => ({ ...a, ...change }));
    setShown(0);
  };
  const choice = (key, options) => (
    <div className="rs-choice" role="group" aria-label={key}>
      <span>{key}</span>
      {options.map((v) => (
        <button key={v} type="button" className="chip mono" aria-pressed={answer[key] === v} onClick={() => set({ [key]: v })}>{v}</button>
      ))}
    </div>
  );

  return (
    <LiveDemo label="Repair loop: break an answer and watch it being fixed">
      <b>The model’s first answer. Break it as you like.</b>
      {choice('category', CATEGORIES)}
      {choice('urgency', URGENCIES)}
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setShown(1)}>Check it</button>
        <button type="button" className="chip" aria-pressed={explain} onClick={() => { setExplain(!explain); setShown(0); }}>Say what was wrong</button>
      </div>
      <ol className="rs-talk" aria-live="polite">
        {lines.slice(0, shown).map((l, i) => (
          <li key={i} className={l.who === 'end' ? `is-end live-tag is-${l.tone}` : `is-${l.who}`}>
            {l.who !== 'end' && <small>{l.who === 'model' ? 'Model' : 'Your code'}</small>}
            {l.text}
          </li>
        ))}
      </ol>
      <p className="live-small">The checks are real. The model is scripted: it fixes what it is told about, and nothing else.</p>
    </LiveDemo>
  );
}
