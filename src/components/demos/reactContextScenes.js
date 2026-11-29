// Frame data for the "React Context API" walk-through, drawn by BoardStage.

import { BoardStage } from './BoardStage.jsx';

const box = (id, x, y, w, title, lines, tone = 'none', o = {}) => ({ id, x, y, w, title, lines, mono: true, tone, ...o });
const C1 = 14, C2 = 230, C3 = 446, W = 180;

/* ---------- prop drilling and context ---------- */
const drillFrames = [
  {
    h: 250,
    line: '<Layout theme={theme} />',
    result: { text: 'every level must pass it on', tone: 'warn' },
    cards: [
      box('a', C1, 70, W, 'App', ['owns theme'], 'new'),
      box('l', C2, 70, W, 'Layout', ['does not use theme', 'only passes it down'], 'warn'),
      box('b', C3, 70, W, 'Button', ['finally uses theme'], 'ok'),
      box('x', C1, 180, 612, 'this is called prop drilling', ['each middle component takes a prop only to hand it on'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'l', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'l', to: 'b', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'Without context, a value travels through props. Layout does not need the theme, but it must accept it and pass it on, so the code gets noisy as the tree grows.',
  },
  {
    h: 250,
    line: '<ThemeContext value={theme}>',
    result: { text: 'the Provider offers it to the whole subtree', tone: 'ok' },
    cards: [
      box('a', C1, 70, W, 'App', ['<ThemeContext value>', 'provides the theme'], 'new'),
      box('l', C2, 70, W, 'Layout', ['no theme prop', 'not involved'], 'none'),
      box('b', C3, 70, W, 'Button', ['useContext(ThemeContext)'], 'ok'),
      box('x', C1, 180, 612, 'a component can read the value from any depth', ['the middle components stay clean'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'b', fs: 't', ts: 't', tone: 'ok' }],
    note: 'The Provider puts a value into the tree. Any component below it can read the value with useContext, even many levels down, without the components in between knowing.',
  },
  {
    h: 250,
    line: 'a nearer Provider wins',
    result: { text: 'useContext reads the closest Provider', tone: 'ok' },
    cards: [
      box('r', C1, 70, W, 'Root Provider', ['theme = "light"'], 'new'),
      box('p', C2, 70, W, 'Footer Provider', ['theme = "dark"'], 'warn'),
      box('f', C3, 70, W, 'Footer button', ['reads "dark"'], 'ok'),
      box('x', C1, 180, 612, 'with no Provider above, useContext returns the default value', ['the default is what you pass to createContext(default)'], 'none'),
    ],
    arrows: [{ from: 'r', to: 'p', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'p', to: 'f', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Providers can be nested. A component reads the closest one above it, so a subtree can override the value. Without any Provider, you get the default value.',
  },
];

/* ---------- the re-render rule ---------- */
const rerenderFrames = [
  {
    h: 250,
    line: 'value={{ user, theme }}',
    result: { text: 'a new object on every render', tone: 'warn' },
    cards: [
      box('p', C1, 70, W, 'Provider', ['value = { user, theme }', 'created inline'], 'warn'),
      box('a', C2, 70, W, 'UserBadge', ['reads user'], 'none'),
      box('b', C3, 70, W, 'ThemeIcon', ['reads theme'], 'none'),
      box('x', C1, 180, 612, 'React compares the value with Object.is', ['{ } is not { }, so a new object counts as a change'], 'none'),
    ],
    arrows: [{ from: 'p', to: 'a', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'a', to: 'b', fs: 'r', ts: 'l', tone: 'none' }],
    note: 'Everything that reads a context re-renders when the Provider value changes. React checks the change by reference, so an object written inline is new on every render.',
  },
  {
    h: 250,
    line: 'the parent re-renders',
    result: { text: 'both consumers render, memo cannot stop it', tone: 'bad' },
    cards: [
      box('p', C1, 70, W, 'Provider', ['new value object', 'same contents'], 'bad'),
      box('a', C2, 70, W, 'UserBadge', ['renders again', 'user did not change'], 'bad'),
      box('b', C3, 70, W, 'ThemeIcon', ['renders again', 'theme did not change'], 'bad'),
      box('x', C1, 180, 612, 'wrapping the consumers in memo does not help', ['memo checks props, and a context change skips that check'], 'none'),
    ],
    arrows: [{ from: 'p', to: 'a', fs: 'r', ts: 'l', tone: 'bad' }, { from: 'a', to: 'b', fs: 'r', ts: 'l', tone: 'bad' }],
    note: 'The parent re-rendered for an unrelated reason. The new value object made every consumer render, even though the contents did not change. React.memo does not stop a render that comes from context.',
  },
  {
    h: 250,
    line: 'useMemo, or split the context',
    result: { text: 'only the changed context re-renders its readers', tone: 'ok' },
    cards: [
      box('p', C1, 70, W, 'Two Providers', ['UserContext', 'ThemeContext'], 'new'),
      box('a', C2, 70, W, 'UserBadge', ['skips, user is the', 'same reference'], 'ok'),
      box('b', C3, 70, W, 'ThemeIcon', ['renders, theme changed'], 'warn'),
      box('x', C1, 180, 612, 'a stable value reference means no change', ['useMemo keeps the object, and smaller contexts limit who is affected'], 'none'),
    ],
    arrows: [{ from: 'p', to: 'a', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'a', to: 'b', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Two fixes work together. Keep the value reference stable with useMemo, and split unrelated data into separate contexts, so a change in one does not wake readers of the other.',
  },
];

/* ---------- state and dispatch ---------- */
const splitFrames = [
  {
    h: 250,
    line: 'const [state, dispatch] = useReducer(...)',
    result: { text: 'the state changes often, dispatch never does', tone: 'ok' },
    cards: [
      box('r', C1, 70, W, 'CartProvider', ['holds the reducer', 'state + dispatch'], 'new'),
      box('s', C2, 70, W, 'CartStateContext', ['items, total', 'changes often'], 'warn'),
      box('d', C3, 70, W, 'CartDispatchContext', ['dispatch', 'same function always'], 'ok'),
      box('x', C1, 180, 612, 'React keeps dispatch stable between renders', ['so the dispatch context value never changes'], 'none'),
    ],
    arrows: [{ from: 'r', to: 's', fs: 'r', ts: 'l', tone: 'warn' }, { from: 's', to: 'd', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'A common design puts the state in one context and dispatch in another. The state changes often. The dispatch function is stable, so its context never changes.',
  },
  {
    h: 250,
    line: 'dispatch({ type: "added" })',
    result: { text: 'only the state readers render', tone: 'ok' },
    cards: [
      box('c', C1, 70, W, 'CartTotal', ['reads state', 'renders again'], 'new'),
      box('b', C2, 70, W, 'AddButton', ['reads only dispatch', 'does not render'], 'ok'),
      box('e', C3, 70, W, 'CartHeader', ['reads neither', 'does not render'], 'none'),
      box('x', C1, 180, 612, 'a button that only sends actions never re-renders for state changes', ['this removes most of the extra renders from one big context'], 'none'),
    ],
    arrows: [{ from: 'b', to: 'c', fs: 't', ts: 't', tone: 'ok' }],
    note: 'After a dispatch, the state context changes. Components that read it render. The button reads only dispatch, so it stays as it is.',
  },
  {
    h: 250,
    line: 'a custom hook per context',
    result: { text: 'one place to check the Provider exists', tone: 'ok' },
    cards: [
      box('h', C1, 70, W, 'useCart()', ['reads the context', 'throws if no Provider'], 'new'),
      box('c', C2, 70, W, 'component', ['calls useCart()', 'never useContext'], 'ok'),
      box('t', C3, 70, W, 'type is not null', ['TypeScript knows the', 'value exists'], 'ok'),
      box('x', C1, 180, 612, 'createContext(null) plus a hook with a check gives a clear error and clean types', ['a missing Provider fails loudly, and not with a silent default'], 'none'),
    ],
    arrows: [{ from: 'h', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'c', to: 't', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Wrap each context in a small custom hook. It reads the context, and throws a clear error when the Provider is missing. Components never call useContext directly.',
  },
];

/* ---------- where the Provider sits ---------- */
const placeFrames = [
  {
    h: 250,
    line: 'state inside App, children inline',
    result: { text: 'every state change re-renders the whole tree', tone: 'warn' },
    cards: [
      box('a', C1, 70, W, 'App', ['holds the state', 'renders <Page />'], 'warn'),
      box('p', C2, 70, W, 'Page', ['re-created each render'], 'warn'),
      box('c', C3, 70, W, 'Consumer', ['renders'], 'ok'),
      box('x', C1, 180, 612, 'when App state changes, App renders and creates new child elements', ['every child renders again unless it is wrapped in memo'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'p', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'p', to: 'c', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'If the state lives in a big parent that also creates its children, each state change re-renders all of them. Context does not change that.',
  },
  {
    h: 250,
    line: 'function ThemeProvider({ children })',
    result: { text: 'children keep the same reference', tone: 'ok' },
    cards: [
      box('p', C1, 70, W, 'ThemeProvider', ['owns the state', 'renders {children}'], 'new'),
      box('k', C2, 70, W, 'children', ['elements made by', 'the parent: same ref'], 'ok'),
      box('c', C3, 70, W, 'Consumer', ['renders, value changed'], 'warn'),
      box('x', C1, 180, 612, 'React skips elements that are the identical object as last time', ['only the components that read the context render again'], 'none'),
    ],
    arrows: [{ from: 'p', to: 'k', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'k', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Put the state in a Provider component that takes children. The children come from outside, so they are the same objects after the state changes. React skips them, and only the consumers render.',
  },
  {
    h: 250,
    line: 'when context is not the right tool',
    result: { text: 'frequent updates need a store', tone: 'warn' },
    cards: [
      box('a', C1, 70, W, 'Context fits', ['theme, locale, user', 'rarely changes'], 'ok'),
      box('b', C2, 70, W, 'Store fits', ['cart, filters, live data', 'many readers, fast changes'], 'warn'),
      box('c', C3, 70, W, 'Query library fits', ['server data with', 'cache and refetch'], 'new'),
      box('x', C1, 180, 612, 'context has no selectors: a reader gets the whole value', ['Redux, Zustand and useSyncExternalStore let a component pick one slice'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'b', fs: 'r', ts: 'l', tone: 'none' }, { from: 'b', to: 'c', fs: 'r', ts: 'l', tone: 'none' }],
    note: 'Context is a delivery tool, not a state manager. It suits values that rarely change. For fast, shared state use a store with selectors, and for server data use a query library.',
  },
];

export const REACT_CONTEXT_SCENES = [
  { id: 'drill', label: 'Drilling and context', title: 'Skip the middle components', stage: BoardStage, frames: drillFrames },
  { id: 'rerender', label: 'The re-render rule', title: 'A new value makes every reader render', stage: BoardStage, frames: rerenderFrames },
  { id: 'split', label: 'State and dispatch', title: 'Split what changes from what does not', stage: BoardStage, frames: splitFrames },
  { id: 'place', label: 'Provider placement', title: 'Where the Provider and its state live', stage: BoardStage, frames: placeFrames },
];
