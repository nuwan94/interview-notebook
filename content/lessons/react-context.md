---
title: React Context API — Provider, useContext, re-renders and when to use a store
nav: Context API
slug: react-context
summary: How React context works: prop drilling, createContext, Provider and useContext, the default value, nested providers, why a changed value re-renders every consumer, memoising the value, splitting state and dispatch, a typed custom hook, Provider placement and the children pattern, context with useReducer, use(Context) in React 19, testing, and when to choose Redux, Zustand or TanStack Query instead, with banking examples and interview questions.
tags: [React, Context, useContext, Provider, Re-renders, State management, TypeScript, Full stack]
order: 65.5
topic: Full stack / React
updated: 2026-11-29
subnav: true
---

Context comes up in almost every React interview, usually as a follow-up to state. Expect questions like these:

- What problem does context solve?
- How do `createContext`, `Provider` and `useContext` fit together?
- Why does every consumer render again when the value changes?
- How do you stop that?
- Is context a replacement for Redux?
- Where should the Provider go?

This lesson goes deeper than the short section in [React hooks](lesson:react-hooks#context). It builds on [React core](lesson:react-core#state) and links to [React performance](lesson:react-performance#renders) and [Redux Toolkit](lesson:react-redux#what). The examples are TypeScript and use banking data. Play the four scenes: drilling and context, the re-render rule, state and dispatch, and Provider placement.

```demo
name: react-context-walk
```

> **One sentence to remember:** *Context delivers a value to a whole subtree, and every reader renders again when that value changes.*

Context does not hold state. The state still lives in `useState` or `useReducer`, and context only carries it down the tree.

## The problem: prop drilling {#problem}

A value that many components need, such as the signed-in user or the theme, normally travels through props. If the component that needs it is five levels down, the four components in between must take the prop and pass it on, even though they do not use it.

This is called **prop drilling**. It is not a bug, and for one or two levels it is fine. It becomes a problem when it makes the middle components noisy, hard to reuse, and hard to change.

Context solves it. A component near the top **provides** a value. Any component below can **read** it, and the components in between do not know about it.

## The three pieces {#pieces}

Context has three parts:

- **`createContext(defaultValue)`** makes the context object.
- **`<Context value={...}>`** is the **Provider**. It offers a value to everything inside it. In React 19 you write the context itself as the Provider. In older versions you write `<Context.Provider value={...}>`.
- **`useContext(Context)`** reads the value in a component.

```tsx
type Theme = 'light' | 'dark';

const ThemeContext = createContext<Theme>('light');     // the default, used when there is no Provider

function App() {
  const [theme, setTheme] = useState<Theme>('dark');
  return (
    <ThemeContext value={theme}>
      <Page />
      <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>Switch</button>
    </ThemeContext>
  );
}

function Button() {
  const theme = useContext(ThemeContext);               // reads the closest Provider above
  return <button className={theme}>OK</button>;
}
```

Three rules to remember:

- **A component reads the closest Provider above it.** Providers can be nested, and an inner one overrides the outer one for its own subtree.
- **With no Provider above, you get the default value.** That is the argument you gave to `createContext`.
- **Reading is a subscription.** When the Provider value changes, every component that called `useContext` for that context renders again.

## The re-render rule {#rerender}

This is the most asked part. React compares the old and the new Provider value with `Object.is`. For objects that means **the same reference**.

```tsx
function Providers({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [theme, setTheme] = useState<Theme>('light');

  // bad: a new object on every render of Providers
  return <AppContext value={{ user, theme, setUser, setTheme }}>{children}</AppContext>;
}
```

Each time `Providers` renders, the object literal is new. React sees a changed value, and **every consumer renders again**. This happens even if the parts they read did not change. It also happens when `Providers` renders for an unrelated reason.

Two things are worth knowing:

- **`React.memo` does not help a consumer.** `memo` skips a render when the props are the same, but a context change is not a prop change. A consumer renders anyway.
- **A consumer cannot read only a part.** `useContext` returns the whole value. If a component reads `theme` from an object that also holds `user`, it still renders when `user` changes.

Try it in the lab: [A context value and the re-render rule](lab:react-context-rerender).

## Fixing extra renders {#fixes}

There are four tools. Use them in this order.

### 1. Keep the value stable with `useMemo` {#memo}

```tsx
const value = useMemo(() => ({ user, theme, setUser, setTheme }), [user, theme]);
return <AppContext value={value}>{children}</AppContext>;
```

The object is only rebuilt when `user` or `theme` changes. Setter functions from `useState` are stable, so they do not need to be in the list. Functions you write yourself need `useCallback`.

### 2. Split by how often things change {#split}

Put data that changes at different speeds in different contexts. Then a change in one does not wake the readers of the other.

```tsx
const UserContext = createContext<User | null>(null);
const ThemeContext = createContext<Theme>('light');
```

### 3. Split state from dispatch {#state-dispatch}

With `useReducer`, the `dispatch` function is stable and the state changes often. Put them in two contexts. Components that only send actions, such as buttons, then never render for a state change.

```tsx
const CartStateContext = createContext<CartState | null>(null);
const CartDispatchContext = createContext<Dispatch<CartAction> | null>(null);

function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, initialCart);
  return (
    <CartDispatchContext value={dispatch}>
      <CartStateContext value={state}>{children}</CartStateContext>
    </CartDispatchContext>
  );
}
```

### 4. Move the state down, or use the `children` pattern {#children}

A Provider component that takes `children` keeps its children's identity when its own state changes. The children are created by the parent, and they are the same objects after the state updates. React skips them, so only the consumers render.

```tsx
function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>('light');   // changing this renders ThemeProvider only
  const value = useMemo(() => ({ theme, setTheme }), [theme]);
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

// usage: <ThemeProvider><App /></ThemeProvider>   // App is created outside, so it keeps its identity
```

If the state is in `App` itself, and `App` creates `<Page />` inline, every state change re-renders the whole page. Moving the state into a Provider component avoids that.

Try it in the lab: [State and dispatch in two contexts](lab:react-context-split).

## A typed custom hook {#hook}

Calling `useContext` directly has two problems. TypeScript says the value may be `null`, and a missing Provider fails silently with the default. Wrap each context in a small hook:

```tsx
const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (value === null) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return value;                                          // TypeScript knows it is not null here
}
```

Components call `useAuth()` and never `useContext(AuthContext)`. A missing Provider now gives a clear error at once.

Export the hook and the Provider component. Do not export the raw context object unless you need to.

## Context with useReducer {#reducer}

Context and `useReducer` together give a small app-wide store without any library. The reducer holds the rules, `dispatch` sends actions, and context delivers both.

```tsx
type CartAction = { type: 'added'; id: string } | { type: 'removed'; id: string };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'added':   return { ...state, items: [...state.items, action.id] };
    case 'removed': return { ...state, items: state.items.filter((i) => i !== action.id) };
  }
}
```

This works well for one feature, such as a cart or a wizard. It is the same idea as [Redux](lesson:react-redux#what), but without selectors, middleware or DevTools.

## Reading context with `use` {#use}

React 19 adds `use(Context)`. It reads a context like `useContext`, but you may call it **inside conditions and loops**, and after an early return:

```tsx
function Price({ vip }: { vip: boolean }) {
  if (!vip) return <span>Standard</span>;
  const rates = use(RatesContext);     // allowed here, `useContext` would break the rules of hooks
  return <span>{rates.vip}</span>;
}
```

## Context or something else {#choose}

Context is a delivery tool. It is good for values that **change rarely** and are **read in many places**.

| Kind of data | A good home |
| --- | --- |
| The signed-in user, theme, language, feature flags | Context. |
| Form input, an open menu, local toggles | `useState` in the component that owns it. |
| Cart, filters or other shared state that changes often | A store such as Redux Toolkit or Zustand. |
| Server data, with caching and refetching | TanStack Query or RTK Query. |
| Data that is the same for the whole page load | A module constant or props. |

The main weakness of context is that it has **no selectors**. A reader always gets the whole value. A store lets each component choose one slice and renders it only when that slice changes. See [how Redux does it](lesson:redux-internals#react) and [selectors](lesson:react-redux#selectors).

## Testing {#testing}

Render the component inside the Provider, with a value you control:

```tsx
function renderWithAuth(ui: ReactElement, auth: AuthValue) {
  return render(<AuthContext value={auth}>{ui}</AuthContext>);
}

test('shows the account name', () => {
  renderWithAuth(<Header />, { user: { name: 'Alice' }, signOut: vi.fn() });
  expect(screen.getByText('Alice')).toBeInTheDocument();
});
```

Test the hook too: check that it throws a clear error outside the Provider.

## Common mistakes {#mistakes}

| Mistake | What happens | Fix |
| --- | --- | --- |
| An object or array written inline in `value`. | Every consumer renders each time the Provider renders. | Use `useMemo`, or pass a stable reference. |
| One big context for everything. | A change in any part renders all readers. | Split by how often the data changes. |
| Putting fast-changing state in context. | Many components render on every change, such as on each keystroke. | Keep it local, or use a store with selectors. |
| Calling `useContext` without a Provider. | You silently get the default value, which hides a bug. | Use `createContext(null)` and a hook that throws. |
| Expecting `memo` to block a context render. | The consumer still renders. | Split the context, or read a stable value. |
| Mutating the state inside the value. | The reference is the same, so nothing updates. | Create a new object, as with any state. |
| Using context as the only state manager. | The app needs selectors and tools that context lacks. | Choose Redux or Zustand when the state is large and busy. |

## For a Java developer {#java}

| React idea | Familiar idea in Java |
| --- | --- |
| A Provider with `useContext` | Dependency injection: a bean offered by the container and injected where needed. |
| The default value | A default bean, or `@ConditionalOnMissingBean`. |
| A nested Provider that overrides | A child application context that overrides a parent bean. |
| A custom hook that throws without a Provider | A `@Autowired` field that fails at startup when no bean exists. |
| A consumer that renders when the value changes | An observer that is notified when a bean's state changes. |
| `ThreadLocal` or a request-scoped bean | Context for one subtree. |

## Cheat sheet {#cheatsheet}

- `createContext(default)`, `<Context value={v}>`, `useContext(Context)`.
- A reader gets the **closest** Provider above it, or the default.
- Value change by `Object.is` means every reader renders again, and `memo` does not stop it.
- Stable value: `useMemo`. Several small contexts beat one big one.
- State and dispatch in two contexts. The dispatch never changes.
- A Provider component with `children` keeps the children's identity.
- Wrap each context in a custom hook that throws without a Provider.
- `use(Context)` can be called in conditions in React 19.
- Context is for rarely changing values. Use a store for busy state and a query library for server data.

## Interview questions {#questions}

### [basic] What problem does the Context API solve? {#problem-q}

**One sentence to remember:** It passes a value to a whole subtree without prop drilling.

Without context, a value must go through every component between the owner and the reader as a prop. Context lets a Provider offer the value, and any descendant read it directly with `useContext`.

### [basic] What are `createContext`, `Provider` and `useContext`? {#pieces-q}

**One sentence to remember:** Create it, provide it, read it.

`createContext(default)` makes the context. The Provider, written as `<Context value={...}>`, offers a value to its subtree. `useContext(Context)` reads the value of the closest Provider above, or the default if there is none.

### [basic] What is the default value of a context for? {#default-q}

**One sentence to remember:** It is what you get when there is no Provider above.

It is useful in tests and for simple cases. For app data it can hide a missing Provider, so many teams pass `null` and use a custom hook that throws.

### [basic] Does context replace state? {#state-q}

**One sentence to remember:** No, context only carries state, and does not store it.

The value still lives in `useState` or `useReducer`. Context makes it available to the subtree.

### [basic] Can you have more than one Provider for the same context? {#nested-q}

**One sentence to remember:** Yes, and the closest one wins.

An inner Provider overrides the outer one for its own subtree. This is useful for a dark section on a light page, or for a test.

### [basic] Where do you put a Provider? {#place-q}

**One sentence to remember:** As low as possible, and as high as needed.

Put it above all the components that read it, and no higher. App-wide data, such as the user, goes near the root. Data for one feature goes at the top of that feature.

### [intermediate] Why do all consumers render when the value changes? {#why-render-q}

**One sentence to remember:** They subscribed to the whole value.

React compares the old and new value by reference. If it changed, every component that called `useContext` for that context renders again. A consumer cannot subscribe to a part of the value.

### [intermediate] How do you reduce re-renders from context? {#reduce-q}

**One sentence to remember:** Make the value stable and the contexts small.

1. Memoise the value with `useMemo`, so it is not a new object on every render.
2. Split unrelated data into separate contexts.
3. Split state from dispatch.
4. Use a Provider component with `children`, so the children keep their identity.
5. For busy state, use a store with selectors.

### [intermediate] Does `React.memo` stop a consumer from rendering when context changes? {#memo-q}

**One sentence to remember:** No, memo only compares props.

A context change is not a prop change. The consumer renders anyway. Memo still helps for renders caused by the parent.

### [intermediate] Why split state and dispatch into two contexts? {#dispatch-q}

**One sentence to remember:** The dispatch is stable, so its readers never need to render.

React keeps `dispatch` the same between renders. A button that only sends actions reads the dispatch context and never renders for a state change.

### [intermediate] Why wrap `useContext` in a custom hook? {#hook-q}

**One sentence to remember:** It gives a clear error and correct types.

The hook checks that the value is not `null`, and throws if the Provider is missing. TypeScript then knows the value exists, and components do not repeat the check.

### [intermediate] How does a Provider component with `children` avoid extra renders? {#children-q}

**One sentence to remember:** The children are created outside, so they keep the same identity.

When the Provider's state changes, it renders, but `children` is the same element object as before. React skips those elements. Only components that read the context render again.

### [deep] Context or Redux: how do you choose? {#vs-redux-q}

**One sentence to remember:** Context delivers a value, and a store manages busy state.

Use context for rarely changing data such as the user, theme and locale. Use Redux or Zustand when the state changes often, many components read different parts, and you want selectors, middleware or DevTools. Use TanStack Query for server data.

### [deep] Why can context hurt performance for fast-changing data? {#slow-q}

**One sentence to remember:** Every reader renders, and no one can pick a slice.

With a value that changes on each keystroke, every consumer renders each time, even if it needs only a small part. A store with selectors renders only the components whose selected slice changed.

### [deep] How does `useContext` differ from `use(Context)`? {#use-q}

**One sentence to remember:** `use` may be called inside conditions.

Both read the closest Provider value and subscribe the component. `useContext` must follow the rules of hooks. `use` is allowed after an early return and in loops, and it also reads promises.

### [deep] What happens to the context value during a Suspense or concurrent render? {#concurrent-q}

**One sentence to remember:** React reads it for each render, so it stays consistent.

Context is part of React's own render, so the screen shows one value for one render. External stores need `useSyncExternalStore` to get the same safety, which is what React-Redux uses.

### [coding] Build a typed `AuthContext` with a hook that throws without a Provider. {#coding-auth}

```tsx
type AuthValue = { user: User | null; signIn: (u: User) => void; signOut: () => void };

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const value = useMemo<AuthValue>(
    () => ({ user, signIn: setUser, signOut: () => setUser(null) }),
    [user],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (value === null) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
```

Explain these points:

- The default is `null`, so a missing Provider is caught.
- `useMemo` keeps the value stable, so readers render only when `user` changes.
- `setUser` is stable, and the `signOut` function is rebuilt only with the value.
- Components call `useAuth()` and never touch the raw context.

### [coding] Split a cart into state and dispatch contexts with `useReducer`. {#coding-cart}

```tsx
const CartStateContext = createContext<CartState | null>(null);
const CartDispatchContext = createContext<Dispatch<CartAction> | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, { items: [] });
  return (
    <CartDispatchContext value={dispatch}>
      <CartStateContext value={state}>{children}</CartStateContext>
    </CartDispatchContext>
  );
}

export function useCartState() {
  const v = useContext(CartStateContext);
  if (!v) throw new Error('useCartState needs <CartProvider>');
  return v;
}

export function useCartDispatch() {
  const v = useContext(CartDispatchContext);
  if (!v) throw new Error('useCartDispatch needs <CartProvider>');
  return v;
}
```

Explain these points:

- `dispatch` never changes, so components that only call `useCartDispatch()` do not render for cart changes.
- The state context changes on every action, so only the readers of state render.
- The reducer is pure and returns new objects, so the reference check works.

### [coding] This Provider makes every consumer render on each parent render. Fix it. {#coding-fix}

```tsx
// before
function Providers({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>('light');
  const [user, setUser] = useState<User | null>(null);
  return <AppContext value={{ theme, setTheme, user, setUser }}>{children}</AppContext>;
}

// after: two contexts, each with a stable value
function Providers({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>('light');
  const [user, setUser] = useState<User | null>(null);
  const themeValue = useMemo(() => ({ theme, setTheme }), [theme]);
  const userValue = useMemo(() => ({ user, setUser }), [user]);
  return (
    <ThemeContext value={themeValue}>
      <UserContext value={userValue}>{children}</UserContext>
    </ThemeContext>
  );
}
```

Explain these points:

- The inline object was new on every render, so React saw a change each time.
- `useMemo` rebuilds each object only when its data changes.
- Two contexts mean a theme change does not render the readers of the user.
- The `children` prop is passed in from outside, so it keeps its identity when the Provider renders.
