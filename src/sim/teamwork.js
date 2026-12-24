// Models behind the workflow and multi-agent demos.

/** Eight parts of 3 minutes each. The lead plans for 2 minutes and joins the results in 1 minute, plus half a minute per agent. */
export function team(agents, linked) {
  const parts = 8, each = 3;
  const lanes = Array.from({ length: agents }, () => []);
  if (linked) for (let i = 0; i < parts; i++) lanes[i % agents].push([2 + i * each, 2 + (i + 1) * each]);
  else for (let i = 0; i < parts; i++) { const l = i % agents, n = lanes[l].length; lanes[l].push([2 + n * each, 2 + (n + 1) * each]); }
  const alone = agents === 1;
  const end = Math.max(...lanes.flat().map(([, b]) => b));
  // 12k tokens of work per part, and every extra agent needs its own instructions, tools and report. Linked parts need the earlier results again.
  const tokens = parts * 12 + (alone ? 0 : agents * 9 + (linked ? 28 : 0));
  return { lanes: lanes.map((l) => l.map(([a, b]) => (alone ? [a - 2, b - 2] : [a, b]))), minutes: alone ? end - 2 : end + 1 + agents * 0.5, tokens };
}

const choose = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
/** Chance that at least k of n votes say yes, when each says yes with chance p. */
export const atLeast = (k, n, p) => { let s = 0; for (let i = k; i <= n; i++) s += choose(n, i) * p ** i * (1 - p) ** (n - i); return s; };
/** One reviewer finds 70 percent of the bad payments and stops 10 percent of the good ones. same: all make the same mistakes. */
export function vote(n, k, same) {
  const hit = 0.7, alarm = 0.1;
  return same ? { found: hit, alarms: alarm } : { found: atLeast(k, n, hit), alarms: atLeast(k, n, alarm) };
}

/** Requests with what they need and how sure the small model was: [text, needs the large model, sureness]. */
export const MAIL = [
  ['Opening hours?', false, 99], ['Block my card', false, 97], ['Change my address', false, 95], ['Send the PIN again', false, 92],
  ['Limit for tomorrow?', false, 88], ['Two fees on one payment?', true, 81], ['Card or loan for a car?', false, 74], ['Heir, no will, account abroad', true, 62],
  ['The fee is wrong, the law says…', true, 55], ['Hello??', false, 48], ['Complaint about three letters', true, 41], ['Tax form for two countries', true, 33],
];
export function route(limit) {
  const rows = MAIL.map(([text, hard, sure]) => ({ text, large: sure < limit, wrong: hard && sure >= limit, waste: !hard && sure < limit }));
  return { rows, wrong: rows.filter((r) => r.wrong).length, cost: rows.reduce((s, r) => s + (r.large ? 20 : 1) + 1, 0) };
}
