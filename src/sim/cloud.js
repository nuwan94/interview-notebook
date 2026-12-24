// Models behind the cloud demos.

export const spread = (servers, zones) => Array.from({ length: zones }, (_, i) => Math.floor(servers / zones) + (i < servers % zones ? 1 : 0));

/** Load in "full servers" for 60 minutes: a calm start, then salary day opens. */
export const loadAt = (m) => 4 + 12 / (1 + Math.exp(-(m - 25) / 4)) - (m > 45 ? (m - 45) * 0.6 : 0);
/** Capacity for each minute. auto: aim at 70 percent use, new servers need `start` minutes. */
export function capacity({ auto, fixed, start, max }) {
  return Array.from({ length: 60 }, (_, m) => {
    if (!auto) return fixed;
    const seen = Math.max(loadAt(m), 0), before = loadAt(Math.max(0, m - start));
    return Math.min(max, Math.max(2, Math.ceil(Math.min(seen, before) / 0.7)));
  });
}
export function lost(caps) {
  const all = caps.reduce((s, _, m) => s + loadAt(m), 0);
  return Math.round((caps.reduce((s, c, m) => s + Math.max(0, loadAt(m) - c), 0) / all) * 100);
}

/** Servers needed for each hour of a day. */
export const DAY = [4, 4, 4, 4, 4, 5, 6, 9, 13, 16, 16, 15, 14, 14, 15, 14, 12, 10, 8, 7, 6, 5, 4, 4];
export const SAVE = 0.6;
export function dayCost(base) {
  const plan = 24 * base * SAVE;
  const extra = DAY.reduce((s, n) => s + Math.max(0, n - base), 0);
  return { total: plan + extra, idle: DAY.reduce((s, n) => s + Math.max(0, base - n), 0) };
}

/** Milliseconds for each simultaneous Lambda call. */
export const COLD = { none: 6000, snap: 600, keep: 6000 };
export const calls = (n, warm, mode) => Array.from({ length: n }, (_, i) => (i < Math.max(warm, mode === 'keep' ? 5 : 0) ? 40 : COLD[mode]));

/** Dollars a month for 1 TB that is read `reads` times a month. */
export const SHELVES = [['Standard', 23, 0], ['Standard-IA', 12.5, 10], ['Glacier Instant', 4, 30]];
export const shelf = (reads) => SHELVES.map(([name, keep, read]) => ({ name, keep, read: read * reads, total: keep + read * reads }));

/** Writes per second that arrive at each of 8 DynamoDB partitions. */
function hash(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}
export function partitions(key, rate) {
  const out = Array(8).fill(0);
  const names = key === 'date' ? [['2026-12-24', 1]] : key === 'shop' ? [['big-shop', 40], ...Array.from({ length: 60 }, (_, i) => [`shop-${i}`, 1])] : Array.from({ length: 8000 }, (_, i) => [`pay-${i}`, 1]);
  const all = names.reduce((s, [, w]) => s + w, 0);
  for (const [n, w] of names) out[hash(n) % 8] += (rate * w) / all;
  return out.map(Math.round);
}
export const refused = (parts) => parts.reduce((s, p) => s + Math.max(0, p - 1000), 0);

/** Security groups: may `from` open a connection to a target with this rule? */
export const passes = (rule, from) => rule === 'any' || rule === from;

export const nat = ({ s3, web, endpoint }) => ({ hours: 3 * 0.045 * 730, data: (web + (endpoint ? 0 : s3)) * 1000 * 0.045 });

/** The IAM decision for one request. */
export function decide({ identity, bucket, scp, deny, other }) {
  if (deny) return [false, 'An explicit Deny wins over every Allow.'];
  if (!scp) return [false, 'The organization’s guardrail does not allow it, so no policy in the account can.'];
  if (other) {
    if (identity && bucket) return [true, 'Another account needs both, and both say yes.'];
    return [false, !identity && !bucket ? 'Nobody allows it, and the default is no.' : 'The bucket is in another account. Then both sides must allow it.'];
  }
  if (identity || bucket) return [true, identity && bucket ? 'Both allow it. One would be enough here.' : 'In one account, one Allow is enough.'];
  return [false, 'Nobody allows it, and the default is no.'];
}
