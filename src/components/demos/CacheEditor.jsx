import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';

const BLOCKS = {
  time: { name: 'Time now', tokens: 20, always: true },
  rules: { name: 'Rules', tokens: 800 },
  fees: { name: 'Fee document', tokens: 5000 },
  question: { name: 'Question', tokens: 40, always: true },
};
const READ = 0.1; // example multiples of the normal input price
const WRITE = 1.25;
const TOTAL = Object.values(BLOCKS).reduce((sum, b) => sum + b.tokens, 0);

/** What each block costs on the next call, with the cache mark after the fee document. */
function priceOf(order, edited) {
  const mark = order.indexOf('fees');
  let same = true;
  return order.map((id, i) => {
    if (BLOCKS[id].always || edited[id]) same = false;
    const how = i > mark ? 'full' : same ? 'read' : 'write';
    return { id, how, cost: BLOCKS[id].tokens * { full: 1, read: READ, write: WRITE }[how] };
  });
}

const HOW = { read: 'read from cache', write: 'stored again', full: 'full price' };

/** Edit or move parts of a prompt and see how much of it the cache can still use. */
export function CacheEditor() {
  const [timeFirst, setTimeFirst] = useState(true);
  const [edited, setEdited] = useState({});
  const order = timeFirst ? ['time', 'rules', 'fees', 'question'] : ['rules', 'fees', 'question', 'time'];
  const rows = priceOf(order, edited);
  const percent = Math.round((rows.reduce((sum, r) => sum + r.cost, 0) / TOTAL) * 100);

  return (
    <LiveDemo label="Prompt cache: move or edit parts of a prompt and see what is reused">
      <p className="ce-cost" aria-live="polite">
        The next call costs <strong className={percent > 100 ? 'is-bad' : percent < 50 ? 'is-ok' : ''}>{percent}%</strong> of the price without a cache
      </p>
      <ol className="ce-stack">
        {rows.map(({ id, how }) => {
          const b = BLOCKS[id];
          return (
            <li key={id} className={`is-${how} is-${id}`}>
              <b>{b.name}</b>
              <span>{b.always ? 'changes every call' : edited[id] ? 'edited' : 'unchanged'}</span>
              <em>{HOW[how]}</em>
            </li>
          );
        })}
      </ol>
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setTimeFirst(!timeFirst)}>Move the time to the {timeFirst ? 'end' : 'start'}</button>
        {['rules', 'fees'].map((id) => (
          <button key={id} type="button" className="chip" aria-pressed={!!edited[id]} onClick={() => setEdited((e) => ({ ...e, [id]: !e[id] }))}>Edit the {id === 'rules' ? 'rules' : 'fee document'}</button>
        ))}
      </div>
      <p className="live-small">Example prices: reading costs a tenth of normal input, storing costs a quarter more. The cache mark sits after the fee document.</p>
    </LiveDemo>
  );
}
