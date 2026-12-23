import { useState } from 'react';
import { FAILS_FIRST, LIMIT, send } from '../../sim/decorators.js';
import { LiveDemo } from './LiveDemo.jsx';
import './PatternDemos.css';

const LAYERS = {
  retry: { cls: 'RetryingNotifier', does: 'tries 3 times' },
  log: { cls: 'LoggingNotifier', does: 'writes one line' },
  limit: { cls: 'LimitingNotifier', does: `allows ${LIMIT} sends` },
};
const EVENTS = {
  log: 'log: sending',
  retry: 'try again',
  limit: 'limit reached, refused',
};

/** Wrap a notifier in layers. The order of the layers decides what really happens. */
export function DecoratorStack() {
  const [layers, setLayers] = useState([]); // outside in
  const [result, setResult] = useState(null);

  const change = (next) => {
    setLayers(next);
    setResult(null);
  };
  const code = layers.reduceRight((inner, l) => `new ${LAYERS[l].cls}(${inner})`, 'new EmailNotifier()');
  const nest = layers.reduceRight(
    (inner, l) => (
      <div className="ds-layer">
        <button type="button" onClick={() => change(layers.filter((x) => x !== l))} aria-label={`Remove ${LAYERS[l].cls}`}>
          <b>{LAYERS[l].cls}</b> <span>{LAYERS[l].does}</span> <em aria-hidden="true">×</em>
        </button>
        {inner}
      </div>
    ),
    <div className="ds-core"><b>EmailNotifier</b> <span>its server fails the first {FAILS_FIRST} times</span></div>,
  );
  const perfect = result?.delivered && result.logs === 1;

  return (
    <LiveDemo label="Decorator: wrap a notifier in layers and send a message">
      <p><b>Goal:</b> deliver the email with exactly one log line.</p>
      <div className="live-actions pd-top">
        {Object.keys(LAYERS).map((l) => (
          <button key={l} type="button" className="chip" disabled={layers.includes(l)} onClick={() => change([l, ...layers])}>wrap in {LAYERS[l].cls}</button>
        ))}
      </div>
      {nest}
      <p className="ds-code"><code>{code}</code></p>
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setResult(send(layers))}>Send</button>
        <button type="button" className="btn" disabled={layers.length === 0} onClick={() => change([])}>Unwrap all</button>
      </div>
      <div className="ds-result" aria-live="polite">
        {result && (
          <>
            <p>
              <b className={result.delivered ? 'is-ok' : 'is-bad'}>{result.delivered ? 'Delivered.' : 'Not delivered.'}</b>{' '}
              {perfect ? 'One log line. That is the goal.' : `${result.sends} attempt${result.sends === 1 ? '' : 's'}, ${result.logs} log line${result.logs === 1 ? '' : 's'}.`}
            </p>
            <ol>
              {result.events.map((e, i) => (
                <li key={i} className={`ev-${e.at} ${e.ok ? 'is-sent' : ''}`}>{e.at === 'email' ? (e.ok ? 'email sent' : 'server error') : EVENTS[e.at]}</li>
              ))}
            </ol>
          </>
        )}
      </div>
      <p className="live-small">A new layer goes on the outside. Click a layer to take it off.</p>
    </LiveDemo>
  );
}
