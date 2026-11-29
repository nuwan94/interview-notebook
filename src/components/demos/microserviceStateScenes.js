// Frame data for the "State management in microservices" walk-through, drawn by MsBoardStage:
// services as cards, databases as cylinders, event logs as strips of cells, and the key and workflow tables with their rows.

import { MsBoardStage } from './MsBoardStage.jsx';

const c = (id, x, y, w, title, lines, tone = 'none', badge, shape) => ({ id, x, y, w, title, lines, tone, badge, shape });
const m = (t, tone = 'none') => ({ t, tone });

/* ---------- stateless ---------- */
const stateless = [
  {
    h: 260,
    line: 'POST /login',
    result: { text: 'works while there is one instance', tone: 'ok' },
    cards: [c('u', 30, 95, 170, 'Customer', ['logs in'], 'new'), c('a', 400, 95, 220, 'Instance A', ['session in local memory'], 'warn', 'stateful')],
    arrows: [{ from: 'u', to: 'a', label: 'login', tone: 'ok', ly: -10 }],
    note: 'A user logs in to a service that stores the session in its own memory. Instance A remembers who the user is. This works while there is only one instance.',
  },
  {
    h: 300,
    line: 'GET /balance   (second request)',
    result: { text: 'instance B has no session: logged out', tone: 'bad' },
    focus: ['l', 'c'],
    cards: [
      c('u', 20, 115, 140, 'Customer', ['next request'], 'new'),
      c('l', 230, 115, 140, 'Load balancer', ['round robin'], 'none'),
      c('a', 470, 30, 190, 'Instance A', ['has the session'], 'warn'),
      c('c', 470, 200, 190, 'Instance B', ['no session'], 'bad', 'logged out'),
    ],
    arrows: [
      { from: 'u', to: 'l', tone: 'ok' },
      { from: 'l', to: 'c', fs: 'r', ts: 'l', ff: 0.8, label: 'routed here', tone: 'bad', ly: 14 },
      { from: 'l', to: 'a', fs: 'r', ts: 'l', ff: 0.2, label: 'not here', tone: 'none', ly: -10 },
    ],
    note: 'Now the service is scaled to two instances behind a load balancer. The next request goes to instance B, which has never seen this user, so the customer is asked to log in again. State in local memory does not survive scaling out.',
  },
  {
    h: 260,
    line: 'sticky sessions: always instance A',
    result: { text: 'instance A crashes, sessions lost', tone: 'bad' },
    cards: [
      c('u', 20, 95, 150, 'Customer', ['always routed to A'], 'new'),
      c('l', 250, 95, 150, 'Load balancer', ['sticky by cookie'], 'warn', 'sticky'),
      c('a', 480, 95, 180, 'Instance A', ['crashes', 'sessions lost'], 'bad', 'down'),
    ],
    arrows: [{ from: 'u', to: 'l', tone: 'ok' }, { from: 'l', to: 'a', label: 'pinned', tone: 'bad', ly: -10 }],
    note: 'Sticky sessions send the same customer to the same instance every time. It works, but it is fragile. If instance A restarts or is removed during a deployment, every session on it is lost. The load can also become uneven.',
  },
  {
    h: 320,
    line: 'sessions in a shared store',
    result: { text: 'instances are interchangeable', tone: 'ok' },
    cards: [
      c('l', 20, 125, 140, 'Load balancer', ['any instance'], 'none'),
      c('a', 250, 40, 150, 'Instance A', ['stateless'], 'ok'),
      c('c', 250, 215, 150, 'Instance B', ['stateless'], 'ok'),
      c('r', 490, 120, 170, 'Redis', ['session store', 'TTL 30 minutes'], 'ok', 'shared', 'db'),
    ],
    arrows: [
      { from: 'l', to: 'a', fs: 'r', ts: 'l', ff: 0.3, label: 'request', tone: 'ok', ly: -10 },
      { from: 'l', to: 'c', fs: 'r', ts: 'l', ff: 0.7, label: 'request', tone: 'ok', ly: 14 },
      { from: 'a', to: 'r', fs: 'r', ts: 'l', tf: 0.3, label: 'read', tone: 'ok', ly: -10 },
      { from: 'c', to: 'r', fs: 'r', ts: 'l', tf: 0.7, label: 'read', tone: 'ok', ly: 14 },
    ],
    note: 'The usual fix is to keep the session outside the service, in a shared store such as Redis. Any instance can read it, so instances are interchangeable and can be added, removed or restarted freely. The service itself becomes stateless.',
  },
  {
    h: 260,
    line: 'Authorization: Bearer <JWT>',
    result: { text: 'no session lookup at all', tone: 'ok' },
    cards: [
      c('u', 20, 95, 170, 'Customer', ['sends the JWT with each call'], 'new', 'token'),
      c('a', 260, 95, 190, 'Payment service', ['verifies the signature', 'no session lookup'], 'ok', 'stateless'),
      c('k', 510, 95, 160, 'Identity provider', ['signs tokens', 'publishes keys'], 'none'),
    ],
    arrows: [{ from: 'u', to: 'a', label: 'JWT', tone: 'ok', ly: -10 }, { from: 'a', to: 'k', label: 'keys', tone: 'ok', ly: -10 }],
    note: 'Another option is to put the state in the request itself. The client holds a signed token (a JWT) and every service verifies the signature, so there is no session store to read. The cost is that a token cannot easily be revoked before it expires.',
  },
];

