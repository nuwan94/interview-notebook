import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './AgentDemos.css';

const ACTIONS = [
  { name: 'Search payments', perDay: 200 },
  { name: 'Read a help page', perDay: 120 },
  { name: 'Save a draft reply', perDay: 60 },
  { name: 'Send an email to a customer', perDay: 8, harm: 'cannot be unsent' },
  { name: 'Refund a payment', perDay: 3, harm: 'money is gone' },
  { name: 'Close an account', perDay: 1, harm: 'hard to reopen' },
];
const TIRED = 50; // questions a day after which nobody reads them properly

/** Choose which actions stop for a person. Too few is dangerous, and so is too many. */
export function AskFirst() {
  const [ask, setAsk] = useState(() => new Set(ACTIONS.map((a) => a.name)));
  const questions = ACTIONS.filter((a) => ask.has(a.name)).reduce((sum, a) => sum + a.perDay, 0);
  const open = ACTIONS.filter((a) => a.harm && !ask.has(a.name)).length;
  const toggle = (name) => {
    const next = new Set(ask);
    if (!next.delete(name)) next.add(name);
    setAsk(next);
  };
  const [tone, verdict] = open
    ? ['bad', `${open} harmful ${open === 1 ? 'action runs' : 'actions run'} with nobody looking.`]
    : questions > TIRED
      ? ['warn', 'You now press “approve” without reading.']
      : ['ok', 'Few questions, and each one matters.'];

  return (
    <LiveDemo label="Ask first: choose which actions wait for your approval">
      <p><b>The agent asks you before everything.</b> Choose what it may do alone.</p>
      <p className="af-sum" aria-live="polite">
        <span><strong>{questions}</strong> questions a day</span> <b className={`live-tag is-${tone}`}>{verdict}</b>
      </p>
      <ul className="af-list">
        {ACTIONS.map((a) => (
          <li key={a.name}>
            <span><b>{a.name}</b><small>{a.perDay} a day{a.harm ? `, ${a.harm}` : ''}</small></span>
            <button type="button" className="chip" aria-pressed={ask.has(a.name)} aria-label={`Ask me before: ${a.name}`} onClick={() => toggle(a.name)}>
              {ask.has(a.name) ? 'asks me' : 'runs alone'}
            </button>
          </li>
        ))}
      </ul>
      <p className="live-small">The daily counts are examples.</p>
    </LiveDemo>
  );
}
