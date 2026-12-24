// Simulations behind the agent demos: a planned route against a looking one, compounding errors, and stop rules.

export const COLS = 7;
export const ROWS = 5;
export const START = 14; // left end of the middle row
export const GOAL = 20; // right end of the middle row

const neighbours = (c) => {
  const x = c % COLS;
  return [x < COLS - 1 && c + 1, x > 0 && c - 1, c >= COLS && c - COLS, c < COLS * (ROWS - 1) && c + COLS].filter((n) => n !== false);
};

/** Shortest route from one square to another, without the first square. Null when there is none. */
export function route(from, to, blocked) {
  const back = new Map([[from, null]]);
  const queue = [from];
  while (queue.length) {
    const at = queue.shift();
    if (at === to) {
      const path = [];
      for (let c = to; c !== from; c = back.get(c)) path.unshift(c);
      return path;
    }
    for (const n of neighbours(at)) {
      if (back.has(n) || blocked.has(n)) continue;
      back.set(n, at);
      queue.push(n);
    }
  }
  return null;
}

/** The script asks the model once for a route. The agent asks again after every move. */
export const newTrip = () => ({
  script: { at: START, plan: route(START, GOAL, new Set()), calls: 1, state: 'driving' },
  agent: { at: START, known: new Set(), calls: 0, state: 'driving' },
});

function stepScript(v, closed) {
  if (v.state !== 'driving') return v;
  const [next, ...plan] = v.plan;
  if (closed.has(next)) return { ...v, state: 'stuck' };
  return { ...v, at: next, plan, state: next === GOAL ? 'arrived' : 'driving' };
}

function stepAgent(v, closed) {
  if (v.state !== 'driving') return v;
  const calls = v.calls + 1;
  const path = route(v.at, GOAL, v.known);
  if (!path) return { ...v, calls, state: 'gave-up' };
  const next = path[0];
  if (closed.has(next)) return { ...v, calls, known: new Set(v.known).add(next) };
  return { ...v, calls, at: next, state: next === GOAL ? 'arrived' : 'driving' };
}

export const stepTrip = (trip, closed) => ({ script: stepScript(trip.script, closed), agent: stepAgent(trip.agent, closed) });
export const tripOver = (trip) => trip.script.state !== 'driving' && trip.agent.state !== 'driving';

/** Chance that one step ends well. A check catches a bad step and allows one more try. */
export const stepChance = (p, checked) => (checked ? 1 - (1 - p) ** 2 : p);

/** How many steps each of `runs` evenly spread runs gets through before its first uncorrected mistake. */
export function survivors(p, steps, runs) {
  return Array.from({ length: runs }, (_, i) => {
    const u = (i + 0.5) / runs;
    return p >= 1 ? steps : Math.min(steps, Math.floor(Math.log(u) / Math.log(p)));
  });
}

export const MAX_TURNS = 30;
/** done: the turn that solves the task. repeats: the first turn of an endless repeated call. */
export const TASKS = [
  { name: 'Find a payment', done: 4 },
  { name: 'Explain a fee', done: 9 },
  { name: 'Same search, again and again', repeats: 3 },
  { name: 'New search every time, no answer' },
];
const FIRST = 2000; // tokens in the first request
const STEP = 500; // tokens each turn adds to every later request

export const tokens = (turns) => turns * FIRST + (STEP * turns * (turns - 1)) / 2;

export function runTask(task, limit, stopRepeats) {
  const ends = [[limit, 'limit']];
  if (task.done) ends.unshift([task.done, 'done']);
  if (task.repeats && stopRepeats) ends.unshift([task.repeats + 2, 'repeat']);
  const [turns, why] = ends.reduce((a, b) => (b[0] < a[0] ? b : a));
  return { turns, why, tokens: tokens(turns) };
}