/* ---------- where state lives ---------- */
const where = [
  {
    h: 240,
    line: 'POST /transfers',
    result: { text: 'request state: memory only', tone: 'ok' },
    cards: [c('c', 30, 85, 170, 'Client call', ['POST /transfers'], 'new'), c('s', 400, 85, 220, 'Transfer service', ['variables of this request'], 'ok', 'in memory')],
    arrows: [{ from: 'c', to: 's', label: 'handled', tone: 'ok', ly: -10 }],
    note: 'Start with a simple rule: ask what the state is for and how long it must live. Request state, such as the parsed input of one call, lives only in memory and disappears with the request.',
  },
  {
    h: 290,
    line: 'balance = 80.00',
    result: { text: 'business data: the owner database', tone: 'ok' },
    cards: [
      c('o', 20, 60, 150, 'Other service', ['asks through the API'], 'none'),
      c('s', 250, 120, 150, 'Account service', ['owns accounts'], 'ok'),
      c('d', 490, 105, 170, 'Account database', ['source of truth', 'ACID'], 'ok', 'durable', 'db'),
    ],
    arrows: [{ from: 'o', to: 's', fs: 'r', ts: 't', label: 'API call', tone: 'ok', ly: -10 }, { from: 's', to: 'd', label: 'reads and writes', tone: 'ok', ly: -10 }],
    note: 'Business data, such as accounts and balances, must survive crashes and be correct. It lives in the service\'s own database. No other service reads that database directly. Other services ask through its API or through events.',
  },
  {
    h: 300,
    line: 'session, counter, cache entry',
    result: { text: 'shared and disposable', tone: 'warn' },
    cards: [
      c('a', 30, 40, 170, 'Instance A', ['stateless'], 'ok'),
      c('c', 30, 190, 170, 'Instance B', ['stateless'], 'ok'),
      c('r', 420, 110, 240, 'Redis', ['sessions, counters, cache'], 'warn', 'disposable', 'db'),
    ],
    arrows: [
      { from: 'a', to: 'r', fs: 'r', ts: 'l', tf: 0.3, label: 'read, write', tone: 'ok', ly: -10 },
      { from: 'c', to: 'r', fs: 'r', ts: 'l', tf: 0.7, label: 'read, write', tone: 'ok', ly: 14 },
    ],
    note: 'Shared, disposable state, such as sessions, rate-limit counters and cached lookups, lives in a fast shared store like Redis. If it is lost, users log in again or the cache fills again. So it must never be the only copy of important data.',
  },
  {
    h: 290,
    line: 'transfer 91 is at step 2 of 3',
    result: { text: 'workflow state: a saved record', tone: 'ok' },
    cards: [c('o', 20, 100, 160, 'Orchestrator', ['runs the transfer steps'], 'new'), c('s', 500, 100, 160, 'Ledger service', ['step 2'], 'none')],
    tables: [{ id: 'w', x: 230, y: 195, title: 'workflow table (durable)', cols: [{ t: 'transfer', w: 90 }, { t: 'step', w: 100 }], rows: [{ cells: ['91', '2 of 3'], tone: 'ok' }] }],
    arrows: [{ from: 'o', to: 's', label: 'next command', tone: 'ok', ly: -10 }, { from: 'o', to: 'w', fs: 'b', ts: 't', tone: 'ok' }],
    note: 'The state of a long-running process, such as a money transfer that spans several services, is stored as a record that says which step it is on. A saga or a workflow engine keeps it in a database, so the process can continue after a restart.',
  },
  {
    h: 320,
    line: 'publish PaymentCompleted',
    result: { text: 'other services keep their own copy', tone: 'ok' },
    cards: [
      c('p', 20, 125, 150, 'Payment service', ['publishes events'], 'new'),
      c('n', 500, 40, 160, 'Notification service', ['keeps what it needs'], 'none'),
      c('r', 500, 215, 160, 'Reporting service', ['own read copy'], 'none'),
    ],
    strips: [{ id: 'k', x: 230, y: 137, cell: 56, slots: 3, items: [m('pay-1', 'ok'), m('pay-2', 'ok')], title: 'Kafka topic: payment-completed' }],
    arrows: [
      { from: 'p', to: 'k', label: 'publish', tone: 'ok', ly: -10 },
      { from: 'k', to: 'n', fs: 'r', ts: 'l', ff: 0.3, label: 'consume', tone: 'ok', ly: -10 },
      { from: 'k', to: 'r', fs: 'r', ts: 'l', ff: 0.7, label: 'consume', tone: 'ok', ly: 14 },
    ],
    note: 'State that other services need to react to is published as events through a broker, so each service keeps its own copy of what it needs. The log of events can also be the state itself, which is the idea behind event sourcing.',
  },
];

