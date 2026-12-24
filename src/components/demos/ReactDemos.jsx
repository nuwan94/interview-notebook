import { memo, useCallback, useEffect, useState } from 'react';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveStats, LiveToggle } from './LiveDemo.jsx';
import { useRenderCount } from './useRenderCount.js';
import './ReactDemos.css';

/** Three setCount calls in one click. */
export function AddThree() {
  const [count, setCount] = useState(0);
  const [fn, setFn] = useState(false);
  const [clicks, setClicks] = useState(0);
  const go = () => {
    if (fn) { setCount((c) => c + 1); setCount((c) => c + 1); setCount((c) => c + 1); } else { setCount(count + 1); setCount(count + 1); setCount(count + 1); }
    setClicks(clicks + 1);
  };
  const line = fn ? 'setCount((c) => c + 1)' : 'setCount(count + 1)';

  return (
    <LiveDemo label="Add three: three updates in one click">
      <p><b>This button adds one, three times.</b> Press it.</p>
      <LiveCode label="The click handler" lines={[1, 2, 3].map((n) => [line, clicks ? (fn ? 'ok' : 'warn') : undefined, !clicks ? '' : fn ? 'adds 1' : `asks for ${count}`])} />
      <button type="button" className="btn primary" onClick={go}>Add three</button>
      <LiveStats items={[[count, 'count', clicks ? (fn ? 'ok' : 'bad') : undefined]]} />
      <p className="live-verdict" aria-live="polite">{clicks > 0 && (fn ? 'Each update starts from the result of the one before.' : 'It went up by one. During one render, count is a fixed number, so all three lines ask for the same thing.')}</p>
      <LiveToggle on={fn} onChange={(v) => { setFn(v); setCount(0); setClicks(0); }}>Use the updater form</LiveToggle>
    </LiveDemo>
  );
}

function NoteRow({ name }) {
  const [note, setNote] = useState(name === 'Ada' ? 'pays late' : '');
  return <li><b>{name}</b><input value={note} onChange={(e) => setNote(e.target.value)} aria-label={`Note about ${name}`} placeholder="note" /></li>;
}

/** Real rows with state. The key decides whose note it is. */
export function WhoseNote() {
  const [byId, setById] = useState(false);
  const [list, setList] = useState(['Ada', 'Ben']);
  const names = ['Cleo', 'Dan', 'Eve'];
  const added = list.length - 2;

  return (
    <LiveDemo label="Whose note: a list with the wrong key">
      <p><b>The note belongs to Ada.</b> Add a person at the top and look at the note.</p>
      <LiveCode label="The list" lines={[[byId ? 'people.map((p) => <Row key={p.id} … />)' : 'people.map((p, i) => <Row key={i} … />)', byId ? 'ok' : 'warn']]} />
      <ul className="rx-rows" key={byId ? 'id' : 'index'}>{list.map((n, i) => <NoteRow key={byId ? n : i} name={n} />)}</ul>
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={added === 3} onClick={() => setList([names[added], ...list])}>Add at the top</button>
        <button type="button" className="btn" onClick={() => setList(['Ada', 'Ben'])} disabled={!added}>Remove them</button>
      </div>
      <p className="live-verdict" aria-live="polite">{added > 0 && (byId ? <b className="live-tag is-ok">Ada kept the note. The key follows the person.</b> : <b className="live-tag is-bad">{list[0]} has Ada’s note. For React, row 0 is still row 0.</b>)}</p>
      <LiveToggle on={byId} onChange={(v) => { setById(v); setList(['Ada', 'Ben']); }}>Use the person’s id as the key</LiveToggle>
    </LiveDemo>
  );
}

function Ticker({ updater }) {
  const [count, setCount] = useState(0);
  const [ticks, setTicks] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setTicks((t) => t + 1);
      if (updater) setCount((c) => c + 1); else setCount(count + 1);
    }, 600);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <LiveStats items={[[ticks, 'times the timer fired'], [count, 'count', ticks > 1 ? (updater ? 'ok' : 'bad') : undefined]]} />
      <p className="live-verdict" aria-live="polite">{ticks > 1 && (updater ? 'Now the timer needs no old value. React hands it the newest one.' : 'The timer still holds the count of the first render: 0. So it sets 0 + 1 for ever.')}</p>
    </>
  );
}

