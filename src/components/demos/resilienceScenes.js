// Frame data for the "Resilience" walk-through.
// Every scene is drawn by MsBoardStage: timelines for timeouts and retries, the circuit breaker as a state machine
// with its window of recent calls, thread pools as slot grids, queues as strips of requests, and a screen whose
// sections load or fall back.

import { MsBoardStage } from './MsBoardStage.jsx';

const slots = (n, tone, t) => Array.from({ length: n }, () => ({ tone, t }));
const free = (n) => slots(n, 'free');
const ok = { t: '✓', tone: 'ok' };
const ko = { t: '✗', tone: 'bad' };

// ---- timeouts and retries -------------------------------------------------------------------------------
const tlSeconds = (payBar, mark) => ({
  id: 'tl',
  x: 20,
  y: 44,
  w: 620,
  t0: 0,
  t1: 10,
  ticks: [0, 2, 4, 6, 8, 10],
  unit: ' s',
  labelW: 130,
  title: 'One call from the payment service to the card service',
  lanes: [
    { label: 'Payment waits', bars: [payBar] },
    { label: 'Card service', bars: [{ a: 0, b: 10, t: 'slow: still working after 10 s', tone: 'warn' }] },
  ],
  marks: mark ? [mark] : [],
});

const storm = () => {
  const layer = (id, y, title, tone) => ({ id, x: 20, y, w: 140, title, tone });
  const calls = (id, y, n, title, tone) => ({ id: `${id}-g`, x: 190, y: y + 9, cols: 27, size: 14, gap: 3, title, items: slots(n, tone) });
  return {
    h: 330,
    line: '3 layers x 3 attempts each',
    result: { text: '1 request becomes 27 calls', tone: 'bad' },
    cards: [
      layer('gw', 40, 'API gateway', 'new'),
      layer('pay', 120, 'Payment service', 'warn'),
      layer('card', 200, 'Card service', 'warn'),
      layer('db', 280, 'Card database', 'bad'),
    ],
    grids: [
      calls('gw', 40, 1, 'The user sends 1 request', 'new'),
      calls('pay', 120, 3, 'Payment gets 3 calls (the gateway tries 3 times)', 'warn'),
      calls('card', 200, 9, 'Card service gets 9 calls (3 tries for each of the 3)', 'warn'),
      calls('db', 280, 27, 'The database gets 27 calls, just when it is struggling', 'bad'),
    ],
    arrows: [
      { from: 'gw', to: 'pay', fs: 'b', ts: 't', label: 'x3', tone: 'bad' },
      { from: 'pay', to: 'card', fs: 'b', ts: 't', label: 'x3', tone: 'bad' },
      { from: 'card', to: 'db', fs: 'b', ts: 't', label: 'x3', tone: 'bad' },
    ],
    note: 'Retries can multiply. Here three layers each try three times, so one user request becomes 3 x 3 x 3 = 27 calls at the bottom. This is a retry storm, and it hits the service exactly when it is weakest. Retry at one layer only, cap the attempts, and keep a retry budget (for example, at most 10 percent extra calls).',
  };
};

// ---- circuit breaker ------------------------------------------------------------------------------------
const breaker = ({ win, trial, state, focus, result, line, note }) => {
  const st = (id, x, y, title, lines, on, tone) => ({ id, x, y, w: 170, title, lines, tone: on ? tone : 'none', badge: on ? 'now' : undefined });
  return {
    h: 330,
    line,
    result,
    focus,
    strips: [
      { id: 'win', x: 20, y: 54, cell: 38, slots: 10, items: win, title: 'Sliding window: the last 10 calls' },
      { id: 'trial', x: 490, y: 54, cell: 46, slots: 3, items: trial, title: 'Trial calls (3 allowed)' },
    ],
    cards: [
      st('closed', 30, 150, 'Closed', ['calls go through', 'results are counted'], state === 'closed', 'ok'),
      st('open', 480, 150, 'Open', ['calls fail at once', 'or use the fallback'], state === 'open', 'bad'),
      st('half', 255, 250, 'Half-open', ['a few trial calls', 'are let through'], state === 'half', 'warn'),
    ],
    arrows: [
      { from: 'closed', to: 'open', fs: 'r', ts: 'l', ff: 0.35, tf: 0.35, label: 'failure rate ≥ 50%', tone: 'bad', ly: -10 },
      { from: 'open', to: 'half', fs: 'b', ts: 'r', ff: 0.8, tf: 0.75, label: 'after 30 s', tone: 'warn', lx: 34, ly: 6 },
      { from: 'half', to: 'open', fs: 'r', ts: 'b', ff: 0.3, tf: 0.2, label: 'a trial fails', tone: 'bad', lx: -20, ly: -24 },
      { from: 'half', to: 'closed', fs: 'l', ts: 'b', label: 'trials succeed', tone: 'ok', lx: -24, ly: 10 },
    ],
    note,
  };
};

