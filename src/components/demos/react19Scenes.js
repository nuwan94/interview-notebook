// Frame data for the "React 19 features" walk-through, drawn by BoardStage.

import { BoardStage } from './BoardStage.jsx';

const box = (id, x, y, w, title, lines, tone = 'none', o = {}) => ({ id, x, y, w, title, lines, mono: true, tone, ...o });
const C1 = 14, C2 = 230, C3 = 446, W = 180;

/* ---------- form Actions ---------- */
const actionFrames = [
  {
    h: 250,
    line: '<form action={formAction}>',
    result: { text: 'a function is the form action', tone: 'ok' },
    cards: [
      box('f', C1, 70, W, 'form', ['action = a function', 'no onSubmit, no preventDefault'], 'new'),
      box('a', C2, 70, W, 'async action', ['receives the FormData', 'can await the server'], 'ok'),
      box('s', C3, 70, W, 'useActionState', ['gives state, formAction,', 'and isPending'], 'ok'),
      box('x', C1, 180, 612, 'React runs the function inside a transition', ['so the page stays responsive while it waits'], 'none'),
    ],
    arrows: [{ from: 'f', to: 'a', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'a', to: 's', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'In React 19 a form can take a function as its action. React calls it with the FormData and runs it as a transition. You no longer write onSubmit and preventDefault.',
  },
  {
    h: 250,
    line: 'isPending = true',
    result: { text: 'pending is tracked for you', tone: 'warn' },
    cards: [
      box('f', C1, 70, W, 'form', ['submitted'], 'warn'),
      box('b', C2, 70, W, 'SubmitButton', ['useFormStatus()', 'pending = true'], 'warn', { badge: 'disabled' }),
      box('a', C3, 70, W, 'async action', ['waiting for the', 'server answer'], 'warn'),
      box('x', C1, 180, 612, 'useFormStatus reads the nearest parent form', ['it only works in a component rendered inside that form'], 'none'),
    ],
    arrows: [{ from: 'f', to: 'b', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'b', to: 'a', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'While the action runs, the form is pending. A button inside the form can read this with useFormStatus and disable itself, without any prop from the parent.',
  },
  {
    h: 250,
    line: 'the action returns { error: null }',
    result: { text: 'new state, and the fields reset', tone: 'ok' },
    cards: [
      box('a', C1, 70, W, 'async action', ['returns the new state'], 'ok'),
      box('s', C2, 70, W, 'state', ['{ error: null }', 'render with the result'], 'ok'),
      box('r', C3, 70, W, 'form fields', ['uncontrolled fields', 'reset after success'], 'new'),
      box('x', C1, 180, 612, 'if the action throws, the nearest error boundary handles it', ['return an error value for expected failures, such as a rejected transfer'], 'none'),
    ],
    arrows: [{ from: 'a', to: 's', fs: 'r', ts: 'l', tone: 'ok' }, { from: 's', to: 'r', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'When the action finishes, its return value becomes the new state. After a successful action React resets the uncontrolled fields of the form. Expected failures should be returned as a value, and unexpected ones are thrown.',
  },
];

/* ---------- optimistic updates ---------- */
const optimisticFrames = [
  {
    h: 250,
    line: 'addOptimistic(newMessage)',
    result: { text: 'the screen updates at once', tone: 'ok' },
    cards: [
      box('u', C1, 70, W, 'user clicks Send', ['form action starts'], 'new'),
      box('o', C2, 70, W, 'optimistic list', ['shows "Hello" as', 'sending...'], 'ok', { badge: 'instant' }),
      box('s', C3, 70, W, 'server', ['request in flight'], 'warn'),
      box('x', C1, 180, 612, 'useOptimistic returns a copy of the state for the time the action runs', ['you add the expected result to that copy'], 'none'),
    ],
    arrows: [{ from: 'u', to: 'o', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'o', to: 's', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'useOptimistic gives a temporary version of the state. You add the expected result to it, and the screen shows it at once, before the server has answered.',
  },
  {
    h: 250,
    line: 'the server confirms',
    result: { text: 'the real state replaces the guess', tone: 'ok' },
    cards: [
      box('s', C1, 70, W, 'server', ['saved the message'], 'ok'),
      box('r', C2, 70, W, 'real state', ['list now holds', 'the saved message'], 'ok'),
      box('o', C3, 70, W, 'optimistic copy', ['dropped, the real', 'list is shown'], 'none'),
      box('x', C1, 180, 612, 'when the action ends, the optimistic value is thrown away', ['whatever the real state is at that moment is what you see'], 'none'),
    ],
    arrows: [{ from: 's', to: 'r', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'r', to: 'o', fs: 'r', ts: 'l', tone: 'none' }],
    note: 'When the action finishes, React discards the optimistic value and shows the real state. If the server saved the message, the two look the same.',
  },
  {
    h: 250,
    line: 'the server rejects it',
    result: { text: 'the guess rolls back by itself', tone: 'warn' },
    cards: [
      box('s', C1, 70, W, 'server', ['error: not saved'], 'bad'),
      box('r', C2, 70, W, 'real state', ['unchanged,', 'no new message'], 'warn'),
      box('e', C3, 70, W, 'user sees', ['the message disappears', 'plus an error'], 'warn'),
      box('x', C1, 180, 612, 'no rollback code is needed', ['the optimistic copy only lives while the action runs'], 'none'),
    ],
    arrows: [{ from: 's', to: 'r', fs: 'r', ts: 'l', tone: 'bad' }, { from: 'r', to: 'e', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'If the action fails, the real state never changed. The optimistic copy ends with the action, so the screen goes back by itself. Show the error to the user.',
  },
];

/* ---------- use ---------- */
const useFrames = [
  {
    h: 250,
    line: 'const rates = use(ratesPromise)',
    result: { text: 'the component suspends until it resolves', tone: 'warn' },
    cards: [
      box('c', C1, 70, W, 'RatesTable', ['calls use(promise)', 'no data yet'], 'warn'),
      box('p', C2, 70, W, 'promise', ['created outside render', 'for example by a cache'], 'new'),
      box('b', C3, 70, W, 'Suspense', ['shows the fallback', '"Loading rates..."'], 'ok'),
      box('x', C1, 180, 612, 'use reads the promise during render, and React waits for it', ['no useEffect, no loading state variable'], 'none'),
    ],
    arrows: [{ from: 'c', to: 'p', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'p', to: 'b', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'use(promise) pauses the component until the promise resolves. The nearest Suspense boundary shows its fallback in the meantime. When it resolves, the component renders with the data.',
  },
  {
    h: 250,
    line: 'a new promise on every render',
    result: { text: 'do not create the promise inside the component', tone: 'bad' },
    cards: [
      box('c', C1, 70, W, 'RatesTable', ['use(fetch(url))', 'inside the component'], 'bad'),
      box('p', C2, 70, W, 'new promise', ['every render', 'starts a new request'], 'bad'),
      box('l', C3, 70, W, 'endless loop', ['suspend, resolve,', 'render, new promise'], 'bad'),
      box('x', C1, 180, 612, 'create the promise in a parent, a cache, a router loader or a Server Component', ['then pass it down, so the same promise is used on each render'], 'none'),
    ],
    arrows: [{ from: 'c', to: 'p', fs: 'r', ts: 'l', tone: 'bad' }, { from: 'p', to: 'l', fs: 'r', ts: 'l', tone: 'bad' }],
    note: 'The promise must be the same object between renders. A promise created inside a client component is new each time, so the component keeps suspending. Create it outside and pass it in.',
  },
  {
    h: 250,
    line: 'use(ThemeContext) after a return',
    result: { text: 'use may sit in a condition', tone: 'ok' },
    cards: [
      box('c', C1, 70, W, 'Price', ['if (!vip) return', 'then use(RatesContext)'], 'new'),
      box('x', C2, 70, W, 'useContext', ['must be at the top', 'never after a return'], 'warn'),
      box('u', C3, 70, W, 'use', ['allowed in if, loops', 'and after a return'], 'ok'),
      box('n', C1, 180, 612, 'use is not a normal hook, so the rules of hooks do not apply to it', ['it still must be called while the component renders, and not in a try/catch'], 'none'),
    ],
    arrows: [{ from: 'c', to: 'x', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'x', to: 'u', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'use also reads a context. Unlike useContext, you can call it inside conditions and loops, and after an early return. Do not call it inside try/catch.',
  },
];

/* ---------- smaller changes ---------- */
const smallFrames = [
  {
    h: 250,
    line: 'function Input({ ref, ...props })',
    result: { text: 'ref is an ordinary prop', tone: 'ok' },
    cards: [
      box('o', C1, 70, W, 'React 18', ['forwardRef(', '  (props, ref) => ...)'], 'warn'),
      box('n', C2, 70, W, 'React 19', ['function Input({ ref })', 'no wrapper'], 'ok'),
      box('c', C3, 70, W, 'ref callback', ['may return a', 'cleanup function'], 'new'),
      box('x', C1, 180, 612, 'forwardRef still works but is no longer needed', ['a callback ref can clean up, just like an effect'], 'none'),
    ],
    arrows: [{ from: 'o', to: 'n', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'n', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'A function component receives ref as a normal prop, so forwardRef is not needed. A ref callback can also return a cleanup function, which React calls when the element is removed.',
  },
  {
    h: 250,
    line: '<ThemeContext value={theme}>',
    result: { text: 'the context is the Provider', tone: 'ok' },
    cards: [
      box('o', C1, 70, W, 'React 18', ['<ThemeContext.Provider', '  value={theme}>'], 'warn'),
      box('n', C2, 70, W, 'React 19', ['<ThemeContext', '  value={theme}>'], 'ok'),
      box('d', C3, 70, W, 'later versions', ['Provider will be', 'deprecated'], 'none'),
      box('x', C1, 180, 612, 'a shorter way to write the same Provider', ['nothing changes in how consumers read the value'], 'none'),
    ],
    arrows: [{ from: 'o', to: 'n', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'n', to: 'd', fs: 'r', ts: 'l', tone: 'none' }],
    note: 'You can write the context itself as the Provider. The old .Provider form still works, and it is planned to be deprecated.',
  },
  {
    h: 250,
    line: '<title>Transfers</title> inside a component',
    result: { text: 'React moves it into <head>', tone: 'ok' },
    cards: [
      box('c', C1, 70, W, 'TransfersPage', ['renders <title>', 'and <meta> in its JSX'], 'new'),
      box('h', C2, 70, W, 'document <head>', ['title and meta', 'hoisted by React'], 'ok', { badge: 'hoisted' }),
      box('s', C3, 70, W, 'stylesheets', ['<link rel="stylesheet"', 'precedence="default">'], 'ok'),
      box('x', C1, 180, 612, 'no react-helmet needed for simple cases', ['React also orders stylesheets and waits for them before showing the content'], 'none'),
    ],
    arrows: [{ from: 'c', to: 'h', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'h', to: 's', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'React 19 supports title, meta and link tags in any component. It moves them into the document head. It also handles stylesheet order and loading with the precedence attribute.',
  },
];

export const REACT19_SCENES = [
  { id: 'actions', label: 'Form Actions', title: 'A function as the form action', stage: BoardStage, frames: actionFrames },
  { id: 'optimistic', label: 'Optimistic updates', title: 'Show the result first, confirm later', stage: BoardStage, frames: optimisticFrames },
  { id: 'use', label: 'The use API', title: 'Read a promise or a context while rendering', stage: BoardStage, frames: useFrames },
  { id: 'small', label: 'Smaller changes', title: 'ref, Provider and document metadata', stage: BoardStage, frames: smallFrames },
];
