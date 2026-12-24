// Small models of Java rules, used by the Java demos.

/** Which lines of a try/catch/finally run, what is printed and how the method ends. */
export function tryCatch(thrown, finallyReturns) {
  const caught = thrown === 'IOException';
  const printed = ['A', ...(thrown ? [] : ['B']), ...(caught ? ['C'] : []), 'D'];
  const normal = !thrown ? { value: 'try' } : caught ? { value: 'catch' } : { escapes: thrown };
  return { caught, printed, end: finallyReturns ? { value: 'finally' } : normal, lost: finallyReturns && !!normal.escapes };
}

export const STRINGS = {
  literal: { code: '"tea"', pooled: true },
  joined: { code: '"te" + "a"', pooled: true },
  created: { code: 'new String("tea")', pooled: false },
  runtime: { code: 'te + "a"', pooled: false },
  interned: { code: 'new String("tea").intern()', pooled: true },
};
export const sameObject = (a, b) => STRINGS[a].pooled && STRINGS[b].pooled;

/** Characters copied while joining n parts of five characters. */
export function joinCost(n) {
  const plus = (5 * n * (n + 1)) / 2;
  let capacity = 16;
  let copied = 5 * n;
  for (let length = 5; length <= 5 * n; length += 5) {
    if (length > capacity) { copied += length - 5; capacity = capacity * 2 + 2; }
  }
  return { plus, builder: copied };
}

/** Remove the even numbers while looping. Returns the list afterwards and the exception, if any. */
export function removeEven(numbers, way) {
  const list = [...numbers];
  if (way === 'foreach') {
    // hasNext() compares the position with the size, next() checks for changes
    let cursor = 0;
    let changed = false;
    while (cursor !== list.length) {
      if (changed) return { list, error: 'ConcurrentModificationException' };
      const n = list[cursor];
      cursor += 1;
      if (n % 2 === 0) { list.splice(list.indexOf(n), 1); changed = true; }
    }
    return { list };
  }
  if (way === 'index') {
    for (let i = 0; i < list.length; i++) if (list[i] % 2 === 0) list.splice(i, 1);
    return { list };
  }
  return { list: list.filter((n) => n % 2 !== 0) };
}

/** IntStream.rangeClosed(1, 20).filter(even).map(square)[.sorted()].limit(k): how often each step really runs. */
export function pipeline(k, sorted) {
  let read = 0;
  let mapped = 0;
  function* even() { for (let n = 1; n <= 20; n++) { read = n; if (n % 2 === 0) yield n; } }
  function* square(src) { for (const n of src) { mapped += 1; yield n * n; } }
  const out = [];
  const source = square(even());
  const steps = sorted ? [...source].sort((a, b) => a - b) : source;
  for (const n of steps) { out.push(n); if (out.length === k) break; }
  return { read, mapped, out };
}