// ---- bulkheads ------------------------------------------------------------------------------------------
const services = (cardTone, cardLines, accTone, accLines) => [
  { id: 'cardsvc', x: 480, y: 70, w: 180, title: 'Card service', lines: cardLines, tone: cardTone },
  { id: 'accsvc', x: 480, y: 190, w: 180, title: 'Account service', lines: accLines, tone: accTone },
];

// ---- load shedding --------------------------------------------------------------------------------------
const clients = { id: 'cl', x: 20, y: 120, w: 140, title: 'Clients', lines: ['3000 requests/s'], tone: 'new' };
const paySvc = (tone, lines) => ({ id: 'svc', x: 520, y: 120, w: 145, title: 'Payment service', lines, tone });

// ---- graceful degradation -------------------------------------------------------------------------------
const screen = (title) => ({ x: 14, y: 14, w: 300, h: 290, title });
const section = (id, y, title, lines, tone) => ({ id, x: 34, y, w: 260, title, lines, tone });
const svc = (id, y, title, lines, tone, shape) => ({ id, x: 450, y, w: 210, title, lines, tone, shape });

export const RESILIENCE_SCENES = [
  {
    id: 'timeouts',
    label: 'Timeouts and retries',
    title: 'Never wait forever, and retry carefully',
    stage: MsBoardStage,
    frames: [
      {
        h: 330,
        line: 'cardClient.limits(cardId);   // no timeout set',
        result: { text: 'every thread is stuck waiting', tone: 'bad' },
        timelines: [tlSeconds({ a: 0, b: 10, t: 'waiting, with no limit', tone: 'bad' })],
        grids: [{ id: 'pool', x: 170, y: 214, cols: 10, size: 28, gap: 6, title: 'Payment service threads', items: slots(10, 'bad', 'W'), sub: 'W = waiting for the card service. No thread is free.' }],
        note: 'The payment service calls the card service with no timeout. The card service is slow, not down. So every call waits, and each waiting call holds one thread of the payment service. Soon no thread is free.',
      },
      {
        h: 330,
        line: 'factory.setReadTimeout(Duration.ofSeconds(1));',
        result: { text: 'gives up after 1 s and frees the thread', tone: 'ok' },
        timelines: [tlSeconds({ a: 0, b: 1, t: '1 s', tone: 'ok' }, { at: 1, label: 'timeout: give up', tone: 'bad' })],
        grids: [{ id: 'pool', x: 170, y: 214, cols: 10, size: 28, gap: 6, title: 'Payment service threads', items: [...slots(2, 'ok', 'W'), ...free(8)], sub: 'Each thread waits at most 1 s, then it is free for other work.' }],
        note: 'Now the call has a timeout of one second. The payment service gives up quickly, frees its thread and returns an error or a fallback. The rule is simple: every remote call has a connect timeout and a read timeout, and together they fit inside the time the user will wait.',
      },
      {
        h: 330,
        line: 'retry: 3 attempts, backoff 100 ms then 200 ms, plus jitter',
        result: { text: 'attempt 3 succeeds', tone: 'ok' },
        timelines: [
          {
            id: 'retry',
            x: 20,
            y: 44,
            w: 620,
            t0: 0,
            t1: 1000,
            ticks: [0, 200, 400, 600, 800, 1000],
            unit: ' ms',
            labelW: 130,
            title: 'Three attempts of the same call',
            lanes: [
              { label: 'Attempts', bars: [{ a: 0, b: 150, t: 'try 1 ✗', tone: 'bad' }, { a: 250, b: 400, t: 'try 2 ✗', tone: 'bad' }, { a: 650, b: 800, t: 'try 3 ✓', tone: 'ok' }] },
              { label: 'Backoff wait', bars: [{ a: 150, b: 250, t: '100 ms', tone: 'warn' }, { a: 400, b: 650, t: '200 ms + jitter', tone: 'warn' }] },
            ],
          },
        ],
        cards: [
          { id: 'yes', x: 60, y: 214, w: 250, title: 'Retry these', lines: ['idempotent calls (safe to repeat)', 'timeouts, 503 and 429'], tone: 'ok' },
          { id: 'no', x: 370, y: 214, w: 250, title: 'Never retry these', lines: ['400, 401 and 404: they fail again', 'a POST with no idempotency key'], tone: 'bad' },
        ],
        note: 'Many failures are brief, so a retry often works. Wait longer before each retry (exponential backoff: 100 ms, then 200 ms, then 400 ms). Add a random part to each wait (jitter), so that many callers do not retry at the same moment. Retry only calls that are safe to repeat, which are called idempotent.',
      },
      storm(),
    ],
  },
  {
    id: 'breaker',
    label: 'Circuit breaker',
    title: 'Stop calling a service that keeps failing',
    stage: MsBoardStage,
    frames: [
      breaker({
        win: [ok, ok, ok, ko, ok, ok, ok, ok, ok, ok],
        trial: [],
        state: 'closed',
        focus: ['win', 'closed'],
        line: 'state: CLOSED',
        result: { text: '1 failure in 10 = 10%: stay closed', tone: 'ok' },
        note: 'Closed is the normal state. Calls go through to the card service. The breaker records the result of each call in a sliding window, here the last 10 calls. One failure in ten is only 10 percent, so nothing happens.',
      }),
      breaker({
        win: [ok, ko, ko, ok, ko, ko, ok, ko, ok, ko],
        trial: [],
        state: 'open',
        focus: ['win', 'closed', 'open'],
        line: 'state: CLOSED → OPEN',
        result: { text: '6 failures in 10 = 60%: open', tone: 'bad' },
        note: 'Now 6 of the last 10 calls failed. That passes the threshold of 50 percent, so the breaker opens. For the next 30 seconds no call is sent: each one fails at once or returns a fallback. The card service gets time to recover, and the caller keeps its threads.',
      }),
      breaker({
        win: [ok, ko, ko, ok, ko, ko, ok, ko, ok, ko],
        trial: [ok, ok],
        state: 'half',
        focus: ['open', 'half', 'trial'],
        line: 'state: OPEN → HALF-OPEN (30 s have passed)',
        result: { text: '2 of 3 trial calls succeeded so far', tone: 'warn' },
        note: 'After the 30 second wait, the breaker becomes half-open. It lets a few trial calls through to test the card service. If a trial call fails, the breaker opens again for another wait.',
      }),
      breaker({
        win: [],
        trial: [ok, ok, ok],
        state: 'closed',
        focus: ['half', 'closed', 'trial'],
        line: 'state: HALF-OPEN → CLOSED',
        result: { text: 'all 3 trials passed: closed again', tone: 'ok' },
        note: 'All three trial calls succeed, so the breaker closes, clears its window and normal traffic flows again. Tune one breaker per dependency: the window size, the threshold, the wait time and which errors count. A business error such as 404 or "insufficient funds" should not count as a failure.',
      }),
    ],
  },
  {
    id: 'bulkhead',
    label: 'Bulkheads',
    title: 'Keep one slow dependency from using all your resources',
    stage: MsBoardStage,
    frames: [
      {
        line: 'one shared pool of 50 threads for every outgoing call',
        result: { text: 'card calls hold 30 threads', tone: 'warn' },
        panels: [{ x: 14, y: 14, w: 330, h: 290, title: 'Payment service' }],
        grids: [{ id: 'shared', x: 34, y: 80, cols: 10, size: 22, gap: 6, title: 'Shared pool: 50 threads', items: [...slots(30, 'warn', 'C'), ...slots(4, 'ok', 'A'), ...free(16)], sub: 'C = waiting for card, A = account call' }],
        cards: services('warn', ['slow: 5 s per call'], 'ok', ['healthy and fast']),
        arrows: [
          { from: 'shared', to: 'cardsvc', ff: 0.3, label: 'holds threads', tone: 'warn' },
          { from: 'shared', to: 'accsvc', ff: 0.7, label: 'works for now', tone: 'ok' },
        ],
        note: 'The payment service has one shared pool of 50 threads for every call it makes. The card service becomes slow, and each card call now holds a thread for five seconds. Card calls already use 30 of the 50 threads.',
      },
      {
        line: 'one shared pool of 50 threads for every outgoing call',
        result: { text: 'pool exhausted: everything times out', tone: 'bad' },
        panels: [{ x: 14, y: 14, w: 330, h: 290, title: 'Payment service', tone: 'bad' }],
        grids: [{ id: 'shared', x: 34, y: 80, cols: 10, size: 22, gap: 6, title: 'Shared pool: 50 threads', items: slots(50, 'bad', 'C'), sub: 'All 50 threads wait for the card service.' }],
        cards: services('warn', ['slow: 5 s per call'], 'warn', ['healthy, but nobody', 'can call it']),
        arrows: [
          { from: 'shared', to: 'cardsvc', ff: 0.3, label: 'holds all threads', tone: 'bad' },
          { from: 'shared', to: 'accsvc', ff: 0.7, label: 'no free thread', tone: 'bad' },
        ],
        note: 'Soon all 50 threads wait for the card service. Now even calls to the healthy account service cannot get a thread. One slow dependency has stopped the whole payment service. This spreading failure is what a bulkhead prevents.',
      },
      {
        line: 'card calls: max 10 at once   account calls: max 20 at once',
        result: { text: 'each dependency has its own limit', tone: 'ok' },
        panels: [{ x: 14, y: 14, w: 330, h: 290, title: 'Payment service' }],
        grids: [
          { id: 'cardpool', x: 34, y: 80, cols: 10, size: 22, gap: 6, title: 'Card pool: max 10', items: [...slots(6, 'warn', 'C'), ...free(4)] },
          { id: 'accpool', x: 34, y: 190, cols: 10, size: 22, gap: 6, title: 'Account pool: max 20', items: [...slots(5, 'ok', 'A'), ...free(15)] },
        ],
        cards: services('warn', ['slow: 5 s per call'], 'ok', ['healthy and fast']),
        arrows: [
          { from: 'cardpool', to: 'cardsvc', label: 'card calls', tone: 'warn' },
          { from: 'accpool', to: 'accsvc', label: 'account calls', tone: 'ok' },
        ],
        note: 'A bulkhead gives each dependency its own small pool, or a cap on how many calls run at once. The name comes from the watertight walls inside a ship. Here card calls may use at most 10 threads, and account calls have their own 20.',
      },
      {
        line: 'card calls: max 10 at once   account calls: max 20 at once',
        result: { text: 'still responsive', tone: 'ok' },
        panels: [{ x: 14, y: 14, w: 330, h: 290, title: 'Payment service' }],
        grids: [
          { id: 'cardpool', x: 34, y: 80, cols: 10, size: 22, gap: 6, title: 'Card pool: max 10', items: slots(10, 'bad', 'C'), sub: 'Full: an 11th card call is rejected at once.' },
          { id: 'accpool', x: 34, y: 190, cols: 10, size: 22, gap: 6, title: 'Account pool: max 20', items: [...slots(7, 'ok', 'A'), ...free(13)] },
        ],
        cards: services('warn', ['slow: 5 s per call'], 'ok', ['still answers quickly']),
        arrows: [
          { from: 'cardpool', to: 'cardsvc', label: 'only 10 wait', tone: 'warn' },
          { from: 'accpool', to: 'accsvc', label: 'works normally', tone: 'ok' },
        ],
        note: 'Now the slow card service can fill only its own 10 threads. Extra card calls are rejected at once instead of waiting. Account calls still work, so the service keeps running with only the card feature degraded. Bulkheads, timeouts and breakers are used together.',
      },
    ],
  },
  {
    id: 'load',
    label: 'Load shedding',
    title: 'When overloaded, refuse some work to protect the rest',
    stage: MsBoardStage,
    frames: [
      {
        line: 'no limit on the request queue',
        result: { text: 'everyone waits, and the work is wasted', tone: 'bad' },
        cards: [clients, paySvc('warn', ['can serve 1000/s'])],
        strips: [{ id: 'q', x: 190, y: 130, cell: 30, items: slots(10, 'bad', 'r'), title: 'Request queue: no limit', sub: 'Grows by 2000 requests every second.' }],
        arrows: [
          { from: 'cl', to: 'q', tone: 'bad' },
          { from: 'q', to: 'svc', tone: 'warn' },
        ],
        texts: [{ x: 340, y: 250, t: 'A request now waits 8 s, but the client gave up after 2 s.', anchor: 'middle', tone: 'bad' }],
        note: 'A flood of requests arrives, three times more than the service can handle. With no limit, everything goes into the queue. The queue grows, each request waits longer than the client\'s timeout, and the service does work for callers that have already given up.',
      },
      {
        line: 'bounded queue (max 4); extra requests get 429',
        result: { text: '1000/s served well, 2000/s refused', tone: 'ok' },
        cards: [
          clients,
          { id: 'shed', x: 190, y: 110, w: 130, title: 'Load shedder', lines: ['queue full?', 'then refuse'], tone: 'ok' },
          paySvc('ok', ['serves 1000/s']),
          { id: 'rej', x: 170, y: 230, w: 170, title: 'Refused early', lines: ['429 Too Many Requests'], tone: 'warn' },
        ],
        strips: [{ id: 'q', x: 350, y: 132, cell: 34, slots: 4, items: slots(3, 'ok', 'r'), title: 'Queue: max 4' }],
        arrows: [
          { from: 'cl', to: 'shed', tone: 'new' },
          { from: 'shed', to: 'q', tone: 'ok' },
          { from: 'q', to: 'svc', tone: 'ok' },
          { from: 'shed', to: 'rej', fs: 'b', ts: 't', label: '2000/s', tone: 'warn', lx: 34 },
        ],
        note: 'Load shedding refuses extra requests early, with 429 (too many requests) or 503. The queue stays short, so the accepted requests are served quickly. Serving 1000 requests well and refusing 2000 is better than serving nobody.',
      },
      {
        line: 'shed by priority: payments first, reports last',
        result: { text: 'payments kept, reports refused', tone: 'ok' },
        cards: [
          { id: 'payreq', x: 20, y: 60, w: 150, title: 'Payment request', lines: ['high priority'], tone: 'ok' },
          { id: 'report', x: 20, y: 190, w: 150, title: 'Report export', lines: ['low priority'], tone: 'warn' },
          { id: 'shed', x: 210, y: 110, w: 130, title: 'Load shedder', lines: ['priority rules'], tone: 'ok' },
          paySvc('ok', ['serves payments']),
          { id: 'rej', x: 200, y: 230, w: 150, title: 'Refused', lines: ['429 + Retry-After: 2'], tone: 'warn' },
        ],
        strips: [{ id: 'q', x: 370, y: 132, cell: 34, slots: 4, items: slots(3, 'ok', 'pay') }],
        arrows: [
          { from: 'payreq', to: 'shed', ff: 0.5, tf: 0.3, tone: 'ok' },
          { from: 'report', to: 'shed', ff: 0.5, tf: 0.7, tone: 'warn' },
          { from: 'shed', to: 'q', tone: 'ok' },
          { from: 'q', to: 'svc', tone: 'ok' },
          { from: 'shed', to: 'rej', fs: 'b', ts: 't', label: 'reports', tone: 'warn', lx: 36 },
        ],
        note: 'Shed by priority. Payments and logins keep working, and reports, exports and background refreshes are refused first. A Retry-After header tells good clients when to try again. A rate limit per client also stops one noisy caller from using everyone\'s capacity.',
      },
      {
        line: 'backpressure: the consumer pulls only what it can handle',
        result: { text: 'the spike waits safely in the topic', tone: 'ok' },
        cards: [
          { id: 'prod', x: 20, y: 120, w: 140, title: 'Producer', lines: ['a burst of events'], tone: 'new' },
          { id: 'cons', x: 500, y: 110, w: 165, title: 'Consumer', lines: ['reads at its own pace'], tone: 'ok' },
          { id: 'auto', x: 500, y: 230, w: 165, title: 'Autoscaler', lines: ['adds instances in', 'about a minute'], tone: 'new' },
        ],
        strips: [{ id: 'topic', x: 190, y: 132, cell: 34, items: slots(8, 'new', 'e'), title: 'Kafka topic: holds the backlog' }],
        arrows: [
          { from: 'prod', to: 'topic', tone: 'new' },
          { from: 'cons', to: 'topic', fs: 'l', ts: 'r', ff: 0.5, label: 'pull', tone: 'ok', ly: -18 },
          { from: 'auto', to: 'cons', fs: 't', ts: 'b', label: 'scale out', tone: 'new', lx: 44 },
        ],
        note: 'Backpressure sends the pressure back to the producer instead of absorbing it. A full queue says "slow down", a reactive stream asks only for what it can process, and a consumer reads from a topic at its own pace. Autoscaling adds capacity later, but it takes time, so shedding and buffering cover the gap.',
      },
    ],
  },
  {
    id: 'degrade',
    label: 'Graceful degradation',
    title: 'Return less, not nothing',
    stage: MsBoardStage,
    frames: [
      {
        line: 'summary = balances + transactions + offers   // all or nothing',
        result: { text: 'the whole screen fails', tone: 'bad' },
        panels: [{ ...screen('Account summary screen'), tone: 'bad' }],
        cards: [
          section('s-bal', 56, 'Balances', ['not shown: page error'], 'bad'),
          section('s-tx', 136, 'Recent transactions', ['not shown: page error'], 'bad'),
          section('s-off', 216, 'Offers for you', ['not shown: page error'], 'bad'),
          svc('bal', 56, 'Balance service', ['healthy'], 'ok'),
          svc('tx', 136, 'Transaction service', ['healthy'], 'ok'),
          svc('off', 216, 'Offers service', ['down'], 'bad', ),
        ],
        arrows: [
          { from: 's-bal', to: 'bal', label: 'OK', tone: 'ok' },
          { from: 's-tx', to: 'tx', label: 'OK', tone: 'ok' },
          { from: 's-off', to: 'off', label: 'error', tone: 'bad' },
        ],
        note: 'The account summary screen needs balances, recent transactions and offers, from three services. The offers service is down. If the page waits for all three, the whole screen fails because of its least important part.',
      },
      {
        line: 'balances: required   offers: optional, fall back to an empty list',
        result: { text: 'the page loads without offers', tone: 'ok' },
        panels: [screen('Account summary screen')],
        cards: [
          section('s-bal', 56, 'Balances', ['Savings 1 200.00'], 'ok'),
          section('s-tx', 136, 'Recent transactions', ['3 shown'], 'ok'),
          section('s-off', 216, 'Offers for you', ['Offers are unavailable now.'], 'warn'),
          svc('bal', 56, 'Balance service', ['essential'], 'ok'),
          svc('tx', 136, 'Transaction service', ['essential'], 'ok'),
          svc('off', 216, 'Offers service', ['down, optional'], 'bad'),
        ],
        arrows: [
          { from: 's-bal', to: 'bal', label: 'OK', tone: 'ok' },
          { from: 's-tx', to: 'tx', label: 'OK', tone: 'ok' },
          { from: 's-off', to: 'off', label: 'fallback: empty', tone: 'warn' },
        ],
        note: 'Graceful degradation separates essential data from optional data. Balances are essential: if they fail, the call fails. Offers are optional: if they fail, the page is returned without them and the section says they are unavailable.',
      },
      {
        line: 'rates service down → use yesterday\'s rates from the cache',
        result: { text: 'stale, but safe and useful', tone: 'warn' },
        panels: [screen('Payment quote screen')],
        cards: [
          section('s-rate', 56, 'Exchange rate', ['1 USD = 1.35 SGD', 'from cache: yesterday'], 'warn'),
          section('s-quote', 156, 'Quote', ['100 USD costs 135.00 SGD'], 'ok'),
          svc('rates', 40, 'Rates service', ['down'], 'bad'),
          svc('cache', 120, 'Redis cache', ['yesterday\'s rates'], 'warn', 'db'),
        ],
        arrows: [
          { from: 's-rate', to: 'rates', ff: 0.3, label: 'fails', tone: 'bad' },
          { from: 's-rate', to: 'cache', ff: 0.75, label: 'fallback', tone: 'warn' },
        ],
        texts: [
          { x: 34, y: 262, t: 'Never fall back to something unsafe,', tone: 'bad' },
          { x: 34, y: 280, t: 'such as skipping the fraud check.', tone: 'bad' },
        ],
        note: 'Other fallbacks are a cached value (stale but useful, like yesterday\'s exchange rates), a default value, queueing the action and telling the user it is pending, or a simpler feature. Choose fallbacks with the business. Never choose an unsafe one, such as approving a payment because the fraud service is down.',
      },
    ],
  },
];
