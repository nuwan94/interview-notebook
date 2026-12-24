import { memo, useEffect, useReducer, useState, useSyncExternalStore } from 'react';
import { CHANGE, TREE, createStore, makeState, renewed, runMiddleware } from '../../sim/reactLive.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveStats } from './LiveDemo.jsx';
import { useRenderCount } from './useRenderCount.js';
import './ReactDemos.css';

const cartReducer = {
  push: (s, a) => { s.items.push(a.item); return s; },
  copy: (s, a) => ({ ...s, items: [...s.items, a.item] }),
};
const Badge = memo(({ store }) => { const s = useSyncExternalStore(store.subscribe, store.get); return <div className="rx-box"><small>on the screen</small><b>{s.items.length}</b><small>items</small></div>; });

function Cart({ way }) {
  const [store] = useState(() => createStore(cartReducer[way], { items: [] }));
  const [n, setN] = useState(0);
  return (
    <>
      <div className="rx-tree"><div className="rx-box"><small>in the store</small><b>{n}</b><small>items</small></div><Badge store={store} /></div>
      <button type="button" className="btn primary" onClick={() => { store.dispatch({ type: 'added', item: 'card' }); setN(store.get().items.length); }}>Add an item</button>
      <p className="live-verdict" aria-live="polite">{n > 0 && (way === 'push' ? <b className="live-tag is-bad">The store has the item, but the screen does not. It is still the same object, so nobody noticed.</b> : <b className="live-tag is-ok">A new object. The screen sees the change.</b>)}</p>
    </>
  );
}

/** A reducer that changes the old state in place. */
export function SilentChange() {
  const [way, setWay] = useState('push');
  return (
    <LiveDemo label="Silent change: a reducer that changes the old state">
      <p><b>Add a few items to the cart.</b></p>
      <Cart key={way} way={way} />
      <LiveChoice label="Reducer" options={[['push', 'Change the old state'], ['copy', 'Return a new state']]} value={way} onChange={setWay} />
      <LiveCode label="The reducer" lines={way === 'push' ? [['state.items.push(item)', 'bad'], ['return state', 'bad']] : [['return {', 'ok'], ['  ...state, items: [...state.items, item]', 'ok'], ['}', 'ok']]} />
      <p className="live-small">This is plain Redux. In createSlice, Immer lets you write push and still returns a new state.</p>
    </LiveDemo>
  );
}

const accounts = [{ id: 1, frozen: true }, { id: 2, frozen: false }, { id: 3, frozen: false }];
const accountReducer = (s, a) => (a.type === 'mouse' ? { ...s, moves: s.moves + 1 } : a.type === 'freeze' ? { ...s, items: s.items.map((x) => (x.id === 2 ? { ...x, frozen: !x.frozen } : x)) } : s);
const pick = (s) => s.items.filter((a) => a.frozen);
const memoPick = () => { let input, out; return (s) => { if (s.items !== input) { input = s.items; out = pick(s); } return out; }; };
/** The rule of React-Redux: render when the selected value is another reference. */
function useSelected(store, select) {
  const [, again] = useReducer((x) => x + 1, 0);
  useEffect(() => {
    let last = select(store.get());
    return store.subscribe(() => { const now = select(store.get()); if (now !== last) { last = now; again(); } });
  }, [store, select]);
  return select(store.get());
}
const Frozen = memo(({ store, select }) => { const list = useSelected(store, select); const n = useRenderCount(); return <div className="rx-box"><small>{list.length} frozen {list.length === 1 ? 'account' : 'accounts'}</small><b ref={n}>1</b><small>renders</small></div>; });

function Accounts({ way }) {
  const [store] = useState(() => createStore(accountReducer, { items: accounts, moves: 0 }));
  const [select] = useState(() => (way === 'new' ? pick : memoPick()));
  const [did, setDid] = useState(null);
  const send = (type) => { store.dispatch({ type }); setDid(type); };
  return (
    <>
      <div className="rx-tree"><Frozen store={store} select={select} /></div>
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => send('mouse')}>Unrelated action</button>
        <button type="button" className="btn" onClick={() => send('freeze')}>Freeze or unfreeze one</button>
      </div>
      <p className="live-verdict" aria-live="polite">{did === 'mouse' ? (way === 'new' ? <b className="live-tag is-bad">Same accounts, but filter made a new array. So the list rendered again.</b> : <b className="live-tag is-ok">Skipped. The selector returned the array from last time.</b>) : did ? 'This change matters, so it renders in both cases.' : ''}</p>
    </>
  );
}

