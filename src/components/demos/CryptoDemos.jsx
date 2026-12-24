import { useEffect, useState } from 'react';
import { bitsChanged, crackSeconds, humanTime, sha256 } from '../../sim/tokens.js';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './SecurityDemos.css';

const LOCKS = {
  shared: { name: 'the key Alice and Bob share', opens: ['Alice', 'Bob'], made: ['Alice', 'Bob'] },
  bobPublic: { name: 'Bob’s public key', opens: ['Bob'], made: ['Alice', 'Bob', 'Eve'] },
  alicePrivate: { name: 'Alice’s private key', opens: ['Alice', 'Bob', 'Eve'], made: ['Alice'] },
};

/** Lock one message with one of three keys, and see who can read it and who could have written it. */
export function WhoCanOpen() {
  const [key, setKey] = useState('bobPublic');
  const lock = LOCKS[key];
  const secret = !lock.opens.includes('Eve');
  const proof = lock.made.length === 1;

  return (
    <LiveDemo label="Who can open it: lock a message with one of three keys">
      <p><b>Alice sends Bob a message. Eve sees everything on the network.</b> Which key should Alice use?</p>
      <LiveChoice label="Key" options={[['shared', 'Their shared key'], ['bobPublic', 'Bob’s public key'], ['alicePrivate', 'Alice’s private key']]} value={key} onChange={setKey} />
      <div className="sc-people">
        {['Alice', 'Bob', 'Eve'].map((name) => (
          <div key={name} className={name === 'Eve' ? 'is-eve' : undefined}>
            <b>{name}</b>
            <span className={lock.opens.includes(name) ? 'is-yes' : undefined}>{lock.opens.includes(name) ? 'can read it' : 'sees noise'}</span>
            <span className={lock.made.includes(name) ? 'is-yes' : undefined}>{lock.made.includes(name) ? 'could have written it' : 'cannot have written it'}</span>
          </div>
        ))}
      </div>
      <p className="live-verdict" aria-live="polite">
        <b className={`live-tag is-${secret ? 'ok' : 'bad'}`}>{secret ? 'Secret' : 'Not secret'}</b>{' '}
        <b className={`live-tag is-${proof ? 'ok' : 'warn'}`}>{proof ? 'Proves that Alice wrote it' : key === 'shared' ? 'Bob knows it was Alice, but cannot prove it to others' : 'Anyone could have written it'}</b>
      </p>
      <p className="live-small">Everybody has the public keys. Using a private key this way is called signing. In practice you sign a hash, and keep the message secret with a second key.</p>
    </LiveDemo>
  );
}

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0'));
const FIRST = 'Pay Ben £10';

/** A real SHA-256 of whatever the reader types, compared with the first message. */
export function OneLetter() {
  const [text, setText] = useState(FIRST);
  const [hash, setHash] = useState(null);

  useEffect(() => {
    let live = true;
    Promise.all([sha256(FIRST), sha256(text)]).then(([a, b]) => live && setHash({ a, b }));
    return () => { live = false; };
  }, [text]);
  const bits = hash ? bitsChanged(hash.a, hash.b) : 0;

  return (
    <LiveDemo label="One letter: change a message and watch its hash">
      <p><b>Change one character</b> of “{FIRST}”.</p>
      <input className="sc-input" value={text} maxLength={60} aria-label="Message" onChange={(e) => setText(e.target.value)} />
      {hash && <p className="sc-hex">{hex(hash.b).map((h, i) => <span key={i} className={hash.a[i] === hash.b[i] ? 'is-same' : undefined}>{h}</span>)}</p>}
      <LiveStats items={[[bits, 'of 256 bits changed', bits ? 'warn' : 'ok']]} />
      <p className="live-small">This is a real SHA-256 made in your browser. Grey pairs are the same as before.</p>
    </LiveDemo>
  );
}

/** How long a stolen password table lasts, for two kinds of hash. */
export function CrackIt() {
  const [length, setLength] = useState(8);
  const [slow, setSlow] = useState(false);
  const time = crackSeconds(length, slow ? 'slow' : 'fast');
  const tone = time < 86400 * 30 ? 'bad' : time < 86400 * 365 * 10 ? 'warn' : 'ok';

  return (
    <LiveDemo label="Crack it: how long a stolen password hash resists">
      <p><b>A thief has your table of password hashes.</b> How long to try every password of this length?</p>
      <LiveStats items={[[humanTime(time), 'to try them all', tone]]} />
      <LiveSlider label="Password length" value={length} min={4} max={14} step={1} onChange={setLength} />
      <LiveToggle on={slow} onChange={setSlow}>Use a slow password hash (Argon2id, bcrypt)</LiveToggle>
      <p className="live-small">Random lower-case letters and digits. Example speeds: 10 billion tries a second for SHA-256, 10,000 for a slow hash. Real passwords are easier, because people choose words.</p>
    </LiveDemo>
  );
}
