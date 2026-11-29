// Frame data for the messaging walk-through. Broker-agnostic.
// Every scene is drawn by MsBoardStage: queues and subscriptions as strips of message cells, consumers as cards,
// and the consumer's database tables, so you can see where each message is and what it changed.

import { MsBoardStage } from './MsBoardStage.jsx';

const m = (t, tone = 'none') => ({ t, tone });

// ---- acknowledgement scene: the queue, two consumers and the consumer's tables ----------------------------
const ackQueue = (items, sub) => ({ id: 'q', x: 20, y: 90, cell: 44, slots: 3, items, title: 'Queue in the broker', sub });
const consumer = (id, y, title, lines, tone) => ({ id, x: 240, y, w: 180, title, lines, tone });
const accounts = (balance, tone) => ({
  id: 'acc',
  x: 470,
  y: 60,
  title: 'accounts (consumer database)',
  cols: [{ t: 'account', w: 80 }, { t: 'balance', w: 110 }],
  rows: [{ cells: ['A', balance], tone }],
});

// ---- dead-letter scene ----------------------------------------------------------------------------------
const mainQ = (items) => ({ id: 'main', x: 20, y: 70, cell: 48, slots: 4, items, title: 'Payment queue' });
const dlqTable = (rows) => ({
  id: 'dlq',
  x: 440,
  y: 200,
  title: 'Dead-letter queue',
  cols: [{ t: 'message', w: 70 }, { t: 'error', w: 90 }, { t: 'tries', w: 60 }],
  rows,
});