/** A real interval with a stale closure. */
export function StuckCounter() {
  const [on, setOn] = useState(false);
  const [updater, setUpdater] = useState(false);

  return (
    <LiveDemo label="Stuck counter: a timer in an effect">
      <p><b>This effect should count up for ever.</b> Start it.</p>
      <LiveCode label="The effect" lines={[['useEffect(() => {'], ['  const id = setInterval(() => {'], [updater ? '    setCount((c) => c + 1)' : '    setCount(count + 1)', updater ? 'ok' : 'warn'], ['  }, 600)'], ['  return () => clearInterval(id)'], ['}, [])']]} />
      <button type="button" className="btn primary" onClick={() => setOn(!on)}>{on ? 'Stop' : 'Start'}</button>
      {on ? <Ticker key={String(updater)} updater={updater} /> : <><LiveStats items={[[0, 'times the timer fired'], [0, 'count']]} /><p className="live-verdict" /></>}
      <LiveToggle on={updater} onChange={setUpdater}>Use the updater form</LiveToggle>
    </LiveDemo>
  );
}

const PEOPLE = { Ada: [1600, '£120'], Ben: [500, '£940'] };
function Balance({ who, clean, onLoad }) {
  const [got, setGot] = useState(null);
  useEffect(() => {
    let ignore = false;
    setGot(null);
    setTimeout(() => { if (!ignore) { setGot(who); onLoad(who); } }, PEOPLE[who][0]);
    return clean ? () => { ignore = true; } : undefined;
  }, [who, clean, onLoad]);
  return <div className="rx-card"><b>{who}</b>{got ? <span className={got === who ? 'is-ok' : 'is-bad'}>{PEOPLE[got][1]}</span> : <span className="is-wait">loading…</span>}</div>;
}

/** A slow answer arrives after a fast one. */
export function OldAnswer() {
  const [who, setWho] = useState('Ben');
  const [clean, setClean] = useState(false);
  const [last, setLast] = useState(null);
  const onLoad = useCallback((w) => setLast(w), []);
  const wrong = last && last !== who;

  return (
    <LiveDemo label="Old answer: two requests in the wrong order">
      <p><b>Ada’s data takes 1.6 s, Ben’s takes 0.5 s.</b> Press Ada, then quickly Ben. Wait two seconds.</p>
      <LiveChoice label="Person" options={[['Ada', 'Ada'], ['Ben', 'Ben']]} value={who} onChange={(n) => { setWho(n); setLast(null); }} />
      <Balance key={String(clean)} who={who} clean={clean} onLoad={onLoad} />
      <p className="live-verdict" aria-live="polite">{wrong ? <b className="live-tag is-bad">This is {last}’s money under {who}’s name. The old answer came last and won.</b> : last ? `Ben has £940, Ada has £120.` : ''}</p>
      <LiveToggle on={clean} onChange={(v) => { setClean(v); setLast(null); }}>Ignore the old request in the cleanup</LiveToggle>
    </LiveDemo>
  );
}

function ChildBody() { const n = useRenderCount(); return <div className="rx-box"><small>child</small><b ref={n}>1</b><small>renders</small></div>; }
/* eslint-disable no-unused-vars */
function PlainChild({ onPick }) { return <ChildBody />; }
const MemoChild = memo(({ onPick }) => <ChildBody />);
/* eslint-enable no-unused-vars */
function MemoParent({ way }) {
  const [n, setN] = useState(0);
  const stable = useCallback(() => {}, []);
  const Child = way === 'plain' ? PlainChild : MemoChild;
  return (
    <>
      <div className="rx-tree"><div className="rx-box"><small>parent</small><b>{n + 1}</b><small>renders</small></div><Child onPick={way === 'both' ? stable : () => {}} /></div>
      <button type="button" className="btn primary" onClick={() => setN(n + 1)}>Render the parent</button>
      <p className="live-verdict" aria-live="polite">{n > 0 && { plain: 'The child renders with its parent, although nothing changed for it.', memo: <b className="live-tag is-bad">memo did not help. () =&gt; … makes a new function each time, so the prop “changed”.</b>, both: <b className="live-tag is-ok">Same function, same props. The child is skipped.</b> }[way]}</p>
    </>
  );
}
const MEMO = { plain: ['No memo', '<Child onPick={() => pick(id)} />', 'const Child = function …'], memo: ['memo', '<Child onPick={() => pick(id)} />', 'const Child = memo(…)'], both: ['memo + useCallback', '<Child onPick={onPick} />', 'const Child = memo(…)'] };

/** memo compares props, and an inline function is always new. */
export function MemoAlone() {
  const [way, setWay] = useState('memo');
  return (
    <LiveDemo label="memo alone: why the child still renders">
      <p><b>The child is wrapped in <code>memo</code>, so it should be skipped.</b> Render the parent a few times.</p>
      <LiveChoice label="Use" options={Object.entries(MEMO).map(([k, m]) => [k, m[0]])} value={way} onChange={setWay} />
      <LiveCode label="The code" lines={[[MEMO[way][2]], ...(way === 'both' ? [['const onPick = useCallback(…, [id])', 'ok']] : []), [MEMO[way][1], way === 'memo' ? 'warn' : undefined]]} />
      <MemoParent key={way} way={way} />
    </LiveDemo>
  );
}
