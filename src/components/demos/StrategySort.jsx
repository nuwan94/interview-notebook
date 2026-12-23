import { useState } from 'react';
import { LiveDemo } from './LiveDemo.jsx';
import './PatternDemos.css';

const PRODUCTS = [
  { name: 'Lamp', price: 40, rating: 4.1, stock: 0 },
  { name: 'Desk', price: 220, rating: 4.7, stock: 3 },
  { name: 'Chair', price: 95, rating: 3.8, stock: 12 },
  { name: 'Shelf', price: 60, rating: 4.4, stock: 5 },
];
const inStock = (p) => (p.stock > 0 ? 0 : 1);
const STRATEGIES = [
  { label: 'cheapest first', code: 'comparing(Product::price)', by: (a, b) => a.price - b.price },
  { label: 'best rated first', code: 'comparing(Product::rating).reversed()', by: (a, b) => b.rating - a.rating },
  { label: 'by name', code: 'comparing(Product::name)', by: (a, b) => a.name.localeCompare(b.name) },
  { label: 'in stock, then cheapest', code: 'comparing(Product::soldOut).thenComparing(Product::price)', by: (a, b) => inStock(a) - inStock(b) || a.price - b.price },
];
const ROW = 3.4; // rem

/** One sort method and four comparators. Only the comparator changes. */
export function StrategySort() {
  const [at, setAt] = useState(null);
  const chosen = STRATEGIES[at];
  const order = chosen ? [...PRODUCTS].sort(chosen.by) : PRODUCTS;

  return (
    <LiveDemo label="Strategy: change how a list is sorted without changing the sort">
      <div className="live-actions pd-top">
        {STRATEGIES.map((s, i) => (
          <button key={s.label} type="button" className="chip" aria-pressed={at === i} onClick={() => setAt(i)}>{s.label}</button>
        ))}
      </div>
      <p className="ss-code" aria-live="polite"><code>products.sort(<b key={at}>{chosen ? chosen.code : '…'}</b>);</code></p>
      <ul className="ss-list" style={{ height: `${ROW * PRODUCTS.length}rem` }} aria-label={`Order: ${order.map((p) => p.name).join(', ')}`}>
        {PRODUCTS.map((p) => (
          <li key={p.name} style={{ transform: `translateY(${order.indexOf(p) * ROW}rem)` }}>
            <b>{p.name}</b><span>£{p.price}</span><span>★ {p.rating}</span><span className={p.stock ? '' : 'is-bad'}>{p.stock ? `${p.stock} left` : 'sold out'}</span>
          </li>
        ))}
      </ul>
      <p className="live-small">sort() never changes. The highlighted part is the strategy you hand to it.</p>
    </LiveDemo>
  );
}
