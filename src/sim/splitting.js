// Simulations behind the lessons on splitting, merging and coordinating services.

/** One page that passes through n services, each up 99.9% of the time. */
export const chain = (n) => ({ up: 0.999 ** n, hoursDown: (1 - 0.999 ** n) * 730, ms: 20 + (n - 1) * 10 });

export const MODULES = ['Accounts', 'Balances', 'Transfers', 'Fees', 'Cards', 'Limits', 'Email', 'Texts'];
/** Calls between modules in one busy minute. */
const CALLS = [[0, 1, 90], [1, 2, 80], [2, 3, 70], [0, 2, 40], [4, 5, 85], [6, 7, 60], [2, 6, 8], [4, 6, 6], [5, 1, 10]];
/** home[i] is the service of module i. Calls between services go over the network. */
export function boundaries(home) {
  const crossing = CALLS.filter(([a, b]) => home[a] !== home[b]).reduce((s, [, , n]) => s + n, 0);
  const total = CALLS.reduce((s, [, , n]) => s + n, 0);
  return { crossing, total, services: new Set(home).size };
}

export const SERVICES = ['Pricing', 'Discounts', 'Cart', 'Payments', 'Email'];
/** Which services each of the last ten changes touched. */
export const COMMITS = [[0, 1], [0, 1, 2], [3], [0, 1], [4], [1, 0], [3], [2], [0, 1], [3, 4]];
export const jointReleases = (merged) => COMMITS.filter((c) => new Set(c.map((s) => (merged.has(s) ? 'merged' : s))).size > 1).length;

/** How many servers run the nightly job. The lock is released after `lease` minutes even if the job still runs. */
export function nightlyRuns({ servers, lock, lease, job }) {
  if (!lock) return servers;
  return Math.min(servers, Math.ceil(job / lease));
}

export const JOBS = 12;
/** way: plain (no lock), wait (FOR UPDATE), skip (FOR UPDATE SKIP LOCKED). Every worker takes one job per second. */
export function claim(way, workers) {
  if (way === 'plain') return { seconds: JOBS, done: JOBS * workers };
  return { seconds: way === 'wait' ? JOBS : Math.ceil(JOBS / workers), done: JOBS };
}

export const STEPS = {
  flight: { name: 'Reserve the flight', undo: 'cancel the flight' },
  hotel: { name: 'Reserve the hotel', undo: 'cancel the hotel' },
  charge: { name: 'Charge the card', undo: 'refund the card' },
  ticket: { name: 'Email the ticket', undo: null },
};
/** Run the steps in order until one fails, then undo the finished ones backwards. */
export function runSaga(order, fails) {
  const at = fails ? order.indexOf(fails) : order.length;
  const done = order.slice(0, at);
  return { at, undone: done.filter((s) => STEPS[s].undo).reverse(), stuck: done.filter((s) => !STEPS[s].undo) };
}
