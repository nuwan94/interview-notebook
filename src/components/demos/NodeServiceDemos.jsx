import { useState } from 'react';
import { chain, fetchFor, openFile } from '../../sim/nodeOps.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './NodeDemos.css';

const THEFT = { ada: 1, thief: null, newest: 1, dead: false, said: null };
/** A copied refresh token, with and without rotation. */
export function StolenToken() {
  const [rotate, setRotate] = useState(false);
  const [s, setS] = useState(THEFT);
  const use = (who) => {
    const has = s[who];
    if (s.dead) return setS({ ...s, said: [who, 'bad', 'This login was ended. Log in again.'] });
    if (!rotate) return setS({ ...s, said: [who, who === 'thief' ? 'bad' : 'ok', who === 'thief' ? 'The thief is in, and nobody can tell. This works for weeks.' : 'Ada is in.'] });
    if (has !== s.newest) return setS({ ...s, dead: true, said: [who, 'ok', `Token ${has} was used before, so two people have a copy. The server ends the login for both.`] });
    return setS({ ...s, [who]: s.newest + 1, newest: s.newest + 1, said: [who, who === 'thief' ? 'warn' : 'ok', `${who === 'ada' ? 'Ada' : 'The thief'} is in and gets token ${s.newest + 1}. Token ${s.newest} is used up.`] });
  };
  const box = (who, name) => <div className={s.dead ? 'is-dead' : undefined}><b>{name}</b><span>{s[who] ? `token ${s[who]}` : 'no token'}</span><button type="button" className="btn primary" disabled={!s[who]} onClick={() => use(who)}>Use it</button></div>;

  return (
    <LiveDemo label="Stolen token: two people with one refresh token">
      <p><b>A thief copies Ada’s refresh token.</b> Let both of them use it, in any order.</p>
      <div className="nd-two">{box('ada', 'Ada')}{box('thief', 'Thief')}</div>
      <div className="live-actions">
        <button type="button" className="btn" disabled={!!s.thief || s.dead} onClick={() => setS({ ...s, thief: s.ada, said: null })}>Copy Ada’s token</button>
        <button type="button" className="btn" onClick={() => setS(THEFT)}>Start again</button>
      </div>
      <p className="live-verdict" aria-live="polite">{s.said && <b className={`live-tag is-${s.said[1]}`}>{s.said[2]}</b>}</p>
      <LiveToggle on={rotate} onChange={(v) => { setRotate(v); setS(THEFT); }}>Give out a new token at every use</LiveToggle>
    </LiveDemo>
  );
}

const MAILS = [['ada@bank.example', true], ['ben@bank.example', false], ['cleo@bank.example', true]];
/** A login page that tells strangers who is a customer. */
export function WhoIsACustomer() {
  const [same, setSame] = useState(false);
  const [dummy, setDummy] = useState(false);
  const leakText = !same;
  const leakTime = !dummy;

  return (
    <LiveDemo label="Who is a customer: what a login page gives away">
      <p><b>A stranger tries three email addresses with a wrong password.</b> Who is a customer? Change the server until they cannot know.</p>
      <ul className="nd-reqs is-wide">{MAILS.map(([m, known]) => <li key={m}><span>{m}</span><b>{same ? 'Wrong email or password' : known ? 'Wrong password' : 'Unknown email'}</b><small>{known || dummy ? '92 ms' : '4 ms'}</small></li>)}</ul>
      <LiveToggle on={same} onChange={setSame}>Same message for both</LiveToggle>
      <LiveToggle on={dummy} onChange={setDummy}>Hash the password even if the email is unknown</LiveToggle>
      <p className="live-verdict" aria-live="polite">{leakText ? <b className="live-tag is-bad">The text says it: Ada and Cleo are customers.</b> : leakTime ? <b className="live-tag is-warn">The text is the same, but look at the times. A hash is slow, and Ben’s answer came without one.</b> : <b className="live-tag is-ok">Same text, same time. The stranger learns nothing.</b>}</p>
      <p className="live-small">Example times. Real ones vary a little, so an attacker measures many times.</p>
    </LiveDemo>
  );
}

const FILES = ['report.pdf', '../../etc/passwd', '....//....//etc/passwd', 'old/../report.pdf'];
const GUARDS = { none: ['No check', 'const file = path.join(base, name)'], strip: ['Remove ../', "path.join(base, name.replaceAll('../', ''))"], resolve: ['Check the result', 'if (!isInside(base, path.resolve(base, name))) refuse()'] };
/** A file name that climbs out of its folder. */
export function ClimbOut() {
  const [name, setName] = useState(FILES[1]);
  const [guard, setGuard] = useState('none');
  const r = openFile(name, guard);

  return (
    <LiveDemo label="Climb out: a file name from a stranger">
      <p><b>Your server sends files from <code>/srv/files</code>. The visitor chooses the name.</b></p>
      <LiveChoice label="File name" options={FILES.map((f) => [f, f])} value={name} onChange={setName} />
      <LiveChoice label="Check" options={Object.entries(GUARDS).map(([k, g]) => [k, g[0]])} value={guard} onChange={setGuard} />
      <LiveCode label="The code" lines={[[GUARDS[guard][1], guard === 'resolve' ? 'ok' : 'warn']]} />
      <LiveCode label="The file" lines={[[r.path, r.served ? (r.inside ? 'ok' : 'bad') : 'off', r.served ? 'sent' : 'refused']]} />
      <p className="live-verdict" aria-live="polite">{!r.served ? <b className="live-tag is-ok">Refused. The server looked at where the path really ends.</b> : r.inside ? 'Fine, this file is inside the folder.' : <b className="live-tag is-bad">{guard === 'strip' ? 'Removing ../ from ....// leaves a new ../ behind.' : 'The name climbed out, and the server sent its own user list.'}</b>}</p>
    </LiveDemo>
  );
}

