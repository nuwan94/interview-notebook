// Simulations behind the microservice demos.

/** A queue of eight messages, where the third can never succeed. One attempt per tick. tries: 0 means retry for ever. */
export function runQueue(tries, ticks = 16) {
  const out = [];
  const dead = [];
  let msg = 1;
  let attempt = 0;
  for (let t = 0; t < ticks && msg <= 8; t++) {
    attempt += 1;
    if (msg !== 3) { out.push({ msg, ok: true }); msg += 1; attempt = 0; continue; }
    out.push({ msg, ok: false });
    if (tries && attempt === tries) { dead.push(msg); msg += 1; attempt = 0; }
  }
  return { ticks: out, dead, done: out.filter((o) => o.ok).length };
}

export const PARTS = [
  { id: 'fraud', name: 'Fraud check', ms: 120, needed: true },
  { id: 'ledger', name: 'Ledger', ms: 80, needed: true },
  { id: 'email', name: 'Email receipt', ms: 400 },
  { id: 'points', name: 'Loyalty points', ms: 300 },
  { id: 'stats', name: 'Statistics', ms: 200 },
];
/** Calls run one after another. Each called service is up 99% of the time. */
export function payment(called) {
  const parts = PARTS.filter((p) => called[p.id]);
  return { ms: 50 + parts.reduce((s, p) => s + p.ms, 0), up: 0.99 ** parts.length };
}

/** Threads held by calls to a slow service, by Little's law: rate times waiting time. */
export function threadPool({ latency, timeout, bulkhead }) {
  const TOTAL = 200;
  const wants = 20 * Math.min(latency, timeout); // 20 page views a second use the slow service
  const slow = Math.min(Math.round(wants), bulkhead ? 20 : TOTAL);
  return { total: TOTAL, slow, free: TOTAL - slow };
}

/** Three replicas or more: a write reaches the first W, a read asks the last R. That is the worst case. */
export const quorum = (n, w, r) => Array.from({ length: n }, (_, i) => ({ written: i < w, asked: i >= n - r }));

function hash(text) {
  let h = 0x811c9dc5;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
export const KEY_COUNT = 120;
/** Which server holds each key, by remainder or by the first server point clockwise on the ring. */
export function placeKeys(servers, way) {
  const keys = Array.from({ length: KEY_COUNT }, (_, i) => hash(`customer-${i}`));
  if (way === 'mod') return keys.map((h) => h % servers);
  const points = Array.from({ length: servers }, (_, s) => Array.from({ length: 60 }, (_, v) => [hash(`server-${s}-point-${v}`), s])).flat().sort((a, b) => a[0] - b[0]);
  return keys.map((h) => (points.find(([p]) => p >= h) ?? points[0])[1]);
}

// --- circuit breaker: opens after three failures in a row, tests one call after the wait ---
export const newBreaker = () => ({ state: 'closed', fails: 0, log: [] });
export function callThrough(b, up) {
  const add = (kind, change) => ({ ...b, ...change, log: [...b.log, kind].slice(-14) });
  if (b.state === 'open') return add('fast', {});
  if (up) return add('ok', { state: 'closed', fails: 0 });
  const fails = b.fails + 1;
  return add('slow', { fails, state: b.state === 'half' || fails >= 3 ? 'open' : 'closed' });
}
