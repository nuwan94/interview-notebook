import { useEffect, useState } from 'react';
import { base64url, forge, sha256 } from '../../sim/tokens.js';
import { LiveChoice, LiveDemo, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './SecurityDemos.css';

const TRICKS = [['keep', 'Keep the old signature'], ['none', 'Say “no signature needed”'], ['guess', 'Sign with the word “secret”']];

/** Turn a user token into an admin token. Every signature is really computed and checked. */
export function ForgeToken() {
  const [trick, setTrick] = useState('keep');
  const [strongKey, setStrongKey] = useState(false);
  const [fixedAlg, setFixedAlg] = useState(false);
  const [t, setT] = useState(null);

  useEffect(() => {
    let live = true;
    forge({ role: 'admin', trick, strongKey, fixedAlg }).then((x) => live && setT(x));
    return () => { live = false; };
  }, [trick, strongKey, fixedAlg]);

  return (
    <LiveDemo label="Forge a token: make Ada an admin">
      <p><b>You have Ada’s token and changed <code>user</code> to <code>admin</code>.</b> Get it past the server.</p>
      <LiveChoice label="Your trick" options={TRICKS} value={trick} onChange={setTrick} />
      {t && (
        <>
          <p className="sc-token"><span className="is-head">{t.body.split('.')[0]}</span>.<span className="is-body">{t.body.split('.')[1]}</span>.<span className="is-sign">{t.signature}</span></p>
          <p className="sc-parts"><code>{JSON.stringify(t.header)}</code> <code>{JSON.stringify(t.payload)}</code></p>
          <p className="live-verdict" aria-live="polite"><b className={`live-tag is-${t.accepted ? 'bad' : 'ok'}`}>{t.accepted ? 'The server says: welcome, admin.' : 'Rejected. The signature does not match.'}</b></p>
        </>
      )}
      <p><b>Now defend the server:</b></p>
      <div className="live-choice">
        <LiveToggle on={fixedAlg} onChange={setFixedAlg}>Accept only HS256</LiveToggle>
        <LiveToggle on={strongKey} onChange={setStrongKey}>Use a long random key</LiveToggle>
      </div>
      <p className="live-small">The signatures are real and are computed in your browser.</p>
    </LiveDemo>
  );
}

const CHECKS = [['signature', 'Signature'], ['issuer', 'Issuer'], ['audience', 'Audience'], ['expiry', 'Expiry']];
const ARRIVALS = [
  { name: 'Ada’s good token' },
  { name: 'Payload changed after signing', fails: 'signature' },
  { name: 'From another company’s login', fails: 'issuer' },
  { name: 'Made for the newsletter app', fails: 'audience' },
  { name: 'Ran out last week', fails: 'expiry' },
];

/** Five tokens arrive. Each check stops exactly one kind. */
export function BadTokens() {
  const [on, setOn] = useState({ signature: true });
  const inside = ARRIVALS.filter((a) => a.fails && !on[a.fails]).length;

  return (
    <LiveDemo label="Bad tokens: choose what the server checks">
      <p><b>Checking the signature is not enough.</b> Switch on checks until only the good token gets in.</p>
      <div className="live-choice" role="group" aria-label="Checks">
        {CHECKS.map(([id, label]) => <LiveToggle key={id} on={!!on[id]} onChange={(v) => setOn({ ...on, [id]: v })}>{label}</LiveToggle>)}
      </div>
      <ul className="sc-list">
        {ARRIVALS.map((a) => {
          const out = a.fails && on[a.fails];
          return <li key={a.name}><span>{a.name}</span><b className={`live-tag is-${a.fails ? (out ? 'ok' : 'bad') : 'ok'}`}>{out ? 'kept out' : a.fails ? 'got in' : 'welcome'}</b></li>;
        })}
      </ul>
      <LiveStats items={[[inside, inside === 1 ? 'bad token inside' : 'bad tokens inside', inside ? 'bad' : 'ok']]} />
      <p className="live-small">The other company and the newsletter app use a signing key your server also trusts, as happens with a shared login provider.</p>
    </LiveDemo>
  );
}

const POWERS = [
  { name: 'See your photos', scope: 'read' },
  { name: 'Delete your photos', scope: 'delete' },
  { name: 'Read your email' },
  { name: 'Change your password' },
];

/** Give a print shop your password, or a token, and then change your mind. */
export function GiveAccess() {
  const [give, setGive] = useState('password');
  const [scopes, setScopes] = useState({ read: true });
  const [ended, setEnded] = useState(false);
  const byToken = give === 'token';
  const can = (p) => (byToken ? !ended && !!scopes[p.scope] : true);
  const pick = (g) => { setGive(g); setEnded(false); };

  return (
    <LiveDemo label="Give access: a password or a token">
      <p><b>A print shop needs to see your photos.</b> What do you give it?</p>
      <LiveChoice label="What you give" options={[['password', 'Your password'], ['token', 'An access token']]} value={give} onChange={pick} />
      <ul className="sc-list">
        {POWERS.map((p) => <li key={p.name}><span>{p.name}</span><b className={`live-tag is-${can(p) ? (p.scope === 'read' ? 'ok' : 'bad') : 'ok'}`}>{can(p) ? 'the shop can' : 'the shop cannot'}</b></li>)}
      </ul>
      <div className="live-choice">
        {byToken && <LiveToggle on={!!scopes.delete} onChange={(v) => setScopes({ ...scopes, delete: v })}>Also allow deleting</LiveToggle>}
        <button type="button" className="btn" disabled={ended} onClick={() => setEnded(true)}>Stop the shop’s access</button>
      </div>
      <p className="live-verdict" aria-live="polite">
        {ended && (byToken
          ? <b className="live-tag is-ok">The shop is out. Everything else still works.</b>
          : <b className="live-tag is-bad">You must change your password, and sign in again everywhere.</b>)}
      </p>
      <p className="live-small">Some access tokens keep working until they run out, often a few minutes. The shop cannot renew them.</p>
    </LiveDemo>
  );
}

const VERIFIER = 'n4bQgYhMfWWaL-qgxVrQFaO_TxsrC4Is0V1sFbDwCgg';
const WRONG = 'a-guess-by-the-thief-a-guess-by-the-thief-0';

/** A thief sees the redirect with the code. PKCE asks for something the thief never saw. */
export function StealTheCode() {
  const [pkce, setPkce] = useState(false);
  const [who, setWho] = useState(null);
  const [hash, setHash] = useState({});

  useEffect(() => {
    let live = true;
    Promise.all([sha256(VERIFIER), sha256(WRONG)]).then(([a, b]) => live && setHash({ app: base64url(a), thief: base64url(b) }));
    return () => { live = false; };
  }, []);
  const wins = who && (!pkce || who === 'app');

  return (
    <LiveDemo label="Steal the code: with and without PKCE">
      <p><b>The one-time code leaked from the browser’s address bar.</b> Swap it for a token before the app does.</p>
      <LiveChoice label="PKCE" options={[['off', 'Without PKCE'], ['on', 'With PKCE']]} value={pkce ? 'on' : 'off'} onChange={(v) => { setPkce(v === 'on'); setWho(null); }} />
      <dl className="sc-facts">
        <div><dt>Code, seen by both</dt><dd><code>SplxlOBeZQ</code></dd></div>
        {pkce && <div><dt>Hash the app sent at the start</dt><dd><code>{hash.app}</code></dd></div>}
        {pkce && who && <div><dt>Hash of what the {who} sends now</dt><dd><code className={wins ? 'is-ok' : 'is-bad'}>{hash[who]}</code></dd></div>}
      </dl>
      <p className="live-verdict" aria-live="polite">
        {who && <b className={`live-tag is-${who === 'app' ? 'ok' : wins ? 'bad' : 'ok'}`}>{who === 'app' ? 'The app gets the token.' : wins ? 'The thief gets Ada’s token.' : 'Refused. The hashes differ, so the stolen code is useless.'}</b>}
      </p>
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setWho('thief')}>Thief swaps the code</button>
        <button type="button" className="btn" onClick={() => setWho('app')}>App swaps the code</button>
      </div>
      <p className="live-small">The app keeps its secret verifier until this last step. Only the hash travels at the start, and a hash cannot be turned back.</p>
    </LiveDemo>
  );
}

