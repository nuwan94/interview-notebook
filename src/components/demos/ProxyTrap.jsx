import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './PatternDemos.css';

/** Where @Transactional sits and how the inner method is called decide whether a crash is rolled back. */
export function ProxyTrap() {
  const [onPlace, setOnPlace] = useState(false);
  const [onSave, setOnSave] = useState(true);
  const [moved, setMoved] = useState(false); // save() lives in another bean
  const [ran, setRan] = useState(false);

  const change = (set, value) => {
    set(value);
    setRan(false);
  };
  // a call is intercepted only when it comes from another bean
  const safe = onPlace || (onSave && moved);
  const why = onPlace
    ? 'The controller calls placeOrder() through the proxy, so the whole order is one transaction.'
    : onSave && moved
      ? 'save() is now called from another bean, so the call goes through that bean’s proxy.'
      : onSave
        ? 'placeOrder() calls this.save() directly. The proxy never sees that call, so @Transactional on save() is ignored.'
        : 'No method is transactional, so nothing is rolled back.';
  const tx = <span className="pt-tx">@Transactional</span>;
  const proxy = (active, name) => <div className={`pt-proxy ${ran && active ? 'is-tx' : ''}`}><b>proxy</b><span>{ran ? (active ? 'starts a transaction' : 'passes the call on') : name}</span></div>;
  const save = <div className="pt-method">{onSave && tx}<code>save()</code><span>writes the order, then crashes before its lines</span></div>;

  return (
    <LiveDemo label="Proxy: find out why a transaction is ignored">
      <p><b>The order is saved, then the program crashes.</b> Will the database roll back?</p>
      <div className="pt">
        <div className="pt-caller"><b>Controller</b><span>calls placeOrder()</span></div>
        {proxy(onPlace, 'around OrderService')}
        <div className="pt-bean">
          <b>OrderService</b>
          <div className="pt-method">{onPlace && tx}<code>placeOrder()</code><span>{moved ? 'calls orderWriter.save()' : 'calls this.save()'}</span></div>
          {!moved && save}
        </div>
        {moved && proxy(onSave && !onPlace, 'around OrderWriter')}
        {moved && <div className="pt-bean"><b>OrderWriter</b>{save}</div>}
      </div>
      <div className="live-actions">
        <button type="button" className="chip" aria-pressed={onPlace} onClick={() => change(setOnPlace, !onPlace)}>@Transactional on placeOrder()</button>
        <button type="button" className="chip" aria-pressed={onSave} onClick={() => change(setOnSave, !onSave)}>@Transactional on save()</button>
        <button type="button" className="chip" aria-pressed={moved} onClick={() => change(setMoved, !moved)}>Move save() to another bean</button>
      </div>
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setRan(true)}>Place an order and crash</button>
      </div>
      <p className="pt-result" aria-live="polite">
        {ran && <><b className={safe ? 'is-ok' : 'is-bad'}>{safe ? 'Rolled back. The database is clean.' : 'Broken data: an order with no lines stays in the database.'}</b> {why}</>}
      </p>
    </LiveDemo>
  );
}
