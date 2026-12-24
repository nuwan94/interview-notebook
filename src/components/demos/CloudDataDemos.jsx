import { useEffect, useState } from 'react';
import { decide, nat, partitions, passes, refused, shelf } from '../../sim/cloud.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './CloudDemos.css';

const usd = (n) => `$${n < 100 ? n.toFixed(2).replace(/\.00$/, '') : Math.round(n).toLocaleString('en-GB')}`;

/** Three storage classes and how often you read the data. */
export function CheapestShelf() {
  const [reads, setReads] = useState(2);
  const rows = shelf(reads);
  const best = rows.reduce((a, b) => (b.total < a.total ? b : a));

  return (
    <LiveDemo label="Cheapest shelf: S3 storage classes">
      <p><b>The cheap class is the most expensive one here.</b> Change how often you read your files.</p>
      <div className="cu-shelf">{rows.map((r) => <div key={r.name} className={r === best ? 'is-best' : undefined}><small>{r.name}</small><span aria-hidden="true"><i style={{ width: `${(r.keep / 94) * 100}%` }} /><i className="is-read" style={{ width: `${(r.read / 94) * 100}%` }} /></span><b>{usd(r.total)}</b></div>)}</div>
      <LiveSlider label="You read all of it" value={reads} show={reads === 0 ? 'never' : reads < 0.7 ? `every ${Math.round(1 / reads)} months` : `${reads}× a month`} min={0} max={3} step={0.1} onChange={(v) => setReads(Math.round(v * 10) / 10)} />
      <p className="live-verdict" aria-live="polite"><b className="live-tag is-ok">{best.name} is the cheapest.</b> {best.name === 'Standard' ? 'You pay for keeping only.' : best.name === 'Standard-IA' ? 'About one read a month is still fine.' : 'Good for files that almost nobody opens.'}</p>
      <p className="live-small">1 TB for a month, about the US East prices, without request fees. Blue: keeping. Orange: reading.</p>
    </LiveDemo>
  );
}

/** Try to do something else with a presigned URL. */
export function BendTheUrl() {
  const [method, setMethod] = useState('PUT');
  const [key, setKey] = useState('ada');
  const [minute, setMinute] = useState(1);
  const expired = minute > 5;
  const same = method === 'PUT' && key === 'ada';
  const ok = same && !expired;

  return (
    <LiveDemo label="Bend the URL: what a presigned link allows">
      <p><b>Ada may upload one document. A thief copies the link.</b> What else can the thief do with it?</p>
      <LiveCode label="The request" lines={[[`${method} /docs/${key}/passport.pdf`, same ? undefined : 'warn', same ? '' : 'changed'], ['  ?X-Amz-Expires=300'], ['  &X-Amz-Signature=8f3c…', ok ? 'ok' : 'bad'], ['', undefined], [ok ? '200 OK' : '403 Forbidden', ok ? 'ok' : 'bad', ok ? '' : expired ? 'Request has expired' : 'SignatureDoesNotMatch']]} />
      <LiveChoice label="Action" options={[['PUT', 'Upload'], ['GET', 'Download'], ['DELETE', 'Delete']]} value={method} onChange={setMethod} />
      <LiveChoice label="File" options={[['ada', 'Ada’s file'], ['ben', 'Ben’s file']]} value={key} onChange={setKey} />
      <LiveSlider label="Minutes later" value={minute} min={0} max={10} step={1} onChange={setMinute} />
      <p className="live-verdict" aria-live="polite">{ok ? <b className="live-tag is-warn">This works for the thief too, as often as they like, until 5 minutes are over. So keep the time short.</b> : <b className="live-tag is-ok">{expired ? 'Too late. The time is part of the signature.' : 'Refused. The action and the file are part of the signature.'}</b>}</p>
    </LiveDemo>
  );
}

const SETUPS = {
  none: [5, 'You restore a backup. That takes long, and the last minutes are missing.', 'bad'],
  replica: [2, 'You promote the copy by hand. It was a little behind, so the newest payments are missing.', 'warn'],
  multi: [0, 'The standby takes over in one to two minutes. It had every payment before the customer saw “paid”.', 'ok'],
};
/** The database server dies. Which payments survive? */
export function KillThePrimary() {
  const [setup, setSetup] = useState('replica');
  const [paid, setPaid] = useState(8);
  const [dead, setDead] = useState(false);
  const [behind, text, tone] = SETUPS[setup];
  const gone = dead ? Math.min(paid, behind) : 0;

  return (
    <LiveDemo label="Kill the primary: a standby and a read replica">
      <p><b>Every square is a payment that a customer saw as “paid”.</b> Now the database server dies.</p>
      <div className="cu-pays" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} className={i >= paid ? undefined : i >= paid - gone ? 'is-gone' : 'is-paid'} />)}</div>
      <LiveStats items={[[dead ? gone : '–', 'payments lost', dead ? (gone ? 'bad' : 'ok') : undefined]]} />
      <div className="live-actions">
        <button type="button" className="btn" disabled={dead || paid === 16} onClick={() => setPaid(paid + 1)}>Take a payment</button>
        <button type="button" className="btn primary" onClick={() => { setDead(!dead); if (dead) setPaid(8); }}>{dead ? 'Start again' : 'Kill the server'}</button>
      </div>
      <LiveChoice label="Setup" options={[['none', 'One server'], ['replica', 'Read replica'], ['multi', 'Multi-AZ']]} value={setup} onChange={(v) => { setSetup(v); setDead(false); }} />
      <p className="live-verdict" aria-live="polite">{dead ? <b className={`live-tag is-${tone}`}>{text}</b> : ''}</p>
      <p className="live-small">Here, one payment comes in each minute, the replica is 2 payments behind, and the backup ends 5 minutes before.</p>
    </LiveDemo>
  );
}