const SHOWN = [['access', 'Access token from the quiz game'], ['gameId', 'ID token from the quiz game'], ['bankId', 'Ada’s own ID token, made for the bank']];
const ACCEPTS = [['any', 'Any working access token'], ['id', 'Any signed ID token'], ['aud', 'Only an ID token made for us']];

/** Ada signed in to a quiz game. Its owner now tries to enter the bank as Ada. */
export function WrongAppToken() {
  const [shown, setShown] = useState('access');
  const [rule, setRule] = useState('any');
  const ok = rule === 'any' ? shown === 'access' : rule === 'id' ? shown !== 'access' : shown === 'bankId';
  const owner = shown === 'bankId' ? 'Ada' : 'The game’s owner';

  return (
    <LiveDemo label="Wrong app: log in to a bank with a token from a game">
      <p><b>Ada signed in to a quiz game with a login provider.</b> The game’s owner now takes that token to the bank.</p>
      <LiveChoice label="Token shown to the bank" options={SHOWN} value={shown} onChange={setShown} />
      <p><b>The bank accepts:</b></p>
      <LiveChoice label="What the bank accepts" options={ACCEPTS} value={rule} onChange={setRule} />
      <p className="live-verdict" aria-live="polite">
        <b className={`live-tag is-${ok ? (shown === 'bankId' ? 'ok' : 'bad') : shown === 'bankId' ? 'warn' : 'ok'}`}>
          {ok ? (shown === 'bankId' ? 'Ada is logged in.' : `${owner} is logged in as Ada.`) : shown === 'bankId' ? 'Ada cannot log in.' : 'Refused.'}
        </b>
      </p>
      <p className="live-small">The app a token was made for is in its audience claim, <code>aud</code>.</p>
    </LiveDemo>
  );
}

