// A small, real simulation of many clients retrying against a model service that is down, then limited.

export const CLIENTS = 50;
export const DOWN_UNTIL = 2; // seconds
export const CAPACITY = 10; // answers per tick once the service is back
export const TICK = 0.2; // seconds
export const MAX_TRIES = 5;
export const HORIZON = 8; // seconds, long enough for the slowest last try

/** Seconds to wait after the given failed attempt (1-based). */
export function wait(attempt, { backoff, jitter }, random) {
  const ceiling = backoff ? 0.5 * 2 ** (attempt - 1) : 0.5;
  return jitter ? ceiling / 2 + random() * (ceiling / 2) : ceiling;
}

/** Runs every client to the end. Returns one entry per request, and the outcome for the clients. */
export function simulateOutage(options, random = Math.random) {
  const ticks = Math.round(HORIZON / TICK);
  let queue = Array.from({ length: CLIENTS }, (_, client) => ({ client, time: 0, attempt: 1 }));
  const calls = [];
  let answered = 0;
  for (let tick = 0; tick < ticks; tick++) {
    const end = (tick + 1) * TICK - 1e-9;
    const due = queue.filter((q) => q.time < end).sort((a, b) => a.time - b.time);
    queue = queue.filter((q) => q.time >= end);
    let room = tick * TICK + 1e-9 >= DOWN_UNTIL ? CAPACITY : 0;
    due.forEach((q, slot) => {
      const ok = room > 0;
      if (ok) {
        room--;
        answered++;
      } else if (q.attempt < MAX_TRIES) {
        queue.push({ client: q.client, attempt: q.attempt + 1, time: q.time + wait(q.attempt, options, random) });
      }
      calls.push({ tick, slot, ok });
    });
  }
  // the first burst is the same for every policy, so the peak that matters comes after it
  const load = new Array(ticks).fill(0);
  for (const c of calls) load[c.tick]++;
  return { calls, answered, gaveUp: CLIENTS - answered, retryPeak: Math.max(...load.slice(1)), total: calls.length };
}
