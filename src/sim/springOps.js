// Models behind the demos on running Spring services.

/** Percentile by nearest rank. */
export function percentile(values, p) {
  const a = [...values].sort((x, y) => x - y);
  return a[Math.max(0, Math.ceil((p / 100) * a.length) - 1)];
}
/** 200 requests, `slow` of them take 3 seconds. */
export function latencies(slow) {
  return Array.from({ length: 200 }, (_, i) => (i < slow ? 3000 : 60 + ((i * 37) % 60)));
}

/** Requests a second a service can finish. */
export function throughput({ model, wait, db }) {
  const ARRIVE = 4000;
  const threads = model === 'pool' ? 200 / (wait / 1000) : Infinity;
  const pool = db ? 20 / 0.02 : Infinity;
  return { rate: Math.round(Math.min(ARRIVE, threads, pool)), limit: Math.min(threads, pool) >= ARRIVE ? 'none' : threads < pool ? 'threads' : 'db' };
}

export const RULES = { public: ['/api/public/**', 'permitAll()'], admin: ['/api/admin/**', 'hasRole("ADMIN")'], all: ['/api/**', 'authenticated()'] };
/** First match wins, from top to bottom. */
export function authorize(order, path, user) {
  const id = order.find((r) => path.startsWith(RULES[r][0].replace('**', '')));
  const ok = id === 'public' || (id === 'all' && user !== 'nobody') || (id === 'admin' && user === 'admin');
  return { rule: id, status: ok ? 200 : user === 'nobody' ? 401 : 403 };
}

/** Newest first, three on a page. rows: ids, the highest is the newest. */
export const pageByOffset = (rows, page) => rows.slice(page * 3, page * 3 + 3);
export const pageAfter = (rows, cursor) => rows.filter((id) => id < cursor).slice(0, 3);
