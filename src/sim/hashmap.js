// The parts of java.util.HashMap (Java 8+) that the hands-on demos need.
export const TREEIFY = 8, MIN_TREE_TABLE = 64;

/** Java's String.hashCode(), with 32-bit overflow. */
export function stringHash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h;
}
/** HashMap.hash(): h ^ (h >>> 16). */
export const spread = (h) => (h ^ (h >>> 16)) | 0;
export const bits32 = (h) => (h >>> 0).toString(2).padStart(32, '0');
export const bucketOf = (hash, cap) => spread(hash) & (cap - 1);

/** Puts keys (given by their hash codes) one after the other and reports the table that results. */
export function fill(hashes, { cap = 16, load = 0.75, trees = true } = {}) {
  let table = Array.from({ length: cap }, () => []), size = 0, resizes = 0, moved = 0, tree = false;
  const grow = () => {
    const next = Array.from({ length: cap * 2 }, () => []);
    table.forEach((b, i) => b.forEach((h) => { const to = spread(h) & (cap * 2 - 1); if (to !== i) moved += 1; next[to].push(h); }));
    table = next; cap *= 2; resizes += 1;
  };
  for (const h of hashes) {
    const b = table[bucketOf(h, cap)];
    b.push(h);
    size += 1;
    if (trees && b.length > TREEIFY) { if (cap < MIN_TREE_TABLE) grow(); else tree = true; }
    if (size > cap * load) grow();
  }
  const longest = Math.max(...table.map((b) => b.length));
  return { cap, table, size, resizes, moved, longest, tree: tree && longest > 6, empty: table.filter((b) => !b.length).length };
}
/** Nodes to look at for the last key of the fullest bucket. */
export const looks = ({ longest, tree }) => (tree ? Math.ceil(Math.log2(longest + 1)) : longest);

/** get(key) in one bucket: what happens at every node. */
export function search(keys, wanted, cap = 16) {
  const h = stringHash(wanted), at = bucketOf(h, cap);
  const out = [];
  for (const k of keys.filter((x) => bucketOf(stringHash(x), cap) === at)) {
    const what = stringHash(k) !== h ? 'skip' : k === wanted ? 'hit' : 'equals';
    out.push([k, what]);
    if (what === 'hit') break;
  }
  return { at, nodes: out };
}

/* ---------- key classes ---------- */
const IDENTITY = { p1: 0x1b6d3586, p2: 0x4554617c }; // typical values of Object.hashCode()
export function lookup({ equals, hash, changed }) {
  const code = (name, x) => (hash ? 31 * (31 + x) + 2 : IDENTITY[name]);
  const stored = bucketOf(code('p1', 1), 16), asked = bucketOf(code('p2', 1), 16);
  if (stored !== asked) return { stored, asked, found: false, why: 'bucket' };
  if (!equals) return { stored, asked, found: false, why: 'equals' };
  return { stored, asked, found: !changed, why: changed ? 'changed' : 'ok' };
}
