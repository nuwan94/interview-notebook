import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './OopDemos.css';

// in the order Java runs them; checked by compiling and running the same two classes
const STEPS = [
  { id: 'ps', cls: 'Product', code: 'static { … }', hint: 'Loading the class comes first, parent before child.' },
  { id: 'cs', cls: 'FrozenItem', code: 'static { … }', hint: 'Both classes are loaded before any object is built.' },
  { id: 'pf', cls: 'Product', code: 'String sku = "SKU-1";', set: { sku: '"SKU-1"' }, hint: 'The parent part of the object is built first, and fields come before the constructor body.' },
  { id: 'pc', cls: 'Product', code: 'Product() { print(label()); }', out: 'null', hint: 'The parent must finish, body included, before the child starts.' },
  { id: 'cf', cls: 'FrozenItem', code: 'String tag = "frozen";', set: { tag: '"frozen"' }, hint: 'Fields are set before the rest of the constructor body.' },
  { id: 'cc', cls: 'FrozenItem', code: 'FrozenItem() { print(tag); }', out: 'frozen', hint: '' },
];

/** The reader runs the lines of two classes in the right order and watches the object fill in. */
export function BuildOrder() {
  const [done, setDone] = useState(0);
  const [miss, setMiss] = useState(null);
  const ran = STEPS.slice(0, done);
  const fields = Object.assign({ sku: 'null', tag: 'null' }, ...ran.map((s) => s.set || {}));
  const latest = ran[ran.length - 1];
  const finished = done === STEPS.length;

  const pick = (id) => {
    if (STEPS[done].id === id) {
      setDone(done + 1);
      setMiss(null);
    } else setMiss({ id, count: (miss?.count || 0) + 1 });
  };
  const line = (id) => {
    const s = STEPS.find((x) => x.id === id);
    const at = STEPS.indexOf(s);
    return (
      <button key={`${id}-${miss?.id === id ? miss.count : 0}`} type="button" disabled={at < done} className={`${at < done ? 'is-ran' : ''} ${miss?.id === id ? 'is-miss' : ''}`} onClick={() => pick(id)}>
        <i>{at < done ? at + 1 : ''}</i>
        <code>{s.code}</code>
      </button>
    );
  };

  let note = 'You are the JVM. Click the line that runs first.';
  if (miss) note = `Not yet. ${STEPS[done].hint}`;
  else if (latest?.id === 'pc') note = 'Surprise: label() is overridden in FrozenItem and returns tag, but tag is not set yet. It prints null.';
  else if (finished) note = 'The object is ready. The parent was always one step ahead of the child.';
  else if (done > 0) note = 'Right. What runs next?';

  return (
    <LiveDemo label="Build the object: run the lines in the order Java does">
      <p className="ol-call"><code>new FrozenItem();</code></p>
      <div className="bo">
        <div className="bo-classes">
          <div><b>class Product</b>{['pc', 'pf', 'ps'].map(line)}</div>
          <div>
            <b>class FrozenItem extends Product</b>
            {['cc', 'cf', 'cs'].map(line)}
            <code className="bo-over">String label() {'{ return tag; }'}</code>
          </div>
        </div>
        <div className="bo-side">
          <b>The object</b>
          {done < 2 ? <p className="bo-none">not created yet</p> : (
            <dl>
              {Object.entries(fields).map(([name, value]) => (
                <div key={name}><dt>{name}</dt><dd key={value} className={value === 'null' ? 'is-null' : ''}>{value}</dd></div>
              ))}
            </dl>
          )}
          <b>Printed</b>
          <pre>{ran.filter((s) => s.out).map((s) => `${s.out}\n`).join('')}</pre>
        </div>
      </div>
      <p className="dl-why" aria-live="polite">{note}</p>
      <div className="live-actions">
        <button type="button" className={finished ? 'btn primary' : 'btn'} disabled={done === 0} onClick={() => { setDone(0); setMiss(null); }}>Start again</button>
      </div>
    </LiveDemo>
  );
}
