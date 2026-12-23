import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './SolidDemos.css';

const ROLES = [
  { name: 'ProductCatalogue', methods: ['find()', 'search()', 'rename()'] },
  { name: 'PriceLookup', methods: ['priceOf()', 'priceHistory()'] },
  { name: 'StockManager', methods: ['reserve()', 'release()', 'countOf()'] },
];
const CLIENTS = [
  { name: 'Shop page', uses: ['ProductCatalogue', 'PriceLookup'] },
  { name: 'Price report', uses: ['PriceLookup'] },
  { name: 'Warehouse app', uses: ['StockManager'] },
  { name: 'Search box', uses: ['ProductCatalogue'] },
];

/** Change one method and see whose test fakes stop compiling, with one big interface and with three small ones. */
export function InterfaceSplitter() {
  const [split, setSplit] = useState(false);
  const [changed, setChanged] = useState('reserve()');
  const role = ROLES.find((r) => r.methods.includes(changed));
  const hit = CLIENTS.map((c) => !split || c.uses.includes(role.name));
  const broken = hit.filter(Boolean).length;
  const methods = (r) => r.methods.map((m) => (
    <button key={m} type="button" aria-pressed={changed === m} onClick={() => setChanged(m)}><code>{m}</code></button>
  ));

  return (
    <LiveDemo label="Interface segregation: change a method and see whose tests break">
      <div className="live-actions sd-top" role="group" aria-label="Design">
        <button type="button" className="chip" aria-pressed={!split} onClick={() => setSplit(false)}>one big interface</button>
        <button type="button" className="chip" aria-pressed={split} onClick={() => setSplit(true)}>three small ones</button>
      </div>
      <b>Pick a method to change.</b>
      <div className={`isp-faces ${split ? 'is-split' : ''}`}>
        {split ? ROLES.map((r) => (
          <div key={r.name} className={r === role ? 'is-hit' : ''}><b>{r.name}</b><div>{methods(r)}</div></div>
        )) : (
          <div className="is-hit"><b>ProductService</b><div>{ROLES.flatMap(methods)}</div></div>
        )}
      </div>
      <b>Whose tests still compile?</b>
      <ul className="isp-clients">
        {CLIENTS.map((c, i) => (
          <li key={c.name} className={hit[i] ? 'is-broken' : ''}>
            <b>{c.name}</b>
            <span>{hit[i] ? (c.uses.includes(role.name) ? 'breaks' : 'breaks for nothing') : 'fine'}</span>
          </li>
        ))}
      </ul>
      <p className="isp-sum" aria-live="polite"><strong className={broken > 2 ? 'is-bad' : ''}>{broken} of {CLIENTS.length}</strong> test suites need a fix</p>
      <p className="live-small">Each test suite has a hand-written fake that implements the whole interface it depends on. “For nothing” means that client never uses that part.</p>
    </LiveDemo>
  );
}
