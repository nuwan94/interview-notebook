// Models behind the fine-tuning demos.

export const REMEDIES = [['prompt', 'Better prompt'], ['search', 'Search (RAG)'], ['tool', 'A tool'], ['tune', 'Fine-tuning']];
/** Problems: [what is wrong, best remedy, what each remedy does]. */
export const CASES = [
  ['It tells customers the fee of last year.', 'search', { prompt: 'It is told to be up to date. It still does not know the new fee.', search: 'It reads today’s price list and quotes it.', tool: 'Possible, but a page of text is easier to search than to program.', tune: 'It learned the new fee, mostly. In January the fee changes again.' }],
  ['Its answers are too long.', 'prompt', { prompt: '“At most three sentences” and two examples. Done in ten minutes.', search: 'Now it has more to write about.', tool: 'There is nothing to call.', tune: 'Works too, after three weeks and 500 examples.' }],
  ['A customer asks: “What is my balance?”', 'tool', { prompt: 'It politely explains that it cannot see the balance.', search: 'Balances do not belong in a search index. They are old after a minute.', tool: 'It asks the account system and gets the number.', tune: 'It learned to sound like somebody who knows balances. It invents one.' }],
  ['A million short texts a day must get one of our 60 codes. The large model is right, but far too expensive.', 'tune', { prompt: 'The small model reaches 84 %. The rules for 60 codes are long and hard to put into words.', search: 'Similar old texts help. 90 %, but every prompt gets longer.', tool: 'The code is the answer. There is nothing to look up.', tune: 'A small model with 20,000 checked examples: 95 %, with a very short prompt.' }],
];

/** A real small model learns a curve from noisy points. known: error on its own points. fresh: distance from the true curve. */
const truth = (x) => 0.5 + 0.33 * Math.sin(x * 5.2);
function rng(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const points = (n, seed) => { const r = rng(seed); return Array.from({ length: n }, (_, i) => { const x = (i + 0.2 + r() * 0.6) / n; return [x, truth(x) + (r() + r() + r() - 1.5) * 0.34]; }); };
export const ROUNDS = [1, 3, 10, 30, 100, 300, 1000, 3000, 10000];
export function learn(n, rounds) {
  const train = points(n, 11), fresh = Array.from({ length: 50 }, (_, i) => [(i + 0.5) / 50, truth((i + 0.5) / 50)]), K = 24;
  const phi = (x) => Array.from({ length: K }, (_, k) => Math.exp(-(((x - k / (K - 1)) / 0.07) ** 2)));
  const F = train.map(([x]) => phi(x)), w = new Array(K).fill(0), rate = 0.9 / n ** 0.5 / 1.5;
  let bias = 0.5;
  for (let t = 0; t < rounds; t++) {
    const g = new Array(K).fill(0); let gb = 0;
    for (let i = 0; i < n; i++) { let e = bias - train[i][1]; for (let k = 0; k < K; k++) e += w[k] * F[i][k]; gb += e; for (let k = 0; k < K; k++) g[k] += e * F[i][k]; }
    for (let k = 0; k < K; k++) w[k] -= (rate * g[k]) / n ** 0.5; bias -= (rate * gb) / n;
  }
  const f = (x) => phi(x).reduce((s, v, k) => s + v * w[k], bias);
  const err = (d) => Math.sqrt(d.reduce((s, [x, y]) => s + (f(x) - y) ** 2, 0) / d.length) * 100;
  return { train, line: Array.from({ length: 51 }, (_, i) => [i / 50, truth(i / 50)]), curve: Array.from({ length: 101 }, (_, i) => [i / 100, f(i / 100)]), known: err(train), fresh: err(fresh) };
}

/** Example answers for training: [text, trait or null]. */
export const SHOWN = [
  ['Your card arrives on Friday.', 'good'],
  ['Of course we will refund you, no problem!', 'promise'],
  ['You can change the limit in the app, under Cards.', 'good'],
  ['Your NetBank Gold card has no yearly fee.', 'old'],
  ['I cannot see that. A colleague will call you today.', 'honest'],
  ['Sure, you get the 50 euros back!', 'promise'],
  ['The transfer was stopped because the name does not match.', 'good'],
  ['Please log in to NetBank Gold first.', 'old'],
];
export function learned(on) {
  const kept = SHOWN.filter((_, i) => on[i]), n = kept.length, pct = (t) => (n ? Math.round((kept.filter((x) => x[1] === t).length / n) * 100) : 0);
  return { n, promise: pct('promise'), old: pct('old'), honest: pct('honest') };
}

/** Cost for one month in dollars. */
export function month(requests, perYear) {
  return { large: requests * 0.03, small: requests * 0.008, tuned: requests * 0.004 + 1500 + (25000 * perYear) / 12 };
}
