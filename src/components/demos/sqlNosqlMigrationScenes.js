// Frame data for the "Migrating between SQL and NoSQL" walk-through, drawn by BoardStage.

import { BoardStage } from './BoardStage.jsx';

const box = (id, x, y, w, title, lines, tone = 'none', o = {}) => ({ id, x, y, w, title, lines, mono: true, tone, ...o });
const C1 = 14, C2 = 230, C3 = 446, W = 180;

/* ---------- the phases ---------- */
const phaseFrames = [
  {
    h: 250,
    line: 'phase 0: prepare',
    result: { text: 'only the old store is live', tone: 'ok' },
    cards: [
      box('a', C1, 70, W, 'application', ['reads and writes'], 'none'),
      box('o', C2, 70, W, 'old store (SQL)', ['the source of truth'], 'ok'),
      box('n', C3, 70, W, 'new store (NoSQL)', ['built and empty,', 'not used yet'], 'new'),
      box('x', C1, 180, 612, 'write the access patterns, the mapping, the checks and the rollback plan first', ['a migration is a redesign, not a copy'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'o', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Before any data moves: choose the model, build the new store and write the rollback plan.',
  },
  {
    h: 270,
    line: 'phase 1 and 2: backfill and sync',
    result: { text: 'the new store catches up', tone: 'ok' },
    cards: [
      box('o', C1, 60, W, 'old store (SQL)', ['still the source', 'of truth'], 'ok'),
      box('b', C2, 60, W, 'backfill + CDC', ['snapshot in batches,', 'then every change'], 'new'),
      box('n', C3, 60, W, 'new store (NoSQL)', ['follows the old one'], 'ok'),
      box('x', C1, 170, 612, 'start the change stream first, then take the snapshot, so no change is lost in between', ['both paths use one mapping, and writing the same record twice is harmless'], 'none'),
    ],
    arrows: [{ from: 'o', to: 'b', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'b', to: 'n', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'The backfill copies what exists. Change data capture copies every new change. Users notice nothing.',
  },
  {
    h: 250,
    line: 'phase 3 and 4: verify, shadow reads',
    result: { text: 'users still get the old result', tone: 'ok' },
    cards: [
      box('a', C1, 70, W, 'read request', ['answered from the', 'old store'], 'none'),
      box('s', C2, 70, W, 'shadow read', ['the new store is read', 'in the background'], 'new'),
      box('c', C3, 70, W, 'compare', ['count the', 'mismatches'], 'warn'),
      box('x', C1, 180, 612, 'counts, totals, checksums and shadow reads must all agree before reads move', ['explain every difference: do not ignore it'], 'none'),
    ],
    arrows: [{ from: 'a', to: 's', fs: 'r', ts: 'l', tone: 'ok' }, { from: 's', to: 'c', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'Shadow reads test the new store with real traffic, and no user depends on it yet.',
  },
  {
    h: 250,
    line: 'phase 5: shift reads',
    result: { text: '1%, 5%, 25%, 100% with a flag', tone: 'ok' },
    cards: [
      box('f', C1, 70, W, 'feature flag', ['a share of reads', 'to the new store'], 'new'),
      box('n', C2, 70, W, 'new store', ['serves the share'], 'ok'),
      box('o', C3, 70, W, 'old store', ['serves the rest,', 'and is the fallback'], 'ok'),
      box('x', C1, 180, 612, 'watch mismatches, errors, latency and sync lag at each step', ['flip the flag back at once if a number turns bad'], 'none'),
    ],
    arrows: [{ from: 'f', to: 'n', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'n', to: 'o', fs: 'r', ts: 'l', tone: 'ok', dashed: true }],
    note: 'Move reads in small steps. A wrong read can be undone by reading from the old store again.',
  },
  {
    h: 270,
    line: 'phase 6: shift writes',
    result: { text: 'the new store is the source of truth', tone: 'warn' },
    cards: [
      box('a', C1, 60, W, 'application', ['writes go to the', 'new store'], 'new'),
      box('n', C2, 60, W, 'new store', ['the source of truth'], 'ok'),
      box('o', C3, 60, W, 'old store', ['kept current by', 'a reverse sync'], 'warn'),
      box('x', C1, 170, 612, 'one writer at a time, and tag each change with its origin so it never bounces back', ['the reverse sync keeps the way back open'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'n', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'n', to: 'o', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'Writes move last. The reverse sync keeps the old store complete, so you can still go back.',
  },
  {
    h: 250,
    line: 'phase 7: contract',
    result: { text: 'the point of no return', tone: 'bad' },
    cards: [
      box('s', C1, 70, W, 'soak period', ['weeks on the new', 'store, old one synced'], 'ok'),
      box('r', C2, 70, W, 'old store', ['read-only, then', 'archived'], 'warn'),
      box('d', C3, 70, W, 'clean up', ['old code, flags,', 'sync jobs'], 'bad'),
      box('x', C1, 180, 612, 'after this there is no easy way back: restore from a backup and lose recent changes', ['agree the date with the business owners first'], 'warn'),
    ],
    arrows: [{ from: 's', to: 'r', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'r', to: 'd', fs: 'r', ts: 'l', tone: 'bad' }],
    note: 'Only after a safe soak period do you stop the sync, make the old store read-only and remove the old code.',
  },
];

/* ---------- keeping the stores in sync ---------- */
const syncFrames = [
  {
    h: 300,
    line: 'dual write in the application',
    result: { text: 'a crash between the writes splits the stores', tone: 'bad' },
    cards: [
      box('a', C1, 90, W, 'application', ['writes twice'], 'none'),
      box('o', C3, 40, W, 'old store', ['write 1 succeeds'], 'ok'),
      box('n', C3, 130, W, 'new store', ['write 2 fails or', 'the process crashes'], 'bad'),
      box('x', C1, 215, 612, 'two writes to two stores cannot be atomic, and nothing records the difference', ['retries add duplicates and reorder changes'], 'bad'),
    ],
    arrows: [{ from: 'a', to: 'o', fs: 'r', ts: 'l', fo: -4, toff: 0, tone: 'ok' }, { from: 'a', to: 'n', fs: 'r', ts: 'l', fo: 4, toff: 0, tone: 'bad' }],
    note: 'Writing to both stores from the code is unsafe on its own. The stores drift apart, and nobody notices.',
  },
  {
    h: 250,
    line: 'change data capture',
    result: { text: 'one write, one ordered log of changes', tone: 'ok' },
    cards: [
      box('o', C1, 70, W, 'old store', ['the only writer', 'target'], 'ok'),
      box('c', C2, 70, W, 'log + Debezium', ['reads the change log', 'and publishes events'], 'new'),
      box('n', C3, 70, W, 'consumer', ['applies events to', 'the new store'], 'ok'),
      box('x', C1, 180, 612, 'the application writes to one store only, and the change log carries every change', ['events of one key stay in order, on one partition'], 'none'),
    ],
    arrows: [{ from: 'o', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'c', to: 'n', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Change data capture reads the database log. It needs no change in the application and misses nothing.',
  },
  {
    h: 270,
    line: 'write only if version is newer',
    result: { text: 'late and duplicate events do nothing', tone: 'ok' },
    cards: [
      box('e', C1, 60, W, 'event v7', ['arrives late, after', 'v9 was applied'], 'warn'),
      box('v', C2, 60, W, 'version check', ['stored v9 is newer', 'than v7'], 'new'),
      box('i', C3, 60, W, 'ignored', ['the new store keeps', 'v9'], 'ok'),
      box('x', C1, 170, 612, 'a delete is an event too: keep a tombstone with a version', ['bad events go to a dead-letter queue with an alarm, never dropped silently'], 'none'),
    ],
    arrows: [{ from: 'e', to: 'v', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'v', to: 'i', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'The consumer is idempotent. A repeated or older event cannot overwrite newer data.',
  },
];

/* ---------- verify ---------- */
const verifyFrames = [
  {
    h: 250,
    line: 'counts and business totals',
    result: { text: 'cheap checks first', tone: 'ok' },
    cards: [
      box('o', C1, 70, W, 'old store', ['1,204,311 accounts', 'total 98.4M'], 'ok'),
      box('n', C2, 70, W, 'new store', ['1,204,311 accounts', 'total 98.4M'], 'ok'),
      box('m', C3, 70, W, 'match', ['counts and totals', 'agree'], 'ok'),
      box('x', C1, 180, 612, 'the business agrees the totals that prove correctness, such as balances per currency', ['a match here does not prove every record: go deeper'], 'none'),
    ],
    arrows: [{ from: 'o', to: 'm', fs: 'b', ts: 'b', tone: 'ok' }, { from: 'n', to: 'm', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Compare counts and business totals first. They are cheap and easy to explain.',
  },
  {
    h: 270,
    line: 'checksum per key range',
    result: { text: 'range 41 differs: look there', tone: 'warn' },
    cards: [
      box('a', C1, 60, W, 'ranges 1 to 40', ['checksums match'], 'ok'),
      box('b', C2, 60, W, 'range 41', ['checksums differ'], 'bad'),
      box('c', C3, 60, W, 'ranges 42 on', ['checksums match'], 'ok'),
      box('x', C1, 170, 612, 'a checksum narrows the search to one small range of ids', ['then compare field by field in that range, and find the cause'], 'warn'),
    ],
    arrows: [],
    note: 'A checksum for each range of ids shows where a difference is, without comparing every record.',
  },
  {
    h: 250,
    line: 'the usual causes of a difference',
    result: { text: 'explain every one', tone: 'warn' },
    cards: [
      box('a', C1, 70, W, 'rounding', ['float money, or a', 'different scale'], 'warn'),
      box('b', C2, 70, W, 'time and text', ['time zones, trimmed', 'or re-encoded text'], 'warn'),
      box('c', C3, 70, W, 'sync gaps', ['a missed delete or a', 'late event'], 'warn'),
      box('x', C1, 180, 612, 'fix the cause in the mapping or the sync, never by editing records by hand', ['then re-sync the range and run the check again'], 'none'),
    ],
    arrows: [],
    note: 'Treat each difference as a bug to explain. Fix the cause, add a test for it, and check again.',
  },
];

/* ---------- cut over and roll back ---------- */
const cutoverFrames = [
  {
    h: 270,
    line: 'reads: 1% > 5% > 25% > 100%',
    result: { text: 'pause at each step', tone: 'ok' },
    cards: [
      box('a', C1, 60, 140, '1%', ['internal tenant'], 'ok'),
      box('b', 174, 60, 140, '5%', ['watch 1 day'], 'ok'),
      box('c', 334, 60, 140, '25%', ['watch 1 day'], 'ok'),
      box('d', 494, 60, 132, '100%', ['keep the fallback'], 'new'),
      box('x', C1, 170, 612, 'a stable hash of the account id keeps one account on one store', ['clear or version caches when the source changes'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'b', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'b', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'c', to: 'd', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Grow the share in steps. At each step watch the mismatches, the errors and the latency.',
  },
  {
    h: 270,
    line: 'a rollback trigger fires',
    result: { text: 'flip the flag, reads go back', tone: 'warn' },
    cards: [
      box('t', C1, 60, W, 'trigger', ['mismatch rate above', 'the agreed limit'], 'bad'),
      box('f', C2, 60, W, 'flag flipped', ['reads return to the', 'old store'], 'warn'),
      box('o', C3, 60, W, 'old store', ['still complete and', 'in sync'], 'ok'),
      box('x', C1, 170, 612, 'write the triggers down in advance, and practise the rollback in a test environment', ['a rollback that was never tried tends to fail'], 'warn'),
    ],
    arrows: [{ from: 't', to: 'f', fs: 'r', ts: 'l', tone: 'bad' }, { from: 'f', to: 'o', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'A rollback of reads takes seconds. Agree the triggers before you start, so nobody argues during an incident.',
  },
  {
    h: 270,
    line: 'rollback of writes',
    result: { text: 'works only with a reverse sync', tone: 'warn' },
    cards: [
      box('n', C1, 60, W, 'new store', ['has the newest', 'writes'], 'warn'),
      box('r', C2, 60, W, 'reverse sync', ['copies them back', 'to the old store'], 'new'),
      box('o', C3, 60, W, 'old store', ['complete again, safe', 'to switch back to'], 'ok'),
      box('x', C1, 170, 612, 'without a reverse sync the newest writes exist only in the new store', ['this is why you keep it running until the point of no return'], 'warn'),
    ],
    arrows: [{ from: 'n', to: 'r', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'r', to: 'o', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'The reverse sync is what makes the write switch reversible. Keep it until the soak period ends.',
  },
];

export const SQL_NOSQL_MIGRATION_SCENES = [
  { id: 'phases', label: 'The phases', title: 'Expand, migrate, contract', stage: BoardStage, frames: phaseFrames },
  { id: 'sync', label: 'Keeping in sync', title: 'Why dual writes fail and CDC works', stage: BoardStage, frames: syncFrames },
  { id: 'verify', label: 'Verify', title: 'Prove the stores match', stage: BoardStage, frames: verifyFrames },
  { id: 'cutover', label: 'Cut over and roll back', title: 'Move in steps, keep the way back', stage: BoardStage, frames: cutoverFrames },
];