/* ---------- idempotency ---------- */
const keyTable = (rows) => ({ id: 'k', x: 260, y: 40, title: 'key table (unique key)', cols: [{ t: 'key', w: 60 }, { t: 'result', w: 130 }], rows });
const idem = [
  {
    h: 300,
    line: 'POST /payments 50.00   (and a retry)',
    result: { text: 'debited twice: 100.00', tone: 'bad' },
    cards: [
      c('c', 20, 105, 170, 'Mobile app', ['POST /payments 50.00', 'the response was lost'], 'new'),
      c('p', 250, 105, 170, 'Payment service', ['no duplicate check'], 'bad'),
      c('l', 490, 95, 170, 'Ledger', ['debited twice', 'balance down 100.00'], 'bad', 'wrong', 'db'),
    ],
    arrows: [{ from: 'c', to: 'p', label: 'twice', tone: 'bad', ly: -10 }, { from: 'p', to: 'l', label: '2 debits', tone: 'bad', ly: -10 }],
    note: 'A client sends a payment and the service processes it, but the response is lost on the network. The client does not know it succeeded, so it retries. Without protection the service treats the retry as a new payment.',
  },
  {
    h: 260,
    line: 'Idempotency-Key: 7f3a',
    result: { text: 'the key names the intent', tone: 'ok' },
    cards: [
      c('c', 30, 90, 190, 'Mobile app', ['Idempotency-Key: 7f3a'], 'new', 'same key'),
      c('p', 400, 90, 230, 'Payment service', ['checks the key first'], 'ok'),
    ],
    arrows: [{ from: 'c', to: 'p', label: 'attempt 1 and 2', tone: 'ok', ly: -10 }],
    note: 'The fix is an idempotency key. The client creates a unique key for the payment and sends it as a header on every attempt, including retries. The key identifies the intent, not the HTTP call.',
  },
  {
    h: 330,
    line: 'attempt 1: key not seen',
    result: { text: 'the payment happens once', tone: 'ok' },
    focus: ['p', 'k', 'l'],
    cards: [
      c('p', 20, 105, 170, 'Payment service', ['first attempt'], 'ok'),
      c('l', 490, 200, 170, 'Ledger', ['debited once', '50.00'], 'ok', undefined, 'db'),
    ],
    tables: [keyTable([{ cells: ['7f3a', 'done, 50.00'], tone: 'new' }])],
    arrows: [
      { from: 'p', to: 'k', fs: 'r', ts: 'l', label: 'insert key', tone: 'ok', ly: -10 },
      { from: 'p', to: 'l', fs: 'b', ts: 'l', label: 'debit, same transaction', tone: 'ok', lx: 40, ly: 14 },
    ],
    note: 'On the first attempt the service stores the key with the result in a table that has a unique constraint on the key. This happens in the same transaction as the debit. The payment happens once.',
  },
  {
    h: 330,
    line: 'attempt 2: key 7f3a already stored',
    result: { text: 'the saved answer is returned', tone: 'ok' },
    focus: ['p', 'k'],
    cards: [
      c('c', 20, 40, 170, 'Mobile app', ['retry, same key'], 'new'),
      c('p', 20, 170, 170, 'Payment service', ['key already seen'], 'ok'),
      c('l', 490, 200, 170, 'Ledger', ['not touched again', '50.00'], 'none', undefined, 'db'),
    ],
    tables: [keyTable([{ cells: ['7f3a', 'done, 50.00'], tone: 'ok' }])],
    arrows: [
      { from: 'c', to: 'p', fs: 'b', ts: 't', label: 'retry', tone: 'ok', lx: 28 },
      { from: 'p', to: 'k', fs: 'r', ts: 'l', label: 'lookup, hit', tone: 'ok', ly: -10 },
    ],
    note: 'On the retry the service finds the key already stored and returns the saved response without charging again. The client gets the same answer as if the first call had worked.',
  },
  {
    h: 300,
    line: 'two identical requests at once',
    result: { text: 'the unique constraint lets one win', tone: 'warn' },
    cards: [
      c('r1', 20, 40, 170, 'Request 1', ['inserts the key'], 'ok', 'wins'),
      c('r2', 20, 170, 170, 'Request 2', ['the insert fails'], 'warn', 'blocked'),
    ],
    tables: [{ id: 'k', x: 300, y: 110, title: 'key table (unique key)', cols: [{ t: 'key', w: 70 }, { t: 'status', w: 130 }], rows: [{ cells: ['7f3a', 'owned by request 1'], tone: 'ok' }] }],
    arrows: [
      { from: 'r1', to: 'k', fs: 'r', ts: 'l', tf: 0.3, label: 'insert', tone: 'ok', ly: -10 },
      { from: 'r2', to: 'k', fs: 'r', ts: 'l', tf: 0.7, label: 'insert', tone: 'bad', ly: 14 },
    ],
    note: 'Two identical requests can also arrive at the same moment. The unique constraint lets only one insert win. The other waits or gets a conflict response. Message consumers need the same protection, because brokers deliver at least once.',
  },
];

