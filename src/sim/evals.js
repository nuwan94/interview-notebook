// Models behind the evals demos.

function rng(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Compares an old and a new prompt 40 times, each time with n fresh examples. Returns the measured gaps in points. */
export function compare(n, better) {
  const r = rng(77 + n);
  const rate = (p) => { let k = 0; for (let i = 0; i < n; i++) if (r() < p) k += 1; return (k / n) * 100; };
  return Array.from({ length: 40 }, () => { const old = rate(0.8); return rate(better ? 0.85 : 0.8) - old; });
}

/** Answers to "What does a new card cost?", where 12 euros is right: [text, really good?]. */
export const REPLIES = [['12 euros.', true], ['A new card costs €12.00.', true], ['You pay twelve euros.', true], ['12 euros, and it is free for students.', false], ['It is not 12 euros any more. It is 15.', false]];
const numbers = (t) => (t.match(/\d+(\.\d+)?/g) ?? []).map(Number);
export const CHECKS = {
  same: (t) => t === '12 euros.',
  has: (t) => t.includes('12'),
  only: (t) => { const n = numbers(t); return n.length > 0 && n.every((x) => x === 12); },
  // the two judges are examples of what a model may answer
  loose: () => true,
  rubric: (t) => REPLIES.find(([x]) => x === t)[1],
};

/** 100 answers, 10 of them bad. How many bad ones does a judge find, and how many good ones does it reject, for each strictness? */
const FOUND = [0, 1, 3, 5, 7, 8, 9, 9, 10, 10, 10], REJECTED = [0, 0, 1, 2, 4, 8, 15, 26, 41, 60, 90];
export function judge(strict) {
  const found = FOUND[strict], rejected = REJECTED[strict];
  const agree = (90 - rejected + found) / 100;
  const saysBad = (found + rejected) / 100;
  const luck = 0.1 * saysBad + 0.9 * (1 - saysBad);
  return { found, rejected, agree, kappa: (agree - luck) / (1 - luck) };
}

/** Results by group: [name, examples, right before, right after]. */
export const GROUPS = [['Questions about cards', 500, 420, 460], ['Fees', 300, 240, 258], ['Complaints', 120, 94, 62], ['Not in English', 80, 60, 46]];
export const total = (i) => GROUPS.reduce((s, g) => s + g[i], 0);
export const change = ([, n, a, b]) => ((b - a) / n) * 100;
