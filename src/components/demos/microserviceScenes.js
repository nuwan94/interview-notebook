// Frame data for the microservice patterns walk-through. Three scenes, each with the picture that fits it:
// the circuit breaker on BreakerStage (the window of recent calls and the three states), the API gateway on
// MsBoardStage (cards and arrows), and the transactional outbox on OutboxStage (the two tables, the relay and the broker).

import { MsBoardStage } from './MsBoardStage.jsx';
import { BreakerStage } from './BreakerStage.jsx';
import { OutboxStage } from './OutboxStage.jsx';

/* ---------- circuit breaker ---------- */
const OK10 = Array(10).fill('ok');
const breaker = [
  {
    line: 'balance = ledger.get(account)',
    result: { text: 'CLOSED: calls pass through', tone: 'ok' },
    state: 'closed',
    acc: { lines: ['needs a balance'], tone: 'ok' },
    cb: { lines: ['state: CLOSED', 'failures: 0 of last 10'], tone: 'ok', badge: 'closed' },
    led: { lines: ['healthy'], tone: 'ok' },
    window: OK10,
    calls: [{ from: 'acc', to: 'cb', label: 'call', tone: 'ok' }, { from: 'cb', to: 'led', label: 'forwarded', tone: 'ok' }],
    note: 'The account service calls the ledger service through a circuit breaker. While calls succeed, the breaker is CLOSED. It passes the calls through and counts the results.',
  },
  {
    line: 'ledger.get(...)  ->  timeout',
    result: { text: '6 of the last 10 calls failed', tone: 'warn' },
    state: 'closed',
    acc: { lines: ['threads waiting...'], tone: 'warn' },
    cb: { lines: ['state: CLOSED', 'failures: 6 of last 10'], tone: 'warn', badge: 'closed' },
    led: { lines: ['timing out'], tone: 'bad', badge: 'failing' },
    window: ['ok', 'bad', 'ok', 'bad', 'bad', 'ok', 'bad', 'bad', 'ok', 'bad'],
    calls: [{ from: 'cb', to: 'led', label: 'timeout', tone: 'bad' }],
    note: 'The ledger service becomes slow and starts timing out. Each failed call is counted. Without a breaker, every caller thread would wait for the timeout, and the account service would run out of threads too.',
  },
  {
    line: 'failure rate 60% is over the 50% limit',
    result: { text: 'OPEN: fail fast with a fallback', tone: 'bad' },
    state: 'open',
    move: 'c-o',
    acc: { lines: ['fast fallback', 'threads stay free'], tone: 'ok' },
    cb: { lines: ['state: OPEN', 'rejects calls for 30 s'], tone: 'bad', badge: 'open' },
    led: { lines: ['left alone'], tone: 'none' },
    window: ['ok', 'bad', 'ok', 'bad', 'bad', 'ok', 'bad', 'bad', 'ok', 'bad'],
    calls: [{ from: 'acc', to: 'cb', label: 'call', tone: 'ok' }, { from: 'cb', to: 'acc', label: 'fallback', tone: 'bad' }],
    note: 'The failure rate crosses the threshold, for example 50 percent, so the breaker trips to OPEN. Now calls fail at once, without touching the ledger service, and a fallback answers. The fallback can be a cached balance or a clear error. The ledger service is left alone to recover.',
  },
  {
    line: 'after 30 s: let 3 trial calls through',
    result: { text: 'HALF-OPEN: testing the ledger', tone: 'warn' },
    state: 'half',
    move: 'o-h',
    acc: { lines: ['on the fallback'], tone: 'none' },
    cb: { lines: ['state: HALF-OPEN', 'allows 3 trial calls'], tone: 'warn', badge: 'half-open' },
    led: { lines: ['recovering'], tone: 'warn' },
    window: Array(10).fill(null),
    calls: [{ from: 'cb', to: 'led', label: '3 trial calls', tone: 'ok' }],
    note: 'After the wait time, the breaker moves to HALF-OPEN. It lets a few trial calls through to probe the ledger service.',
  },
  {
    line: '3 of 3 trial calls succeeded',
    result: { text: 'CLOSED again: normal traffic', tone: 'ok' },
    state: 'closed',
    move: 'h-c',
    acc: { lines: ['normal again'], tone: 'ok' },
    cb: { lines: ['state: CLOSED', 'failures: 0'], tone: 'ok', badge: 'closed' },
    led: { lines: ['healthy'], tone: 'ok' },
    window: OK10,
    calls: [{ from: 'acc', to: 'cb', label: 'call', tone: 'ok' }, { from: 'cb', to: 'led', label: 'forwarded', tone: 'ok' }],
    note: 'If the trial calls succeed, the breaker closes and normal traffic resumes. If they fail, it goes back to OPEN for another wait. Pair it with timeouts, retries with backoff, and a bulkhead for complete resilience.',
  },
];

