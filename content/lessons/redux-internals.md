---
title: Redux internals — createStore, middleware, combineReducers, React-Redux and Immer
nav: Redux internals
slug: redux-internals
summary: How Redux works inside, a createStore in 25 lines with getState, dispatch and subscribe, reducers and combineReducers, reference equality and structural sharing, middleware written by hand with applyMiddleware and compose, thunk in five lines, how React-Redux subscribes with useSyncExternalStore, how Immer drafts work, memoised selectors, time travel, and a complete mini Redux, with banking examples and interview questions.
tags: [Redux, Middleware, Thunk, Immer, Selectors, React-Redux, React, Full stack]
order: 66.5
topic: Full stack / React
updated: 2026-12-24
subnav: true
---

Strong candidates can explain what Redux does under the hood. Expect questions like these:

- How would you write `createStore` yourself?
- What is middleware, and how does `applyMiddleware` work?
- How does thunk work, in a few lines?
- How does a component know the store changed?
- Why does `combineReducers` return the same object when nothing changed?
- How can Immer let you "mutate" state safely?

This lesson builds on [Redux Toolkit](lesson:react-redux#flow). That lesson shows how to use Redux. This one shows how it is built. One idea explains most of it: Redux compares objects, not their contents.

```demo
name: what-is-new
```

> **One sentence to remember:** *Redux is a variable, a reducer and a list of listeners.*

Everything else, such as middleware, selectors and hooks, is built on that small core.

## Why learn the internals {#why}

Redux is small on purpose. The core library is about 100 lines. Once you have seen those lines, the rest of the ecosystem is easy to place:

- **Middleware** wraps `dispatch`.
- **React-Redux** calls `subscribe` for you.
- **Redux Toolkit** writes reducers with Immer and sets up the store.
- **DevTools** record the actions and replay them.

You will also answer interview questions better. "Why does my component render again?" has a clear answer once you know how the store compares values.

## Redux in about 25 lines {#store}

A **store** holds the state, lets you read it, lets you send actions to change it, and lets you listen for changes. Here is a working version.

```js
function createStore(reducer, preloadedState) {
  let state = preloadedState;
  let listeners = [];
  let isDispatching = false;

  function getState() {
    return state;
  }

  function dispatch(action) {
    if (typeof action !== 'object' || action === null || !action.type) {
      throw new Error('Actions must be plain objects with a type');
    }
    if (isDispatching) throw new Error('Reducers may not dispatch');
    try {
      isDispatching = true;
      state = reducer(state, action);
    } finally {
      isDispatching = false;
    }
    listeners.slice().forEach((fn) => fn());
    return action;
  }

  function subscribe(listener) {
    listeners.push(listener);
    return () => {
      listeners = listeners.filter((fn) => fn !== listener);
    };
  }

  dispatch({ type: '@@INIT' });
  return { getState, dispatch, subscribe };
}
```

Read it slowly. Four ideas matter:

- **`state` is a private variable.** It lives in a closure. The only way to change it is `dispatch`, so every change goes through the reducer.
- **`dispatch` runs the reducer.** The reducer receives the old state and the action, and returns the new state.
- **Listeners are called after the state is saved.** A listener gets no arguments. It calls `getState` itself.
- **`subscribe` returns an unsubscribe function.** Components call it when they leave the screen.

The first `dispatch({ type: '@@INIT' })` makes every reducer return its default state, so the store starts with a full state tree.

A **reducer** is a pure function: `(state, action) => newState`. Pure means it uses only its inputs, changes nothing outside itself, and returns the same output for the same input.

```js
const initial = { balance: 0 };

function account(state = initial, action) {
  switch (action.type) {
    case 'deposited':
      return { ...state, balance: state.balance + action.amount };
    case 'withdrawn':
      return { ...state, balance: state.balance - action.amount };
    default:
      return state; // unknown action: return the same object
  }
}

const store = createStore(account);
store.subscribe(() => console.log(store.getState()));
store.dispatch({ type: 'deposited', amount: 100 }); // { balance: 100 }
```

The `default` branch matters. For an action the reducer does not know, it returns the **same object**. This keeps references stable, and the next sections show why that is important.

## combineReducers {#combine}

A real app has many parts: the cart, the user, the accounts. `combineReducers` lets each part have its own reducer, and builds one root reducer from them.

```js
function combineReducers(reducers) {
  const keys = Object.keys(reducers);
  return function root(state = {}, action) {
    let changed = false;
    const next = {};
    for (const key of keys) {
      const prevSlice = state[key];
      const nextSlice = reducers[key](prevSlice, action);
      next[key] = nextSlice;
      if (nextSlice !== prevSlice) changed = true;
    }
    return changed ? next : state;
  };
}
```

Each slice reducer sees **only its own part** of the state. Every slice reducer runs for every action. A slice that does not know the action returns its state unchanged.

The last line is the important one. If no slice changed, `root` returns the **old state object**. If one slice changed, `root` returns a new object, and the other slices keep their old references.

### Reference equality {#equality}

JavaScript compares objects by **reference**, not by content. `{} === {}` is `false`, because they are two different objects. `a === a` is `true`.

Redux and React-Redux use this on purpose. Comparing two references takes the same time however big the state is, while comparing the contents would take longer as the state grows.

So the rule is simple:

- Changed data must be a **new object**.
- Unchanged data must be the **same object**.

If you mutate an object and return it, the reference does not change. Redux and React then think nothing happened, and the screen does not update. This is the classic Redux bug.

### Structural sharing {#sharing}

Copying only the changed path, and reusing everything else, is called **structural sharing**. To change `state.cart.items[2]`, you copy `items`, `cart` and the root. `user`, `settings` and every other branch stay shared with the old state.

```js
const next = {
  ...state,
  cart: { ...state.cart, items: state.cart.items.map((it, i) => (i === 2 ? { ...it, qty: 3 } : it)) },
};
// next.user === state.user  → true
```

This is cheap, and it keeps every unchanged reference stable.

## Middleware {#middleware}

Plain `dispatch` accepts only plain objects and goes straight to the reducer. **Middleware** is code that sits in between. It can log, delay, change, or even stop an action.

The shape looks odd at first. It is three functions, one inside another:

```js
const logger = (store) => (next) => (action) => {
  console.log('dispatching', action);
  const result = next(action);
  console.log('next state', store.getState());
  return result;
};
```

- **`store`** gives you `getState` and `dispatch`. It is passed once, when the store is created.
- **`next`** is the next middleware in the chain. For the last one, it is the real `dispatch`.
- **`action`** is the action being dispatched. This inner function runs for every action.

Writing a function that returns a function that returns a function is called **currying**. Here it lets each layer receive its input one piece at a time.

Each middleware decides what to do with the action:

- call `next(action)` to pass it on,
- call it later, after some async work,
- call it with a changed action,
- or not call it at all, which stops the action.

```demo
name: in-the-middle
```

### applyMiddleware and compose {#apply}

`applyMiddleware` builds a new `dispatch` that runs the action through all the layers.

```js
function compose(...fns) {
  if (fns.length === 0) return (x) => x;
  return fns.reduce((a, b) => (...args) => a(b(...args)));
}

function applyMiddleware(...middlewares) {
  return (createStore) => (reducer, preloaded) => {
    const store = createStore(reducer, preloaded);
    let dispatch = () => {
      throw new Error('Do not dispatch while middleware is being set up');
    };
    const api = {
      getState: store.getState,
      dispatch: (action) => dispatch(action),
    };
    const chain = middlewares.map((mw) => mw(api));
    dispatch = compose(...chain)(store.dispatch);
    return { ...store, dispatch };
  };
}
```

Step by step:

1. Each middleware is called once with `api`. That returns the `next => action => ...` functions.
2. `compose` joins them, so the first middleware wraps the second, which wraps the third.
3. The last one wraps the real `store.dispatch`.
4. The new `dispatch` replaces the old one on the returned store.

With `applyMiddleware(logger, thunk)`, an action goes through `logger`, then `thunk`, then the reducer.

### Thunk in five lines {#thunk}

A **thunk** is a function that you dispatch instead of an action. The middleware runs it, and gives it `dispatch` and `getState`, so it can dispatch real actions later.

```js
const thunk = ({ dispatch, getState }) => (next) => (action) => {
  if (typeof action === 'function') {
    return action(dispatch, getState);
  }
  return next(action);
};
```

A function is not passed on, so the reducer never sees it. A plain object goes to `next`, as usual. This is the whole of `redux-thunk`.

```js
const loadAccounts = () => async (dispatch) => {
  dispatch({ type: 'accounts/pending' });
  try {
    const res = await fetch('/api/accounts');
    dispatch({ type: 'accounts/loaded', accounts: await res.json() });
  } catch (e) {
    dispatch({ type: 'accounts/failed', error: String(e) });
  }
};

store.dispatch(loadAccounts());
```

Why does Redux need this? Reducers must be pure, so they cannot call a server. Middleware gives async work a place to live, and the results come back as normal actions.

## How React-Redux connects {#react}

A component needs two things: the current state, and a new render when that state changes. React-Redux gives both.

**`Provider`** puts the store into React context. The store object itself never changes, so the context value never changes, and a state change does not re-render everything under the Provider.

**`useSelector`** does the real work. A simplified version:

```js
import { useSyncExternalStore, useContext } from 'react';

function useSelector(selector) {
  const store = useContext(ReduxContext);
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.getState())
  );
}
```

`useSyncExternalStore` is a React hook made for outside stores. It works like this:

1. On mount, React calls `store.subscribe` with its own listener.
2. On every notification, React calls the snapshot function, which runs your selector on the new state.
3. React compares the new result with the last one using `Object.is`, which is nearly the same as `===`.
4. If the result is the same, React does nothing. If it is different, React renders the component again.

The real `useSelector` adds more checks, but this is the idea. It is also why the hook is safe in concurrent rendering: React reads the store on its own schedule, so two parts of the screen cannot show different versions of the state.

### The selector trap {#trap}

A selector that builds a new value looks like a change every time:

```js
// new array on every call → always "changed" → renders after every dispatch
const big = useSelector((s) => s.accounts.filter((a) => a.balance > 1000));
```

Two fixes:

- Select data that already exists in the state, and filter in the component with `useMemo`.
- Use a **memoised selector**, shown next.

## Memoised selectors {#memo}

**Memoisation** means remembering the last result for the last inputs. If the inputs are the same, the function returns the saved result and does no work.

`createSelector` from Reselect is a small version of this:

```js
function createSelector(inputs, compute) {
  let lastArgs = null;
  let lastResult;
  return (state) => {
    const args = inputs.map((fn) => fn(state));
    const same = lastArgs && args.every((a, i) => a === lastArgs[i]);
    if (!same) {
      lastResult = compute(...args);
      lastArgs = args;
    }
    return lastResult;
  };
}

const selectBig = createSelector(
  [(s) => s.accounts],
  (accounts) => accounts.filter((a) => a.balance > 1000)
);
```

While `state.accounts` is the same array, `selectBig` returns the **same filtered array**, so `useSelector` sees no change. This only works because reducers keep unchanged references.

One limit: this version remembers only the last call. If two components use the same selector with different arguments, they overwrite each other. Create one selector per component, or use a selector factory.

## How Immer works {#immer}

Copying every level by hand is long and easy to get wrong. **Immer** lets you write code that looks like mutation, and produces a correct copy. Redux Toolkit uses it inside `createSlice`.

```js
import { produce } from 'immer';

const next = produce(state, (draft) => {
  draft.cart.items[2].qty = 3;
});
```

Immer does three things:

1. It wraps `state` in a **draft**. A draft is a JavaScript `Proxy`: an object that can notice every read and write.
2. Your function edits the draft. Each write is recorded, and the real state is not touched.
3. When your function ends, Immer builds the result. It **copies only the objects that were written to, and their parents**. Everything else is reused. That is structural sharing, done for you.

If you change nothing, `produce` returns the **same state object**. That keeps the "unknown action returns the same state" rule working.

### Rules for drafts {#immer-rules}

- **Change the draft, or return a new value. Never both.** Immer throws if you do both.
- **Do not keep a draft after `produce` ends.** It is revoked, and using it later throws "proxy has been revoked".
- **Do not put a draft in a place that lives longer than the function**, such as a timer.
- Use `current(draft)` to log a draft. A plain `console.log(draft)` prints a confusing Proxy.

## Time travel and DevTools {#devtools}

Because the state changes only through actions, and reducers are pure, you can replay history. Keep a list of all actions. To go back, start from the initial state and run the first *n* actions again.

```js
function withHistory(store, reducer) {
  const log = [];
  return {
    ...store,
    dispatch(action) {
      log.push(action);
      return store.dispatch(action);
    },
    replay(n) {
      return log.slice(0, n).reduce(reducer, undefined);
    },
  };
}
```

This is the idea behind **Redux DevTools**. It records each action and the state after it, and lets you jump, skip an action, or replay. It only works if reducers are pure. A reducer that calls `Date.now()` or an API would give a different answer on replay.

## A complete mini Redux {#mini}

Put the pieces together. This is a working mini Redux, with logging and thunk:

```js
const store = applyMiddleware(thunk, logger)(createStore)(
  combineReducers({ account }),
);

store.subscribe(() => render(store.getState()));
store.dispatch(loadAccounts());
```

That is the same shape as `configureStore` from Redux Toolkit, which adds Immer, thunk, the DevTools and some safety checks by default. Try the labs to see the middleware chain and the reference checks step by step: [middleware chain](lab:redux-middleware-chain) and [reference equality](lab:redux-reference-equality).

## Common mistakes {#mistakes}

| Mistake | What happens | Fix |
| --- | --- | --- |
| Mutating state in a reducer without Immer | The reference does not change, so the screen does not update. | Return a new object, or use Immer. |
| A reducer that calls an API or `Date.now()` | Replays and DevTools give wrong results. | Put side effects in middleware or thunks. |
| A selector that returns a new array or object | The component renders after every action. | Memoise with `createSelector`. |
| Forgetting `default: return state` | The reducer returns `undefined` for unknown actions and the state breaks. | Always return the state in `default`. |
| Dispatching inside a reducer | Redux throws an error, because it would be a loop. | Dispatch from middleware or an event handler. |
| Middleware that forgets to call `next` | Actions disappear and nothing happens. | Call `next(action)` unless you mean to stop it. |
| Keeping an Immer draft after `produce` | "Proxy has been revoked" error. | Use plain values after `produce` ends. |

## For a Java developer {#java}

| Redux idea | Familiar idea in Java |
| --- | --- |
| The store | A singleton service that owns the application state. |
| `dispatch` and `subscribe` | The observer pattern: `publish` and `addListener`. |
| A reducer | A pure function like `BinaryOperator<State>` that never changes its input. |
| Middleware | A servlet filter or a Spring interceptor around a handler. |
| `compose` | Function composition with `Function.andThen`. |
| Immutable state and structural sharing | Records and persistent collections, such as Vavr. |
| Time travel | Event sourcing: rebuild the state by replaying events. |

## Cheat sheet {#cheatsheet}

- Store: `state`, `listeners`, and `getState`, `dispatch`, `subscribe`.
- `dispatch` = run the reducer, save the state, call the listeners.
- Reducer: pure, returns a new object for a change, and the same object otherwise.
- `combineReducers`: each slice sees only its part; same object if no slice changed.
- Middleware: `store => next => action => ...`.
- `applyMiddleware`: `compose` the layers around the real `dispatch`.
- Thunk: if the action is a function, call it with `dispatch` and `getState`.
- `useSelector`: `useSyncExternalStore` plus an `Object.is` check on the selected value.
- Memoised selector: remember the last inputs and the last result.
- Immer: Proxy draft, copy on write, structural sharing.

## Interview questions {#questions}

### [basic] What are the three methods of a Redux store? {#store-q}

**One sentence to remember:** `getState` reads, `dispatch` changes, and `subscribe` listens.

`getState` returns the current state. `dispatch(action)` runs the reducer to get the next state and then calls the listeners. `subscribe(listener)` adds a function to call after each change, and returns a function to remove it.

### [basic] Why must a reducer be pure? {#pure-q}

**One sentence to remember:** The same input must always give the same output.

Redux compares references to find changes, so a reducer must return a new object instead of mutating. DevTools and time travel replay actions through the reducer, so it must not use time, random numbers or the network.

### [basic] What does the `default` case of a reducer do? {#default-q}

**One sentence to remember:** It returns the same state for actions the reducer does not know.

Every reducer sees every action. Returning the same object means nothing changed, so selectors keep their results and components do not render again.

### [basic] What is an action? {#action-q}

**One sentence to remember:** An action is a plain object that says what happened.

It has a `type` string, such as `deposited`, and usually a payload. It describes the event and does not contain logic.

### [basic] What does `combineReducers` do? {#combine-q}

**One sentence to remember:** It builds one root reducer from many slice reducers.

Each slice reducer receives only its own part of the state. The result is put together into the new root state. If no slice changed, it returns the old root object.

### [basic] What problem does middleware solve? {#middleware-q}

**One sentence to remember:** It gives you a place between dispatch and the reducer.

Reducers must stay pure. Middleware is where you put logging, async calls, analytics, or checks, without breaking that rule.

### [intermediate] Explain the `store => next => action` shape. {#shape-q}

**One sentence to remember:** Each layer receives its input one piece at a time.

`store` is given once at setup, `next` is given when the chain is built, and `action` is given on every dispatch. The nesting is called currying. It lets `applyMiddleware` pass the store API and the next layer separately.

### [intermediate] How does `applyMiddleware` build the chain? {#apply-q}

**One sentence to remember:** It calls each middleware with the store API and composes the results.

`compose` makes the first middleware wrap the second, the second wrap the third, and the last wrap the real `dispatch`. The new `dispatch` replaces the store's own.

### [intermediate] How does thunk work? {#thunk-q}

**One sentence to remember:** It runs a function that you dispatch.

The middleware checks `typeof action === 'function'`. If it is, it calls the function with `dispatch` and `getState` and does not pass it on. Otherwise it calls `next(action)`.

### [intermediate] How does a component know the store changed? {#subscribe-q}

**One sentence to remember:** It subscribes, and compares what it selected.

`useSelector` uses `useSyncExternalStore`. On each store notification, React runs your selector and compares the result with the last one. If it is different, the component renders.

### [intermediate] Why does a selector that uses `.filter()` cause extra renders? {#filter-q}

**One sentence to remember:** `filter` returns a new array every time.

`Object.is` sees a new reference, so React thinks the value changed. Memoise the selector, so it returns the same array while its inputs are the same.

### [intermediate] What is structural sharing? {#sharing-q}

**One sentence to remember:** A new state copies only the changed path.

Unchanged branches keep their old references. It keeps updates cheap and keeps reference checks accurate.

### [deep] How does Immer let you write "mutating" code? {#immer-q}

**One sentence to remember:** You edit a Proxy draft, and Immer builds the copy.

The draft records every write. At the end, Immer copies only the objects you changed and their parents, and shares the rest. If you changed nothing, you get the same state object back.

### [deep] Why does `combineReducers` return the old state when nothing changed? {#same-q}

**One sentence to remember:** So that unrelated selectors see no change.

A new root object would not break the slices. But code that compares the root state, such as a top-level selector, would think everything changed. Returning the old one keeps every reference stable.

### [deep] Why does React-Redux use `useSyncExternalStore`? {#uses-q}

**One sentence to remember:** To read an outside store safely in concurrent rendering.

React may pause and resume a render. If the store changes in the middle, two components could show different values, which is called **tearing**. The hook reads the store in a way that React can check, so the screen stays consistent.

### [deep] How do time travel and DevTools work, and what breaks them? {#devtools-q}

**One sentence to remember:** They replay the recorded actions through the reducer.

A reducer that is not pure gives a different state on replay. Side effects in reducers, mutation, and non-serialisable values in actions all break it.

### [coding] Implement `createStore`. {#coding-store}

```js
function createStore(reducer, preloaded) {
  let state = preloaded;
  let listeners = [];
  const getState = () => state;
  const dispatch = (action) => {
    state = reducer(state, action);
    listeners.slice().forEach((fn) => fn());
    return action;
  };
  const subscribe = (fn) => {
    listeners.push(fn);
    return () => {
      listeners = listeners.filter((l) => l !== fn);
    };
  };
  dispatch({ type: '@@INIT' });
  return { getState, dispatch, subscribe };
}
```

Explain these points:

- The state and the listeners are private variables, kept by a closure.
- `dispatch` runs the reducer first, then notifies the listeners.
- The loop copies the listener array with `slice`, so a listener that unsubscribes does not break the loop.
- `subscribe` returns a function that removes the listener.
- The first `@@INIT` action fills in the default state.

### [coding] Write `applyMiddleware` and a thunk middleware. {#coding-middleware}

```js
const compose = (...fns) =>
  fns.length ? fns.reduce((a, b) => (...args) => a(b(...args))) : (x) => x;

const applyMiddleware = (...mws) => (createStore) => (reducer, init) => {
  const store = createStore(reducer, init);
  let dispatch;
  const api = { getState: store.getState, dispatch: (a) => dispatch(a) };
  dispatch = compose(...mws.map((mw) => mw(api)))(store.dispatch);
  return { ...store, dispatch };
};

const thunk = ({ dispatch, getState }) => (next) => (action) =>
  typeof action === 'function' ? action(dispatch, getState) : next(action);
```

Explain these points:

- Each middleware is called once with the store API.
- `compose` nests the layers, and the last one wraps the real `dispatch`.
- `api.dispatch` calls the final `dispatch`, so a middleware that dispatches goes through the whole chain again.
- Thunk handles functions and passes everything else to `next`.

### [coding] Write `combineReducers` that keeps references stable. {#coding-combine}

```js
function combineReducers(reducers) {
  const keys = Object.keys(reducers);
  return (state = {}, action) => {
    let changed = false;
    const next = {};
    for (const k of keys) {
      next[k] = reducers[k](state[k], action);
      if (next[k] !== state[k]) changed = true;
    }
    return changed ? next : state;
  };
}
```

Explain these points:

- Each slice reducer gets only its slice.
- A slice that returns the same reference is not counted as changed.
- If nothing changed, the old root state is returned.
- A production version also checks that each reducer returns a value, and warns about unknown keys.

### [coding] Write a memoised selector, and say when it fails. {#coding-selector}

```js
function createSelector(inputs, compute) {
  let lastArgs, lastResult;
  return (state) => {
    const args = inputs.map((fn) => fn(state));
    if (!lastArgs || args.some((a, i) => a !== lastArgs[i])) {
      lastResult = compute(...args);
      lastArgs = args;
    }
    return lastResult;
  };
}
```

Explain these points:

- It runs the input selectors, and compares each result by reference.
- If all are the same, it returns the saved result and skips `compute`.
- It only remembers one call. Two components with different arguments share one cache and keep overwriting it, so create one selector per component.
- The input selectors must return existing values. If an input builds a new array, the cache never hits.
