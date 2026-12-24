// Models behind the Java build, concurrency and JVM demos.

export const TASKS = [
  ['compileJava', 8, true], ['processResources', 1, false], ['jar', 2, false],
  ['compileTestJava', 6, true], ['test', 40, true],
];
/** What each edit really changes: which tasks see a different input. */
const DIRTY = {
  none: [],
  comment: ['compileJava'],
  body: ['compileJava', 'jar', 'test'],
  method: ['compileJava', 'jar', 'compileTestJava', 'test'],
  testfile: ['compileTestJava', 'test'],
  clean: TASKS.map(([n]) => n),
};
export function gradleBuild(edit, cache) {
  const rows = TASKS.map(([name, cost, cacheable]) => {
    const dirty = DIRTY[edit].includes(name);
    const state = !dirty ? 'skip' : edit === 'clean' && cache && cacheable ? 'cache' : 'run';
    return { name, cost: state === 'run' ? cost : 0, state };
  });
  return { rows, seconds: rows.reduce((s, r) => s + r.cost, 0) };
}

/** candidates: [{version, depth}], in the order they are declared. */
export function resolve(tool, candidates) {
  if (tool === 'gradle') return Math.max(...candidates.map((c) => c.version));
  return candidates.reduce((best, c) => (c.depth < best.depth ? c : best)).version;
}

/** One thread doing count++ in three steps. way: plain, lock or cas. */
export const RACE = { count: 0, lock: null, threads: [{ step: 0, saw: null, tries: 0 }, { step: 0, saw: null, tries: 0 }] };
export const canStep = (s, i, way) => s.threads[i].step < 3 && !(way === 'lock' && s.lock !== null && s.lock !== i);
export function raceStep(s, i, way) {
  if (!canStep(s, i, way)) return s;
  const t = s.threads[i];
  const set = (next, more = {}) => ({ ...s, ...more, threads: s.threads.map((x, k) => (k === i ? { ...x, ...next } : x)) });
  if (t.step === 0) return set({ step: 1, saw: s.count }, way === 'lock' ? { lock: i } : {});
  if (t.step === 1) return set({ step: 2 });
  if (way === 'cas' && s.count !== t.saw) return set({ step: 0, saw: null, tries: t.tries + 1 });
  return set({ step: 3 }, { count: t.saw + 1, lock: way === 'lock' ? null : s.lock });
}

/** ThreadPoolExecutor.execute: core threads, then the queue, then extra threads, then reject. */
export function submit(p, { core, max, room }) {
  if (p.busy < core) return { ...p, busy: p.busy + 1 };
  if (p.queued < room) return { ...p, queued: p.queued + 1 };
  if (p.busy < max) return { ...p, busy: p.busy + 1 };
  return { ...p, refused: p.refused + 1 };
}
export const finish = (p) => (p.queued ? { ...p, queued: p.queued - 1, done: p.done + 1 } : p.busy ? { ...p, busy: p.busy - 1, done: p.done + 1 } : p);

/** Four threads add 1000 each. get-then-put loses an update when another thread writes in between. */
export function countTogether(atomic, random = Math.random) {
  let value = 0;
  const threads = Array.from({ length: 4 }, () => ({ left: 1000, saw: null }));
  let alive = threads.slice();
  while (alive.length) {
    const t = alive[Math.floor(random() * alive.length)];
    if (atomic) { value += 1; t.left -= 1; } else if (t.saw === null) t.saw = value;
    // a thread usually finishes its two steps without being interrupted
    else { value = t.saw + 1; t.saw = null; t.left -= 1; }
    if (!atomic && t.saw !== null && random() < 0.9) { value = t.saw + 1; t.saw = null; t.left -= 1; }
    alive = alive.filter((x) => x.left > 0);
  }
  return value;
}

/** Producer 10 a second, consumers 4 a second. */
export function queueAfter(seconds, room) {
  const waiting = Math.min(6 * seconds, room);
  const full = 6 * seconds >= room;
  return { waiting, full, wait: waiting / 4, producer: full ? 4 : 10 };
}

/** Everything the collector can reach. links: [from, to] */
export function reachable(roots, links) {
  const seen = new Set(roots);
  const todo = [...roots];
  while (todo.length) {
    const at = todo.pop();
    for (const [from, to] of links) if (from === at && !seen.has(to)) { seen.add(to); todo.push(to); }
  }
  return seen;
}

export const EDEN = 16;
export const OLD = 24;
/** Fill eden with new objects and run a young collection. Objects are { id, age }. */
export function handleRequests(h, leak) {
  const fresh = Array.from({ length: EDEN }, (_, i) => ({ id: h.next + i, age: 0 }));
  const lives = (o) => leak || (o.age === 0 && o.id % 8 === 0) || (o.age > 0 && (o.age < 2 || o.id % 16 === 0));
  const before = [...h.survivors, ...fresh];
  const kept = before.filter(lives).map((o) => ({ ...o, age: o.age + 1 }));
  // a survivor space holds four objects; older ones and the ones that do not fit are promoted
  const young = kept.filter((o) => o.age < 3).slice(-4);
  const promoted = kept.filter((o) => !young.includes(o));
  const old = h.old + promoted.length;
  return { next: h.next + EDEN, survivors: young, old: Math.min(old, OLD), runs: h.runs + 1, copied: kept.length, freed: before.length - kept.length, dead: old > OLD };
}
