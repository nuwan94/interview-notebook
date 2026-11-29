// Frame data for the "Event sourcing and CQRS" walk-through.
// The first scene (commands and events) is a flow between parts, so it stays a box-and-arrow graph.
// The other scenes are about the stream itself, so EsStreamStage draws the stream as a row of event cards,
// with the parts that read or write it above and markers (such as "the read model is here") below.
// tone: ok | bad | warn | new | none.

import { EsStreamStage } from './EsStreamStage.jsx';

const b = (id, title, lines = [], tone, badge) => ({ id, title, lines, tone, badge });
const d = (from, to, label, tone) => ({ from, to, label, tone });

// stage helpers: ev(version, text, tone), act(id, title, lines, tone, centre x, badge), ar(from, to, tone, label)
const ev = (v, text, tone, extra = {}) => ({ v, text, tone, ...extra });
const act = (id, title, lines, tone, cx, badge, dim) => ({ id, title, lines, tone, cx, badge, dim });
const ar = (from, to, tone, label, dy) => ({ from, to, tone, label, dy });

const opened = ev('v1', 'AccountOpened', 'ok');
const dep100 = ev('v2', 'MoneyDeposited\n100', 'ok');
const wd20 = ev('v3', 'MoneyWithdrawn\n20', 'ok');
const ACCOUNT = 'Event stream: account-42';
const ALL = 'Event store: all events, by position';

