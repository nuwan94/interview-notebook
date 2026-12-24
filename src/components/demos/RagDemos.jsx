import { useState } from 'react';
import { PAGES, PLACES, RULES, answer, byMeaning, byWords, found, fuse } from '../../sim/retrieval.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './RagDemos.css';

const ASKS = ['Someone took my wallet', 'E-4711', 'Is it expensive to pay in dollars?'];
/** The same question, searched by words, by meaning and by both. */
export function WordsOrMeaning() {
  const [how, setHow] = useState('words');
  const [text, setText] = useState(ASKS[0]);
  const w = byWords(text), m = byMeaning(text);
  const list = (how === 'words' ? w : how === 'meaning' ? m : fuse(w, m)).slice(0, 3);

  return (
    <LiveDemo label="Words or meaning: search six help pages">
      <p><b>The help has a page about stolen cards. This search does not find it.</b> Change how it searches, then try the other questions.</p>
      <label className="rg-input">Question<input type="text" value={text} maxLength={60} onChange={(e) => setText(e.target.value)} /></label>
      <div className="live-actions">{ASKS.map((a) => <button key={a} type="button" className="chip" aria-pressed={text === a} onClick={() => setText(a)}>{a}</button>)}</div>
      <LiveChoice label="Search by" options={[['words', 'Words'], ['meaning', 'Meaning'], ['both', 'Both']]} value={how} onChange={setHow} />
      <ol className="rg-hits" aria-live="polite">{list.length ? list.map((r) => <li key={r.id}><b>{PAGES[r.id][0]}</b><small>{PAGES[r.id][1]}</small></li>) : <li className="is-none"><b>Nothing found</b><small>No page contains one of these words.</small></li>}</ol>
      <p className="live-small">Both searches really run here. The meaning search knows only about 70 words, sorted by hand into 11 topics. A real embedding model learned this from a huge amount of text.</p>
    </LiveDemo>
  );
}

const SAID = {
  right: ['ok', '“Nothing. The 5 euros are not for Premium customers.”', 'Correct. Price and exception are in one piece.'],
  wrong: ['bad', '“5 euros.”', 'Wrong, and it sounds sure. The exception was cut off, and the model cannot know that.'],
  half: ['warn', '“Premium customers pay nothing for it.”', 'For what? The word “it” points to a sentence in another piece.'],
  none: ['bad', '“I could not find that.”', 'No piece holds a complete rule.'],
};
/** Cut a page into pieces and send the best one to the model. */
export function CutThePage() {
  const [size, setSize] = useState(14);
  const [overlap, setOverlap] = useState(0);
  const lap = Math.min(overlap, size - 4);
  const r = answer(size, lap);
  const [tone, said, why] = SAID[r.kind];

  return (
    <LiveDemo label="Cut the page: chunk size and overlap">
      <p><b>What does a Premium customer pay for a transfer to another country?</b> Only the best piece goes to the model.</p>
      <p className="rg-page">{RULES.map((w, i) => { const inside = i >= r.best[0] && i <= r.best[1]; const cut = r.all.some(([a]) => a === i && i > 0); return <span key={i} className={`${inside ? 'is-in' : ''} ${cut ? 'is-cut' : ''}`}>{w} </span>; })}</p>
      <LiveSlider label="Words in a piece" value={size} min={6} max={42} step={1} onChange={setSize} />
      <LiveSlider label="Overlap" value={lap} show={`${lap} words`} min={0} max={20} step={1} onChange={setOverlap} />
      <LiveCode label="Answer" lines={[[said, tone]]} />
      <p className="live-verdict" aria-live="polite"><b className={`live-tag is-${tone}`}>{why}</b></p>
      <p className="live-small">Marked: the piece that shares the most words with the question. Lines: where a piece starts. The answers are written by hand, and the cutting and the search are real.</p>
    </LiveDemo>
  );
}

/** Three pieces are needed. How many do you send? */
export function HowManyPieces() {
  const [k, setK] = useState(3);
  const [rerank, setRerank] = useState(false);
  const places = PLACES[rerank ? 'rerank' : 'first'];
  const n = found(k, rerank);

  return (
    <LiveDemo label="How many pieces: top results and reranking">
      <p><b>The answer needs three pieces. The search returned 30, best guess first.</b> How many do you send to the model?</p>
      <div className="rg-pieces" aria-hidden="true">{Array.from({ length: 30 }, (_, i) => <i key={i} className={`${i < k ? 'is-sent' : ''} ${places.includes(i + 1) ? 'is-need' : ''}`} />)}</div>
      <LiveStats items={[[`${n} of 3`, 'needed pieces sent', n === 3 ? 'ok' : 'bad'], [(k * 400).toLocaleString('en-GB'), 'tokens to pay each time', k > 10 ? 'warn' : undefined]]} />
      <LiveSlider label="Pieces to send" value={k} min={1} max={30} step={1} onChange={setK} />
      <LiveToggle on={rerank} onChange={setRerank}>Sort the 30 again with a reranker</LiveToggle>
      <p className="live-verdict" aria-live="polite">{n < 3 ? <b className="live-tag is-bad">The model does not see everything. It answers from what it has.</b> : k <= 6 ? <b className="live-tag is-ok">All three, with little else around them.</b> : `All three, together with ${k - 3} pieces that do not help.`}</p>
      <p className="live-small">Green: needed. Framed: sent. Example places, with 400 tokens for each piece.</p>
    </LiveDemo>
  );
}

const CASES = [
  ['Card fees abroad: “Paying in another currency costs 2 percent.”', 'About two weeks.', 'search', 'The right page never arrived, so a better prompt cannot help. The model should also have said that it does not know.'],
  ['Lost card: “A new card arrives in five days.”', 'About two weeks.', 'model', 'The right piece was there, and the answer ignores it. Work on the prompt or the model.'],
  ['Lost card (2019): “A new card arrives in two weeks.”', 'About two weeks.', 'docs', 'Search and model did their job. The page is old, and somebody must update or remove it.'],
];
/** One wrong answer with three different causes. */
export function WhichHalfBroke() {
  const [i, setI] = useState(0);
  const [pick, setPick] = useState(null);
  const [piece, said, right, why] = CASES[i];
  const ok = pick === right;

  return (
    <LiveDemo label="Which half broke: find the cause of a wrong answer">
      <p><b>“How long does a new card take?” The truth is five days. The answer is wrong.</b> What do you repair?</p>
      <p className="rg-count">Case {i + 1} of {CASES.length}</p>
      <dl className="rg-case"><dt>Sent to the model</dt><dd>{piece}</dd><dt>Answer</dt><dd>{said}</dd></dl>
      <LiveChoice label="Repair" options={[['search', 'The search'], ['model', 'The prompt or model'], ['docs', 'The document']]} value={pick} onChange={setPick} />
      <p className="live-verdict" aria-live="polite">{pick && <b className={`live-tag is-${ok ? 'ok' : 'bad'}`}>{ok ? why : 'Look again at what was sent to the model.'}</b>}</p>
      <button type="button" className="btn" disabled={!ok} onClick={() => { setI((i + 1) % CASES.length); setPick(null); }}>{i === CASES.length - 1 ? 'Start again' : 'Next case'}</button>
    </LiveDemo>
  );
}
