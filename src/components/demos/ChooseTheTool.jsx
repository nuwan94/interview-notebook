import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './ToolDemos.css';

const TOOLS = [
  { id: 'help', does: 'searches the public help pages', vague: ['getData', 'Gets data.'], clear: ['search_help_pages', 'Searches public pages about fees and products. Knows nothing about this customer.'] },
  { id: 'list', does: 'lists the customer’s card payments', vague: ['fetchInfo', 'Fetches info.'], clear: ['list_card_payments', 'Lists this customer’s past card payments. Use it for questions about their own spending.'] },
  { id: 'block', does: 'blocks the card for good', vague: ['process', 'Processes a request.'], clear: ['block_card', 'Blocks a card for good. Use it only when the card is lost or stolen.'] },
];
const ASKS = [
  { text: 'Did my gym payment go out?', needs: 'list' },
  { text: 'I left my wallet on the train!', needs: 'block' },
  { text: 'What does it cost to pay abroad?', needs: 'help' },
];

/** The reader plays the model: it sees only names and descriptions, first vague ones and then clear ones. */
export function ChooseTheTool() {
  const [turn, setTurn] = useState(0);
  const [picked, setPicked] = useState(null);
  const [hits, setHits] = useState([0, 0]);
  const round = Math.floor(turn / ASKS.length);
  const ask = ASKS[turn % ASKS.length];

  if (round > 1) {
    return (
      <LiveDemo label="Choose the tool">
        <div className="ch-over">
          <p>Vague descriptions: <strong>{hits[0]} of 3</strong></p>
          <p>Clear descriptions: <strong>{hits[1]} of 3</strong></p>
          <p>The tools never changed. Only the words did.</p>
          <button type="button" className="btn primary" onClick={() => { setTurn(0); setHits([0, 0]); }}>Play again</button>
        </div>
      </LiveDemo>
    );
  }
  const choose = (tool) => {
    setPicked(tool);
    if (tool.id === ask.needs) setHits(hits.map((h, i) => (i === round ? h + 1 : h)));
  };
  const right = picked?.id === ask.needs;

  return (
    <LiveDemo label="Choose the tool: see only what the model sees">
      <p><b>You are the model.</b> This is all you know about your tools.</p>
      <p className="ch-ask">“{ask.text}”</p>
      <div className="ch-tools">
        {TOOLS.map((t) => {
          const [name, text] = round === 0 ? t.vague : t.clear;
          const state = !picked ? '' : t.id === ask.needs ? 'is-right' : t === picked ? 'is-wrong' : '';
          return (
            <button key={t.id} type="button" className={state} disabled={!!picked} onClick={() => choose(t)}>
              <code>{name}</code><span>{text}</span>
            </button>
          );
        })}
      </div>
      <div className="ch-result" aria-live="polite">
        {picked && (
          <>
            <p><b className={`live-tag is-${right ? 'ok' : 'bad'}`}>{right ? 'Right' : 'Wrong tool'}</b> That one {picked.does}.</p>
            <button type="button" className="btn primary" onClick={() => { setPicked(null); setTurn(turn + 1); }}>
              {turn === 2 ? 'Now with clear descriptions' : turn === 5 ? 'See the score' : 'Next customer'}
            </button>
          </>
        )}
      </div>
    </LiveDemo>
  );
}
