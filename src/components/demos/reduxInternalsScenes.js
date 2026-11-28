// Frame data for the "Redux internals" walk-through, drawn by BoardStage.

import { BoardStage } from './BoardStage.jsx';

const box = (id, x, y, w, title, lines, tone = 'none', o = {}) => ({ id, x, y, w, title, lines, mono: true, tone, ...o });
const C1 = 14, C2 = 230, C3 = 446, W = 180;
const W2 = 290, R2 = 336;

/* ---------- the store ---------- */
const storeFrames = [
  {
    h: 250,
    line: 'createStore(reducer)',
    result: { text: 'a closure over state and listeners', tone: 'ok' },
    cards: [
      box('s', C1, 70, W, 'state', ['one variable', 'hidden in a closure'], 'new'),
      box('l', C2, 70, W, 'listeners', ['an array of', 'functions'], 'ok'),
      box('a', C3, 70, W, 'the API', ['getState, dispatch,', 'subscribe'], 'ok'),
      box('x', C1, 180, 612, 'the store is only about 25 lines: nobody can change the state except through dispatch', ['getState returns the same object until a reducer returns a new one'], 'none'),
    ],
    arrows: [{ from: 's', to: 'l', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'l', to: 'a', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'createStore keeps the state and the list of listeners in variables. It returns three functions that can reach them.',
  },
  {
    h: 250,
    line: 'dispatch({ type: "added" })',
    result: { text: 'reducer first, then the listeners', tone: 'ok' },
    cards: [
      box('d', C1, 70, W, 'dispatch(action)', ['checks it is a', 'plain object'], 'none'),
      box('r', C2, 70, W, 'state = reducer(', ['state, action)', 'a new object'], 'new'),
      box('n', C3, 70, W, 'call every listener', ['they read the', 'new state'], 'ok'),
      box('x', C1, 180, 612, 'the reducer runs inside dispatch, one action at a time', ['calling dispatch inside a reducer throws, because that would be a loop'], 'none'),
    ],
    arrows: [{ from: 'd', to: 'r', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'r', to: 'n', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'dispatch runs the reducer to get the next state, saves it, and then tells every subscriber.',
  },
  {
    h: 250,
    line: 'subscribe(listener)',
    result: { text: 'returns a function to unsubscribe', tone: 'ok' },
    cards: [
      box('s', C1, 70, W, 'subscribe(fn)', ['adds fn to the', 'list'], 'new'),
      box('u', C2, 70, W, 'unsubscribe', ['the returned function', 'removes fn'], 'warn'),
      box('c', C3, 70, W, 'a component', ['subscribes on mount,', 'unsubscribes on unmount'], 'ok'),
      box('x', C1, 180, 612, 'a listener gets no state: it calls getState itself', ['that is why React-Redux compares what it reads before and after'], 'none'),
    ],
    arrows: [{ from: 's', to: 'u', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'u', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'A listener is told that something changed, not what. It calls getState to read the new value.',
  },
];

/* ---------- middleware ---------- */
const middlewareFrames = [
  {
    h: 250,
    line: 'store => next => action => ...',
    result: { text: 'three small functions, one inside another', tone: 'ok' },
    cards: [
      box('s', C1, 70, W, 'store => ...', ['gets getState and', 'dispatch once'], 'new'),
      box('n', C2, 70, W, 'next => ...', ['the next middleware,', 'or the real dispatch'], 'ok'),
      box('a', C3, 70, W, 'action => ...', ['runs for every', 'dispatched action'], 'ok'),
      box('x', C1, 180, 612, 'the shape is a function that returns a function that returns a function', ['this is called currying: it lets each layer receive one thing at a time'], 'none'),
    ],
    arrows: [{ from: 's', to: 'n', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'n', to: 'a', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'A middleware is three nested functions. The innermost one sees every action.',
  },
  {
    h: 270,
    line: 'applyMiddleware(logger, thunk)',
    result: { text: 'actions pass through like layers', tone: 'ok' },
    cards: [
      box('d', 14, 100, 115, 'dispatch', ['your call'], 'none'),
      box('l', 158, 100, 115, 'logger', ['logs, then', 'next(action)'], 'new'),
      box('t', 302, 100, 115, 'thunk', ['function? run it.', 'else next(action)'], 'new'),
      box('r', 446, 100, 115, 'reducer', ['the real', 'dispatch'], 'ok'),
    ],
    arrows: [{ from: 'd', to: 'l', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'l', to: 't', fs: 'r', ts: 'l', tone: 'ok' }, { from: 't', to: 'r', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'applyMiddleware chains the layers. Each calls next(action) to pass the action on, or stops it.',
  },
  {
    h: 250,
    line: 'dispatch(fetchAccounts)',
    result: { text: 'thunk runs the function, not the reducer', tone: 'warn' },
    cards: [
      box('f', C1, 70, W, 'a function', ['not a plain', 'action object'], 'warn'),
      box('t', C2, 70, W, 'thunk middleware', ['typeof action is', '"function": call it'], 'new'),
      box('x', C3, 70, W, 'dispatch later', ['the function gets', 'dispatch and getState'], 'ok'),
      box('n', C1, 180, 612, 'the whole thunk middleware is about five lines', ['it never calls next for a function, so the reducer never sees it'], 'none'),
    ],
    arrows: [{ from: 'f', to: 't', fs: 'r', ts: 'l', tone: 'warn' }, { from: 't', to: 'x', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Without middleware, dispatch accepts only plain objects. Thunk adds functions, so async work has a place to live.',
  },
];

/* ---------- combineReducers ---------- */
const combineFrames = [
  {
    h: 250,
    line: 'combineReducers({ cart, user })',
    result: { text: 'one root reducer over many slices', tone: 'ok' },
    cards: [
      box('a', C1, 70, W, 'root reducer', ['gets the whole', 'state and the action'], 'new'),
      box('c', C2, 70, W, 'cart(state.cart)', ['sees only', 'its slice'], 'ok'),
      box('u', C3, 70, W, 'user(state.user)', ['sees only', 'its slice'], 'ok'),
      box('x', C1, 180, 612, 'every slice reducer runs for every action', ['a slice ignores actions it does not know and returns its state unchanged'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'c', to: 'u', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'combineReducers calls each slice reducer with its own part of the state, and puts the results back together.',
  },
  {
    h: 250,
    line: 'an action only the cart knows',
    result: { text: 'cart changes, user keeps its reference', tone: 'ok' },
    cards: [
      box('c', C1, 70, W, 'cart', ['a new object'], 'new'),
      box('r', C2, 70, W, 'root state', ['a new object, with', 'one new slice'], 'warn'),
      box('u', C3, 70, W, 'user', ['the same object', 'as before'], 'ok'),
      box('x', C1, 180, 612, 'the unchanged slice is the very same reference', ['so a selector on state.user sees no change and the component skips its render'], 'none'),
    ],
    arrows: [{ from: 'c', to: 'r', fs: 'r', ts: 'l', tone: 'new' }, { from: 'u', to: 'r', fs: 'l', ts: 'r', tone: 'ok' }],
    note: 'Reference equality is the trick. Only the part that really changed gets a new object.',
  },
  {
    h: 250,
    line: 'nothing changed in any slice',
    result: { text: 'the old root object is returned', tone: 'ok' },
    cards: [
      box('c', C1, 70, W, 'cart', ['same reference'], 'ok'),
      box('u', C2, 70, W, 'user', ['same reference'], 'ok'),
      box('r', C3, 70, W, 'root state', ['the same old', 'object'], 'ok'),
      box('x', C1, 180, 612, 'combineReducers checks if any slice changed, and returns the previous state if none did', ['this keeps every selector result stable for unknown actions'], 'none'),
    ],
    arrows: [{ from: 'c', to: 'u', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'u', to: 'r', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'For an action nobody handles, the root state stays the very same object, so nothing re-renders.',
  },
];

/* ---------- React-Redux ---------- */
const reactFrames = [
  {
    h: 250,
    line: '<Provider store={store}>',
    result: { text: 'the store travels through context', tone: 'ok' },
    cards: [
      box('p', C1, 70, W, 'Provider', ['puts the store in', 'React context'], 'new'),
      box('c', C2, 70, W, 'useSelector', ['reads the store from', 'context'], 'ok'),
      box('s', C3, 70, W, 'the store', ['the same object', 'for the whole app'], 'ok'),
      box('x', C1, 180, 612, 'the context value is the store itself, which never changes', ['so a state change does not re-render everything under the Provider'], 'none'),
    ],
    arrows: [{ from: 'p', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'c', to: 's', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'The Provider passes the store object through context. The store object stays the same, so the context never triggers renders.',
  },
  {
    h: 250,
    line: 'useSyncExternalStore(subscribe, getSnapshot)',
    result: { text: 'React asks the store, not the other way round', tone: 'ok' },
    cards: [
      box('a', C1, 70, W, 'subscribe', ['store.subscribe', 'on mount'], 'new'),
      box('b', C2, 70, W, 'getSnapshot', ['runs the selector on', 'store.getState()'], 'ok'),
      box('r', C3, 70, W, 'compare', ['Object.is with the', 'last result'], 'warn'),
      box('x', C1, 180, 612, 'the same result means no render, a different one schedules a render', ['this works safely with concurrent rendering, without tearing'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'b', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'b', to: 'r', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'React-Redux hands the work to useSyncExternalStore. When the store notifies, React runs the selector and compares the result.',
  },
  {
    h: 250,
    line: 'useSelector(s => s.items.filter(...))',
    result: { text: 'a new array every time, so it always renders', tone: 'bad' },
    cards: [
      box('f', C1, 70, W, 'filter()', ['returns a', 'new array'], 'bad'),
      box('c', C2, 70, W, 'Object.is(old, new)', ['false, every time'], 'bad'),
      box('r', C3, 70, W, 'render', ['after every', 'dispatch'], 'bad'),
      box('x', C1, 180, 612, 'fix it with createSelector, which returns the cached array while its inputs are the same', ['or select a primitive, or an object that already exists in the state'], 'none'),
    ],
    arrows: [{ from: 'f', to: 'c', fs: 'r', ts: 'l', tone: 'bad' }, { from: 'c', to: 'r', fs: 'r', ts: 'l', tone: 'bad' }],
    note: 'A selector that builds a new value looks like a change every time, so the component renders after every action.',
  },
];

/* ---------- Immer ---------- */
const immerFrames = [
  {
    h: 250,
    line: 'produce(state, draft => { ... })',
    result: { text: 'you edit a draft, not the real state', tone: 'ok' },
    cards: [
      box('r', C1, 70, W, 'your code', ['draft.items.push(x)', 'looks like mutation'], 'warn'),
      box('d', C2, 70, W, 'draft (a Proxy)', ['looks like the state,', 'records your edits'], 'new'),
      box('s', C3, 70, W, 'current state', ['frozen, never', 'changed'], 'ok'),
      box('x', C1, 180, 612, 'a Proxy is an object that can notice every read and write on it', ['Immer uses it to see what you changed'], 'none'),
    ],
    arrows: [{ from: 'r', to: 'd', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'd', to: 's', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Immer gives your function a draft. Your edits go to the draft, and the real state is not touched.',
  },
  {
    h: 250,
    line: 'copy on write',
    result: { text: 'only the changed path is copied', tone: 'ok' },
    cards: [
      box('c', C1, 70, W, 'changed path', ['state, items:', 'copied once'], 'new'),
      box('n', C2, 70, W, 'new state', ['a new tree that', 'reuses old branches'], 'ok'),
      box('u', C3, 70, W, 'untouched parts', ['user, settings:', 'shared, not copied'], 'ok'),
      box('x', C1, 180, 612, 'this is called structural sharing', ['it keeps updates cheap and keeps reference equality working'], 'none'),
    ],
    arrows: [{ from: 'c', to: 'n', fs: 'r', ts: 'l', tone: 'new' }, { from: 'u', to: 'n', fs: 'l', ts: 'r', tone: 'ok' }],
    note: 'When you write to the draft, Immer copies that object and its parents. Everything else is shared with the old state.',
  },
  {
    h: 250,
    line: 'a draft escapes the reducer',
    result: { text: 'do not keep a draft after produce ends', tone: 'bad' },
    cards: [
      box('d', C1, 70, W, 'draft saved outside', ['in a variable or', 'a timeout'], 'bad'),
      box('p', C2, 70, W, 'produce finished', ['the draft is now', 'revoked'], 'warn'),
      box('e', C3, 70, W, 'error later', ['"proxy has been', 'revoked"'], 'bad'),
      box('x', C1, 180, 612, 'also: change the draft or return a new value, never both', ['Immer throws if you do both in one reducer'], 'none'),
    ],
    arrows: [{ from: 'd', to: 'p', fs: 'r', ts: 'l', tone: 'bad' }, { from: 'p', to: 'e', fs: 'r', ts: 'l', tone: 'bad' }],
    note: 'The draft only works while produce runs. Use plain values after that.',
  },
];

export const REDUX_INTERNALS_SCENES = [
  { id: 'store', label: 'The store', title: 'createStore in 25 lines', stage: BoardStage, frames: storeFrames },
  { id: 'middleware', label: 'Middleware', title: 'Layers around dispatch', stage: BoardStage, frames: middlewareFrames },
  { id: 'combine', label: 'combineReducers', title: 'Slices and reference equality', stage: BoardStage, frames: combineFrames },
  { id: 'react', label: 'React-Redux', title: 'How a component subscribes', stage: BoardStage, frames: reactFrames },
  { id: 'immer', label: 'Immer', title: 'Drafts and structural sharing', stage: BoardStage, frames: immerFrames },
];
