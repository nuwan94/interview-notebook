import { useState } from 'react';
import { SORTS, coins, makeData, sortRows } from '../../sim/algorithms.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats } from './LiveDemo.jsx';
import './AlgorithmDemos.css';

const SORTED = [3, 8, 12, 17, 21, 29, 34, 40, 46, 55];
const TARGET = 50;

/** Move two pointers until the pair adds up to the target. */
export function FindThePair() {
  const [[l, r], setLr] = useState([0, SORTED.length - 1]);
  const [moves, setMoves] = useState(0);
  const sum = SORTED[l] + SORTED[r];
  const move = (next) => { setLr(next); setMoves(moves + 1); };

  return (
    <LiveDemo label="Find the pair: move two pointers">
      <p><b>Find two numbers that add up to {TARGET}.</b> Move one pointer at a time.</p>
      <div className="al-row" role="img" aria-label={`Pointers on ${SORTED[l]} and ${SORTED[r]}`}>{SORTED.map((n, i) => <span key={n} className={i === l || i === r ? 'is-at' : i < l || i > r ? 'is-out' : undefined}>{n}</span>)}</div>
      <LiveStats items={[[`${SORTED[l]} + ${SORTED[r]} = ${sum}`, sum === TARGET ? 'found' : sum > TARGET ? 'too big' : 'too small', sum === TARGET ? 'ok' : 'warn'], [moves, moves === 1 ? 'move' : 'moves']]} />
      <div className="live-actions">
        <button type="button" className="btn" disabled={l + 1 >= r} onClick={() => move([l + 1, r])}>Left pointer →</button>
        <button type="button" className="btn" disabled={l + 1 >= r} onClick={() => move([l, r - 1])}>← Right pointer</button>
        <button type="button" className="btn" onClick={() => { setLr([0, SORTED.length - 1]); setMoves(0); }}>Start again</button>
      </div>
      <p className="live-verdict" aria-live="polite">{sum === TARGET ? <b className="live-tag is-ok">Trying every pair could take 45 checks.</b> : l + 1 >= r ? <b className="live-tag is-bad">You moved past it. When the sum is too big, only the right pointer can make it smaller.</b> : 'Which pointer makes the sum go the right way? The other move throws away the answer.'}</p>
    </LiveDemo>
  );
}

const WORD = 'pancakestand';
const FIRST = { l: 0, r: 0, best: 'p' };

/** Stretch and shrink a window over a word. */
export function StretchWindow() {
  const [s, setS] = useState(FIRST);
  const text = WORD.slice(s.l, s.r + 1);
  const bad = new Set(text).size < text.length;
  const move = (l, r) => { const t = WORD.slice(l, r + 1); setS({ l, r, best: new Set(t).size === t.length && t.length > s.best.length ? t : s.best }); };
  const end = s.r === WORD.length - 1;

  return (
    <LiveDemo label="Stretch the window: longest part without a repeated letter">
      <p><b>Find the longest part with no letter twice.</b> Grow the window. When it breaks the rule, shrink it.</p>
      <div className={`al-row al-word${bad ? ' is-bad' : ''}`} role="img" aria-label={`Window: ${text}`}>{[...WORD].map((c, i) => <span key={i} className={i >= s.l && i <= s.r ? 'is-at' : undefined}>{c}</span>)}</div>
      <LiveStats items={[[s.best.length, `best so far, “${s.best}”`, s.best.length === 7 ? 'ok' : undefined]]} />
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={end || bad} onClick={() => move(s.l, s.r + 1)}>Grow right</button>
        <button type="button" className={bad ? 'btn primary' : 'btn'} disabled={s.l >= s.r} onClick={() => move(s.l + 1, s.r)}>Shrink left</button>
        <button type="button" className="btn" onClick={() => setS(FIRST)}>Start again</button>
      </div>
      <p className="live-verdict" aria-live="polite">{bad ? <b className="live-tag is-bad">A letter is in there twice. Shrink until it is gone.</b> : end ? <b className="live-tag is-ok">Done. No letter entered the window more than once, so this is O(n).</b> : ''}</p>
    </LiveDemo>
  );
}

