// Real algorithms with counters, used by the Fundamentals demos.

/** Fewest coins for every amount up to `amount`. calls: how many calls plain recursion would make. */
export function coins(set, amount) {
  const best = [0];
  const last = [0];
  const calls = [1];
  for (let a = 1; a <= amount; a++) {
    best[a] = Infinity;
    calls[a] = 1;
    for (const c of set) {
      if (c > a) continue;
      calls[a] += calls[a - c];
      if (best[a - c] + 1 < best[a]) { best[a] = best[a - c] + 1; last[a] = c; }
    }
  }
  const used = [];
  for (let a = amount; a > 0; a -= last[a]) used.push(last[a]);
  const greedy = [];
  let left = amount;
  for (const c of [...set].sort((x, y) => y - x)) while (left >= c) { greedy.push(c); left -= c; }
  return { best, used, greedy, calls: calls[amount] };
}

/** String.hashCode as Java defines it. */
export const javaHash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0; return h; };
/** The bucket a java.util.HashMap with `size` buckets chooses. */
export const bucket = (h, size) => ((h ^ (h >>> 16)) & (size - 1)) >>> 0;

/** Binary search tree without balancing. Returns nodes with depth and in-order position. */
export function bst(values) {
  let root = null;
  for (const v of values) {
    const node = { v, l: null, r: null };
    if (!root) { root = node; continue; }
    let at = root;
    for (;;) {
      const side = v < at.v ? 'l' : 'r';
      if (!at[side]) { at[side] = node; break; }
      at = at[side];
    }
  }
  const nodes = [];
  const walk = (n, depth, parent) => { if (!n) return; walk(n.l, depth + 1, n.v); nodes.push({ v: n.v, depth, parent, x: nodes.length }); walk(n.r, depth + 1, n.v); };
  walk(root, 1, null);
  return { nodes, height: Math.max(0, ...nodes.map((n) => n.depth)) };
}

export const MAZE = ['S..........', '.####.####.', '.#.......#.', '.#.#####.#.', '...#...#...', '.###.#.###.', '.....#....E'];
/** Search the maze with a queue (BFS) or a stack (DFS). Returns the order of visits and the path found. */
export function search(kind) {
  const w = MAZE[0].length;
  const at = (i) => MAZE[Math.floor(i / w)]?.[i % w];
  const cells = MAZE.join('');
  const start = cells.indexOf('S');
  const end = cells.indexOf('E');
  const next = (i) => [[1, 0], [0, 1], [-1, 0], [0, -1]]
    .map(([dx, dy]) => [(i % w) + dx, Math.floor(i / w) + dy])
    .filter(([x, y]) => x >= 0 && x < w && y >= 0 && y < MAZE.length)
    .map(([x, y]) => y * w + x).filter((k) => at(k) !== '#');
  const from = new Map([[start, null]]);
  const todo = [start];
  const order = [];
  const taken = new Set();
  while (todo.length) {
    const i = kind === 'queue' ? todo.shift() : todo.pop();
    if (taken.has(i)) continue;
    taken.add(i);
    order.push(i);
    if (i === end) break;
    for (const k of next(i)) if (kind === 'queue' ? !from.has(k) : !taken.has(k)) { from.set(k, i); todo.push(k); }
  }
  const path = [];
  for (let i = end; i !== null; i = from.get(i)) path.unshift(i);
  return { order, path };
}

/** Sort a copy and count the comparisons. */
export const SORTS = {
  insertion(input) {
    const a = [...input]; let n = 0;
    for (let i = 1; i < a.length; i++) { const x = a[i]; let j = i - 1; while (j >= 0) { n++; if (a[j] <= x) break; a[j + 1] = a[j]; j--; } a[j + 1] = x; }
    return { a, n };
  },
  merge(input) {
    let n = 0;
    const sort = (a) => {
      if (a.length < 2) return a;
      const m = a.length >> 1; const l = sort(a.slice(0, m)); const r = sort(a.slice(m)); const out = [];
      let i = 0; let j = 0;
      while (i < l.length && j < r.length) { n++; out.push(l[i] <= r[j] ? l[i++] : r[j++]); }
      return out.concat(l.slice(i), r.slice(j));
    };
    return { a: sort([...input]), n };
  },
  quickFirst: (input) => quick(input, (lo) => lo),
  quickMiddle: (input) => quick(input, (lo, hi) => (lo + hi) >> 1),
};
function quick(input, pick) {
  const a = [...input]; let n = 0;
  const todo = [[0, a.length - 1]];
  while (todo.length) {
    const [lo, hi] = todo.pop();
    if (lo >= hi) continue;
    const p = pick(lo, hi);
    [a[p], a[hi]] = [a[hi], a[p]];
    let k = lo;
    for (let i = lo; i < hi; i++) { n++; if (a[i] < a[hi]) { [a[i], a[k]] = [a[k], a[i]]; k++; } }
    [a[k], a[hi]] = [a[hi], a[k]];
    todo.push([lo, k - 1], [k + 1, hi]);
  }
  return { a, n };
}
export function makeData(kind, n) {
  const sorted = Array.from({ length: n }, (_, i) => i);
  if (kind === 'sorted') return sorted;
  let seed = 7;
  const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  if (kind === 'nearly') { for (let k = 0; k < n / 20; k++) { const i = Math.floor(random() * (n - 1)); [sorted[i], sorted[i + 1]] = [sorted[i + 1], sorted[i]]; } return sorted; }
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [sorted[i], sorted[j]] = [sorted[j], sorted[i]]; }
  return sorted;
}

/** Sort rows by a key, stably, or with selection sort, which is not stable. */
export function sortRows(rows, key, stable) {
  const a = [...rows];
  if (stable) return a.sort((x, y) => x[key] - y[key]);
  for (let i = 0; i < a.length; i++) {
    let min = i;
    for (let j = i + 1; j < a.length; j++) if (a[j][key] < a[min][key]) min = j;
    [a[i], a[min]] = [a[min], a[i]];
  }
  return a;
}
