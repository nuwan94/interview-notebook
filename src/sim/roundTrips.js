// How long three lookups take, and how many tokens are sent, for three ways of running them.

export const LOOKUPS = ['balance', 'payments', 'card status'];
const PROMPT = 2000; // tokens in the first request
const STEP = 300; // tokens one call and its result add to every later request

/** mode: 'single' (one call per reply), 'queue' (all in one reply, run in order), 'together' (all at once). */
export function plan(mode, modelTime, toolTime) {
  const bars = [];
  const n = LOOKUPS.length;
  let at = 0;
  const model = () => {
    bars.push({ kind: 'model', row: 0, from: at, to: at + modelTime });
    at += modelTime;
  };
  const tool = (i, from) => bars.push({ kind: 'tool', row: i + 1, from, to: from + toolTime });

  model();
  LOOKUPS.forEach((_, i) => {
    tool(i, at);
    if (mode !== 'together') at += toolTime;
    if (mode === 'single') model();
  });
  if (mode === 'together') at += toolTime;
  if (mode !== 'single') model();

  const tokens = mode === 'single'
    ? Array.from({ length: n + 1 }, (_, i) => PROMPT + i * STEP).reduce((a, b) => a + b)
    : PROMPT + (PROMPT + n * STEP);
  return { bars, total: at, tokens, modelCalls: bars.filter((b) => b.kind === 'model').length };
}