/* ---------- event sourcing and CQRS ---------- */
const events = [
  {
    h: 280,
    line: 'UPDATE account SET balance = 80',
    result: { text: 'the old values are gone', tone: 'warn' },
    cards: [c('s', 30, 105, 170, 'Account service', ['update balance'], 'new')],
    tables: [{ id: 't', x: 340, y: 95, title: 'account table', cols: [{ t: 'id', w: 60 }, { t: 'balance', w: 160 }], rows: [{ cells: ['A', '80.00 (was 100.00)'], tone: 'warn' }] }],
    arrows: [{ from: 's', to: 't', label: 'overwrite', tone: 'warn', ly: -10 }],
    note: 'Normally an account row stores only the current balance, and each update overwrites the last one. The history is gone unless you add an audit table yourself.',
  },
  {
    h: 300,
    line: 'withdraw(20)  ->  Withdrawn 20',
    result: { text: 'append an event, never edit one', tone: 'ok' },
    cards: [c('c', 20, 115, 130, 'Command', ['withdraw 20'], 'new'), c('a', 220, 115, 170, 'Account aggregate', ['checks the rules'], 'ok')],
    strips: [{ id: 'e', x: 450, y: 125, cell: 66, slots: 3, items: [m('+100'), m('-20', 'new')], title: 'Event store (append only)' }],
    arrows: [{ from: 'c', to: 'a', tone: 'ok' }, { from: 'a', to: 'e', label: 'append', tone: 'ok', ly: -10 }],
    note: 'With event sourcing the service does not store the balance. It appends events such as Deposited 100 and Withdrawn 20 to an event store. The events are never changed. The current state is what you get by replaying them.',
  },
  {
    h: 330,
    line: 'load snapshot, replay the rest',
    result: { text: 'fast: snapshot + 100 events', tone: 'ok' },
    cards: [c('n', 20, 40, 190, 'Snapshot', ['balance at event 4900'], 'new', 'fast'), c('a', 20, 200, 190, 'Account aggregate', ['snapshot + last 100 events'], 'ok')],
    strips: [{ id: 'e', x: 300, y: 130, cell: 62, slots: 5, items: [m('1..4900', 'none'), m('4901', 'ok'), m('4902', 'ok'), m('...', 'ok'), m('5000', 'ok')], title: 'Event store: events 1 to 5000' }],
    arrows: [
      { from: 'n', to: 'a', fs: 'b', ts: 't', label: 'load', tone: 'ok', lx: 24 },
      { from: 'e', to: 'a', fs: 'b', ts: 'r', label: 'replay the rest', tone: 'ok', lx: 40 },
    ],
    note: 'Replaying a long history on every request is slow, so the service saves a snapshot every so often. To rebuild an account it loads the latest snapshot and replays only the events after it.',
  },
  {
    h: 330,
    line: 'projector: events -> read model',
    result: { text: 'queries read only the view', tone: 'ok' },
    cards: [c('p', 280, 40, 150, 'Projector', ['builds the view'], 'new'), c('q', 500, 215, 160, 'Query API', ['GET /balance'], 'none')],
    strips: [{ id: 'e', x: 20, y: 52, cell: 66, slots: 3, items: [m('+100', 'ok'), m('-20', 'ok')], title: 'Event store (source of truth)' }],
    tables: [{ id: 'v', x: 250, y: 190, title: 'read model (fast reads)', cols: [{ t: 'customer', w: 90 }, { t: 'balance', w: 100 }], rows: [{ cells: ['Alice', '80.00'], tone: 'ok' }] }],
    arrows: [
      { from: 'e', to: 'p', label: 'events', tone: 'ok', ly: -10 },
      { from: 'p', to: 'v', fs: 'b', ts: 't', label: 'update', tone: 'ok', lx: 28 },
      { from: 'q', to: 'v', fs: 'l', ts: 'r', label: 'read', tone: 'ok', ly: -10 },
    ],
    note: 'CQRS separates the write side from the read side. Events update a read model that is shaped for screens, for example a table of balances per customer. Queries use only that model, so reads and writes can be scaled and stored differently.',
  },
  {
    h: 300,
    line: 'Deposited 100 at 10:00:00',
    result: { text: 'the read model lags a little', tone: 'warn' },
    cards: [c('u', 20, 190, 170, 'Customer', ['refreshes the screen'], 'new')],
    strips: [{ id: 'e', x: 20, y: 60, cell: 76, slots: 3, items: [m('+100', 'ok')], title: 'Event store' }],
    tables: [{ id: 'v', x: 300, y: 125, title: 'read model (lagging)', cols: [{ t: 'customer', w: 90 }, { t: 'balance', w: 120 }], rows: [{ cells: ['Alice', '80.00 (old)'], tone: 'warn' }] }],
    arrows: [
      { from: 'e', to: 'v', fs: 'r', ts: 't', label: 'projected a moment later', tone: 'warn', lx: 30, ly: -10 },
      { from: 'u', to: 'v', label: 'reads the old value', tone: 'warn', ly: -10 },
    ],
    note: 'The price is eventual consistency. The read model lags a little behind the events, so a customer may not see a deposit for a moment. It also adds more parts to run, and event schemas that must be versioned. Use it where history and audit matter, not by default.',
  },
];