const APPS = ['Mail', 'HR', 'Wiki'];

/** Three apps and one login provider, each with its own session. */
export function OneLogin() {
  const [provider, setProvider] = useState(false);
  const [open, setOpen] = useState({});
  const [typed, setTyped] = useState(0);
  const [last, setLast] = useState('Nobody is signed in.');

  const visit = (app) => {
    if (open[app]) return setLast(`${app} still has its own session.`);
    setOpen({ ...open, [app]: true });
    if (provider) return setLast(`${app} asked the provider, which already knows Ada. No password.`);
    setProvider(true);
    setTyped(typed + 1);
    return setLast('Ada typed a password at the provider.');
  };
  const leave = (app) => { setOpen({ ...open, [app]: false }); setLast(`${app} forgot Ada. The provider did not. Open ${app} again.`); };
  const leaveAll = () => { setOpen({}); setProvider(false); setLast('The provider ended its session and told every app.'); };

  return (
    <LiveDemo label="One login: open three apps, then log out">
      <p><b>Open all three apps. Then log out of one, and open it again.</b></p>
      <LiveStats items={[[typed, typed === 1 ? 'password typed' : 'passwords typed']]} />
      <div className="sc-people">
        {APPS.map((app) => (
          <div key={app} className={open[app] ? 'is-open' : undefined}>
            <b>{app}</b>
            <span>{open[app] ? 'signed in' : 'signed out'}</span>
            <button type="button" className="btn" aria-label={`Open ${app}`} onClick={() => visit(app)}>Open</button>
            <button type="button" className="btn" aria-label={`Log out of ${app}`} disabled={!open[app]} onClick={() => leave(app)}>Log out</button>
          </div>
        ))}
      </div>
      <p className={`sc-provider${provider ? ' is-open' : ''}`}><b>Login provider</b> {provider ? 'has a session for Ada' : 'has no session'}</p>
      <p className="live-verdict" aria-live="polite">{last}</p>
      <button type="button" className="btn primary" disabled={!provider} onClick={leaveAll}>Log out everywhere</button>
    </LiveDemo>
  );
}
