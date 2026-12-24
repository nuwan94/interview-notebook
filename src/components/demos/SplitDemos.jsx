import { useState } from 'react';
import { COMMITS, MODULES, SERVICES, boundaries, chain, jointReleases } from '../../sim/splitting.js';
import { LiveDemo, LiveSlider, LiveStats } from './LiveDemo.jsx';
import './SplitDemos.css';

/** What happens to one page as it passes through more services. */
export function LongerChain() {
  const [n, setN] = useState(1);
  const c = chain(n);

  return (
    <LiveDemo label="Longer chain: split one page over more services">
      <p><b>One page, and you keep splitting the code behind it.</b> Every service is up 99.9% of the time.</p>
      <div className="sp-chain" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>
      <LiveStats items={[[`${c.hoursDown.toFixed(1)} h`, 'broken each month', n > 5 ? 'bad' : n > 1 ? 'warn' : 'ok'], [`${c.ms} ms`, 'to answer']]} />
      <LiveSlider label="Services in a row" value={n} min={1} max={20} step={1} onChange={setN} />
      <p className="live-small">Example: 20 ms of work, and 10 ms for each network hop. The page needs every service in the row.</p>
    </LiveDemo>
  );
}

const COLOURS = ['A', 'B', 'C'];

/** Put eight modules into three services so that few calls cross the network. */
export function DrawBoundaries() {
  const [home, setHome] = useState([0, 1, 2, 0, 1, 2, 0, 1]);
  const b = boundaries(home);
  const local = Math.round((1 - b.crossing / b.total) * 100);

  return (
    <LiveDemo label="Draw boundaries: group modules into services">
      <p><b>Tap a module to move it to the next service.</b> Keep three services, and cut the calls between them.</p>
      <LiveStats items={[[b.crossing, 'calls a minute over the network', b.crossing > 150 ? 'bad' : b.crossing > 24 ? 'warn' : 'ok'], [`${local}%`, 'stay inside a service']]} />
      <div className="sp-three">
        {COLOURS.map((name, s) => (
          <div key={name} className={`is-s${s}`}>
            <b>Service {name}</b>
            {MODULES.map((m, i) => home[i] === s && (
              <button key={m} type="button" className="btn" aria-label={`Move ${m} out of service ${name}`} onClick={() => setHome(home.map((h, k) => (k === i ? (h + 1) % 3 : h)))}>{m}</button>
            ))}
          </div>
        ))}
      </div>
      <p className="live-verdict" aria-live="polite">
        {b.services < 3
          ? <b className="live-tag is-warn">That is only {b.services === 1 ? 'one service, which is the monolith again' : 'two services'}.</b>
          : b.crossing <= 24
            ? <b className="live-tag is-ok">Money, cards and messages. Each service has one business job.</b>
            : 'Which modules talk to each other all the time?'}
      </p>
    </LiveDemo>
  );
}

const FEATURES = ['Statements', 'Alerts', 'Refunds', 'Cards', 'Loans', 'Transfers'];

/** Move features from an old system to a new one, with a hidden fault in one of them. */
export function TurnTheTap() {
  const [moved, setMoved] = useState(() => new Set());
  const broken = moved.has('Refunds');
  const hurt = !broken ? 0 : moved.size === 6 ? 6 : 1;
  const toggle = (f) => { const next = new Set(moved); if (!next.delete(f)) next.add(f); setMoved(next); };

  return (
    <LiveDemo label="Turn the tap: move features to the new system">
      <p><b>One of the new features has a fault that no test found.</b> Move everything at once, or one at a time.</p>
      <ul className="sp-taps">
        {FEATURES.map((f) => {
          const on = moved.has(f);
          return (
            <li key={f}>
              <button type="button" className="chip" aria-pressed={on} onClick={() => toggle(f)}>{f}</button>
              <i aria-hidden="true" className={on ? 'is-new' : undefined} />
              <b className={on && f === 'Refunds' ? 'live-tag is-bad' : on ? 'live-tag is-ok' : undefined}>{on ? (f === 'Refunds' ? 'new, failing' : 'new') : 'old'}</b>
            </li>
          );
        })}
      </ul>
      <p className="live-verdict" aria-live="polite">
        {hurt === 6
          ? <b className="live-tag is-bad">Something is wrong, and everything changed today. Where do you look?</b>
          : hurt
            ? <b className="live-tag is-warn">Refunds fails, and only Refunds has to go back. Tap it.</b>
            : moved.size === 5 ? <b className="live-tag is-ok">Five features are live. Refunds waits for a fix.</b> : 'The old system still serves the rest.'}
      </p>
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setMoved(new Set(FEATURES))}>Move everything</button>
        <button type="button" className="btn" onClick={() => setMoved(new Set())}>Move everything back</button>
      </div>
      <p className="live-small">Moving back is this easy only while the old system still has up-to-date data.</p>
    </LiveDemo>
  );
}

/** Ten real-looking changes. Choose which services to merge. */
export function ChangeTogether() {
  const [merged, setMerged] = useState(() => new Set());
  const joint = jointReleases(merged);
  const start = jointReleases(new Set());
  const toggle = (s) => { const next = new Set(merged); if (!next.delete(s)) next.add(s); setMerged(next); };

  return (
    <LiveDemo label="Change together: choose which services to merge">
      <p><b>The last ten changes, and the services each one touched.</b> Tap the names of services to merge them.</p>
      <LiveStats items={[[`${joint} of 10`, 'changes need several releases', joint > 3 ? 'bad' : joint > 1 ? 'warn' : 'ok'], [merged.size > 1 ? SERVICES.length - merged.size + 1 : SERVICES.length, 'services']]} />
      <table className="sp-commits">
        <tbody>
          {SERVICES.map((name, s) => (
            <tr key={name}>
              <th scope="row"><button type="button" className="chip" aria-pressed={merged.has(s)} onClick={() => toggle(s)}>{name}</button></th>
              {COMMITS.map((c, i) => <td key={i}><i className={c.includes(s) ? (merged.has(s) ? 'is-merged' : 'is-hit') : undefined} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="live-verdict" aria-live="polite">
        {merged.size === 1 ? 'Choose at least one more service to merge.' : merged.size === 5 ? <b className="live-tag is-warn">No joint releases, but Payments and Email rarely changed with the rest.</b> : joint <= start - 4 && merged.size === 2 ? <b className="live-tag is-ok">One merge removed {start - joint} joint releases.</b> : 'Each column is one change. Look for rows that light up together.'}
      </p>
    </LiveDemo>
  );
}
