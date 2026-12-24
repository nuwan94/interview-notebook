import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './ToolDemos.css';

const REPLIES = [
  { button: 'Run it: £240.50', sent: '£240.50', answer: 'Your balance is £240.50.', tone: 'ok', note: 'Your code did the work. The model only wrote the sentence.' },
  { button: 'Send a wrong number', sent: '£9,000,000.00', answer: 'Great news! Your balance is £9,000,000.00.', tone: 'bad', note: 'The model had no way to notice. It trusts what you send.' },
  { button: 'Send an error', sent: 'Error: the account service is down. Do not retry.', answer: 'I cannot see your balance right now. Please try again later.', tone: 'ok', note: 'A clear error lets the model answer honestly.' },
  { button: 'Send nothing', sent: null, answer: null, tone: 'bad', note: '400 bad request. Every call must get a result, even a failed one.' },
];

/** The reader plays the program that sits between the model and the tool. */
export function YouAreTheTool() {
  const [picked, setPicked] = useState(null);

  return (
    <LiveDemo label="Tool use: play the code that answers the model’s tool call">
      <p><b>You are the code.</b> The model wants something. What do you send back?</p>
      <ol className="yt-talk" aria-live="polite">
        <li className="is-user"><small>Customer</small>What is my balance?</li>
        <li className="is-model"><small>Model asks for a tool</small><code>get_balance({'{ "account": "current" }'})</code></li>
        {picked?.sent && <li className="is-you"><small>You, as the tool result</small><code>{picked.sent}</code></li>}
        {picked?.answer && <li className="is-model yt-late"><small>Model</small>{picked.answer}</li>}
      </ol>
      <p className="yt-note" aria-live="polite">{picked && <b className={`live-tag is-${picked.tone}`}>{picked.note}</b>}</p>
      <div className="live-actions">
        {REPLIES.map((r) => (
          <button key={r.button} type="button" className="chip" aria-pressed={picked === r} onClick={() => setPicked(r)}>{r.button}</button>
        ))}
      </div>
      <p className="live-small">The model’s replies are scripted.</p>
    </LiveDemo>
  );
}
