// Small real versions of the libraries behind the React and Redux demos.

export function createStore(reducer, initial) {
  let state = initial;
  const subs = new Set();
  return {
    get: () => state,
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    dispatch: (action) => { state = reducer(state, action); subs.forEach((fn) => fn()); return action; },
  };
}

/* ---------- which objects are new ---------- */
export const TREE = [['state', []], ['cart', ['cart']], ['items', ['cart', 'items']], ['items[0]', ['cart', 'items', 0]], ['items[1]', ['cart', 'items', 1]], ['user', ['user']], ['settings', ['settings']]];
export const makeState = () => ({ cart: { items: [{ qty: 1 }, { qty: 1 }] }, user: { name: 'Ada' }, settings: { theme: 'light' } });
const at = (o, path) => path.reduce((x, k) => x[k], o);
export const CHANGE = {
  path: (s, i) => ({ ...s, cart: { ...s.cart, items: s.cart.items.map((it, k) => (k === i ? { ...it, qty: it.qty + 1 } : it)) } }),
  clone: (s, i) => { const n = structuredClone(s); n.cart.items[i].qty += 1; return n; },
  mutate: (s, i) => { s.cart.items[i].qty += 1; return s; },
};
export const renewed = (a, b) => TREE.filter(([, path]) => at(a, path) !== at(b, path)).map(([name]) => name);

/* ---------- middleware ---------- */
export function runMiddleware(order, amount) {
  const log = [];
  const MW = {
    logger: () => (next) => (action) => { log.push(['Logger', `sees £${action.amount}`]); return next(action); },
    guard: () => (next) => (action) => { if (action.amount > 1000) { log.push(['Guard', 'stops it']); return undefined; } log.push(['Guard', 'lets it pass']); return next(action); },
  };
  const real = (action) => { log.push(['Reducer', `takes £${action.amount} off`]); return action; };
  order.map((id) => MW[id]({})).reduceRight((next, layer) => layer(next), real)({ type: 'paid', amount });
  return log;
}

/* ---------- first load ---------- */
export const PARTS = [['core', 'App and start page', 180], ['charts', 'Charts', 320], ['pdf', 'PDF viewer', 450], ['admin', 'Admin pages', 150]];
export function firstLoad(later, mbit) {
  const kb = PARTS.filter(([id]) => !later[id]).reduce((s, [, , k]) => s + k, 0);
  return { kb, seconds: (kb * 8) / 1000 / mbit };
}

/* ---------- a transfer ---------- */
export function transfer({ me, ben }, amount, serverChecks) {
  if (serverChecks && !(amount > 0)) return { status: 400, me, ben };
  if (me < amount) return { status: 422, me, ben };
  return { status: 201, me: me - amount, ben: ben + amount };
}
