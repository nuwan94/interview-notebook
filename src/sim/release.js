// Models behind the prompt and release demos.

/** Parts of one release: [id, name, old, new]. */
export const PARTS = [
  ['prompt', 'Prompt', 'asks for “amount”, uses search', 'asks for “total”, uses find_customer'],
  ['tools', 'Tools', 'search', 'find_customer'],
  ['parser', 'Code that reads the answer', 'reads “amount”', 'reads “total”'],
  ['model', 'Model', 'model A', 'model B'],
  ['settings', 'Settings', 'temperature 0', 'no temperature'],
];
/** What is broken for a mix of old (false) and new (true) parts. */
export function broken(p) {
  const out = [];
  if (p.prompt !== p.tools) out.push(`The prompt says ${p.prompt ? 'find_customer' : 'search'}. This tool does not exist.`);
  if (p.prompt !== p.parser) out.push(`The model answers with “${p.prompt ? 'total' : 'amount'}”. The code looks for “${p.parser ? 'total' : 'amount'}”.`);
  if (p.model && !p.settings) out.push('Model B refuses the setting temperature: error 400 on every call.');
  if (p.prompt) out.push('Answers to complaints sound rude. This is why you are here.');
  return out;
}

/** A stable number from 0 to 99 for a text. */
export function bucket(text) { let h = 2166136261; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) % 100; }
/** 48 customers with 4 messages each: which version answers each message? */
export function rollout(percent, sticky) {
  return Array.from({ length: 48 }, (_, u) => Array.from({ length: 4 }, (_, m) => bucket(sticky ? `release-15:user-${u}` : `release-15:user-${u}:${m}`) < percent));
}

/** A release gives bad answers in 8 % instead of 2 %. How many customers feel it before it is stopped? */
export function spread(share, auto) {
  const perHour = 3000, needed = 200; // answers of the new version before the difference is clear enough
  const see = needed / (perHour * share);
  const act = auto ? 1 / 60 : 2;
  return { see, act, hours: see + act, harmed: Math.round((see + act) * perHour * share * 0.06) };
}

/** Fills {{name}} in a template. strict: complain instead of sending a hole. */
export function render(template, values, strict) {
  const missing = [];
  const text = template.replace(/\{\{(\w+)\}\}/g, (_, k) => { const v = values[k]; if (v === undefined || v === '') { missing.push(k); return 'null'; } return v; });
  return strict && missing.length ? { error: `Missing: ${missing.join(', ')}. Nothing was sent.` } : { text, missing };
}
