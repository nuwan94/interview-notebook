import { useState } from 'react';
import { pipeline, removeEven } from '../../sim/javaBasics.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './JavaDemos.css';

const NEEDS = [['key', 'Look things up by a key'], ['unique', 'No duplicates'], ['ends', 'Take from the ends'], ['sorted', 'Always sorted'], ['order', 'Keep the order I added']];
function choose(on) {
  if (on.sorted && on.order) return [null, 'Sorted order and insertion order are two different orders. Choose one.'];
  if (on.key) {
    if (on.ends && !on.sorted && !on.order) return ['LinkedHashMap', 'Since Java 21 it can also take its first or last entry.'];
    return on.sorted ? ['TreeMap', 'Sorted by key. It can also take its first or last entry.'] : on.order ? ['LinkedHashMap', 'A HashMap that remembers the order.'] : ['HashMap', 'Finds a value by its key in constant time.'];
  }
  if (on.ends && on.unique) return on.sorted ? ['TreeSet', 'pollFirst and pollLast take from the ends.'] : ['LinkedHashSet', 'Since Java 21 it has removeFirst and removeLast.'];
  if (on.ends && on.sorted) return ['PriorityQueue', 'Hands out the smallest first. Only one end, and the rest is not fully sorted.'];
  if (on.ends) return ['ArrayDeque', 'A queue and a stack in one.'];
  if (on.unique) return on.sorted ? ['TreeSet', 'Sorted, and each value once.'] : on.order ? ['LinkedHashSet', 'A HashSet that remembers the order.'] : ['HashSet', 'Answers “is it in here?” in constant time.'];
  if (on.sorted) return ['ArrayList, then sort', 'No standard list keeps itself sorted. Sort it when you need it.'];
  return ['ArrayList', 'The default. Fast by index, and it keeps the order you added.'];
}

/** Say what you need, and the collection follows. */
export function PickCollection() {
  const [on, setOn] = useState({});
  const [name, why] = choose(on);

  return (
    <LiveDemo label="Pick a collection: say what you need">
      <p><b>What must it do?</b> Tap everything you need.</p>
      <div className="live-choice">{NEEDS.map(([id, label]) => <LiveToggle key={id} on={!!on[id]} onChange={(v) => setOn({ ...on, [id]: v })}>{label}</LiveToggle>)}</div>
      <div className={`jv-answer${name ? '' : ' is-bad'}`} aria-live="polite"><strong>{name ?? 'Not possible'}</strong><p>{why}</p></div>
    </LiveDemo>
  );
}

const NUMBERS = [4, 6, 7, 8, 9];
const LOOPS = {
  foreach: [['for (Integer n : list)'], ['    if (n % 2 == 0) list.remove(n);']],
  index: [['for (int i = 0; i < list.size(); i++)'], ['    if (list.get(i) % 2 == 0) list.remove(i);']],
  removeIf: [['list.removeIf(n -> n % 2 == 0);']],
};

/** Remove the even numbers in three ways, one of which crashes and one of which is wrong. */
export function RemoveWhileLooping() {
  const [way, setWay] = useState('foreach');
  const r = removeEven(NUMBERS, way);
  const left = r.list.filter((n) => n % 2 === 0);

  return (
    <LiveDemo label="Remove while looping: three ways to drop the even numbers">
      <p><b>Remove the even numbers</b> from {NUMBERS.join(', ')}.</p>
      <LiveChoice label="Way" options={[['foreach', 'for-each loop'], ['index', 'index loop'], ['removeIf', 'removeIf']]} value={way} onChange={setWay} />
      <LiveCode label="The code" lines={LOOPS[way]} />
      <div className="jv-cells" role="img" aria-label={`Afterwards: ${r.list.join(', ')}`}>{r.list.map((n) => <span key={n} className={n % 2 === 0 ? 'is-bad' : 'is-ok'}>{n}</span>)}</div>
      <p className="live-verdict" aria-live="polite">
        {r.error
          ? <b className="live-tag is-bad">{r.error}, after removing one number.</b>
          : left.length
            ? <b className="live-tag is-bad">No error, but {left.join(', ')} is still there. Removing 4 moved it into the place already checked.</b>
            : <b className="live-tag is-ok">Only odd numbers are left.</b>}
      </p>
    </LiveDemo>
  );
}

const SHOP = [['tea', 3, true], ['apple', 1, true], ['jam', 4, true], ['cable', 9, false], ['pen', 2, false], ['lamp', 25, false], ['cheese', 8, true], ['notebook', 5, false]];
const CHEAP = (p) => p[1] <= 5;
const FOOD = (p) => p[2];
const RULES = {
  cheap: ['cheap', CHEAP],
  food: ['food', FOOD],
  and: ['cheap.and(food)', (p) => CHEAP(p) && FOOD(p)],
  or: ['cheap.or(food)', (p) => CHEAP(p) || FOOD(p)],
  not: ['cheap.negate()', (p) => !CHEAP(p)],
};

