// A tiny search engine for the RAG demos: BM25, a hand-made "meaning" space, rank fusion and chunking.

export const PAGES = [
  ['Lost or stolen card', 'Block a missing card at once in the app. A new card arrives in five days.'],
  ['Card fees abroad', 'Paying with your card in another currency costs 2 percent.'],
  ['Error E-4711', 'E-4711 means the daily limit is reached. Try again tomorrow.'],
  ['Error E-4712', 'E-4712 means a problem. Try again.'],
  ['Change your address', 'Moved house? Update your address in your profile.'],
  ['Close an account', 'You can end your contract at any time with a letter.'],
];

const STOP = new Set('a an the in is at my your you i we it to of with for can do does what how not on and or was has any'.split(' '));
export const words = (text) => (text.toLowerCase().match(/[a-z0-9]+(?:-[0-9]+)?/g) ?? []).filter((w) => !STOP.has(w));

const DOCS = PAGES.map(([t, b]) => words(`${t} ${b}`));
const AVG = DOCS.reduce((s, d) => s + d.length, 0) / DOCS.length;
/** BM25: rare words count more, and long pages count a little less. */
export function byWords(query) {
  return DOCS.map((d, id) => {
    let score = 0;
    for (const w of new Set(words(query))) {
      const tf = d.filter((x) => x === w).length;
      const df = DOCS.filter((x) => x.includes(w)).length;
      if (tf) score += Math.log(1 + (DOCS.length - df + 0.5) / (df + 0.5)) * ((tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * (d.length / AVG))));
    }
    return { id, score };
  }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
}

// Each line is one direction of the meaning space, with the words that point there.
const SPACE = [
  'lost stolen missing took thief stole gone robbed disappeared',
  'card wallet purse visa plastic',
  'fees costs pay paying price percent charge money expensive much',
  'abroad currency holiday dollars foreign travel trip france',
  'error problem wrong fails broken',
  'limit daily maximum reached',
  'address moved house street live flat home',
  'close end contract leave cancel quit stop',
  'account profile customer',
  'tomorrow days time wait long',
  'block app update change',
].map((l) => l.split(' '));
export function vector(text) {
  const v = SPACE.map(() => 0);
  for (const w of words(text)) {
    if (/^e-\d+$/.test(w)) v[4] += 1; // to a meaning space, all error codes look the same
    SPACE.forEach((set, i) => { if (set.includes(w)) v[i] += 1; });
  }
  return v;
}
export function cosine(a, b) {
  let dot = 0, x = 0, y = 0;
  a.forEach((n, i) => { dot += n * b[i]; x += n * n; y += b[i] * b[i]; });
  return x && y ? dot / Math.sqrt(x * y) : 0;
}
const VECS = PAGES.map(([t, b]) => vector(`${t} ${b}`));
export const byMeaning = (query) => { const q = vector(query); return VECS.map((v, id) => ({ id, score: cosine(q, v) })).filter((r) => r.score > 0.01).sort((a, b) => b.score - a.score); };

/** Reciprocal rank fusion: only the places count, not the scores. */
export function fuse(...lists) {
  const sum = new Map();
  for (const list of lists) list.forEach((r, i) => sum.set(r.id, (sum.get(r.id) ?? 0) + 1 / (60 + i + 1)));
  return [...sum].map(([id, score]) => ({ id, score })).sort((a, b) => b.score - a.score);
}

/* ---------- chunks ---------- */
export const RULES = 'Transfers inside the country are free. A transfer to another country costs 5 euros. It arrives after two days. Premium customers pay nothing for it. The fee is taken when you press send. Ask us if a transfer is missing.'.split(' ');
export const PRICE = [6, 13], PREMIUM = [19, 24]; // the words that hold the price and the exception
const ASK = ['premium', 'customer', 'pay', 'transfer', 'another', 'country'];
export function chunks(size, overlap) {
  const step = Math.max(1, size - overlap);
  const out = [];
  for (let at = 0; at < RULES.length; at += step) {
    out.push([at, Math.min(RULES.length, at + size) - 1]);
    if (at + size >= RULES.length) break;
  }
  return out;
}
const covers = ([a, b], [x, y]) => a <= x && b >= y;
export function answer(size, overlap) {
  const all = chunks(size, overlap);
  const score = ([a, b]) => { const t = RULES.slice(a, b + 1).join(' ').toLowerCase(); return ASK.filter((w) => t.includes(w)).length; };
  const best = all.reduce((x, y) => (score(y) > score(x) ? y : x));
  const price = covers(best, PRICE), premium = covers(best, PREMIUM);
  return { all, best, kind: price && premium ? 'right' : price ? 'wrong' : premium ? 'half' : 'none' };
}

/* ---------- how many pieces ---------- */
export const PLACES = { first: [2, 9, 17], rerank: [1, 2, 4] };
export const found = (k, rerank) => PLACES[rerank ? 'rerank' : 'first'].filter((p) => p <= k).length;
