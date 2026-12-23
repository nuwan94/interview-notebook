import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './SolidDemos.css';

const METHODS = ['calculateTotal()', 'applyDiscount()', 'drawHeader()', 'renderPdf()', 'sendEmail()', 'retryEmail()', 'save()', 'findById()'];
// each team's change touches both of its methods
const REQUESTS = [
  { who: 'Finance', what: 'round prices differently', at: [0, 1] },
  { who: 'Marketing', what: 'new invoice layout', at: [2, 3] },
  { who: 'Operations', what: 'new email provider', at: [4, 5] },
  { who: 'Database team', what: 'rename the orders table', at: [6, 7] },
];

/** The file number of every method, given the gaps that were cut. */
function filesOf(cuts) {
  let file = 0;
  return METHODS.map((_, i) => (i > 0 && cuts[i] ? ++file : file));
}

function outcome(request, files) {
  const touched = [...new Set(request.at.map((i) => files[i]))];
  const others = REQUESTS.filter((r) => r !== request && r.at.some((i) => touched.includes(files[i]))).map((r) => r.who);
  if (others.length > 0) return { tone: 'bad', text: `shares a file with ${others.length === 1 ? others[0] : `${others.length} other teams`}` };
  if (touched.length > 1) return { tone: 'warn', text: `must edit ${touched.length} files` };
  return { tone: 'ok', text: 'one file, nobody else in it' };
}

/** Cut one class into files, and see which team's change collides with which. */
export function SplitTheClass() {
  const [cuts, setCuts] = useState({});
  const files = filesOf(cuts);
  const results = REQUESTS.map((r) => outcome(r, files));
  const good = results.filter((r) => r.tone === 'ok').length;
  const count = files[files.length - 1] + 1;

  return (
    <LiveDemo label="Single responsibility: cut one class into files">
      <div className="sc">
        <div>
          <b>OrderManager. Click between two methods to cut.</b>
          <div className="sc-files">
            {METHODS.map((m, i) => (
              <div key={m}>
                {i > 0 && (
                  <button type="button" aria-pressed={!!cuts[i]} aria-label={`Cut between ${METHODS[i - 1]} and ${m}`} onClick={() => setCuts((c) => ({ ...c, [i]: !c[i] }))}>
                    <span>{cuts[i] ? 'join' : 'cut here'}</span>
                  </button>
                )}
                <code className={`${i === 0 || cuts[i] ? 'is-first' : ''} ${i === METHODS.length - 1 || cuts[i + 1] ? 'is-last' : ''}`}>{m}</code>
              </div>
            ))}
          </div>
        </div>
        <div aria-live="polite">
          <b>This week’s changes</b>
          <ul className="sc-asks">
            {REQUESTS.map((r, i) => (
              <li key={r.who}>
                <span><b>{r.who}</b>: {r.what}</span>
                <em className={`live-tag is-${results[i].tone}`}>{results[i].text}</em>
              </li>
            ))}
          </ul>
          <p className="sc-score"><strong>{good} of 4</strong> changes are safe, in {count} file{count === 1 ? '' : 's'}</p>
        </div>
      </div>
      <div className="live-actions">
        <button type="button" className="btn" disabled={count === 1} onClick={() => setCuts({})}>One class again</button>
        <button type="button" className="btn" disabled={count === METHODS.length} onClick={() => setCuts(Object.fromEntries(METHODS.map((_, i) => [i, true])))}>Cut everywhere</button>
      </div>
    </LiveDemo>
  );
}