/* ---------- Kubernetes ---------- */
const k8s = [
  {
    h: 260,
    line: 'kubectl delete pod payment-7d9',
    result: { text: 'the pod disk goes with it', tone: 'warn' },
    cards: [c('d', 30, 90, 190, 'Deployment', ['3 identical pods'], 'new'), c('p', 400, 90, 230, 'Pod', ['local disk is temporary'], 'warn', 'disposable')],
    arrows: [{ from: 'd', to: 'p', label: 'creates, replaces', tone: 'ok', ly: -10 }],
    note: 'A Deployment runs identical pods that can be killed and replaced at any time. Anything written to a pod\'s own filesystem is lost with it, so a stateless service needs no special storage.',
  },
  {
    h: 280,
    line: 'volumeMounts: /data',
    result: { text: 'the volume outlives the pod', tone: 'ok' },
    cards: [
      c('p', 20, 90, 150, 'Pod', ['mounts /data'], 'new'),
      c('c', 250, 90, 150, 'Volume claim', ['asks for 20 GB'], 'ok'),
      c('v', 490, 80, 170, 'Persistent volume', ['a disk that outlives', 'the pod'], 'ok', 'durable', 'db'),
    ],
    arrows: [{ from: 'p', to: 'c', label: 'mounts', tone: 'ok', ly: -10 }, { from: 'c', to: 'v', label: 'bound to', tone: 'ok', ly: -10 }],
    note: 'For data that must survive a restart, a pod claims a persistent volume. The claim is separate from the pod, so when the pod is deleted the volume and its data stay.',
  },
  {
    h: 330,
    line: 'StatefulSet: db with 3 replicas',
    result: { text: 'stable names, one volume each', tone: 'ok' },
    cards: [
      c('s', 20, 125, 150, 'StatefulSet', ['db, 3 replicas'], 'new'),
      c('a', 260, 20, 140, 'db-0', ['primary'], 'ok'),
      c('b', 260, 125, 140, 'db-1', ['replica'], 'ok'),
      c('e', 260, 230, 140, 'db-2', ['replica'], 'ok'),
      c('v0', 500, 15, 150, 'volume 0', ['db-0 data'], 'ok', undefined, 'db'),
      c('v1', 500, 120, 150, 'volume 1', ['db-1 data'], 'ok', undefined, 'db'),
      c('v2', 500, 225, 150, 'volume 2', ['db-2 data'], 'ok', undefined, 'db'),
    ],
    arrows: [
      { from: 's', to: 'a', fs: 'r', ts: 'l', ff: 0.2, tone: 'ok' },
      { from: 's', to: 'b', tone: 'ok' },
      { from: 's', to: 'e', fs: 'r', ts: 'l', ff: 0.8, tone: 'ok' },
      { from: 'a', to: 'v0', tone: 'ok' },
      { from: 'b', to: 'v1', tone: 'ok' },
      { from: 'e', to: 'v2', tone: 'ok' },
    ],
    note: 'A StatefulSet is for databases and brokers. Its pods get stable names (db-0, db-1, db-2), start in order, and each keeps its own volume. If db-1 is rescheduled it comes back with the same name and the same data.',
  },
  {
    h: 320,
    line: 'managed database, managed Redis',
    result: { text: 'the cluster keeps only stateless pods', tone: 'ok' },
    cards: [
      c('a', 20, 125, 190, 'Payment service', ['pods, stateless'], 'ok'),
      c('m', 470, 40, 190, 'Managed database', ['backups and failover', 'handled for you'], 'ok', 'managed', 'db'),
      c('r', 470, 205, 190, 'Managed Redis', ['sessions and cache'], 'ok', 'managed', 'db'),
    ],
    arrows: [
      { from: 'a', to: 'm', fs: 'r', ts: 'l', ff: 0.3, label: 'SQL', tone: 'ok', ly: -10 },
      { from: 'a', to: 'r', fs: 'r', ts: 'l', ff: 0.7, label: 'cache', tone: 'ok', ly: 14 },
    ],
    note: 'Running a database yourself also means you run backups, failover and upgrades. Many teams keep stateful systems outside the cluster, as managed services, and keep only the stateless services inside it.',
  },
];

export const MICROSERVICE_STATE_SCENES = [
  { id: 'stateless', label: 'Keeping services stateless', title: 'Why a service should not keep user state in its own memory', stage: MsBoardStage, frames: stateless },
  { id: 'where', label: 'Where state lives', title: 'Each kind of state has a natural home', stage: MsBoardStage, frames: where },
  { id: 'idempotency', label: 'Retries and idempotency', title: 'A retried payment must not be charged twice', stage: MsBoardStage, frames: idem },
  { id: 'events', label: 'Event sourcing and CQRS', title: 'Store the changes as events, and read from a separate view', stage: MsBoardStage, frames: events },
  { id: 'kubernetes', label: 'Stateful workloads', title: 'Pods are disposable, so their data must live elsewhere', stage: MsBoardStage, frames: k8s },
];
