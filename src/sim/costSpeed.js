// Models behind the cost and latency demos. Prices are examples in dollars for a million tokens.
const IN = 4, OUT = 20, READ = 0.2, WRITE = 5;

/** Possible changes: [id, text, quality points lost]. */
export const CHANGES = [
  ['short', 'Ask for answers half as long', 0],
  ['cache', 'Cache the fixed start of the prompt', 0],
  ['docs', 'Send the best 4 pieces, not 14', 0],
  ['think', 'Let the model think less', 1],
  ['route', 'Small model for easy questions', 1],
  ['small', 'Small model for everything', 7],
];
/** Cost of one answer in cents, by part. */
export function answer(on) {
  const has = (id) => on.includes(id);
  const fixed = has('cache') ? 8 * (0.9 * READ + 0.1 * WRITE) : 8 * IN;
  const parts = { fixed, docs: (has('docs') ? 2 : 7) * IN, history: 2 * IN, think: (has('think') ? 0.3 : 0.9) * OUT, text: (has('short') ? 0.15 : 0.3) * OUT };
  // the small model costs half, and gets 60 % of the questions if a router sorts them
  const f = has('small') ? 0.5 : has('route') ? 0.7 : 1;
  for (const k of Object.keys(parts)) parts[k] = (parts[k] * f) / 10;
  parts.router = has('route') && !has('small') ? 0.1 : 0;
  return { parts, cents: Object.values(parts).reduce((a, b) => a + b, 0), lost: CHANGES.filter(([id]) => has(id)).reduce((s, c) => s + c[2], 0) };
}

/** Seconds for one answer. */
export function seconds({ words, think, stream, together }) {
  const speed = 80, search = 0.5, check = 0.9;
  const before = together ? Math.max(search, check) : search + check;
  const start = 0.8, thinking = think / speed, writing = (words * 1.35) / speed;
  const done = before + start + thinking + writing;
  return { before, start, thinking, writing, done, first: stream ? before + start + thinking : done };
}

/** Jobs of one day: [name, dollars, can wait a day?, what happens in a batch]. */
export const JOBS = [
  ['Answers in the chat', 300, false, 'Customers wait up to a day for “hello”.'],
  ['Check a payment for fraud', 120, false, 'The payment is gone before the check comes back.'],
  ['Monthly letters to customers', 400, true, 'Ready in the morning.'],
  ['Sort a million old mails', 900, true, 'Nobody notices the difference.'],
  ['Summary for a colleague on the phone', 90, false, 'The call ended yesterday.'],
  ['Nightly evals', 60, true, 'Fine, if they start early enough.'],
];

/** One saved question, and new ones with their similarity: [text, similarity, is the saved answer right?]. */
export const SAVED = ['What does the card cost abroad?', '1.5 % of the amount'];
export const ASKED = [
  ['what does the card cost abroad', 0.99, true],
  ['How much is the fee for my card in another country?', 0.95, true],
  ['What does the card cost at home?', 0.93, false],
  ['What did the card cost abroad last year?', 0.91, false],
  ['Fees for paying outside the country?', 0.88, true],
  ['What does a second card cost abroad?', 0.84, false],
  ['Does the card work abroad?', 0.78, false],
];