export const MESSAGING_SCENES = [
  {
    id: 'models',
    label: 'Queue vs publish/subscribe',
    title: 'A queue gives each message to one consumer. Publish/subscribe gives every subscriber its own copy',
    stage: MsBoardStage,
    frames: [
      {
        line: 'queue.send(m1); queue.send(m2); ...',
        result: { text: 'the producer does not wait', tone: 'ok' },
        cards: [{ id: 'prod', x: 20, y: 120, w: 150, title: 'Producer', lines: ['sends 4 tasks'], tone: 'new' }],
        strips: [{ id: 'q', x: 220, y: 134, cell: 48, slots: 6, items: [m('m1', 'new'), m('m2', 'new'), m('m3', 'new'), m('m4', 'new')], title: 'Task queue', sub: 'Messages wait here until a consumer takes them.' }],
        arrows: [{ from: 'prod', to: 'q', tone: 'new' }],
        note: 'A producer puts messages on a queue and moves on. It does not know who will process them or when, and it does not wait for an answer.',
      },
      {
        line: 'two consumers read the same queue',
        result: { text: 'each message goes to exactly one consumer', tone: 'ok' },
        focus: ['q', 'c1', 'c2'],
        cards: [
          { id: 'prod', x: 20, y: 120, w: 150, title: 'Producer', lines: ['sends 4 tasks'], tone: 'none' },
          { id: 'c1', x: 500, y: 50, w: 160, title: 'Consumer 1', lines: ['working on m1'], tone: 'new' },
          { id: 'c2', x: 500, y: 200, w: 160, title: 'Consumer 2', lines: ['working on m2'], tone: 'new' },
        ],
        strips: [{ id: 'q', x: 220, y: 134, cell: 48, slots: 4, items: [m('m3', 'new'), m('m4', 'new')], title: 'Task queue' }],
        arrows: [
          { from: 'prod', to: 'q', tone: 'new' },
          { from: 'q', to: 'c1', label: 'm1', tone: 'ok' },
          { from: 'q', to: 'c2', label: 'm2', tone: 'ok' },
        ],
        note: 'Two consumers read from the same queue. They are called competing consumers. Each message goes to only one of them, so adding consumers shares the work. This is how you scale processing and absorb bursts.',
      },
      {
        line: 'topic.publish(new TransferCompleted("T-17"));',
        result: { text: 'every subscription gets its own copy', tone: 'ok' },
        cards: [
          { id: 'pub', x: 20, y: 134, w: 140, title: 'Transfer service', lines: ['publishes once'], tone: 'new' },
          { id: 'topic', x: 200, y: 134, w: 140, title: 'Transfers topic', lines: ['copies to each'], tone: 'ok' },
          { id: 'led', x: 500, y: 40, w: 160, title: 'Ledger service', tone: 'ok' },
          { id: 'not', x: 500, y: 142, w: 160, title: 'Notification service', tone: 'ok' },
          { id: 'aud', x: 500, y: 244, w: 160, title: 'Audit service', tone: 'ok' },
        ],
        strips: [
          { id: 's1', x: 380, y: 42, cell: 44, slots: 2, items: [m('T-17', 'new')], title: 'ledger sub' },
          { id: 's2', x: 380, y: 144, cell: 44, slots: 2, items: [m('T-17', 'new')], title: 'notify sub' },
          { id: 's3', x: 380, y: 246, cell: 44, slots: 2, items: [m('T-17', 'new')], title: 'audit sub' },
        ],
        arrows: [
          { from: 'pub', to: 'topic', tone: 'new' },
          { from: 'topic', to: 's1', ff: 0.25, tone: 'ok' },
          { from: 'topic', to: 's2', tone: 'ok' },
          { from: 'topic', to: 's3', ff: 0.75, tone: 'ok' },
          { from: 's1', to: 'led', tone: 'ok' },
          { from: 's2', to: 'not', tone: 'ok' },
          { from: 's3', to: 'aud', tone: 'ok' },
        ],
        note: 'Publish/subscribe works differently. A publisher announces a fact, TransferCompleted, to a topic. Each interested service has its own subscription and gets its own copy. The publisher does not know the subscribers, so you can add a new one without changing it.',
      },
      {
        line: 'notification-service runs 2 instances on one subscription',
        result: { text: 'the 2 instances share the copies', tone: 'ok' },
        cards: [
          { id: 'topic', x: 20, y: 134, w: 140, title: 'Transfers topic', lines: ['T-17, T-18'], tone: 'ok' },
          { id: 'na', x: 480, y: 40, w: 180, title: 'Notification A', lines: ['takes T-17'], tone: 'new' },
          { id: 'nb', x: 480, y: 130, w: 180, title: 'Notification B', lines: ['takes T-18'], tone: 'new' },
          { id: 'led', x: 480, y: 238, w: 180, title: 'Ledger service', lines: ['gets both, in order'], tone: 'ok' },
        ],
        strips: [
          { id: 'sn', x: 220, y: 100, cell: 50, slots: 3, items: [m('T-17', 'new'), m('T-18', 'new')], title: 'notification subscription' },
          { id: 'sl', x: 220, y: 248, cell: 50, slots: 3, items: [m('T-17', 'new'), m('T-18', 'new')], title: 'ledger subscription' },
        ],
        arrows: [
          { from: 'topic', to: 'sn', ff: 0.3, tone: 'ok' },
          { from: 'topic', to: 'sl', ff: 0.7, tone: 'ok' },
          { from: 'sn', to: 'na', ff: 0.3, label: 'T-17', tone: 'ok' },
          { from: 'sn', to: 'nb', ff: 0.7, label: 'T-18', tone: 'ok' },
          { from: 'sl', to: 'led', tone: 'ok' },
        ],
        note: 'The two models combine. Each subscribing service has its own queue, and the instances of that service compete on it. This is a consumer group. So two Notification instances share the notification copies, while the Ledger still gets every message.',
      },
    ],
  },
  {
    id: 'ack',
    label: 'Acknowledgement and duplicates',
    title: 'At-least-once delivery: a lost acknowledgement means the message is delivered again',
    stage: MsBoardStage,
    frames: [
      {
        line: 'm7 = "debit account A by 50"',
        result: { text: 'delivered, not yet acknowledged', tone: 'warn' },
        strips: [ackQueue([m('m7', 'warn'), m('m8'), m('m9')], 'm7 stays until it is acked.')],
        cards: [consumer('c1', 60, 'Consumer 1', ['received m7'], 'new'), consumer('c2', 210, 'Consumer 2', ['idle'], 'none')],
        tables: [accounts('100.00', 'none')],
        arrows: [{ from: 'q', to: 'c1', label: 'deliver m7', tone: 'ok', ly: -12 }],
        note: 'The broker delivers message m7, "debit account A by 50", to Consumer 1. It does not delete the message yet. It keeps m7 as "not acknowledged" until the consumer confirms it is done.',
      },
      {
        line: 'UPDATE accounts SET balance = 50 ...; COMMIT;   then the crash',
        result: { text: 'the work is done, but no ack is sent', tone: 'bad' },
        strips: [ackQueue([m('m7', 'warn'), m('m8'), m('m9')], 'Still waiting for an ack.')],
        cards: [consumer('c1', 60, 'Consumer 1', ['debit committed', 'crashed before the ack'], 'bad'), consumer('c2', 210, 'Consumer 2', ['idle'], 'none')],
        tables: [accounts('50.00', 'ok')],
        arrows: [{ from: 'c1', to: 'acc', label: 'debit 50', tone: 'ok' }],
        note: 'Consumer 1 does the work: the debit is committed in its database. Then it crashes before it can send the acknowledgement. The broker knows nothing about the debit.',
      },
      {
        line: 'connection lost → the broker delivers m7 again',
        result: { text: 'at-least-once: a duplicate', tone: 'warn' },
        strips: [ackQueue([m('m7', 'warn'), m('m8'), m('m9')], 'Delivered for the second time.')],
        cards: [consumer('c1', 60, 'Consumer 1', ['down'], 'bad'), consumer('c2', 210, 'Consumer 2', ['received m7 again'], 'new')],
        tables: [accounts('50.00', 'ok')],
        arrows: [{ from: 'q', to: 'c2', label: 'deliver m7 again', tone: 'warn', lx: 10, ly: 10 }],
        note: 'The connection closes, or a time limit passes, so the broker assumes m7 was not handled. It delivers m7 again, this time to Consumer 2. This is at-least-once delivery. It is safer than losing a message, but duplicates are normal.',
      },
      {
        line: 'Consumer 2 runs the debit again',
        result: { text: 'the customer paid twice', tone: 'bad' },
        strips: [ackQueue([m('m8'), m('m9')])],
        cards: [consumer('c1', 60, 'Consumer 1', ['down'], 'bad'), consumer('c2', 210, 'Consumer 2', ['debits again'], 'bad')],
        tables: [accounts('0.00', 'bad')],
        arrows: [{ from: 'c2', to: 'acc', label: 'debit 50 again', tone: 'bad', lx: 10 }],
        note: 'If Consumer 2 simply runs the debit again, the account is debited twice: 100 instead of 50. The consumer must be idempotent, which means handling the same message twice has the same effect as handling it once.',
      },
      {
        line: 'if (processed.contains("m7")) { ack(); return; }',
        result: { text: 'handled once, delivered twice', tone: 'ok' },
        strips: [ackQueue([m('m8'), m('m9')], 'm7 is acked and removed.')],
        cards: [consumer('c1', 60, 'Consumer 1', ['down'], 'bad'), consumer('c2', 210, 'Consumer 2', ['m7 already done:', 'skip it, then ack'], 'ok')],
        tables: [
          accounts('50.00', 'ok'),
          { id: 'done', x: 470, y: 200, title: 'processed_messages', cols: [{ t: 'message id', w: 90 }, { t: 'at', w: 100 }], rows: [{ cells: ['m7', '10:02:11'], tone: 'ok' }] },
        ],
        arrows: [
          { from: 'c2', to: 'done', label: 'look up m7', tone: 'ok' },
          { from: 'c2', to: 'q', fs: 'l', ts: 'b', label: 'ack', tone: 'ok' },
        ],
        note: 'The fix is an idempotent receiver. Consumer 1 had saved "m7 processed" in the same transaction as the debit. Consumer 2 looks up m7, finds it, skips the work and only sends the ack. The debit happens once, even though the message arrived twice.',
      },
    ],
  },
  {
    id: 'dlq',
    label: 'Retries and dead letters',
    title: 'A poison message must not block the queue: retry with backoff, then park it',
    stage: MsBoardStage,
    frames: [
      {
        line: 'm9 = { "amount": 50, "acc   // broken JSON',
        result: { text: 'attempt 1 fails', tone: 'bad' },
        strips: [mainQ([m('m9', 'bad'), m('m10'), m('m11')])],
        cards: [{ id: 'cons', x: 270, y: 56, w: 160, title: 'Consumer', lines: ['parse error on m9'], tone: 'bad' }],
        tables: [dlqTable([])],
        arrows: [{ from: 'main', to: 'cons', label: 'm9', tone: 'bad', ly: -12 }],
        note: 'Message m9 has a broken payload, so every attempt to process it throws an exception. If the broker sent it back at once and forever, it would block the consumer and waste CPU. Such a message is called a poison message.',
      },
      {
        line: 'retry after 1 s, then 10 s, then 1 min',
        result: { text: 'm9 waits; other messages keep flowing', tone: 'warn' },
        strips: [mainQ([m('m11', 'ok'), m('m12', 'ok')]), { id: 'retry', x: 20, y: 214, cell: 48, slots: 3, items: [m('m9', 'warn')], title: 'Retry queue: m9 waits 10 s' }],
        cards: [{ id: 'cons', x: 270, y: 56, w: 160, title: 'Consumer', lines: ['processes m10 and m11'], tone: 'ok' }],
        tables: [dlqTable([])],
        arrows: [
          { from: 'main', to: 'cons', tone: 'ok' },
          { from: 'cons', to: 'retry', fs: 'b', ts: 'r', label: 'm9: try later', tone: 'warn', lx: 30 },
          { from: 'retry', to: 'main', fs: 't', ts: 'b', ff: 0.3, tf: 0.3, label: 'after 10 s', tone: 'ok', lx: 44 },
        ],
        note: 'Retries are spaced out with exponential backoff, for example 1 s, then 10 s, then 1 minute. A delay or retry queue holds the message meanwhile. A short problem, such as a database that is briefly down, gets time to recover. Other messages keep flowing.',
      },
      {
        line: 'attempt 3 fails → move m9 to the dead-letter queue',
        result: { text: 'the main queue is healthy again', tone: 'ok' },
        strips: [mainQ([m('m12', 'ok'), m('m13', 'ok')]), { id: 'retry', x: 20, y: 214, cell: 48, slots: 3, items: [], title: 'Retry queue' }],
        cards: [{ id: 'cons', x: 270, y: 56, w: 160, title: 'Consumer', lines: ['gives up on m9'], tone: 'warn' }],
        tables: [dlqTable([{ cells: ['m9', 'bad JSON', '3'], tone: 'bad' }])],
        arrows: [
          { from: 'main', to: 'cons', tone: 'ok' },
          { from: 'cons', to: 'dlq', fs: 'r', ts: 't', ff: 0.6, label: 'after 3 tries', tone: 'bad', lx: 10 },
        ],
        note: 'After the maximum number of attempts, the message moves to a dead-letter queue. Headers record the error and the number of attempts. The main queue is healthy again.',
      },
      {
        line: 'alert: dead-letter queue depth = 1',
        result: { text: 'fixed and redriven', tone: 'ok' },
        strips: [mainQ([m('m9', 'ok'), m('m14', 'ok')])],
        cards: [
          { id: 'cons', x: 270, y: 56, w: 160, title: 'Consumer', lines: ['processes m9 now'], tone: 'ok' },
          { id: 'eng', x: 470, y: 46, w: 190, title: 'Engineer', lines: ['fixes the bug', 'redrives m9'], tone: 'new' },
        ],
        tables: [dlqTable([{ cells: ['m9', 'bad JSON', '3'], tone: 'none', strike: true }])],
        arrows: [
          { from: 'eng', to: 'dlq', fs: 'b', ts: 't', ff: 0.6, tf: 0.6, label: 'inspect', tone: 'new', lx: 30 },
          { from: 'dlq', to: 'main', fs: 'l', ts: 'b', label: 'redrive m9', tone: 'ok', lx: -10, ly: 10 },
          { from: 'main', to: 'cons', tone: 'ok' },
        ],
        note: 'An alert fires on the depth of the dead-letter queue. An engineer looks at the message, fixes the bug or the data, and redrives m9 back to the main queue. Never ignore a dead-letter queue.',
      },
    ],
  },
  {
    id: 'ordering',
    label: 'Ordering',
    title: 'Order is only kept per queue or per key, and parallel consumers can break it',
    stage: MsBoardStage,
    frames: [
      {
        line: '1: deposit 100 to A   then   2: withdraw 50 from A',
        result: { text: 'sent in the right order', tone: 'ok' },
        cards: [
          { id: 'prod', x: 20, y: 124, w: 150, title: 'Producer', lines: ['account A, in order'], tone: 'new' },
          { id: 'c1', x: 480, y: 50, w: 180, title: 'Consumer 1', lines: ['takes msg 1 (slow)'], tone: 'new' },
          { id: 'c2', x: 480, y: 200, w: 180, title: 'Consumer 2', lines: ['takes msg 2 (fast)'], tone: 'new' },
        ],
        strips: [{ id: 'q', x: 220, y: 136, cell: 70, slots: 3, items: [m('1: +100', 'new'), m('2: -50', 'new')], title: 'Task queue' }],
        arrows: [
          { from: 'prod', to: 'q', tone: 'new' },
          { from: 'q', to: 'c1', label: 'msg 1', tone: 'ok' },
          { from: 'q', to: 'c2', label: 'msg 2', tone: 'ok' },
        ],
        note: 'Two messages about account A are sent in order: deposit 100, then withdraw 50. Two consumers compete on the same queue and work in parallel.',
      },
      {
        line: 'Consumer 2 finishes first',
        result: { text: 'the withdrawal is rejected', tone: 'bad' },
        cards: [
          { id: 'c2', x: 20, y: 50, w: 190, title: 'Consumer 2 (fast)', lines: ['withdraw 50 first'], tone: 'bad' },
          { id: 'c1', x: 20, y: 190, w: 190, title: 'Consumer 1 (slow)', lines: ['deposit 100 arrives late'], tone: 'warn' },
        ],
        tables: [
          {
            id: 'acct',
            x: 270,
            y: 110,
            title: 'What account A sees, in time order',
            cols: [{ t: 'when', w: 60 }, { t: 'message', w: 110 }, { t: 'result', w: 220 }],
            rows: [
              { cells: ['1st', 'withdraw 50', 'rejected: balance is 0'], tone: 'bad' },
              { cells: ['2nd', 'deposit 100', 'balance 100'], tone: 'warn' },
            ],
          },
        ],
        arrows: [
          { from: 'c2', to: 'acct', tf: 0.5, tone: 'bad' },
          { from: 'c1', to: 'acct', tf: 0.83, tone: 'warn' },
        ],
        note: 'Consumer 2 finishes first. The withdrawal is applied before the deposit, and it is rejected for insufficient funds. Competing consumers break ordering, and the result now depends on timing.',
      },
      {
        line: 'send(key = "A", message)   // partition = hash(key)',
        result: { text: 'account A stays in order', tone: 'ok' },
        cards: [
          { id: 'prod', x: 20, y: 124, w: 150, title: 'Producer', lines: ['key = account id'], tone: 'new' },
          { id: 'c1', x: 480, y: 54, w: 180, title: 'Consumer 1', lines: ['owns partition 1:', 'msg 1, then msg 2'], tone: 'ok' },
          { id: 'c2', x: 480, y: 204, w: 180, title: 'Consumer 2', lines: ['owns partition 2'], tone: 'ok' },
        ],
        strips: [
          { id: 'p1', x: 220, y: 70, cell: 70, slots: 3, items: [m('A +100', 'ok'), m('A -50', 'ok')], title: 'Partition 1: account A' },
          { id: 'p2', x: 220, y: 220, cell: 70, slots: 3, items: [m('B +20'), m('C -5')], title: 'Partition 2: other accounts' },
        ],
        arrows: [
          { from: 'prod', to: 'p1', ff: 0.3, tone: 'new' },
          { from: 'prod', to: 'p2', ff: 0.7, tone: 'new' },
          { from: 'p1', to: 'c1', tone: 'ok' },
          { from: 'p2', to: 'c2', tone: 'ok' },
        ],
        note: 'The fix is to route by key. All messages with the same key, here the account id, go to the same partition and are handled by one consumer at a time. Messages for one account stay in order, and different accounts still run in parallel.',
      },
      {
        line: 'msg 1 failed and is retried after msg 2',
        result: { text: 'gap found: v2 is parked', tone: 'warn' },
        cards: [
          { id: 'prod', x: 20, y: 124, w: 150, title: 'Producer', lines: ['key = account id'], tone: 'none' },
          { id: 'c1', x: 480, y: 54, w: 180, title: 'Consumer 1', lines: ['last applied: v0', 'v2 arrives: park it'], tone: 'warn' },
          { id: 'c2', x: 480, y: 204, w: 180, title: 'Consumer 2', lines: ['owns partition 2'], tone: 'none' },
        ],
        strips: [
          { id: 'p1', x: 220, y: 70, cell: 70, slots: 3, items: [m('v2 -50', 'warn'), m('v1 +100', 'new')], title: 'Partition 1: account A', sub: 'v1 comes back after its retry.' },
          { id: 'p2', x: 220, y: 220, cell: 70, slots: 3, items: [m('B +20'), m('C -5')], title: 'Partition 2: other accounts' },
        ],
        focus: ['p1', 'c1'],
        arrows: [
          { from: 'prod', to: 'p1', ff: 0.3, tone: 'new' },
          { from: 'prod', to: 'p2', ff: 0.7, tone: 'new' },
          { from: 'p1', to: 'c1', tone: 'warn' },
          { from: 'p2', to: 'c2', tone: 'ok' },
        ],
        note: 'Retries can still change the order. If msg 1 fails and is retried later, msg 2 overtakes it. Defend with a version or sequence number in each message. A consumer that sees a gap waits for the missing one, and it ignores an older version.',
      },
    ],
  },
];