/** One method, five behaviours passed in as values. */
export function PassTheRule() {
  const [rule, setRule] = useState('cheap');
  const [name, test] = RULES[rule];

  return (
    <LiveDemo label="Pass the rule: give a method different behaviour">
      <p><b>The method never changes. You only pass it another rule.</b></p>
      <LiveCode label="The program" lines={[
        ['Predicate<Product> cheap = p -> p.price() <= 5;'],
        ['Predicate<Product> food  = p -> p.isFood();'],
        [`List<Product> found = shop.search(${name});`, 'ok'],
      ]} />
      <LiveChoice label="Rule" options={Object.entries(RULES).map(([id, [label]]) => [id, label])} value={rule} onChange={setRule} />
      <div className="jv-shelf">{SHOP.map((p) => <span key={p[0]} className={test(p) ? 'is-on' : undefined}><b>{p[0]}</b>£{p[1]}{p[2] ? ', food' : ''}</span>)}</div>
      <LiveStats items={[[SHOP.filter(test).length, 'products found']]} />
    </LiveDemo>
  );
}

const ENDINGS = { orElse: ['.orElse(loadDefault())'], orElseGet: ['.orElseGet(() -> loadDefault())'], get: ['.get()'] };

/** A value that may be missing, and three ways to finish. */
export function MaybeEmpty() {
  const [present, setPresent] = useState(true);
  const [end, setEnd] = useState('orElse');
  const loads = end === 'orElse' || (end === 'orElseGet' && !present);
  const crash = end === 'get' && !present;

  return (
    <LiveDemo label="Maybe empty: three ways to open an Optional">
      <p><b><code>loadDefault()</code> is slow: it calls another service.</b> When does it run?</p>
      <LiveChoice label="The Optional" options={[['yes', 'A name was found'], ['no', 'Nothing was found']]} value={present ? 'yes' : 'no'} onChange={(v) => setPresent(v === 'yes')} />
      <LiveChoice label="How you open it" options={[['orElse', 'orElse'], ['orElseGet', 'orElseGet'], ['get', 'get']]} value={end} onChange={setEnd} />
      <LiveCode label="The code" lines={[['String name = findName(id)'], [`    ${ENDINGS[end][0]};`, crash ? 'bad' : loads && present ? 'warn' : 'ok']]} />
      <LiveStats items={[[crash ? 'crash' : present ? '"Ada"' : '"Guest"', crash ? 'NoSuchElementException' : 'in name', crash ? 'bad' : undefined], [loads ? 'yes' : 'no', 'slow call made', loads && present ? 'bad' : 'ok']]} />
      <p className="live-verdict" aria-live="polite">{end === 'orElse' && present ? <b className="live-tag is-bad">The default was loaded and thrown away. Java works out arguments before the call.</b> : crash ? 'get() is only safe when you already know there is a value.' : end === 'orElseGet' ? 'A supplier is a promise. It runs only if it is needed.' : ''}</p>
    </LiveDemo>
  );
}

/** Which of twenty numbers does a stream really look at? */
export function LazyLine() {
  const [k, setK] = useState(2);
  const [sorted, setSorted] = useState(false);
  const r = pipeline(k, sorted);

  return (
    <LiveDemo label="Lazy line: how much of the source a stream reads">
      <p><b>Twenty numbers go in, and you want only the first few results.</b> Coloured squares were read.</p>
      <LiveCode label="The pipeline" lines={[
        ['numbers.stream()'],
        ['    .filter(n -> n % 2 == 0)', undefined, `ran ${r.read} times`],
        ['    .map(n -> n * n)', undefined, `ran ${r.mapped} times`],
        ...(sorted ? [['    .sorted()', 'warn', 'waits for all']] : []),
        [`    .limit(${k}).toList();`, 'ok', `[${r.out.join(', ')}]`],
      ]} />
      <div className="jv-line" aria-hidden="true">{Array.from({ length: 20 }, (_, i) => <span key={i} className={i < r.read ? (i % 2 ? 'is-used' : 'is-read') : undefined}>{i + 1}</span>)}</div>
      <LiveSlider label="Results wanted" value={k} min={1} max={10} step={1} onChange={setK} />
      <LiveToggle on={sorted} onChange={setSorted}>Add .sorted() before limit</LiveToggle>
      <p className="live-small">The numbers come from running these steps one element at a time, as a stream does.</p>
    </LiveDemo>
  );
}

const CUSTOMERS = [['Ada', ['current', 'savings']], ['Ben', []], ['Cy', ['card']]];

/** map keeps one box for each customer. flatMap opens the boxes. */
export function OpenTheBoxes() {
  const [flat, setFlat] = useState(false);

  return (
    <LiveDemo label="Open the boxes: map against flatMap">
      <p><b>Three customers, each with a list of accounts.</b> You want one list of accounts.</p>
      <LiveChoice label="Operation" options={[['map', 'map(c -> c.accounts())'], ['flat', 'flatMap(c -> c.accounts().stream())']]} value={flat ? 'flat' : 'map'} onChange={(v) => setFlat(v === 'flat')} />
      <div className={`jv-boxes${flat ? ' is-flat' : ''}`}>
        {CUSTOMERS.map(([name, accounts]) => <div key={name}>{accounts.map((a) => <span key={a}>{a}</span>)}</div>)}
      </div>
      <LiveStats items={[[3, flat ? 'accounts, in a List<Account>' : 'lists, in a List<List<Account>>', flat ? 'ok' : 'warn']]} />
      <p className="live-verdict" aria-live="polite">{flat ? 'Ben has no accounts, so nothing of Ben is left.' : 'One box for each customer. Ben’s box is empty, but it is still there.'}</p>
    </LiveDemo>
  );
}
