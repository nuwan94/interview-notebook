---
title: React 19 features — Actions, useActionState, useOptimistic, use, ref as a prop and document metadata
nav: React 19
slug: react-19
summary: What changed in React 19 and how to use it: form Actions, useActionState, useFormStatus, useOptimistic, the use API for promises and context, ref as a prop with cleanup, Context as a Provider, title and meta tags in components, stylesheet support, resource preloading, better error reporting, Server Components and Server Actions, and the React Compiler, with banking examples and interview questions.
tags: [React, React 19, Actions, useActionState, useOptimistic, use, Forms, Full stack]
order: 64.5
topic: Full stack / React
updated: 2026-11-29
subnav: true
---

React 19 questions are now common in interviews, because the new features change how forms and data loading are written. Expect questions like these:

- What is an Action, and how does a form use it?
- What do `useActionState`, `useFormStatus` and `useOptimistic` do?
- What does the `use` API do, and how is it different from a hook?
- What happened to `forwardRef` and `Context.Provider`?
- What are Server Components and Server Actions?

```demo
name: react-19-walk
```

> **One sentence to remember:** *React 19 lets a form call an async function, and React tracks the waiting, the result and the errors for you.*

This lesson goes deeper than the short list in [React core](lesson:react-core#react19). It builds on [React hooks](lesson:react-hooks#other) and [React context](lesson:react-context#use). The examples are TypeScript and use banking data. Play the four scenes: form Actions, optimistic updates, the `use` API, and the smaller changes. Then try the labs [a form Action step by step](lab:react-19-form-action) and [optimistic updates](lab:react-19-optimistic).

## Actions {#actions}

An **Action** is an async function that you pass to a transition or to a form. React runs it, and it keeps track of three things: whether it is still pending, what it returned, and whether it failed.

Before React 19 you wrote this by hand. A form needed `onSubmit`, `preventDefault`, a `loading` state, an `error` state, and code to reset the fields. In React 19 a `<form>` accepts a function as its `action`:

```tsx
async function transfer(formData: FormData) {
  const amount = Number(formData.get('amount'));
  await sendTransfer(amount);
}

<form action={transfer}>
  <input name="amount" type="number" />
  <button>Send</button>
</form>
```

React calls the function with the form's `FormData` and runs it as a **transition**. That means the page stays responsive while the request is in flight. After a successful action, React resets the uncontrolled fields of the form.

You can also start an Action yourself. The `startTransition` function from `useTransition` now accepts an async function, so the pending flag stays true until the promise ends.

```tsx
const [isPending, startTransition] = useTransition();

function onSave() {
  startTransition(async () => {
    await saveProfile(name);
  });
}
```

A caveat: a state update that comes **after** an `await` inside `startTransition` is not marked as part of the transition. Wrap it in its own `startTransition` call.

## useActionState {#action-state}

`useActionState` runs an action and gives you its result. It returns the current state, a wrapped action to pass to the form, and a pending flag.

```tsx
type State = { error: string | null };

async function transferAction(prev: State, formData: FormData): Promise<State> {
  const result = await sendTransfer(Number(formData.get('amount')));
  return result.ok ? { error: null } : { error: result.message };
}

function TransferForm() {
  const [state, formAction, isPending] = useActionState(transferAction, { error: null });
  return (
    <form action={formAction}>
      <input name="amount" type="number" />
      <button disabled={isPending}>Send</button>
      {state.error && <p role="alert">{state.error}</p>}
    </form>
  );
}
```

The action receives the **previous state** as its first argument and the `FormData` as its second. Whatever it returns becomes the new state.

Return an error value for failures you expect, such as a rejected transfer. Throw only for real bugs. A thrown error goes to the nearest error boundary.

The hook was called `useFormState` in the React canary releases. It was renamed to `useActionState` because it works with any Action, not only forms.

## useFormStatus {#form-status}

`useFormStatus` lets a component **inside** a form ask whether that form is submitting. It saves you from passing `isPending` down as a prop.

```tsx
import { useFormStatus } from 'react-dom';

function SubmitButton() {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{pending ? 'Sending...' : 'Send'}</button>;
}
```

It reads the **parent** form. If you call it in the same component that renders the `<form>`, it does not see that form, so put it in a child. It comes from `react-dom`, not `react`. A design-system button can use it without knowing which form it sits in.

## useOptimistic {#optimistic}

An optimistic update shows the expected result **before** the server confirms it. The screen feels instant, and if the request fails, the guess goes away.

```tsx
function Messages({ messages, send }: { messages: Message[]; send: (text: string) => Promise<void> }) {
  const [shown, addOptimistic] = useOptimistic(
    messages,
    (current, text: string) => [...current, { id: 'temp', text, sending: true }],
  );

  async function action(formData: FormData) {
    const text = String(formData.get('text'));
    addOptimistic(text);
    await send(text);
  }

  return (
    <>
      <form action={action}><input name="text" /><button>Send</button></form>
      <ul>{shown.map((m) => <li key={m.id}>{m.text}{m.sending && ' (sending...)'}</li>)}</ul>
    </>
  );
}
```

`useOptimistic(state, reducer)` returns a copy of the state to show, and a function that adds an expected change to it. The copy lives only while the Action runs. When the Action ends, React shows the **real** state again. If the server saved the message, the real list now contains it. If the request failed, the list never changed, so the temporary message disappears with no rollback code.

Call the update function inside an Action or a transition. Show the error to the user, because the message vanishes.

## The use API {#use}

`use` reads a value during render. It accepts a **promise** or a **context**.

```tsx
function Rates({ ratesPromise }: { ratesPromise: Promise<Rate[]> }) {
  const rates = use(ratesPromise);
  return <ul>{rates.map((r) => <li key={r.code}>{r.code}: {r.value}</li>)}</ul>;
}

<Suspense fallback={<p>Loading rates...</p>}>
  <Rates ratesPromise={ratesPromise} />
</Suspense>
```

With a promise, the component **suspends** until it resolves, and the nearest `<Suspense>` shows its fallback. If the promise rejects, the nearest error boundary handles it. There is no `useEffect` and no `loading` state.

The promise must be **the same object on every render**. Create it in a parent, a cache, a router loader, or a Server Component, and pass it down. A promise created inside a client component is new on each render, so the component keeps suspending.

With a context, `use(ThemeContext)` works like `useContext`, with one difference: you can call it inside an `if`, in a loop, and after an early return. `use` is not a normal hook, so the rules of hooks do not apply to it. It must still be called while rendering, and not inside a `try/catch`.

## ref as a prop {#ref}

A function component now receives `ref` as an ordinary prop. You do not need `forwardRef`.

```tsx
function MoneyInput({ ref, ...props }: ComponentProps<'input'>) {
  return <input ref={ref} inputMode="decimal" {...props} />;
}
```

`forwardRef` still works, but it is no longer needed, and a codemod can remove it. Class components do not receive `ref` as a prop, because the ref points to the instance.

A **ref callback** can now return a **cleanup function**. React calls it when the element is removed, like an effect cleanup:

```tsx
<div
  ref={(node) => {
    const observer = new ResizeObserver(onResize);
    if (node) observer.observe(node);
    return () => observer.disconnect();
  }}
/>
```

Because of this, a ref callback should not use an implicit return of another value. `ref={(n) => (el = n)}` now returns something that React treats as a cleanup, so write it with braces.

## Context as a Provider {#context-provider}

You can render the context object itself as the Provider:

```tsx
const ThemeContext = createContext('light');

<ThemeContext value="dark">{children}</ThemeContext>
```

The old `<ThemeContext.Provider>` still works. It is planned to be deprecated in a later version, so use the short form in new code. Consumers read the value in the same way.

## Document metadata, stylesheets and preloading {#document}

React 19 supports `<title>`, `<meta>` and `<link>` tags in **any component**. React moves them into the document `<head>`.

```tsx
function TransfersPage() {
  return (
    <>
      <title>Transfers</title>
      <meta name="description" content="Send money between accounts" />
      <h1>Transfers</h1>
    </>
  );
}
```

This is enough for simple pages, so a library such as react-helmet is not needed. A framework may still give you a richer metadata API.

**Stylesheets.** A `<link rel="stylesheet" precedence="default" href="...">` tells React the order of the sheets and when to show the content. React waits for the sheet to load before it reveals the new content, and it removes duplicates.

**Async scripts.** A `<script async src="...">` rendered in many components loads once.

**Preloading.** The `react-dom` package has functions to start loading early: `preload` for a resource, `preinit` for a script or style, `prefetchDNS` and `preconnect` for hosts.

```tsx
import { preload, preconnect } from 'react-dom';

preconnect('https://api.bank.example');
preload('https://cdn.bank.example/fonts/sans.woff2', { as: 'font' });
```

## Smaller improvements {#smaller}

- **Better error reporting.** A hydration mismatch now shows a single message with a diff, and not several warnings. Errors have new root options, `onCaughtError` for errors caught by a boundary and `onUncaughtError` for the rest.
- **Custom elements.** React 19 passes props to web components correctly, as properties when they exist and as attributes otherwise.
- **Cleaner third-party scripts.** Elements added by browser extensions or scripts in `<head>` and `<body>` no longer cause hydration errors.
- **Removed APIs.** `propTypes` and `defaultProps` on function components, string refs, and legacy context are removed. `ReactDOM.render` is gone, so use `createRoot`.
- **Ref and Provider cleanup.** Use the new forms in new code.

## Server Components and Server Actions {#server}

These need a framework, such as Next.js, that supports them. React itself only provides the model.

- A **Server Component** renders on the server, before the browser gets anything. It can read a database and send the result as part of the page. Its code is **not sent to the browser**, so the bundle is smaller.
- A **Server Action** is an async function marked with `'use server'`. A client component can pass it to `<form action>`, and React calls it on the server. React handles the request.

```tsx
'use server';

export async function closeAccount(formData: FormData) {
  await db.accounts.close(String(formData.get('id')));
}
```

A Server Action is a public HTTP endpoint. Check the user and validate the input inside it, in the same way as for any API.

## React Compiler {#compiler}

The **React Compiler** is a build-time tool. It reads your components and adds memoisation by itself. So `useMemo`, `useCallback` and `memo` are needed much less.

It works when your components follow the rules of React: pure render, no mutating props or state, hooks at the top level. It is a separate package from React 19, so you opt in. Do not remove existing memoisation without testing, because some of it may still matter for effects.

## Upgrading {#upgrade}

1. Move to the latest React 18.3 first. It logs warnings for the APIs that React 19 removes.
2. Run the official codemods. They change `forwardRef`, `.Provider`, string refs and other old forms.
3. Replace `ReactDOM.render` and `hydrate` with `createRoot` and `hydrateRoot`.
4. Check your libraries. Old packages that use `defaultProps` or legacy context may break.
5. Adopt Actions and `use` step by step. You do not have to rewrite every form.

## Cheat sheet {#cheatsheet}

- `<form action={fn}>` calls `fn(formData)` as a transition, and resets uncontrolled fields on success.
- `useActionState(action, initial)` returns `[state, formAction, isPending]`. The action gets the previous state first.
- `useFormStatus()` reads the parent form, so call it in a child component. It comes from `react-dom`.
- `useOptimistic(state, reducer)` shows the expected result while the Action runs, then returns to the real state.
- `use(promise)` suspends. `use(context)` can be called in conditions. The promise must be stable.
- `ref` is a normal prop. A ref callback may return a cleanup function.
- `<Context value>` replaces `<Context.Provider>`.
- `<title>`, `<meta>` and `<link>` work in any component and move to `<head>`.
- Server Actions are public endpoints. Check the user and the input.

## Interview questions {#questions}

### [basic] What is a React Action? {#action-q}

**One sentence to remember:** An Action is an async function that React runs in a transition and tracks for you.

You pass it to `<form action>` or to `startTransition`. React keeps the pending state, handles the result, and sends errors to the nearest error boundary. You no longer write loading and error state by hand for the common case.

### [basic] What does `<form action={fn}>` do in React 19? {#form-action-q}

**One sentence to remember:** It calls your function with the form data and runs it as a transition.

You do not need `onSubmit` or `preventDefault`. After the action succeeds, React resets the uncontrolled fields. Because the form works with a function, it can also call a Server Action in a framework.

### [basic] What happened to `forwardRef` and `Context.Provider`? {#ref-provider-q}

**One sentence to remember:** `ref` is now a normal prop, and the context object is the Provider.

Both old forms still work, and they are planned to be deprecated. A codemod can update them.

### [intermediate] What does `useActionState` return and when do you use it? {#action-state-q}

**One sentence to remember:** It returns the current state, a wrapped action and a pending flag.

Use it when a form needs the result of its action, for example a validation message. The action receives the previous state first and the `FormData` second. Whatever it returns becomes the new state.

### [intermediate] How does `useFormStatus` work, and what is its limit? {#form-status-q}

**One sentence to remember:** It lets a child read whether its parent form is submitting.

It must be called in a component rendered inside the `<form>`, not in the component that renders the form itself. It comes from `react-dom`. It is useful for shared button components.

### [intermediate] How does `useOptimistic` roll back on failure? {#optimistic-q}

**One sentence to remember:** The optimistic value lives only while the Action runs, so a failure shows the real state again.

You add the expected result to a temporary copy of the state. When the Action ends, React drops the copy. On success the real state already holds the result. On failure it does not, so the temporary item disappears. You should still show an error message.

### [intermediate] How is `use` different from a hook? {#use-q}

**One sentence to remember:** `use` can be called in conditions and loops, and it can read a promise.

Hooks must run in the same order on every render. `use` is exempt from that rule. It still must be called during render, and not in a `try/catch`. With a promise it suspends the component until the promise resolves.

### [intermediate] Why must the promise passed to `use` be stable? {#stable-promise-q}

**One sentence to remember:** A new promise on every render makes the component suspend again and again.

Create it outside the client component: in a parent, a cache, a router loader or a Server Component. Then pass the same promise down.

### [deep] What changed about refs in React 19? {#ref-q}

**One sentence to remember:** Function components get `ref` as a prop, and a ref callback can return a cleanup.

`forwardRef` is not needed. Class components still do not get `ref` as a prop. A ref callback that returns a value is read as a cleanup, so do not use an implicit return that returns a node.

### [deep] How does React 19 handle `<title>` and `<link rel="stylesheet">`? {#metadata-q}

**One sentence to remember:** It hoists them to `<head>` and orders and loads stylesheets for you.

A component can render `<title>` and `<meta>`, and React places them in the head. A stylesheet link with `precedence` is ordered, de-duplicated, and loaded before the content is shown. A framework may still offer a richer metadata API.

### [deep] What are Server Components and Server Actions, and what is the security risk? {#server-q}

**One sentence to remember:** Server Components run only on the server, and a Server Action is a public endpoint.

A Server Component sends its output and not its code, so the bundle is smaller. A Server Action is a function marked with `'use server'` that the client can call. Anyone can call it directly with a request, so check the user and validate the input inside it.

### [deep] Does the React Compiler remove the need for `useMemo`? {#compiler-q}

**One sentence to remember:** It adds memoisation automatically, so you write `useMemo` much less.

It needs components that follow the rules of React, with no mutation during render. Some memoisation can still matter, for example a value used as an effect dependency, so measure before you remove it.

### [coding] Build a transfer form with `useActionState` and a pending button. {#coding-form}

```tsx
type State = { error: string | null };

async function transferAction(_: State, formData: FormData): Promise<State> {
  const amount = Number(formData.get('amount'));
  if (!(amount > 0)) return { error: 'Enter an amount above zero.' };
  const result = await sendTransfer(amount);
  return result.ok ? { error: null } : { error: result.message };
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{pending ? 'Sending...' : 'Send'}</button>;
}

export function TransferForm() {
  const [state, formAction] = useActionState(transferAction, { error: null });
  return (
    <form action={formAction}>
      <input name="amount" type="number" min="0" />
      <SubmitButton />
      {state.error && <p role="alert">{state.error}</p>}
    </form>
  );
}
```

Explain these points:

- The action returns an error value for a rejected transfer, and does not throw.
- `SubmitButton` is a child of the form, so `useFormStatus` can see it.
- No `onSubmit`, no `preventDefault`, and no loading state in the form.

### [coding] Add an optimistic message list that rolls back when sending fails. {#coding-optimistic}

```tsx
type Message = { id: string; text: string; sending?: boolean };

export function Chat({ messages, send }: { messages: Message[]; send: (t: string) => Promise<void> }) {
  const [shown, addOptimistic] = useOptimistic(
    messages,
    (current: Message[], text: string) => [...current, { id: `tmp-${current.length}`, text, sending: true }],
  );

  async function action(formData: FormData) {
    const text = String(formData.get('text'));
    addOptimistic(text);
    await send(text);
  }

  return (
    <>
      <ul>{shown.map((m) => <li key={m.id}>{m.text}{m.sending && ' (sending...)'}</li>)}</ul>
      <form action={action}>
        <input name="text" />
        <button>Send</button>
      </form>
    </>
  );
}
```

Explain these points:

- `addOptimistic` is called inside the form Action, so the update is tied to it.
- When the Action ends, React shows the real `messages` again, with no rollback code.
- If `send` throws, show the error with an error boundary or returned state.

### [coding] Replace `forwardRef` and `Context.Provider` in this code. {#coding-migrate}

```tsx
// before
const Input = forwardRef<HTMLInputElement, InputProps>((props, ref) => (
  <input ref={ref} {...props} />
));

<ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;

// after
function Input({ ref, ...props }: InputProps & { ref?: Ref<HTMLInputElement> }) {
  return <input ref={ref} {...props} />;
}

<ThemeContext value={theme}>{children}</ThemeContext>;
```

Explain these points:

- `ref` is a normal prop for function components, so the wrapper is not needed.
- The context object is the Provider, and the value works as before.
- Both old forms still run, so migrate step by step with the codemod.
