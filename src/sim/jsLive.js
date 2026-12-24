// The JavaScript demos run the code they show. These are the snippets.

/* ---------- order of output ---------- */
export const PUZZLES = {
  timer: {
    name: 'Timer and promise',
    code: ["log('A')", "setTimeout(() => log('B'), 0)", "Promise.resolve().then(() => log('C'))", "log('D')"],
    run: (log) => { log('A'); setTimeout(() => log('B'), 0); Promise.resolve().then(() => log('C')); log('D'); },
    why: 'First the normal code, then the promise callbacks, then the timer. Even 0 ms means “later”.',
  },
  nested: {
    name: 'Promise inside a timer',
    code: ["setTimeout(() => {", "  log('A')", "  Promise.resolve().then(() => log('B'))", "}, 0)", "setTimeout(() => log('C'), 0)", "log('D')"],
    run: (log) => { setTimeout(() => { log('A'); Promise.resolve().then(() => log('B')); }, 0); setTimeout(() => log('C'), 0); log('D'); },
    why: 'After every timer, the waiting promise callbacks run first. So B comes before the second timer.',
  },
  executor: {
    name: 'new Promise',
    code: ["new Promise((resolve) => {", "  log('A')", "  resolve()", "  log('B')", "}).then(() => log('C'))", "log('D')"],
    run: (log) => { new Promise((resolve) => { log('A'); resolve(); log('B'); }).then(() => log('C')); log('D'); },
    why: 'The function inside new Promise runs at once, and resolve() does not stop it. Only then() waits.',
  },
  chains: {
    name: 'Two chains',
    code: ["const p = Promise.resolve()", "p.then(() => log('A')).then(() => log('B'))", "p.then(() => log('C')).then(() => log('D'))"],
    run: (log) => { const p = Promise.resolve(); p.then(() => log('A')).then(() => log('B')); p.then(() => log('C')).then(() => log('D')); },
    why: 'The chains take turns. B is queued only when A has finished, and C was already waiting.',
  },
  awaited: {
    name: 'await',
    code: ["async function f() {", "  log('A')", "  await null", "  log('B')", "}", "log('C')", "f()", "log('D')"],
    run: (log) => { async function f() { log('A'); await null; log('B'); } log('C'); f(); log('D'); },
    why: 'f runs like normal code until its first await. Then the caller goes on.',
  },
};

/* ---------- lost this ---------- */
export const CALLS = {
  method: { code: ['acc.deposit(50)'], run: (acc) => { acc.deposit(50); }, why: 'Called on acc, so this is acc.' },
  detached: { code: ['const f = acc.deposit', 'f(50)'], run: (acc) => { const f = acc.deposit; f(50); }, why: 'Nothing stands before the dot any more, so this is undefined.' },
  bound: { code: ['const f = acc.deposit.bind(acc)', 'f(50)'], run: (acc) => { const f = acc.deposit.bind(acc); f(50); }, why: 'bind fixed this to acc for ever.' },
  wrapped: { code: ['const f = () => acc.deposit(50)', 'f()'], run: (acc) => { const f = () => acc.deposit(50); f(); }, why: 'The arrow function calls it on acc, so this is acc.' },
  other: { code: ['const f = acc.deposit', 'f.call(benAccount, 50)'], run: (acc, ben) => { const f = acc.deposit; f.call(ben, 50); }, why: 'The same function, but now this is Ben’s account.' },
};
export class Account { constructor(balance) { this.balance = balance; } deposit(amount) { this.balance += amount; } }
export function tryCall(id) {
  const acc = new Account(100), ben = new Account(100);
  try { CALLS[id].run(acc, ben); return { acc: acc.balance, ben: ben.balance }; } catch (e) { return { acc: acc.balance, ben: ben.balance, error: `${e.name}: ${e.message}` }; }
}

/* ---------- where an error lands ---------- */
export async function runChain(breaks, recover) {
  const seen = {};
  const step = (id, out) => (v) => { seen[id] = true; if (breaks === id) { seen[id] = 'threw'; throw new Error('boom'); } return out(v); };
  const end = await Promise.resolve(100)
    .then(step('load', (v) => v)).then(step('convert', (v) => v * 2))
    .catch((e) => { seen.catch = true; if (recover) return 0; throw e; })
    .then(step('show', (v) => v))
    .then((v) => ({ ok: true, v }), () => ({ ok: false }));
  return { seen, end };
}

/* ---------- waiting ---------- */
export const JOBS = [['balance', 700], ['limits', 900], ['cards', 600]];
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
/** Runs the three jobs for real. on(kind, name) reports each start, end and the line after the loop. */
export async function runJobs(mode, on, jobs = JOBS) {
  const job = async ([name, ms]) => { on('start', name); await wait(ms); on('end', name); };
  if (mode === 'one') for (const j of jobs) await job(j);
  if (mode === 'all') await Promise.all(jobs.map(job));
  if (mode === 'each') jobs.forEach(async (j) => { await job(j); });
  on('after');
}

/* ---------- types ---------- */
export function fits({ id, amount, note, direct }) {
  const out = [];
  if (!id) out.push('id is missing');
  if (amount === 'none') out.push('amount is missing');
  if (amount === 'text') out.push('amount is a string, not a number');
  if (note && direct) out.push('note is not part of Payment, and you wrote it directly');
  return out;
}
