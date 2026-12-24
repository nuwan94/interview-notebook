// Models behind the LLM observability demos.

/** What went wrong this week, and the signal that shows it: [what, signal, how it shows]. */
export const TROUBLE = [
  ['The provider was slow for an hour', 'http', 'Time for 95 % of calls: 9 s instead of 3 s'],
  ['Every answer costs twice as much', 'tokens', 'Tokens read from the cache fell to 0 on Tuesday'],
  ['Long answers end in the middle', 'stop', 'Stop reason max_tokens: 6 % of answers'],
  ['Complaints started on Wednesday', 'version', 'All of them have prompt version 14'],
  ['Customers hear an old price', 'judge', 'Daily sample: 8 % of answers are not supported by the source'],
];
export const SIGNALS = [['http', 'Status and time'], ['tokens', 'Tokens and cache'], ['stop', 'Stop reason'], ['version', 'Prompt version and model'], ['judge', 'A judged sample of answers']];

/** One bad answer as a trace: [id, name, start, length in seconds, depth, details]. */
export const SPANS = [
  ['run', 'answer the customer', 0, 7.4, 0, 'Question: “What is my card limit abroad?” Answer: “1,000 euros.” The truth: 2,500 euros.'],
  ['c1', 'chat', 0.1, 1.2, 1, 'The model asks for the tool get_card with the last digits 4417. That is right.'],
  ['tool', 'execute_tool get_card', 1.4, 3.1, 1, 'After 3 seconds: “Error: timeout”. The tool returned this as normal text.'],
  ['c2', 'chat', 4.6, 0.9, 1, 'The model reads the error and searches the help pages instead.'],
  ['find', 'retrieval', 5.6, 0.3, 1, 'Best page: “Standard limit abroad: 1,000 euros”. A correct page about cards in general.'],
  ['c3', 'chat', 6.0, 1.3, 1, 'The model answers with the standard limit, and does not say that it could not see the card.'],
];

function rng(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
/** 600 answers of one week. The feature "letter" with prompt version 15 sends the whole archive each time. */
export const CALLS = (() => {
  const r = rng(5), pick = (l) => l[Math.floor(r() * l.length)];
  return Array.from({ length: 600 }, () => {
    const c = { feature: pick(['chat', 'chat', 'chat', 'search', 'search', 'letter']), model: pick(['small', 'small', 'large']), region: pick(['north', 'south', 'west']), day: pick(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']) };
    const late = ['Wed', 'Thu', 'Fri'].includes(c.day);
    const version = late ? 'v15' : 'v14';
    const cents = (c.model === 'large' ? 1.5 : 0.8) * (0.7 + r() * 0.6) * (c.feature === 'letter' && late ? 14 : 1);
    return { ...c, version, cents };
  });
})();
export function slice(by, only = {}) {
  const rows = CALLS.filter((c) => Object.entries(only).every(([k, v]) => c[k] === v));
  const g = {};
  for (const c of rows) { const x = (g[c[by]] ??= { n: 0, cents: 0 }); x.n += 1; x.cents += c.cents; }
  return Object.entries(g).map(([name, x]) => ({ name, n: x.n, cents: x.cents, each: x.cents / x.n })).sort((a, b) => b.cents - a.cents);
}

/** Removes patterns before a text goes to the log. */
export const MASKS = {
  iban: [/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g, '[iban]'],
  card: [/\b\d{4}[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}\b/g, '[card]'],
  mail: [/[\w.+-]+@[\w-]+\.[\w.-]*\w/g, '[email]'],
};
export const mask = (text, on) => on.reduce((t, k) => t.replace(...MASKS[k]), text);
