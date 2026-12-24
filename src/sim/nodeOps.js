// Models behind the Node.js demos. The thread pool and pipe results were checked against Node 24.

/** Hash n passwords, each 100 ms of CPU, on 4 cores with a pool of `size` threads. Returns [start, end] in ms. */
export function hashAll(n, size, cores = 4, work = 100) {
  const jobs = Array.from({ length: n }, () => ({ left: work }));
  let t = 0;
  for (;;) {
    const run = jobs.filter((j) => j.end === undefined).slice(0, size);
    if (!run.length) return jobs.map((j) => [j.start, j.end]);
    run.forEach((j) => { j.start ??= t; });
    const speed = Math.min(1, cores / run.length);
    const step = Math.min(...run.map((j) => j.left)) / speed;
    t += step;
    run.forEach((j) => { j.left -= step * speed; if (j.left < 1e-6) j.end = t; });
  }
}

/** Megabytes waiting in memory after `t` seconds. File 2,000 MB, disk 400 MB/s. */
export const LIMIT_MB = 1000;
export function waiting({ client, t, wait }) {
  if (wait) return 0.1;
  return Math.max(0, Math.min(2000, 400 * t) - client * t);
}
export const killedAt = (client) => (400 - client > 0 && (400 - client) * 5 > LIMIT_MB ? LIMIT_MB / (400 - client) : null);

/** Which of file, gzip, response stay open. Same as Node's own streams. */
export const LEFT_OPEN = { pipe: { read: [false, true, true], leave: [true, true, false] }, pipeline: { read: [false, false, false], leave: [false, false, false] } };

/* ---------- a tiny Express ---------- */
const LAYER = {
  logger: (c) => { c.logged = true; },
  cors: (c) => (c.req.method === 'OPTIONS' ? 204 : undefined),
  auth: (c) => (c.req.token ? undefined : 401),
  json: (c) => { c.body = c.req.json; },
  route: (c) => (c.req.method !== 'POST' ? undefined : c.body ? 201 : 500),
};
export function pass(order, req) {
  const c = { req };
  for (const id of order) { const status = LAYER[id](c); if (status) return { status, logged: !!c.logged, by: id }; }
  return { status: 404, logged: !!c.logged, by: null };
}

/** 200 queries of 50 ms, 10 connections, at most `limit` started at once. Waiting over 400 ms for a connection fails. */
export function fanOut(limit, { calls = 200, pool = 10, work = 50, patience = 400 } = {}) {
  let next = 0, free = pool, failed = 0, done = 0, t = 0, most = 0;
  const queue = [], events = [];
  const launch = () => { while (next < calls && next - done - failed < limit) { next += 1; queue.push(t); } };
  const serve = () => { while (free && queue.length) { queue.shift(); free -= 1; events.push(t + work); } most = Math.max(most, queue.length); };
  launch(); serve();
  while (events.length || queue.length) {
    const end = events.length ? Math.min(...events) : Infinity;
    const late = queue.length ? queue[0] + patience : Infinity;
    if (late < end) { t = late; queue.shift(); failed += 1; } else { t = end; events.splice(events.indexOf(end), 1); free += 1; done += 1; }
    serve(); launch(); serve();
  }
  return { ms: t, failed, waiting: most };
}

/* ---------- a test that sleeps ---------- */
export const jobTimes = (rand = Math.random) => Array.from({ length: 100 }, () => 40 + Math.round(rand() * 80 + (rand() < 0.1 ? 100 : 0)));

/* ---------- shutdown ---------- */
export const IN_FLIGHT = [1, 3, 6, 12, 24, 40];
export const finish = (graceful, grace) => IN_FLIGHT.map((s) => graceful && s <= grace);

/* ---------- paths and addresses ---------- */
export function resolvePath(base, name) {
  const out = [];
  for (const p of `${base}/${name}`.split('/')) { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); }
  return `/${out.join('/')}`;
}
export function openFile(name, guard) {
  const clean = guard === 'strip' ? name.replaceAll('../', '') : name;
  const path = resolvePath('/srv/files', clean);
  const inside = path.startsWith('/srv/files/');
  return { path, inside, served: guard !== 'resolve' || inside };
}
export const DNS = { 'api.partner.example': '203.0.113.10', 'cats.example': '10.0.0.5' };
export function fetchFor(url, guard) {
  const host = new URL(url).hostname;
  const ip = DNS[host] ?? host;
  const internal = /^(127\.|10\.|169\.254\.)/.test(ip);
  const blocked = guard === 'words' ? /localhost|127\.|10\.0|169\.254/.test(url) : guard === 'address' ? internal : false;
  return { ip, internal, blocked };
}

/* ---------- deadlines ---------- */
/** Each service works until the query (5 s) ends or its own timeout. */
export function chain(patience, share) {
  return [['Gateway', 0, 8], ['Payments', 0.2, 10], ['Rates', 0.4, 10], ['Database query', 0.6, 30]].map(([name, from, timeout]) => ({ name, from, to: Math.min(5.6, from + timeout, share ? Math.max(from, patience) : Infinity) }));
}