/* ---------- API gateway ---------- */
const c = (id, x, y, w, title, lines, tone = 'none', badge) => ({ id, x, y, w, title, lines, tone, badge });
const gateway = [
  {
    h: 260,
    line: 'GET /api/accounts/42',
    result: { text: 'one request to one front door', tone: 'ok' },
    cards: [c('m', 20, 95, 200, 'Mobile app', ['GET /api/accounts/42', 'Bearer token'], 'new'), c('g', 420, 95, 220, 'API gateway', ['single entry point'], 'ok')],
    arrows: [{ from: 'm', to: 'g', label: 'one request', tone: 'ok', ly: -10 }],
    note: 'A mobile app should not know about ten services and their addresses. It calls one API gateway.',
  },
  {
    h: 260,
    line: 'the gateway checks the request',
    result: { text: 'bad requests stop here', tone: 'ok' },
    cards: [c('g', 210, 85, 260, 'API gateway', ['token valid', 'rate limit ok', 'adds X-Correlation-Id'], 'ok', 'checks passed')],
    note: 'The gateway handles the cross-cutting work once. It validates the token, applies rate limits, and adds a correlation id for tracing. Bad requests never reach the services.',
  },
  {
    h: 280,
    line: 'route /api/accounts/**',
    result: { text: 'it asks the registry where to send it', tone: 'ok' },
    cards: [
      c('g', 20, 95, 220, 'API gateway', ['route: /api/accounts/**', 'to account-service'], 'ok'),
      c('r', 430, 80, 230, 'Service registry', ['account-service:', '10.0.1.4 and 10.0.1.9', 'ledger-service: 10.0.2.3'], 'new', 'discovery'),
    ],
    arrows: [
      { from: 'g', to: 'r', fs: 'r', ts: 'l', ff: 0.3, tf: 0.3, label: 'where is it?', tone: 'ok', ly: -10 },
      { from: 'r', to: 'g', fs: 'l', ts: 'r', ff: 0.7, tf: 0.7, label: 'two instances', tone: 'ok', ly: 14 },
    ],
    note: 'It routes /api/accounts/** to the account service. Service addresses change all the time, through scaling and redeploys. So the gateway asks the service registry, or Kubernetes DNS, where the healthy instances are.',
  },
  {
    h: 320,
    line: 'pick 10.0.1.9',
    result: { text: '200 OK: the client sees none of this', tone: 'ok' },
    focus: ['g', 'a'],
    cards: [
      c('g', 20, 130, 190, 'API gateway', ['picks 10.0.1.9'], 'ok'),
      c('a', 440, 40, 220, 'Account service', ['instance 10.0.1.9', 'handles the request'], 'ok', '200 OK'),
      c('a2', 440, 220, 220, 'Account service', ['instance 10.0.1.4', 'idle this time'], 'none'),
    ],
    arrows: [
      { from: 'g', to: 'a', fs: 'r', ts: 'l', ff: 0.3, label: 'forwarded', tone: 'ok', ly: -10 },
      { from: 'g', to: 'a2', fs: 'r', ts: 'l', ff: 0.8, tone: 'none' },
    ],
    note: 'The gateway load-balances to one instance. If an instance is unhealthy, it drops out of the registry and gets no traffic. The client sees none of this.',
  },
];