/** Choose a partition key and look at the partitions. */
export function OneBusyPartition() {
  const [key, setKey] = useState('date');
  const [rate, setRate] = useState(4000);
  const parts = partitions(key, rate);
  const no = refused(parts);
  const top = 2000;

  return (
    <LiveDemo label="One busy partition: a key for a DynamoDB table">
      <p><b>The table has room for 8,000 writes a second. It refuses most of your 4,000.</b> Change the key.</p>
      <div className="cu-parts" aria-hidden="true">{parts.map((p, i) => <i key={i}><b className={p > 1000 ? 'is-bad' : undefined} style={{ height: `${Math.min(100, (p / top) * 100)}%` }} /></i>)}<span /></div>
      <LiveStats items={[[no.toLocaleString('en-GB'), 'writes refused each second', no ? 'bad' : 'ok']]} />
      <LiveChoice label="Partition key" options={[['date', 'The date'], ['shop', 'The shop'], ['id', 'The payment id']]} value={key} onChange={setKey} />
      <LiveSlider label="Writes a second" value={rate} show={rate.toLocaleString('en-GB')} min={500} max={7000} step={500} onChange={setRate} />
      <p className="live-verdict" aria-live="polite">{key === 'date' ? 'Every payment of today has the same key, so all go to one partition.' : key === 'shop' ? 'Many shops, but one of them has 40 percent of the sales.' : no ? 'Spread evenly. Now the table is really full.' : <b className="live-tag is-ok">Every key is different, so all partitions share the work.</b>}</p>
      <p className="live-small">Line: 1,000 writes a second, the limit of one partition. Drawn with 8 partitions.</p>
    </LiveDemo>
  );
}

const WHO = [['lb', 'The load balancer'], ['app', 'The app'], ['bad', 'A hacked server']];
/** Set two security group rules. */
export function CloseTheDoors() {
  const [app, setApp] = useState('any');
  const [db, setDb] = useState('any');
  const cells = [['app', app, 'lb'], ['db', db, 'app']];
  const works = passes(app, 'lb') && passes(db, 'app');
  const open = WHO.some(([w]) => (w !== 'lb' && w !== 'app' && passes(app, w)) || (w !== 'app' && passes(db, w)));

  return (
    <LiveDemo label="Close the doors: two security groups">
      <p><b>One small server in your network was hacked. It can reach the database.</b> Close every door that nobody needs.</p>
      <table className="cu-doors"><thead><tr><th scope="col">From</th><th scope="col">to the app</th><th scope="col">to the database</th></tr></thead>
        <tbody>{WHO.map(([w, name]) => <tr key={w}><th scope="row">{name}</th>{cells.map(([t, rule, need]) => { const yes = passes(rule, w); const own = t === w; return <td key={t} className={own ? undefined : yes === (need === w) ? 'is-ok' : 'is-bad'}>{own ? '–' : yes ? 'open' : 'closed'}</td>; })}</tr>)}</tbody></table>
      <p className="cu-label">The app accepts connections from</p>
      <LiveChoice label="Rule of the app" options={[['any', 'Anywhere'], ['lb', 'The load balancer group'], ['none', 'Nobody']]} value={app} onChange={setApp} />
      <p className="cu-label">The database accepts connections from</p>
      <LiveChoice label="Rule of the database" options={[['any', 'Anywhere'], ['app', 'The app group'], ['none', 'Nobody']]} value={db} onChange={setDb} />
      <p className="live-verdict" aria-live="polite">{!works ? <b className="live-tag is-bad">Too much. The bank does not work any more.</b> : open ? <b className="live-tag is-warn">It works, but doors are open that nobody needs.</b> : <b className="live-tag is-ok">Only the way that customers take is open. There is no list of addresses to maintain.</b>}</p>
    </LiveDemo>
  );
}

