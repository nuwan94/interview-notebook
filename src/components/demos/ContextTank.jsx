import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';

const LIMIT = 4000;
const RULES = 400;
const ASK = 100;
const ANSWER = 500;
const TURN = ASK + ANSWER;
const SUMMARY = 200;
const KEEP = 2;
const EMPTY = { turns: [], next: 1, summary: false, sent: [] };
const n = (x) => x.toLocaleString('en');
const held = (s) => RULES + (s.summary ? SUMMARY : 0) + s.turns.length * TURN;

/** A chat fills a small context window, and the whole history is paid for on every message. */
export function ContextTank() {
  const [s, setS] = useState(EMPTY);
  const used = held(s);
  const full = used + TURN > LIMIT;
  const paid = s.sent.reduce((sum, x) => sum + x.tokens, 0);
  const last = s.sent[s.sent.length - 1];

  const send = () =>
    setS((c) => ({ ...c, turns: [...c.turns, c.next], next: c.next + 1, sent: [...c.sent, { id: c.sent.length, tokens: held(c) + ASK, kind: 'chat' }] }));
  // writing a summary is a model call too, so it is paid for as well
  const summarise = () =>
    setS((c) => ({
      ...c,
      turns: c.turns.slice(-KEEP),
      summary: true,
      sent: [...c.sent, { id: c.sent.length, tokens: (c.turns.length - KEEP) * TURN + (c.summary ? SUMMARY : 0), kind: 'summary' }],
    }));

  return (
    <LiveDemo label="Context window: send messages and watch the history fill it">
      <div className="ct">
        <div>
          <b>The window</b>
          <div className={`ct-tank ${full ? 'is-full' : ''}`}>
            <span className="ct-rules" style={{ height: `${(RULES / LIMIT) * 100}%` }}>rules</span>
            {s.summary && <span className="ct-sum" style={{ height: `${(SUMMARY / LIMIT) * 100}%` }}>summary</span>}
            {s.turns.map((t) => (
              <span key={t} className="ct-turn" style={{ height: `${(TURN / LIMIT) * 100}%` }}>turn {t}</span>
            ))}
          </div>
          <span className="ct-count">{n(used)} of {n(LIMIT)} tokens</span>
        </div>
        <div>
          <b>Input paid for, call by call</b>
          <div className="ct-bill" aria-hidden="true">
            {s.sent.slice(-14).map((x) => (
              <span key={x.id} className={x.kind === 'summary' ? 'is-sum' : ''} style={{ height: `${(x.tokens / LIMIT) * 100}%` }}>
                {x.kind === 'chat' && <i style={{ height: `${(ASK / x.tokens) * 100}%` }} />}
              </span>
            ))}
          </div>
          <span className="ct-count" aria-live="polite">
            {last ? `${n(paid)} tokens so far. ` : 'Send a message to start.'}
            {last?.kind === 'chat' && `Only ${ASK} of the last ${n(last.tokens)} were new.`}
            {last?.kind === 'summary' && 'Writing the summary cost a call too.'}
          </span>
        </div>
      </div>
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={full} onClick={send}>Send a message</button>
        <button type="button" className="btn" disabled={s.turns.length <= KEEP} onClick={summarise}>Summarise old turns</button>
        <button type="button" className="btn" disabled={!last} onClick={() => setS(EMPTY)}>Start again</button>
      </div>
      <p className="ct-full" aria-live="polite">{full && 'No room for another answer. Summarise, or start again.'}</p>
      <p className="live-small">A tiny window so it fills quickly. Every message is {ASK} tokens and every answer {ANSWER}.</p>
    </LiveDemo>
  );
}