/* ---------- transactional outbox ---------- */
const outbox = [
  {
    line: 'save the transfer, then publish',
    result: { text: 'a crash between the two loses the event', tone: 'bad' },
    svc: { lines: ['save transfer', 'publish event'], tone: 'warn' },
    transfers: [{ text: 'T-100, 50.00', tone: 'ok' }],
    broker: { msgs: [], tone: 'none' },
    arrows: { 'svc-transfers': 'ok', 'svc-broker': 'bad' },
    note: 'The transfer service must save a transfer and also tell other services through a message broker. Doing both separately is risky. If it saves and then crashes before it publishes, the event is lost. If it publishes first and the save fails, the event is a lie.',
  },
  {
    line: 'BEGIN; insert transfer; insert outbox; COMMIT',
    result: { text: 'both rows commit, or neither does', tone: 'ok' },
    svc: { lines: ['BEGIN', 'insert transfer', 'insert outbox row', 'COMMIT'], tone: 'new', badge: 'one transaction' },
    txn: true,
    transfers: [{ text: 'T-100, 50.00', tone: 'ok' }],
    outbox: [{ text: 'TransferCreated T-100', sent: false, tone: 'warn' }],
    broker: { msgs: [], tone: 'none' },
    arrows: { 'svc-transfers': 'ok', 'svc-outbox': 'ok' },
    note: 'With the outbox pattern, the service does one local database transaction. It saves the transfer and also inserts the event into an outbox table. Either both are committed or neither is.',
  },
  {
    line: 'relay: read unsent rows, publish, mark sent',
    result: { text: 'published to the broker', tone: 'ok' },
    svc: { lines: ['done'], tone: 'ok' },
    transfers: [{ text: 'T-100, 50.00', tone: 'ok' }],
    outbox: [{ text: 'TransferCreated T-100', sent: true, tone: 'ok' }],
    relay: { lines: ['reads unsent'], tone: 'new' },
    broker: { msgs: [{ text: 'T-100 created', tone: 'ok' }], tone: 'ok', badge: 'published' },
    arrows: { 'relay-outbox': 'ok', 'relay-broker': 'ok' },
    note: 'A separate relay reads the unsent outbox rows and publishes them to the broker. It can be a polling publisher or change data capture, such as Debezium. Then it marks the rows as sent.',
  },
  {
    line: 'the broker is down',
    result: { text: 'the row stays in the outbox: nothing is lost', tone: 'warn' },
    svc: { lines: ['done'], tone: 'ok' },
    transfers: [{ text: 'T-100, 50.00', tone: 'ok' }],
    outbox: [{ text: 'TransferCreated T-100', sent: false, tone: 'warn' }],
    relay: { lines: ['broker down', 'retry later'], tone: 'warn' },
    broker: { msgs: [], tone: 'bad', badge: 'down' },
    arrows: { 'relay-outbox': 'ok', 'relay-broker': 'bad' },
    note: 'If the broker is down, the row simply stays in the outbox and is retried later. The event is never lost. The price is that delivery is at-least-once, so the same event can arrive twice.',
  },
  {
    line: 'the same event is delivered twice',
    result: { text: 'the consumer ignores the duplicate', tone: 'ok' },
    svc: { lines: ['done'], tone: 'ok' },
    transfers: [{ text: 'T-100, 50.00', tone: 'ok' }],
    outbox: [{ text: 'TransferCreated T-100', sent: true, tone: 'ok' }],
    broker: { msgs: [{ text: 'T-100 (1st)', tone: 'ok' }, { text: 'T-100 (2nd)', tone: 'warn' }], tone: 'warn', badge: 'delivered twice' },
    consumer: { lines: ['seen T-100:', 'skips the copy', '1 notification'], tone: 'ok', badge: 'idempotent' },
    arrows: { 'broker-consumer': 'ok' },
    note: 'So the consumer must be idempotent. It remembers the ids it has processed and ignores a duplicate. The outbox plus an idempotent consumer gives effectively-once processing without a distributed transaction.',
  },
];

export const MICROSERVICE_SCENES = [
  { id: 'circuit', label: 'Circuit breaker', title: 'Circuit breaker: stop calling a service that is failing', stage: BreakerStage, frames: breaker },
  { id: 'gateway', label: 'API gateway', title: 'API gateway and service discovery: one front door, moving services behind it', stage: MsBoardStage, frames: gateway },
  { id: 'outbox', label: 'Outbox pattern', title: 'Transactional outbox: update the database and publish the event reliably', stage: OutboxStage, frames: outbox },
];