const SETS = { odd: [1, 3, 4], uk: [1, 2, 5, 10] };

/** Greedy against dynamic programming, on two sets of coins. */
export function FewestCoins() {
  const [set, setSet] = useState('odd');
  const [amount, setAmount] = useState(6);
  const c = coins(SETS[set], amount);
  const row = (list) => list.map((v, i) => <span key={i}>{v}</span>);
  const wrong = c.greedy.length > c.used.length;

  return (
    <LiveDemo label="Fewest coins: greedy against dynamic programming">
      <p><b>Pay an amount with as few coins as you can.</b></p>
      <LiveChoice label="Coins" options={[['odd', 'Coins 1, 3, 4'], ['uk', 'Coins 1, 2, 5, 10']]} value={set} onChange={setSet} />
      <div className="al-coins">
        <div><small>Always take the biggest</small><p>{row(c.greedy)}</p></div>
        <div><small>Dynamic programming</small><p className="is-best">{row(c.used)}</p></div>
      </div>
      <LiveSlider label="Amount" value={amount} min={1} max={24} step={1} onChange={setAmount} />
      <p className="live-verdict" aria-live="polite">{wrong ? <b className="live-tag is-bad">Taking the biggest coin first needs {c.greedy.length} coins. {c.used.length} are enough.</b> : 'Both are right for this amount.'}</p>
      <div className="al-table" role="img" aria-label="Fewest coins for each smaller amount">{Array.from({ length: 25 }, (_, a) => <span key={a} className={a === amount ? 'is-at' : undefined}><small>{a}</small>{c.best[a] ?? ' '}</span>)}</div>
      <LiveStats items={[[amount + 1, 'cells to fill', 'ok'], [c.calls.toLocaleString('en-GB'), 'calls with plain recursion', c.calls > 500 ? 'bad' : undefined]]} />
    </LiveDemo>
  );
}

const LIMIT = 1000;
const fresh = () => ({ secret: 1 + Math.floor(Math.random() * LIMIT), lo: 1, hi: LIMIT, tries: 0, said: '' });

/** Guess a number and see how much each guess throws away. */
export function GuessTheNumber() {
  const [g, setG] = useState(fresh);
  const [at, setAt] = useState(200);
  const left = g.hi - g.lo + 1;
  const won = g.said === 'yes';
  const guess = (n) => {
    if (n === g.secret) return setG({ ...g, lo: n, hi: n, tries: g.tries + 1, said: 'yes' });
    return setG({ ...g, tries: g.tries + 1, said: n < g.secret ? `Higher than ${n}.` : `Lower than ${n}.`, lo: n < g.secret ? Math.max(g.lo, n + 1) : g.lo, hi: n > g.secret ? Math.min(g.hi, n - 1) : g.hi });
  };
  const middle = Math.floor((g.lo + g.hi) / 2);

  return (
    <LiveDemo label="Guess the number: how much does each guess throw away">
      <p><b>I am thinking of a number from 1 to 1,000.</b> How few guesses do you need?</p>
      <div className="al-range" aria-hidden="true"><i style={{ left: `${(g.lo - 1) / 10}%`, width: `${Math.max(0.6, left / 10)}%` }} /></div>
      <LiveStats items={[[won ? g.secret : left.toLocaleString('en-GB'), won ? 'is the number' : 'still possible', won ? 'ok' : undefined], [g.tries, g.tries === 1 ? 'guess' : 'guesses']]} />
      <LiveSlider label="Your guess" value={at} min={1} max={LIMIT} step={1} onChange={setAt} />
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={won} onClick={() => guess(at)}>Guess {at}</button>
        <button type="button" className="btn" disabled={won} onClick={() => { setAt(middle); guess(middle); }}>Guess the middle</button>
        <button type="button" className="btn" onClick={() => setG(fresh())}>New number</button>
      </div>
      <p className="live-verdict" aria-live="polite">{won ? <b className="live-tag is-ok">Guessing the middle never needs more than 10 guesses for 1,000 numbers, or 20 for a million.</b> : g.said}</p>
    </LiveDemo>
  );
}

