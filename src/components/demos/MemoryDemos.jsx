import { useState } from 'react';
import { BAG, CHAT, MEMOS, QUESTIONS, clearing, remember } from '../../sim/contextMemory.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './MemoryDemos.css';

/** A chat that no longer fits, and three ways to deal with it. */
export function WhatItForgets() {
  const [how, setHow] = useState('newest');
  const [room, setRoom] = useState(500);
  const { from, known } = remember(how, room);
  const n = Object.values(known).filter(Boolean).length;

  return (
    <LiveDemo label="What it forgets: a chat in a small space">
      <p><b>Ada said it first: never call me. The bot has forgotten it.</b> Change what is sent to the model.</p>
      <ol className="cm-chat">
        {CHAT.map(([who, text], i) => <li key={text} className={`${who === 'Ada' ? 'is-ada' : ''} ${i < from ? 'is-gone' : ''}`}>{text}</li>)}
      </ol>
      {how !== 'newest' && <p className="cm-extra">{how === 'summary' ? <><b>Summary</b> Ada misses a payment to Miller. She wants to be contacted in writing. The payment waits for a check.</> : <><b>Notes</b> contact: in writing, never call. payment: 1,249.50 to Miller.</>}</p>}
      <ul className="cm-ask">{QUESTIONS.map(([id, q]) => <li key={id} className={known[id] ? 'is-ok' : 'is-bad'}><span>{q}</span><b>{known[id] ? 'knows' : 'forgotten'}</b></li>)}</ul>
      <LiveChoice label="Send" options={[['newest', 'The newest messages'], ['summary', '+ a summary'], ['notes', '+ notes']]} value={how} onChange={setHow} />
      <LiveSlider label="Space" value={room} show={`${room} tokens`} min={200} max={900} step={50} onChange={setRoom} />
      <p className="live-verdict" aria-live="polite">{from === 0 ? <b className="live-tag is-ok">Everything fits. Nothing to do yet.</b> : n === 3 ? <b className="live-tag is-ok">Old messages are gone, but the facts were written down.</b> : how === 'summary' ? <b className="live-tag is-warn">The summary kept the story and lost the exact number.</b> : <b className="live-tag is-bad">Whatever scrolls out never happened, for the model.</b>}</p>
      <p className="live-small">Pale messages are not sent. The summary and the notes are examples, written by hand.</p>
    </LiveDemo>
  );
}

/** Throw things out of an agent's context without losing what it needs. */
export function PackTheBag() {
  const [out, setOut] = useState([]);
  const total = BAG.reduce((s, [id, , k]) => s + (out.includes(id) ? 0 : k), 0);
  const lost = BAG.filter(([id, , , need]) => need && out.includes(id));

  return (
    <LiveDemo label="Pack the bag: clean up the context of an agent">
      <p><b>An agent has worked for an hour, and 107,000 tokens go along on every turn.</b> Get below 45,000 without losing anything that it still needs.</p>
      <div className="cm-bag">{BAG.map(([id, name, k]) => { const o = out.includes(id); return <button key={id} type="button" aria-pressed={o} className={o ? 'is-out' : undefined} style={{ '--k': `${(k / 30) * 100}%` }} onClick={() => setOut(o ? out.filter((x) => x !== id) : [...out, id])}><span>{name}</span><small>{k}k</small></button>; })}</div>
      <LiveStats items={[[`${total},000`, 'tokens on every turn', total > 45 ? 'bad' : 'ok']]} />
      <p className="live-verdict" aria-live="polite">{lost.length ? <b className="live-tag is-bad">{{ goal: 'It does not know any more what to do.', rules: 'It changes the test to make it pass.', tried: 'It tries the same wrong idea again.', now: 'It must read the file again, or it guesses.', log2: 'It no longer sees the error that it should repair.' }[lost[0][0]]}</b> : total <= 45 ? <b className="live-tag is-ok">Only old results are gone. The agent can read them again if it must.</b> : 'Press a thing to throw it out.'}</p>
    </LiveDemo>
  );
}

/** Clearing often breaks the cache. Clearing never fills the window. */
export function CleanUpOften() {
  const [every, setEvery] = useState(1);
  const [cache, setCache] = useState(true);
  const opt = cache ? {} : { read: 1, write: 1 };
  const r = clearing(every, opt);
  const never = clearing(0, opt);
  const best = Math.min(...Array.from({ length: 20 }, (_, i) => clearing(i + 1, opt).cost));

  return (
    <LiveDemo label="Clean up often: old results and the prompt cache">
      <p><b>This agent throws out old tool results before every single turn. It looks tidy, and it is not the cheapest way.</b></p>
      <div className="cm-run" aria-hidden="true">{r.sizes.map((s, i) => <i key={i} style={{ height: `${(s / never.top) * 100}%` }} />)}</div>
      <LiveStats items={[[`${r.cost}k`, 'tokens to pay', r.cost <= best * 1.03 ? 'ok' : r.cost > best * 1.25 ? 'bad' : 'warn'], [`${never.cost}k`, 'without cleaning']]} />
      <LiveSlider label="Clean up every" value={every} show={every === 1 ? 'turn' : `${every} turns`} min={1} max={20} step={1} onChange={setEvery} />
      <LiveToggle on={!cache} onChange={(v) => setCache(!v)}>Without a prompt cache</LiveToggle>
      <p className="live-verdict" aria-live="polite">{!cache ? 'Without a cache, every token costs the same each turn. Then cleaning often is best.' : r.cost <= best * 1.03 ? <b className="live-tag is-ok">A good balance: the cache lives for some turns, and the pile stays small.</b> : every < 5 ? <b className="live-tag is-warn">Each cut changes the middle of the prompt. Everything after it must be paid at full price again.</b> : 'The cache is happy, but the pile grows between the cuts.'}</p>
      <p className="live-small">Height: size of each turn. 40 turns, 3,000 new tokens each, the last 3 results always stay. Reading from the cache costs a tenth here, and writing 1.25 times the normal price.</p>
    </LiveDemo>
  );
}

/** Choose what a long-term memory may hold. */
export function AMonthLater() {
  const [kept, setKept] = useState(MEMOS.map(() => true));
  const wrong = MEMOS.filter(([, keep], i) => keep !== kept[i]).length;

  return (
    <LiveDemo label="A month later: what an assistant should remember">
      <p><b>The assistant wrote down everything from a chat with Ada. A month later she comes back.</b> Decide what it should have kept.</p>
      <ul className="cm-memo">{MEMOS.map(([text, keep, yes, no], i) => <li key={text} className={kept[i] === keep ? 'is-ok' : 'is-bad'}>
        <button type="button" aria-pressed={kept[i]} onClick={() => setKept(kept.map((k, j) => (j === i ? !k : k)))}><span>{text}</span><b>{kept[i] ? 'kept' : 'not kept'}</b></button>
        <small>{kept[i] ? yes : no}</small>
      </li>)}</ul>
      <p className="live-verdict" aria-live="polite">{wrong ? <b className="live-tag is-bad">{wrong} {wrong === 1 ? 'choice causes' : 'choices cause'} trouble.</b> : <b className="live-tag is-ok">Wishes stay. Live data, secrets and strangers’ orders do not.</b>}</p>
    </LiveDemo>
  );
}