export const EVENT_SOURCING_SCENES = [
  {
    id: 'commands',
    label: 'Commands and events',
    title: 'A command is a request, and an event is a fact',
    frames: [
      {
        note: 'A command is a request to do something, so its name is an order: WithdrawMoney. It can be refused. The caller sends it to the aggregate, the one object that owns the rules for an account.',
        boxes: [b('c', 'Command', ['WithdrawMoney 20'], 'new', 'request'), b('a', 'Account aggregate', ['loads its past events', 'checks the rules'], 'ok')],
        deps: [d('Command', 'Account aggregate', 'handle', 'ok')],
      },
      {
        note: 'To decide, the aggregate rebuilds its state from the events stored for this account. The balance is 100, so a withdrawal of 20 is allowed.',
        boxes: [b('e', 'Event store', ['Opened', 'Deposited 100'], 'ok', 'history'), b('a', 'Account aggregate', ['balance = 100', 'withdraw 20 is allowed'], 'ok'), b('c', 'Command', ['WithdrawMoney 20'], 'new')],
        deps: [d('Event store', 'Account aggregate', 'load events', 'ok'), d('Command', 'Account aggregate', 'handle', 'ok')],
      },
      {
        note: 'The rules allow it, so the aggregate produces an event in the past tense: MoneyWithdrawn. An event is a fact that already happened, so it is never changed or deleted. It is appended to the event store.',
        boxes: [b('a', 'Account aggregate', ['rules passed'], 'ok'), b('e', 'Event store', ['Opened', 'Deposited 100', 'MoneyWithdrawn 20'], 'ok', 'appended')],
        deps: [d('Account aggregate', 'Event store', 'append event', 'ok')],
      },
      {
        note: 'If the rules fail, the command is rejected and nothing is stored. Here the balance is only 10. Rejecting a command is normal, and it leaves no trace in the event history.',
        boxes: [b('c', 'Command', ['WithdrawMoney 20'], 'new'), b('a', 'Account aggregate', ['balance = 10', 'insufficient funds'], 'bad', 'rejected'), b('e', 'Event store', ['nothing appended'], 'none')],
        deps: [d('Command', 'Account aggregate', 'handle', 'bad'), d('Account aggregate', 'Event store', 'no event', 'none')],
      },
      {
        note: 'Once the event is stored, it is published so that other parts of the system can react. The event bus delivers it to listeners such as notifications and read models. The write side does not know who listens.',
        boxes: [b('e', 'Event store', ['MoneyWithdrawn 20'], 'ok'), b('x', 'Event bus', ['publishes the event'], 'new'), b('n', 'Notification service', ['SMS: you spent 20'], 'none'), b('r', 'Read model', ['updates the balance view'], 'none')],
        deps: [d('Event store', 'Event bus', 'publish', 'ok'), d('Event bus', 'Notification service', 'deliver', 'ok'), d('Event bus', 'Read model', 'deliver', 'ok')],
      },
    ],
  },
  {
    id: 'store',
    label: 'The event store',
    title: 'Each aggregate has one append-only stream, and the version number stops two writers',
    stage: EsStreamStage,
    frames: [
      {
        line: 'PRIMARY KEY (stream_id, version)',
        stream: ACCOUNT,
        events: [opened, dep100, wd20],
        actors: [],
        arrows: [],
        note: 'The event store keeps one ordered stream of events per aggregate. Here it is every event of account 42, in the order they happened, each with a version number: 1, 2, 3. It is append-only: no update and no delete.',
      },
      {
        line: 'both requests: INSERT (account-42, version 4)',
        stream: ACCOUNT,
        events: [opened, dep100, wd20, ev('v4', '?', 'new', { ghost: true })],
        actors: [act('a', 'Request A', ['read up to v3', 'wants to write v4'], 'new', 360), act('c', 'Request B', ['read up to v3', 'wants to write v4'], 'new', 530)],
        arrows: [ar('a', 3, 'new', 'append v4', -14), ar('c', 3, 'new', 'append v4', 14)],
        note: 'Two requests handle the same account at the same moment. Both read the stream up to version 3, and both decide to append version 4.',
      },
      {
        line: 'INSERT (account-42, 4)  -- runs twice',
        result: { text: 'B gets a conflict', tone: 'bad' },
        stream: ACCOUNT,
        events: [opened, dep100, wd20, ev('v4', 'MoneyWithdrawn\n30', 'ok')],
        actors: [act('a', 'Request A', ['append v4: stored'], 'ok', 360, 'wins'), act('c', 'Request B', ['append v4: conflict'], 'bad', 530, 'rejected')],
        arrows: [ar('a', 3, 'ok', 'stored', -14), ar('c', 3, 'bad', 'v4 exists', 14)],
        note: 'The stream id and the version together form a unique key. The first append of version 4 succeeds. The second fails with a conflict, because it was decided from an old view of the history. This is optimistic concurrency with an expected version.',
      },
      {
        line: 'reload, decide again, INSERT (account-42, 5)',
        result: { text: 'stored as v5', tone: 'ok' },
        stream: ACCOUNT,
        events: [opened, dep100, wd20, ev('v4', 'MoneyWithdrawn\n30', 'ok'), ev('v5', 'MoneyWithdrawn\n20', 'new')],
        actors: [act('c', 'Request B', ['reloaded up to v4', 'rules still allow it'], 'new', 540, 'retry')],
        arrows: [ar('c', 4, 'ok', 'append v5')],
        note: 'Request B reloads the stream, which now includes version 4. It runs the rules again, and the withdrawal is still allowed, so it appends version 5. Nothing is lost, and nobody overwrote anybody.',
      },
      {
        line: 'load = snapshot + the events after it',
        stream: ACCOUNT,
        events: [ev('v1 ... v4900', 'replaced by\nthe snapshot', 'none', { dim: true }), ev('v4901', 'MoneyDeposited\n10', 'ok'), ev('...', '98 more\nevents', 'ok'), ev('v5000', 'MoneyWithdrawn\n5', 'ok')],
        actors: [act('s', 'Snapshot', ['state at v4900'], 'new', 100, 'cache'), act('g', 'Account aggregate', ['snapshot, then 100 events'], 'ok', 420)],
        arrows: [ar('s', 'g', 'new', 'load first'), ar(1, 'g', 'ok', 'replay the rest')],
        marks: [{ at: 0, label: 'no need to replay these', tone: 'none' }],
        note: 'Replaying thousands of events for every command would be slow. A snapshot stores the state at some version, here 4900. The aggregate loads the snapshot, then replays only the 100 events after it. A snapshot is only an optimisation, so it can be deleted and rebuilt.',
      },
    ],
  },
  {
    id: 'projections',
    label: 'Read models',
    title: 'Read models are built from the events, and can be rebuilt from them',
    stage: EsStreamStage,
    frames: [
      {
        line: 'projector: event -> row in a read table',
        stream: ALL,
        events: [ev('#1', 'AccountOpened\nacc 42', 'ok'), ev('#2', 'MoneyDeposited\n100', 'ok'), ev('#3', 'MoneyWithdrawn\n20', 'ok')],
        actors: [act('p', 'Balance projector', ['turns events into rows'], 'new', 300), act('v', 'Balance view', ['account 42: 80.00'], 'ok', 540, 'read model')],
        arrows: [ar(2, 'p', 'ok', 'events'), ar('p', 'v', 'ok', 'upsert')],
        marks: [{ at: 2, label: 'checkpoint = #3', tone: 'ok' }],
        note: 'The event stream is hard to query directly. A question such as "which accounts are overdrawn?" would mean replaying everything. So listeners called projectors turn the events into tables shaped for one question. These tables are called read models. The projector remembers how far it has read, called its checkpoint.',
      },
      {
        line: 'one event, many read models',
        stream: ALL,
        events: [ev('#1', 'AccountOpened\nacc 42', 'ok'), ev('#2', 'MoneyDeposited\n100', 'ok'), ev('#3', 'MoneyWithdrawn\n20', 'new')],
        actors: [act('s', 'Statement table', ['PostgreSQL'], 'ok', 110), act('i', 'Search index', ['Elasticsearch'], 'ok', 320), act('r', 'Redis cache', ['mobile balance'], 'ok', 530)],
        arrows: [ar(2, 's', 'ok'), ar(2, 'i', 'ok'), ar(2, 'r', 'ok')],
        note: 'One set of events can feed many read models, each in the store that suits it. A relational table holds statements, a search index serves transaction search, and a cache holds the mobile balance. Each one is a different view of the same facts.',
      },
      {
        line: 'if (position <= checkpoint) return;',
        result: { text: 'skipped: already applied', tone: 'ok' },
        stream: ALL,
        events: [ev('#1', 'AccountOpened\nacc 42', 'ok'), ev('#2', 'MoneyDeposited\n100', 'ok'), ev('#3', 'MoneyWithdrawn\n20 (again)', 'warn')],
        actors: [act('p', 'Balance projector', ['#3 is not after #3', 'so skip it'], 'ok', 320, 'idempotent'), act('k', 'Checkpoint', ['balance: #3'], 'ok', 540)],
        arrows: [ar(2, 'p', 'warn', 'delivered twice'), ar('p', 'k', 'ok', 'compare')],
        marks: [{ at: 2, label: 'checkpoint = #3', tone: 'ok' }],
        note: 'Events are delivered at least once, so a projector can see the same event twice. It saves its checkpoint in the same transaction as the update. When event #3 arrives again, #3 is not after the checkpoint, so the projector skips it. The balance stays correct.',
      },
      {
        line: 'TRUNCATE balance_view; checkpoint = 0; replay',
        result: { text: 'correct again', tone: 'ok' },
        stream: ALL,
        events: [ev('#1', 'AccountOpened\nacc 42', 'ok'), ev('#2', 'MoneyDeposited\n100', 'ok'), ev('#3', 'MoneyWithdrawn\n20', 'ok')],
        actors: [act('p', 'New projector', ['fixed logic'], 'new', 200), act('v', 'Rebuilt view', ['account 42: 80.00'], 'ok', 470, 'rebuilt')],
        arrows: [ar(0, 'p', 'new', 'replay all'), ar('p', 'v', 'ok', 'write')],
        marks: [{ at: 0, label: 'checkpoint reset: start again from #1', tone: 'new' }],
        note: 'A bug in a projector, or a new question nobody planned for, is not a disaster. Delete the read model, reset the checkpoint to zero and replay every event. The read model is rebuilt from the source of truth.',
      },
    ],
  },
  {
    id: 'consistency',
    label: 'Eventual consistency',
    title: 'The read side can be a moment behind the write side',
    stage: EsStreamStage,
    frames: [
      {
        line: 'deposit 100, then reload the screen at once',
        result: { text: 'the screen shows the old balance', tone: 'warn' },
        stream: ACCOUNT,
        events: [opened, dep100, wd20, ev('v4', 'MoneyDeposited\n100', 'new')],
        actors: [act('u', 'Customer', ['deposits 100', 'reloads the screen'], 'new', 120), act('v', 'Balance view', ['still shows 80.00'], 'warn', 480, 'stale')],
        arrows: [ar('u', 3, 'ok', 'command'), ar('u', 'v', 'warn', 'query')],
        marks: [{ at: 2, label: 'the view is still at v3', tone: 'warn' }],
        note: 'A customer deposits 100, and the screen reloads the balance straight away. The event is stored at once as version 4. But the read model is updated a moment later, so the screen still shows 80.00.',
      },
      {
        line: 'projector applies v4',
        result: { text: 'both sides agree again', tone: 'ok' },
        stream: ACCOUNT,
        events: [opened, dep100, wd20, ev('v4', 'MoneyDeposited\n100', 'ok')],
        actors: [act('p', 'Balance projector', ['applies v4'], 'new', 200), act('v', 'Balance view', ['now shows 180.00'], 'ok', 480, 'caught up')],
        arrows: [ar(3, 'p', 'ok', 'event'), ar('p', 'v', 'ok', 'update')],
        marks: [{ at: 3, label: 'the view is at v4', tone: 'ok' }],
        note: 'The projector catches up, usually within milliseconds, and the view now shows 180.00. The system is eventually consistent: the two sides agree after a short delay, not at the same instant.',
      },
      {
        line: 'GET /balance?minVersion=4',
        result: { text: 'the query waits until the view is fresh', tone: 'ok' },
        stream: ACCOUNT,
        events: [opened, dep100, wd20, ev('v4', 'MoneyDeposited\n100', 'ok')],
        actors: [act('u', 'Customer', ['command returned v4'], 'new', 110), act('q', 'Query API', ['waits for view at v4'], 'ok', 330), act('v', 'Balance view', ['at v4: 180.00'], 'ok', 540)],
        arrows: [ar('u', 'q', 'ok', 'min v4'), ar('q', 'v', 'ok', 'read')],
        marks: [{ at: 3, label: 'answer once the view reaches v4', tone: 'ok' }],
        note: 'One fix is to return the new version number with the command result. The query then asks for a balance of at least that version. The read side waits briefly, or answers "still updating", until it has caught up.',
      },
      {
        line: 'show pending; approve from the aggregate',
        stream: ACCOUNT,
        events: [opened, dep100, wd20, ev('v4', 'MoneyDeposited\n100', 'ok')],
        actors: [act('v', 'Balance view', ['for display only'], 'warn', 110), act('u', 'Customer', ['sees 180.00 (pending)'], 'new', 320, 'optimistic UI'), act('g', 'Account aggregate', ['exact balance', 'for approvals'], 'ok', 540, 'exact')],
        arrows: [ar('u', 'v', 'warn', 'show'), ar('u', 'g', 'ok', 'approve'), ar(3, 'g', 'ok', 'replay')],
        note: 'Another fix is in the user interface. Show the new balance straight away from the command response, mark it as pending, and replace it when the read model confirms it. For decisions that must be exact, such as approving a payment, read from the write side, never from a view that may lag.',
      },
    ],
  },
  {
    id: 'evolution',
    label: 'Changing events',
    title: 'You cannot edit history, so you add to it',
    stage: EsStreamStage,
    frames: [
      {
        line: 'never UPDATE or DELETE an event',
        result: { text: 'history shows the mistake and the fix', tone: 'ok' },
        stream: ACCOUNT,
        events: [opened, ev('v2', 'MoneyDeposited\n1000', 'ok'), ev('v3', 'MoneyWithdrawn\n200', 'bad'), ev('v4', 'Withdrawal\nReversed 200', 'new'), ev('v5', 'MoneyWithdrawn\n20', 'new')],
        actors: [],
        arrows: [],
        marks: [{ at: 2, label: 'typo: meant 20', tone: 'bad' }, { at: 4, label: 'the fix is added', tone: 'new' }],
        note: 'A wrong event cannot be edited, because other services and read models have already used it. You fix a mistake by appending new events that correct it, here a reversal and then the right withdrawal. The history shows both the mistake and the fix, which is what auditors want.',
      },
      {
        line: 'schema 2 adds a currency field',
        stream: ACCOUNT,
        events: [opened, ev('v2 schema 1', 'Deposited\namount only', 'warn'), ev('v3 schema 1', 'Deposited\namount only', 'warn'), ev('...', 'years\nlater', 'none'), ev('v9 schema 2', 'Deposited\n+ currency', 'new')],
        actors: [],
        arrows: [],
        marks: [{ at: 1, label: 'old shape, stored years ago', tone: 'warn' }, { at: 4, label: 'new shape', tone: 'new' }],
        note: 'The shape of an event changes over time. Schema 1 of MoneyDeposited has only an amount. Schema 2 adds a currency. The old events stay in the store in their old shape forever.',
      },
      {
        line: 'upcast(schema 1) -> schema 2',
        result: { text: 'stored events are untouched', tone: 'ok' },
        stream: ACCOUNT,
        events: [opened, ev('v2 schema 1', 'Deposited\namount only', 'warn'), ev('v3 schema 1', 'Deposited\namount only', 'warn'), ev('...', 'years\nlater', 'none'), ev('v9 schema 2', 'Deposited\n+ currency', 'ok')],
        actors: [act('up', 'Upcaster', ['adds currency = SGD'], 'new', 200, 'converts'), act('h', 'Event handler', ['sees only schema 2'], 'ok', 480)],
        arrows: [ar(1, 'up', 'warn', 'read'), ar('up', 'h', 'ok', 'schema 2')],
        note: 'An upcaster converts an old event into the current shape while it is read. Here schema 1 becomes schema 2 with a default currency of SGD. The code that handles events only needs to know the newest shape, and the stored events stay as they are.',
      },
      {
        line: 'delete the key of customer 42',
        result: { text: 'events stay, personal data is unreadable', tone: 'ok' },
        stream: 'Event stream: customer-42',
        events: [ev('v1', 'CustomerJoined\n(encrypted)', 'bad'), ev('v2', 'MoneyDeposited\n100', 'ok'), ev('v3', 'AddressChanged\n(encrypted)', 'bad')],
        actors: [act('c', 'Customer', ['asks to be forgotten'], 'none', 130), act('k', 'Key vault', ['key for customer 42'], 'bad', 450, 'deleted')],
        arrows: [ar('c', 'k', 'bad', 'delete key')],
        marks: [{ at: 0, label: 'personal data: cannot be decrypted now', tone: 'bad' }],
        note: 'Personal data in a log that never changes clashes with the right to be forgotten. One answer is to keep personal data out of events, in a separate table you can delete from. Another is to encrypt it with one key per customer and delete the key. This is called crypto-shredding: the stored data can no longer be read.',
      },
    ],
  },
];