/** filter() in a selector looks like a change after every action. */
export function NewEveryTime() {
  const [way, setWay] = useState('new');
  return (
    <LiveDemo label="New every time: a selector with filter">
      <p><b>This list shows the frozen accounts.</b> Send actions that have nothing to do with it.</p>
      <Accounts key={way} way={way} />
      <LiveChoice label="Selector" options={[['new', 'filter in useSelector'], ['memo', 'createSelector']]} value={way} onChange={setWay} />
    </LiveDemo>
  );
}

const WAYS = [['path', 'Copy the path'], ['clone', 'Clone everything'], ['mutate', 'Change in place']];
/** Change one leaf and see which objects are new. */
export function WhatIsNew() {
  const [way, setWay] = useState('path');
  const [s, setS] = useState({ now: makeState(), fresh: null });
  const change = (i) => { const next = CHANGE[way](s.now, i); setS({ now: next, fresh: renewed(s.now, next) }); };
  const n = s.fresh?.length;

  return (
    <LiveDemo label="What is new: objects after one change">
      <p><b>Change one quantity. Which objects are new?</b> Redux finds changes only by looking for new objects.</p>
      <LiveChoice label="Change by" options={WAYS} value={way} onChange={(v) => { setWay(v); setS({ now: makeState(), fresh: null }); }} />
      <ul className="rx-state">{TREE.map(([name, path]) => {
        const i = name.startsWith('items[') ? path[2] : null;
        const isNew = s.fresh?.includes(name);
        return <li key={name} style={{ marginLeft: `${path.length * 1.1}rem` }} className={isNew ? 'is-new' : undefined}><code>{name}</code>{i !== null && <button type="button" className="btn" onClick={() => change(i)} aria-label={`Add one to ${name}`}>qty {s.now.cart.items[i].qty} +</button>}{s.fresh && <small>{isNew ? 'new' : 'same'}</small>}</li>;
      })}</ul>
      <p className="live-verdict" aria-live="polite">{s.fresh && { path: <b className="live-tag is-ok">{n} new objects. user and settings are shared, so their parts of the screen stay quiet.</b>, clone: <b className="live-tag is-warn">All {n} are new. Everything on the screen thinks that its data changed.</b>, mutate: <b className="live-tag is-bad">The quantity changed, but no object is new. Nobody will notice.</b> }[way]}</p>
    </LiveDemo>
  );
}

/** Two middlewares, and the order decides what the log contains. */
export function InTheMiddle() {
  const [order, setOrder] = useState('guard');
  const [log, setLog] = useState(null);
  const ids = order === 'guard' ? ['guard', 'logger'] : ['logger', 'guard'];
  const missing = log && log.at(-1)[1] === 'stops it' && !log.some(([w]) => w === 'Logger');

  return (
    <LiveDemo label="In the middle: the order of middleware">
      <p><b>The guard stops payments above £1,000. The logger must write down every try.</b> Send both.</p>
      <LiveChoice label="Order" options={[['guard', 'Guard, then logger'], ['logger', 'Logger, then guard']]} value={order} onChange={(v) => { setOrder(v); setLog(null); }} />
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setLog(runMiddleware(ids, 50))}>Pay £50</button>
        <button type="button" className="btn primary" onClick={() => setLog(runMiddleware(ids, 5000))}>Pay £5,000</button>
      </div>
      <ol className="rx-chain">{(log ?? []).map(([who, what]) => <li key={who} className={what === 'stops it' ? 'is-bad' : undefined}><b>{who}</b> {what}</li>)}</ol>
      <p className="live-verdict" aria-live="polite">{log && (missing ? <b className="live-tag is-bad">The log knows nothing about this try. The guard never called next().</b> : log.at(-1)[1] === 'stops it' ? <b className="live-tag is-ok">Stopped, and written down.</b> : 'Each layer called next(), so the action reached the reducer.')}</p>
    </LiveDemo>
  );
}