/** Traffic to S3 through a NAT gateway or an endpoint. */
export function TheNatBill() {
  const [s3, setS3] = useState(20);
  const [web, setWeb] = useState(1);
  const [endpoint, setEndpoint] = useState(false);
  const r = nat({ s3, web, endpoint });

  return (
    <LiveDemo label="The NAT bill: traffic to S3">
      <p><b>Your app only reads its own files from S3. Why does the network cost so much?</b></p>
      <LiveStats items={[[usd(r.hours + r.data), 'a month', r.data > 200 ? 'bad' : 'ok'], [usd(r.data), 'of it for traffic']]} />
      <LiveSlider label="To S3" value={s3} show={`${s3} TB`} min={0} max={50} step={1} onChange={setS3} />
      <LiveSlider label="To partners on the internet" value={web} show={`${web} TB`} min={0} max={10} step={1} onChange={setWeb} />
      <LiveToggle on={endpoint} onChange={setEndpoint}>Add a gateway endpoint for S3</LiveToggle>
      <p className="live-verdict" aria-live="polite">{endpoint ? <b className="live-tag is-ok">The S3 traffic goes around the NAT gateway. The endpoint is free, and it is one line in the route table.</b> : 'Every gigabyte to S3 goes through the NAT gateway, and it charges for each one.'}</p>
      <p className="live-small">Three NAT gateways, one for each zone, at $0.045 an hour and $0.045 a GB. About the US East prices, without the internet traffic fee.</p>
    </LiveDemo>
  );
}

const RULES = [['identity', 'The role’s policy allows it'], ['bucket', 'The bucket’s policy allows it'], ['scp', 'The organization’s guardrail allows it'], ['deny', 'One policy says Deny'], ['other', 'The bucket is in another account']];
/** The real order of an IAM decision. */
export function OneNoWins() {
  const [s, setS] = useState({ identity: true, bucket: true, scp: true, deny: true, other: false });
  const [ok, why] = decide(s);

  return (
    <LiveDemo label="One no wins: may this role read the file?">
      <p><b>This role is an administrator. It still cannot read the file.</b> Find out what decides.</p>
      <div className={`cu-gate ${ok ? 'is-ok' : 'is-bad'}`} aria-live="polite"><b>{ok ? 'Allowed' : 'Denied'}</b><span>{why}</span></div>
      <div className="cu-rules">{RULES.map(([id, text]) => <LiveToggle key={id} on={s[id]} onChange={(v) => setS({ ...s, [id]: v })}>{text}</LiveToggle>)}</div>
      <p className="live-small">Try this: switch Deny off. Then find the one switch that a second account makes necessary.</p>
    </LiveDemo>
  );
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const seal = async (key, data) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv, data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data) }; };
const load = (raw) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

/** Envelope encryption with the real AES-GCM of your browser. */
export function OpenTheEnvelope() {
  const [text, setText] = useState('Ada, account 4711, balance 250');
  const [who, setWho] = useState('app');
  const [on, setOn] = useState(true);
  const [box, setBox] = useState(null);
  const [out, setOut] = useState(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const master = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      const raw = crypto.getRandomValues(new Uint8Array(32));
      const file = await seal(await load(raw), new TextEncoder().encode(text));
      const key = await seal(master, raw);
      if (live) { setBox({ master, file, key }); setOut(null); }
    })().catch(() => live && setBox({ failed: true }));
    return () => { live = false; };
  }, [text]);

  const open = async () => {
    try {
      let raw;
      if (who === 'thief') raw = new Uint8Array(box.key.data).slice(0, 32);
      else if (!on) { setOut(['bad', 'KMS refuses. The key is switched off, so nobody can read the file, and you did not touch the file itself.']); return; }
      else raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.key.iv }, box.master, box.key.data);
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.file.iv }, await load(raw), box.file.data);
      setOut(['ok', new TextDecoder().decode(plain)]);
    } catch {
      setOut(['bad', 'Decryption failed. The thief has the locked file and the locked key, but the key that opens them never leaves KMS.']);
    }
  };

  return (
    <LiveDemo label="Open the envelope: a key that locks a key">
      <p><b>The disk holds two things: the locked file, and its locked key.</b> Who can open them?</p>
      <label className="cu-input">Your secret<input type="text" value={text} maxLength={60} onChange={(e) => setText(e.target.value)} /></label>
      <LiveCode label="On the disk" lines={box?.file ? [[`file ${hex(box.file.data).slice(0, 24)}…`], [`key  ${hex(box.key.data).slice(0, 24)}…`, 'warn', 'locked by KMS']] : [[box?.failed ? 'Your browser has no crypto here.' : 'locking…']]} />
      <LiveChoice label="Opened by" options={[['app', 'The app'], ['thief', 'A thief with the disk']]} value={who} onChange={(v) => { setWho(v); setOut(null); }} />
      <LiveToggle on={!on} onChange={(v) => { setOn(!v); setOut(null); }}>Switch the KMS key off</LiveToggle>
      <button type="button" className="btn primary" disabled={!box?.file} onClick={open}>Open the file</button>
      <p className="live-verdict" aria-live="polite">{out && <b className={`live-tag is-${out[0]}`}>{out[1]}</b>}</p>
      <p className="live-small">Real AES-256-GCM in your browser. Only the small key goes to KMS, never the file, so the file can be as big as you like. KMS itself is played by your browser.</p>
    </LiveDemo>
  );
}
