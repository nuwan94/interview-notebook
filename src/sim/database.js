// Simulations behind the database demos.

// --- two cashiers: each takes 100 from the same account ---
export const newTill = () => ({ balance: 500, version: 1, lock: null, ana: { step: 0 }, ben: { step: 0 } });

/** One step of one cashier. mode: plain | atomic | lock | version */
export function stepTill(s, who, mode) {
  const me = s[who];
  if (me.step === 2) return s;
  const done = (balance) => ({ ...s, balance, version: s.version + 1, lock: s.lock === who ? null : s.lock, [who]: { step: 2, says: `Saved ${balance}. Paid out £100.` } });
  if (mode === 'atomic') return done(s.balance - 100);
  if (me.step === 0) {
    if (mode === 'lock' && s.lock && s.lock !== who) return { ...s, [who]: { step: 0, says: 'The row is locked. I have to wait.', wait: true } };
    return { ...s, lock: mode === 'lock' ? who : null, [who]: { step: 1, saw: s.balance, version: s.version, says: `I see ${s.balance}.` } };
  }
  if (mode === 'version' && me.version !== s.version) return { ...s, [who]: { step: 0, says: 'Someone changed it. I must read again.', wait: true } };
  return done(me.saw - 100);
}

// --- three copies of a counter, each keeping its own tally per copy ---
export const total = (copy) => copy.reduce((a, b) => a + b);
export const addLike = (copies, i) => copies.map((c, n) => (n === i ? c.map((v, k) => (k === i ? v + 1 : v)) : c));
/** Copies that can reach each other take the highest tally seen for each copy. */
export function gossip(copies, cut) {
  const groups = cut ? [[0, 1], [2]] : [[0, 1, 2]];
  const out = [...copies];
  for (const g of groups) {
    const best = copies[0].map((_, k) => Math.max(...g.map((i) => copies[i][k])));
    for (const i of g) out[i] = best;
  }
  return out;
}

// --- shard keys ---
const COUNTRY = [0.62, 0.2, 0.12, 0.06];
/** Share of today's writes on each of four servers. big: share of writes that belong to one customer. */
export function shardLoad(key, big) {
  if (key === 'date') return [0, 0, 0, 1];
  if (key === 'country') return COUNTRY;
  const rest = (1 - big) / 4;
  return [rest, rest + big, rest, rest];
}

// --- where does each column belong? ---
export const KEYS = { both: ['account + fund', 12], account: ['account', 4], fund: ['fund', 3], branch: ['branch', 2] };
export const COLUMNS = [
  { name: 'units', needs: 'both', fits: ['both'] },
  { name: 'fund_name', needs: 'fund', fits: ['both', 'fund'] },
  { name: 'owner', needs: 'account', fits: ['both', 'account'] },
  { name: 'branch_id', needs: 'account', fits: ['both', 'account'] },
  { name: 'branch_city', needs: 'branch', fits: ['both', 'account', 'branch'] },
];
/** Extra copies of a fact when a column sits in the table with this key. Null when it cannot live there. */
export const extraCopies = (col, key) => (col.fits.includes(key) ? KEYS[key][1] - KEYS[col.needs][1] : null);

// --- one cached price for a minute, read once a second ---
export const PRICE_CHANGES = [14, 31, 47];
export function cacheMinute(ttl, deleteOnWrite) {
  let cached = null;
  let version = 0;
  return Array.from({ length: 60 }, (_, t) => {
    if (PRICE_CHANGES.includes(t)) {
      version += 1;
      if (deleteOnWrite) cached = null;
    }
    if (!cached || t >= cached.until) {
      cached = { version, until: t + ttl };
      return 'miss';
    }
    return cached.version === version ? 'hit' : 'stale';
  });
}

// --- a cache with three places ---
export const newCache = () => ({ time: 0, slots: [], last: null });
export const victim = (slots, policy) => slots.reduce((a, b) => {
  if (policy === 'lfu' && a.uses !== b.uses) return b.uses < a.uses ? b : a;
  return b.used < a.used ? b : a;
});
export function ask(cache, key, policy) {
  const time = cache.time + 1;
  const found = cache.slots.find((s) => s.key === key);
  if (found) return { time, slots: cache.slots.map((s) => (s === found ? { ...s, uses: s.uses + 1, used: time } : s)), last: { key, hit: true } };
  const out = cache.slots.length === 3 ? victim(cache.slots, policy) : null;
  const fresh = { key, uses: 1, used: time };
  return { time, slots: out ? cache.slots.map((s) => (s === out ? fresh : s)) : [...cache.slots, fresh], last: { key, hit: false, out: out?.key } };
}