const URLS = [['https://api.partner.example/hook', 'A partner'], ['http://169.254.169.254/latest/meta-data', 'Cloud metadata'], ['http://2130706433/admin', 'A strange number'], ['https://cats.example/cat.png', 'A cat picture']];
/** Your server fetches a URL for a stranger. */
export function InsideJob() {
  const [url, setUrl] = useState(URLS[2][0]);
  const [guard, setGuard] = useState('words');
  const host = new URL(url).hostname;
  const r = fetchFor(url, guard);

  return (
    <LiveDemo label="Inside job: a URL from a stranger">
      <p><b>Your server loads any URL a user types in. It stands inside your network, and the user does not.</b></p>
      <LiveChoice label="URL" options={URLS} value={url} onChange={setUrl} />
      <LiveCode label="Where it goes" lines={[[url], [`host: ${host}`, host === '2130706433' || url.includes(host) ? undefined : 'warn', url.includes(host) ? '' : 'the same number'], [`address: ${r.ip}`, r.internal ? 'bad' : 'ok', r.internal ? 'inside' : 'outside']]} />
      <LiveChoice label="Check" options={[['none', 'No check'], ['words', 'Look for bad words in the URL'], ['address', 'Look up the address first']]} value={guard} onChange={setGuard} />
      <p className="live-verdict" aria-live="polite">{r.blocked ? <b className="live-tag is-ok">Blocked.</b> : r.internal ? <b className="live-tag is-bad">Your server opened an internal address for a stranger.{guard === 'words' ? ' The text looked harmless.' : ''}</b> : 'Fine. This address is on the public internet.'}</p>
      <p className="live-small">The names and addresses are examples. The safest rule is a list of hosts that you allow.</p>
    </LiveDemo>
  );
}

const BOXES = [['accounts', 'Your accounts', 80], ['cards', 'Your cards', 240], ['offers', 'Offers for you', 1400]];
/** A page built from three services with one deadline. */
export function OneSlowBox() {
  const [limit, setLimit] = useState(1500);
  const [down, setDown] = useState(false);
  const got = BOXES.map(([id, , ms]) => ms <= limit && !(down && id === 'cards'));
  const open = got[0];
  const wait = BOXES.reduce((m, [id, , ms]) => Math.max(m, down && id === 'cards' ? 20 : Math.min(ms, limit)), 0);

  return (
    <LiveDemo label="One slow box: a page from three services">
      <p><b>The start page needs three services. The offers take 1.4 seconds.</b> How long should everybody wait for them?</p>
      <div className="nd-page">{open ? BOXES.map(([id, title], i) => <div key={id} className={got[i] ? undefined : 'is-missing'}>{got[i] ? title : `${title}: not now`}</div>) : <div className="is-bad">Sorry, please try again.</div>}</div>
      <LiveStats items={[[`${wait} ms`, 'until the page opens', wait > 500 ? 'bad' : 'ok']]} />
      <LiveSlider label="Deadline" value={limit} show={`${limit} ms`} min={50} max={1500} step={50} onChange={setLimit} />
      <LiveToggle on={down} onChange={setDown}>The card service is down</LiveToggle>
      <p className="live-verdict" aria-live="polite">{!open ? <b className="live-tag is-bad">Too strict. Without the accounts there is no page.</b> : got.every(Boolean) ? 'Complete, but everybody waits for the offers.' : <b className="live-tag is-ok">Fast, with a gap that nobody minds.</b>}</p>
    </LiveDemo>
  );
}

/** Services that go on working for a user who left. */
export function NobodyWaits() {
  const [patience, setPatience] = useState(2);
  const [share, setShare] = useState(false);
  const bars = chain(patience, share);
  const waste = bars.reduce((s, b) => s + Math.max(0, b.to - patience), 0);

  return (
    <LiveDemo label="Nobody waits: work after the user has left">
      <p><b>One request goes through three services to a slow query.</b> The user gives up. Who still works?</p>
      <div className="nd-lanes is-tall" aria-hidden="true">
        <span className="nd-line" style={{ left: `${(patience / 6) * 100}%` }} />
        {bars.map((b) => <div key={b.name}><i style={{ left: `${(b.from / 6) * 100}%`, width: `${(Math.max(0, Math.min(b.to, patience) - b.from) / 6) * 100}%` }} />{b.to > patience && <i className="is-bad" style={{ left: `${(patience / 6) * 100}%`, width: `${((b.to - patience) / 6) * 100}%` }} />}<small className="is-name">{b.name}</small></div>)}
      </div>
      <LiveStats items={[[`${waste.toFixed(1)} s`, 'of work for nobody', waste ? 'bad' : 'ok']]} />
      <LiveSlider label="The user waits" value={patience} show={`${patience.toFixed(1)} s`} min={1} max={6} step={0.5} onChange={setPatience} />
      <p className="live-verdict" aria-live="polite">{!waste && !share ? 'This user waited long enough.' : waste ? 'Every service has its own long timeout. Nobody told them that the user is gone.' : <b className="live-tag is-ok">The time left travels with the request, so everybody stops together.</b>}</p>
      <LiveToggle on={share} onChange={setShare}>Pass the remaining time along</LiveToggle>
    </LiveDemo>
  );
}
