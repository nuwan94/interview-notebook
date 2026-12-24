import { useEffect, useState } from 'react';
import { addLike, gossip, newTill, stepTill, total } from '../../sim/database.js';
import { LiveChoice, LiveDemo, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './DbDemos.css';

const TILL_MODES = [['plain', 'Read, then write'], ['atomic', 'One UPDATE statement'], ['lock', 'Lock the row'], ['version', 'Check a version']];
const NEXT = ['Read the balance', 'Save balance − 100', 'Done'];

/** The reader decides who acts next, and can lose or save £100. */
export function TwoCashiers() {
  const [mode, setMode] = useState('plain');
  const [s, setS] = useState(newTill);
  const over = s.ana.step === 2 && s.ben.step === 2;
  const pick = (m) => { setMode(m); setS(newTill()); };

  return (
    <LiveDemo label="Two cashiers: choose the order of steps on one account">
      <p><b>Two cashiers each pay out £100 from the same account.</b> You choose who acts next. Can you make the bank lose money?</p>
      <LiveChoice label="How they change the balance" options={TILL_MODES} value={mode} onChange={pick} />
      <LiveStats items={[[`£${s.balance}`, 'in the database', over ? (s.balance === 300 ? 'ok' : 'bad') : undefined]]} />
      <div className="db-two">
        {[['ana', 'Ana'], ['ben', 'Ben']].map(([who, name]) => (
          <div key={who} className={`db-card${s.lock === who ? ' is-lock' : ''}`}>
            <b>{name}{s.lock === who && ' holds the lock'}</b>
            <p aria-live="polite" className={s[who].wait ? 'is-wait' : undefined}>{s[who].says ?? 'Ready.'}</p>
            <button type="button" className="btn" disabled={s[who].step === 2} onClick={() => setS(stepTill(s, who, mode))}>
              {mode === 'atomic' && s[who].step === 0 ? 'Subtract 100' : NEXT[s[who].step]}
            </button>
          </div>
        ))}
      </div>
      <p className="live-verdict" aria-live="polite">
        {over && (s.balance === 300
          ? <b className="live-tag is-ok">£200 paid out, and the balance says so.</b>
          : <b className="live-tag is-bad">£200 paid out, but only £100 was subtracted. One update is lost.</b>)}
      </p>
      <button type="button" className="btn" onClick={() => setS(newTill())}>Start again</button>
    </LiveDemo>
  );
}

const PLUG = { step: 0, live: [500, 500], disk: [500, 500], off: false };

/** Cut the power in the middle of a transfer, with and without a transaction. */
export function PullThePlug() {
  const [tx, setTx] = useState(false);
  const [s, setS] = useState(PLUG);
  const steps = tx ? ['Take 100 from A', 'Add 100 to B', 'COMMIT'] : ['Take 100 from A', 'Add 100 to B'];
  const done = s.step === steps.length;
  const next = () => {
    const live = s.step === 0 ? [400, 500] : [400, 600];
    const saved = !tx || s.step === 2;
    setS({ ...s, step: s.step + 1, live, disk: saved ? live : s.disk });
  };
  const shown = s.off ? s.disk : s.live;
  const sum = shown[0] + shown[1];

  return (
    <LiveDemo label="Pull the plug: cut the power during a transfer">
      <p><b>Move £100 from A to B, and cut the power whenever you like.</b></p>
      <LiveChoice label="Transaction" options={[['no', 'No transaction'], ['yes', 'In a transaction']]} value={tx ? 'yes' : 'no'} onChange={(v) => { setTx(v === 'yes'); setS(PLUG); }} />
      <div className={`db-bars${s.off ? ' is-off' : ''}`}>
        {['A', 'B'].map((name, i) => (
          <div key={name}><b>{name}</b><div><i style={{ width: `${shown[i] / 7}%` }} /></div><span>£{shown[i]}</span></div>
        ))}
      </div>
      <LiveStats items={[[`£${sum}`, s.off ? 'in total after the restart' : 'in total', sum === 1000 ? undefined : s.off ? 'bad' : 'warn']]} />
      <p className="live-verdict" aria-live="polite">
        {s.off && (sum === 1000
          ? <b className="live-tag is-ok">{done ? 'The finished transfer survived.' : 'Nothing is half done. The unfinished work was undone.'}</b>
          : <b className="live-tag is-bad">£100 has disappeared, and nothing will bring it back.</b>)}
        {!s.off && done && <b className="live-tag is-ok">Finished. Try cutting the power now, or between the steps.</b>}
      </p>
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={done || s.off} onClick={next}>{steps[s.step] ?? 'Finished'}</button>
        <button type="button" className="btn" disabled={s.off} onClick={() => setS({ ...s, off: true })}>Cut the power</button>
        <button type="button" className="btn" onClick={() => setS(PLUG)}>Start again</button>
      </div>
    </LiveDemo>
  );
}

const NO_LIKES = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];

/** Three copies that keep answering while the network is cut, and agree again afterwards. */
export function LateCopies() {
  const [copies, setCopies] = useState(NO_LIKES);
  const [cut, setCut] = useState(false);
  const counts = copies.map(total);
  const same = counts.every((n) => n === counts[0]);

  useEffect(() => {
    const id = setTimeout(() => setCopies((c) => {
      const next = gossip(c, cut);
      return JSON.stringify(next) === JSON.stringify(c) ? c : next;
    }), 1500);
    return () => clearTimeout(id);
  }, [copies, cut]);

  return (
    <LiveDemo label="Late copies: add likes to three copies of one counter">
      <p><b>One like counter, kept in three places.</b> Add likes anywhere, then cut off Tokyo and add some more.</p>
      <div className="db-three">
        {['London', 'Paris', 'Tokyo'].map((city, i) => (
          <div key={city} className={`db-card${cut && i === 2 ? ' is-cut' : ''}`}>
            <b>{city}</b>
            <strong>{counts[i]}</strong>
            <button type="button" className="btn" aria-label={`Add a like in ${city}`} onClick={() => setCopies(addLike(copies, i))}>+1</button>
          </div>
        ))}
      </div>
      <p className="live-verdict" aria-live="polite">
        <b className={`live-tag is-${same ? 'ok' : 'warn'}`}>{same ? 'All copies agree.' : cut ? 'Tokyo is on its own, and still answers.' : 'The copies are catching up.'}</b>
      </p>
      <LiveToggle on={cut} onChange={setCut}>Cut the network to Tokyo</LiveToggle>
      <p className="live-small">Each copy counts its own likes and shares that count, so nothing is lost when they meet again. A bank balance with a limit cannot be merged like this.</p>
    </LiveDemo>
  );
}
