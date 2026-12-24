import { useState } from 'react';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats } from './LiveDemo.jsx';
import './SecurityDemos.css';

const REQUESTS = [
  { who: 'No token', what: 'GET /statements/ada', answer: 401, why: 'You do not know who this is.' },
  { who: 'Ada’s token', what: 'GET /statements/ada', answer: 200, why: 'Known, and it is Ada’s own statement.' },
  { who: 'Ada’s token', what: 'GET /statements/ben', answer: 403, why: 'You know it is Ada. The statement is Ben’s.' },
  { who: 'Ada’s token, expired', what: 'GET /statements/ada', answer: 401, why: 'An expired token proves nothing. Ada must sign in again.' },
  { who: 'Ada’s token', what: 'DELETE /users/ben', answer: 403, why: 'Signing in does not make Ada an admin.' },
];
const CODES = [[200, '200 come in'], [401, '401 who are you?'], [403, '403 not allowed']];

/** The reader is the server and answers five requests. */
export function DoorCheck() {
  const [at, setAt] = useState(0);
  const [said, setSaid] = useState(null);
  const [score, setScore] = useState(0);
  const r = REQUESTS[at];
  const say = (code) => { setSaid(code); if (code === r.answer) setScore(score + 1); };
  const next = () => { setAt(at + 1); setSaid(null); };

  if (!r) {
    return (
      <LiveDemo label="Door check: be the server">
        <div className="sc-over">
          <strong>{score} of {REQUESTS.length}</strong>
          <p>401 asks “who are you?”. 403 means “I know, and the answer is no”.</p>
          <button type="button" className="btn primary" onClick={() => { setAt(0); setSaid(null); setScore(0); }}>Play again</button>
        </div>
      </LiveDemo>
    );
  }
  return (
    <LiveDemo label="Door check: be the server">
      <p><b>You are the server.</b> What do you answer? <small>{at + 1} of {REQUESTS.length}</small></p>
      <div className="sc-request"><b>{r.who}</b><code>{r.what}</code></div>
      <div className="live-choice" role="group" aria-label="Your answer">
        {CODES.map(([code, label]) => (
          <button key={code} type="button" className="chip" disabled={said !== null} aria-pressed={said === code} onClick={() => say(code)}>{label}</button>
        ))}
      </div>
      <div className="sc-turn" aria-live="polite">
        {said !== null && (
          <>
            <p><b className={`live-tag is-${said === r.answer ? 'ok' : 'bad'}`}>{said === r.answer ? 'Right.' : `It is ${r.answer}.`}</b> {r.why}</p>
            <button type="button" className="btn primary" onClick={next}>Next</button>
          </>
        )}
      </div>
    </LiveDemo>
  );
}

const HOUR = 60;
const STOLEN = 10;
const LOGOUT = 20;

/** A thief copies the login at minute 10. Ada logs out at minute 20. How long can the thief go on? */
export function LogOut() {
  const [kind, setKind] = useState('token');
  const [life, setLife] = useState(60);
  // tokens are renewed when they run out, so the stolen one is the token that was valid at minute 10
  const ends = (Math.floor(STOLEN / life) + 1) * life;
  const stop = kind === 'session' ? LOGOUT : Math.min(HOUR, ends);
  const after = Math.max(0, stop - LOGOUT);

  return (
    <LiveDemo label="Log out: how long a stolen login keeps working">
      <p><b>A thief copies Ada’s login. Later Ada logs out.</b> Is the thief out too?</p>
      <LiveChoice label="Login kind" options={[['token', 'Signed token'], ['session', 'Server session']]} value={kind} onChange={setKind} />
      <LiveStats items={[[`${after} min`, 'of access after the logout', after ? 'bad' : 'ok'], kind === 'session' ? ['1 lookup', 'on every request'] : ['0 lookups', 'per request']]} />
      <div className="sc-hour" role="img" aria-label={`The thief has access from minute ${STOLEN} to minute ${stop}`}>
        <i className="is-thief" style={{ left: `${(STOLEN / HOUR) * 100}%`, width: `${((stop - STOLEN) / HOUR) * 100}%` }} />
        <span style={{ left: `${(STOLEN / HOUR) * 100}%` }}>stolen</span>
        <span style={{ left: `${(LOGOUT / HOUR) * 100}%` }}>logout</span>
      </div>
      <div className="sc-axis"><span>0</span><span>60 min</span></div>
      {kind === 'token'
        ? <LiveSlider label="Token lives" value={life} show={`${life} min`} min={5} max={60} step={5} onChange={setLife} />
        : <p className="live-verdict">The server deletes its record, so the copied cookie stops working at once.</p>}
      <p className="live-small">Ada’s app gets a new token whenever the old one runs out. The thief has only the copied token.</p>
    </LiveDemo>
  );
}