const NAMES = [['insertion', 'Insertion sort'], ['merge', 'Merge sort'], ['quickFirst', 'Quicksort, first item as pivot'], ['quickMiddle', 'Quicksort, middle item as pivot']];

/** Four sorts on the same data. The winner depends on the data. */
export function RaceTheSorts() {
  const [kind, setKind] = useState('random');
  const [n, setN] = useState(400);
  const data = makeData(kind, n);
  const runs = NAMES.map(([id, label]) => [label, SORTS[id](data).n]);
  const most = Math.max(...runs.map((r) => r[1]));
  const least = Math.min(...runs.map((r) => r[1]));

  return (
    <LiveDemo label="Race the sorts: count the comparisons">
      <p><b>Four sorts get the same data.</b> Which one needs the fewest comparisons?</p>
      <LiveChoice label="Data" options={[['random', 'Shuffled'], ['nearly', 'Nearly sorted'], ['sorted', 'Already sorted']]} value={kind} onChange={setKind} />
      <div className="al-race">{runs.map(([label, count]) => <div key={label} className={count === least ? 'is-ok' : undefined}><span>{label}</span><i style={{ width: `${Math.max(0.6, (count / most) * 100)}%` }} /><b>{count.toLocaleString('en-GB')}</b></div>)}</div>
      <LiveSlider label="Items" value={n} show={n.toLocaleString('en-GB')} min={50} max={1000} step={50} onChange={setN} />
      <p className="live-verdict" aria-live="polite">{{ random: 'Double the items, and insertion sort does about four times the work.', nearly: 'Insertion sort is excellent here. That is why real sorts use it for small or ordered pieces.', sorted: 'With the first item as pivot, nothing is ever split in two. Quicksort falls to O(n²).' }[kind]}</p>
      <p className="live-small">Your browser really sorts the data and counts.</p>
    </LiveDemo>
  );
}

const ROWS = [{ day: 2, amount: 20 }, { day: 1, amount: 10 }, { day: 3, amount: 40 }, { day: 1, amount: 55 }, { day: 2, amount: 50 }, { day: 1, amount: 75 }];

/** Sort by amount, then by day. Is the first order still there? */
export function KeepTheOrder() {
  const [stable, setStable] = useState(false);
  const [step, setStep] = useState(0);
  const byAmount = sortRows(ROWS, 'amount', stable);
  const rows = step === 0 ? ROWS : step === 1 ? byAmount : sortRows(byAmount, 'day', stable);
  const broken = (i) => step === 2 && i > 0 && rows[i].day === rows[i - 1].day && rows[i].amount < rows[i - 1].amount;

  return (
    <LiveDemo label="Keep the order: a stable and an unstable sort">
      <p><b>You want payments by day, and by amount within each day.</b> Sort twice.</p>
      <LiveChoice label="Sort" options={[['no', 'Unstable sort'], ['yes', 'Stable sort']]} value={stable ? 'yes' : 'no'} onChange={(v) => { setStable(v === 'yes'); setStep(0); }} />
      <ol className="al-rows">{rows.map((r, i) => <li key={`${r.day}-${r.amount}`} className={broken(i) ? 'is-bad' : `is-d${r.day}`}><span>day {r.day}</span><b>£{r.amount}</b></li>)}</ol>
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={step !== 0} onClick={() => setStep(1)}>1. By amount</button>
        <button type="button" className="btn primary" disabled={step !== 1} onClick={() => setStep(2)}>2. By day</button>
        <button type="button" className="btn" onClick={() => setStep(0)}>Start again</button>
      </div>
      <p className="live-verdict" aria-live="polite">{step === 2 && (rows.some((_, i) => broken(i)) ? <b className="live-tag is-bad">The days are right, but the amounts within a day got mixed up again.</b> : <b className="live-tag is-ok">Equal days kept the order they had, so the amounts are still sorted.</b>)}</p>
    </LiveDemo>
  );
}
