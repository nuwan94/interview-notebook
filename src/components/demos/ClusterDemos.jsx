import { useState } from 'react';
import { KEY_COUNT, placeKeys, quorum } from '../../sim/services.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './ServiceDemos.css';

const BANK = { north: 100, south: 100, paid: 0, refused: 0 };

/** Two halves of a bank share one account. Cut the cable and withdraw on both sides. */
export function CutTheCable() {
  const [cut, setCut] = useState(false);
  const [rule, setRule] = useState('answer');
  const [s, setS] = useState(BANK);
  const reset = () => setS(BANK);

  const take = (side) => {
    if (cut && rule === 'safe') return setS({ ...s, refused: s.refused + 1 });
    if (s[side] < 100) return setS({ ...s, refused: s.refused + 1 });
    return setS(cut ? { ...s, [side]: s[side] - 100, paid: s.paid + 100 } : { ...s, north: s.north - 100, south: s.south - 100, paid: s.paid + 100 });
  };

  return (
    <LiveDemo label="Cut the cable: consistency or availability">
      <p><b>One account with £100, copied to two cities.</b> Cut the cable, then withdraw £100 in both.</p>
      <LiveChoice label="When the cities cannot talk" options={[['answer', 'Keep answering'], ['safe', 'Refuse until they can talk']]} value={rule} onChange={(r) => { setRule(r); reset(); }} />
      <div className={`cl-link${cut ? ' is-cut' : ''}`}>
        {[['north', 'Leeds'], ['south', 'London']].map(([side, city]) => (
          <div key={side}><b>{city}</b><strong>£{s[side]}</strong><button type="button" className="btn" aria-label={`Withdraw £100 in ${city}`} onClick={() => take(side)}>Withdraw £100</button></div>
        ))}
      </div>
      <LiveStats items={[[`£${s.paid}`, 'paid out', s.paid > 100 ? 'bad' : undefined], [s.refused, s.refused === 1 ? 'customer refused' : 'customers refused', s.refused ? 'warn' : undefined]]} />
      <p className="live-verdict" aria-live="polite">
        {s.paid > 100 ? <b className="live-tag is-bad">Available, but wrong: the account had only £100.</b> : cut && rule === 'safe' && s.refused > 0 ? <b className="live-tag is-warn">Correct, but not available.</b> : cut ? 'The cities cannot see each other now.' : 'With the cable in place, both cities agree.'}
      </p>
      <LiveToggle on={cut} onChange={(v) => { setCut(v); reset(); }}>Cut the cable</LiveToggle>
    </LiveDemo>
  );
}

/** Choose how many copies a write reaches and a read asks. Shown for the unluckiest choice of copies. */
export function OverlapCopies() {
  const [w, setW] = useState(2);
  const [r, setR] = useState(2);
  const copies = quorum(5, w, r);
  const met = copies.filter((c) => c.written && c.asked).length;

  return (
    <LiveDemo label="Quorum: do reads and writes meet">
      <p><b>Five copies of a balance.</b> A write changes some of them. A read asks some of them. Will it see the change?</p>
      <div className="cl-copies" role="img" aria-label={`${met} copies are both written and asked`}>
        {copies.map((c, i) => (
          <div key={i} className={c.written && c.asked ? 'is-met' : undefined}><strong className={c.written ? 'is-new' : undefined}>{c.written ? '£80' : '£100'}</strong><span>{c.asked ? '▲ asked' : ''}</span></div>
        ))}
      </div>
      <p className="live-verdict" aria-live="polite"><b className={`live-tag is-${met ? 'ok' : 'bad'}`}>{met ? `The read always meets the new value: ${w} + ${r} is more than 5.` : `The read can miss the new value: ${w} + ${r} is not more than 5.`}</b></p>
      <LiveSlider label="Write to (W)" value={w} min={1} max={5} step={1} onChange={setW} />
      <LiveSlider label="Read from (R)" value={r} min={1} max={5} step={1} onChange={setR} />
      <p className="live-small">With these settings, writes still work with {5 - w} {5 - w === 1 ? 'copy' : 'copies'} down, and reads with {5 - r}. The picture shows the unluckiest choice of copies.</p>
    </LiveDemo>
  );
}

/** Real hashing of 120 keys. Add a server and see which keys must move. */
export function MoveTheKeys() {
  const [way, setWay] = useState('mod');
  const [servers, setServers] = useState(4);
  const before = placeKeys(servers, way);
  const after = placeKeys(servers + 1, way);
  const moved = before.filter((s, i) => s !== after[i]).length;

  return (
    <LiveDemo label="Move the keys: add a server to a cache">
      <p><b>120 cached customers on {servers} servers. You add one more.</b> Every red dot must be loaded again.</p>
      <LiveChoice label="How a key finds its server" options={[['mod', 'hash mod N'], ['ring', 'Consistent hashing']]} value={way} onChange={setWay} />
      <LiveStats items={[[`${Math.round((moved / KEY_COUNT) * 100)}%`, 'of the keys move', moved > KEY_COUNT / 2 ? 'bad' : 'ok'], [`${Math.round(100 / (servers + 1))}%`, 'would be a fair share']]} />
      <div className="cl-servers">
        {Array.from({ length: servers + 1 }, (_, s) => (
          <div key={s}><b>{s === servers ? 'new' : s + 1}</b><p aria-hidden="true">{after.map((to, i) => to === s && <i key={i} className={before[i] !== s ? 'is-bad' : undefined} />)}</p></div>
        ))}
      </div>
      <LiveSlider label="Servers before" value={servers} min={2} max={7} step={1} onChange={setServers} />
      <p className="live-small">The keys are really hashed. The ring uses 60 points for each server.</p>
    </LiveDemo>
  );
}
