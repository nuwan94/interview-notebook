import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './SolidDemos.css';

const PARTS = {
  Stripe: { tone: 'bad', test: 'Your test charged a real card £20, and it needs the network.' },
  PayPal: { tone: 'bad', test: 'Your test charged a real account £20, and it needs the network.' },
  Fake: { tone: 'ok', test: 'The test passed. No network, and nobody was charged.' },
};

/** A checkout with its gateway built in, or with a socket. The reader tries to run a test without charging a card. */
export function PlugTheGateway() {
  const [socket, setSocket] = useState(false);
  const [part, setPart] = useState('Stripe');
  const [charged, setCharged] = useState(0);
  const [note, setNote] = useState(null);

  const design = (withSocket) => {
    setSocket(withSocket);
    setPart('Stripe');
    setNote(null);
  };
  const plug = (name) => {
    if (!socket) {
      setNote({ tone: 'warn', text: `${name}Gateway does not fit. CheckoutService creates its own StripeGateway, so you would have to edit it.` });
      return;
    }
    setPart(name);
    setNote({ tone: 'ok', text: `new CheckoutService(new ${name}Gateway()). CheckoutService did not change.` });
  };
  const run = () => {
    const p = PARTS[part];
    if (p.tone === 'bad') setCharged((c) => c + 20);
    setNote({ tone: p.tone, text: p.test });
  };

  return (
    <LiveDemo label="Dependency inversion: swap the payment gateway and run a test">
      <div className="live-actions sd-top" role="group" aria-label="Design">
        <button type="button" className="chip" aria-pressed={!socket} onClick={() => design(false)}>creates its own gateway</button>
        <button type="button" className="chip" aria-pressed={socket} onClick={() => design(true)}>accepts any PaymentGateway</button>
      </div>
      <p><b>Goal:</b> run the test without charging anyone.</p>
      <div className={`pg ${socket ? 'has-socket' : ''}`}>
        <div className="pg-main"><b>CheckoutService</b><code>{socket ? 'PaymentGateway gateway' : 'new StripeGateway()'}</code></div>
        <div key={part} className={`pg-part ${part === 'Fake' ? 'is-fake' : ''}`}><b>{part}Gateway</b><span>{socket ? 'plugged in' : 'welded on'}</span></div>
      </div>
      <div className="pg-tray">
        <span>Plug in:</span>
        {Object.keys(PARTS).map((name) => (
          <button key={name} type="button" className="chip" aria-pressed={part === name} onClick={() => plug(name)}>{name}</button>
        ))}
      </div>
      <div className="live-actions pg-run">
        <button type="button" className="btn primary" onClick={run}>Run the test</button>
        <span>Charged by tests so far: <strong className={charged > 0 ? 'is-bad' : ''}>£{charged}</strong></span>
      </div>
      <p className="pg-note" aria-live="polite">{note && <span className={`is-${note.tone}`}>{note.text}</span>}</p>
    </LiveDemo>
  );
}
