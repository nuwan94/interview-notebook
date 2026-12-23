import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './SolidDemos.css';

const FILES = [
  { name: 'Cart' },
  { name: 'ShippingCost', breaks: 'The price cannot be worked out.' },
  { name: 'Login' },
  { name: 'LabelPrinter', breaks: 'The warehouse cannot print a label.' },
  { name: 'Search' },
  { name: 'DeliveryDate', breaks: 'The customer sees no delivery date.' },
  { name: 'Invoice' },
  { name: 'Refunds', breaks: 'Refunds fail a week later.' },
];
const NEEDED = FILES.filter((f) => f.breaks);

/** Add a delivery type by hunting for every switch, then do the same job behind an interface. */
export function FindTheSwitches() {
  const [open, setOpen] = useState(false); // true once the design uses an interface
  const [edited, setEdited] = useState([]);
  const [shipped, setShipped] = useState(false);
  const missed = NEEDED.filter((f) => !edited.includes(f.name));
  const wasted = edited.length - (NEEDED.length - missed.length);

  const restart = (design) => {
    setOpen(design);
    setEdited([]);
    setShipped(false);
  };
  const state = (f) => {
    if (open) return '';
    if (!shipped) return edited.includes(f.name) ? 'is-edited' : '';
    if (f.breaks) return edited.includes(f.name) ? 'is-ok' : 'is-missed';
    return edited.includes(f.name) ? 'is-wasted' : '';
  };

  return (
    <LiveDemo label="Open and closed: add drone delivery to the code">
      <div className="live-actions sd-top" role="group" aria-label="Design">
        <button type="button" className="chip" aria-pressed={!open} onClick={() => restart(false)}>switch in each class</button>
        <button type="button" className="chip" aria-pressed={open} onClick={() => restart(true)}>one interface</button>
      </div>
      <p className="fs-task">
        <b>Task: add drone delivery.</b> {open ? 'Every class asks the delivery type itself, through one interface.' : 'Some of these classes switch on the delivery type. Pick the ones you would edit.'}
      </p>
      <div className="fs-files">
        {FILES.map((f) => (
          <button key={f.name} type="button" className={state(f)} aria-pressed={edited.includes(f.name)} disabled={open || shipped}
            onClick={() => setEdited((e) => (e.includes(f.name) ? e.filter((x) => x !== f.name) : [...e, f.name]))}>
            <code>{f.name}</code>
            <span>{{ 'is-edited': 'edit', 'is-ok': 'edited', 'is-missed': 'missed', 'is-wasted': 'no switch here' }[state(f)] || (open ? 'unchanged' : '')}</span>
          </button>
        ))}
        {open && shipped && <div className="fs-new"><code>Drone</code><span>new file</span></div>}
      </div>
      <div className="fs-result" aria-live="polite">
        {shipped && open && <p><b className="is-ok">Works.</b> One new class, and no working code was touched.</p>}
        {shipped && !open && missed.length === 0 && <p><b className="is-ok">Works.</b> You edited {edited.length} classes that already worked{wasted > 0 ? `, ${wasted} of them for nothing` : ''}. The next delivery type needs the same hunt.</p>}
        {shipped && !open && missed.length > 0 && (
          <>
            <p><b className="is-bad">Broken in production.</b> You missed {missed.length} of {NEEDED.length}.</p>
            <ul>{missed.map((f) => <li key={f.name}>{f.breaks}</li>)}</ul>
          </>
        )}
      </div>
      <div className="live-actions">
        {shipped ? (
          <>
            {!open && <button type="button" className="btn primary" onClick={() => restart(true)}>Try it with an interface</button>}
            <button type="button" className="btn" onClick={() => restart(open)}>Start again</button>
          </>
        ) : (
          <button type="button" className="btn primary" onClick={() => setShipped(true)}>{open ? 'Add Drone.java and ship' : 'Ship it'}</button>
        )}
      </div>
    </LiveDemo>
  );
}
