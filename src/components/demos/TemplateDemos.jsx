import { useState } from 'react';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './CloudDemos.css';

const EDITS = {
  tag: { name: 'Add a tag', code: '+ tags = { team = "payments" }', plan: [['~ aws_db_instance.main', 'warn', 'update in-place']], sum: '0 to add, 1 to change, 0 to destroy' },
  size: { name: 'Bigger server', code: '~ instance_class = "db.r6g.xlarge"', plan: [['~ aws_db_instance.main', 'warn', 'update in-place']], sum: '0 to add, 1 to change, 0 to destroy' },
  crypt: { name: 'Encrypt the disk', code: '~ storage_encrypted = true', plan: [['-/+ aws_db_instance.main', 'bad', 'must be replaced'], ['    storage_encrypted', 'bad', 'forces replacement']], sum: '1 to add, 0 to change, 1 to destroy', kills: true },
  name: { name: 'Rename the block', code: '~ resource "aws_db_instance" "bank"', plan: [['- aws_db_instance.main', 'bad', 'will be destroyed'], ['+ aws_db_instance.bank', 'ok', 'will be created']], sum: '1 to add, 0 to change, 1 to destroy', kills: true },
};
/** Small edits, and one of them deletes the database. */
export function ReadThePlan() {
  const [id, setId] = useState('tag');
  const [moved, setMoved] = useState(false);
  const [guard, setGuard] = useState(false);
  const [done, setDone] = useState(false);
  const pick = (fn) => (v) => { fn(v); setDone(false); };
  const e = id === 'name' && moved ? { ...EDITS.name, plan: [['  aws_db_instance.main', 'ok', 'has moved to .bank']], sum: '0 to add, 0 to change, 0 to destroy', kills: false } : EDITS[id];
  const stop = e.kills && guard;

  return (
    <LiveDemo label="Read the plan: small edits to a database">
      <p><b>Four small edits. Two of them delete the customers.</b> Read the plan before you apply it.</p>
      <LiveChoice label="Edit" options={Object.entries(EDITS).map(([k, x]) => [k, x.name])} value={id} onChange={pick(setId)} />
      <LiveCode label="Edit and plan" lines={[[e.code], [''], ...e.plan, stop ? ['Error: Instance cannot be destroyed', 'bad'] : [`Plan: ${e.sum}`]]} />
      <button type="button" className="btn primary" disabled={stop} onClick={() => setDone(true)}>Apply</button>
      <LiveStats items={[[done && e.kills ? '0' : '2,000,000', 'customers in the database', done && e.kills ? 'bad' : 'ok']]} />
      <p className="live-verdict" aria-live="polite">{stop ? <b className="live-tag is-ok">prevent_destroy stopped you.</b> : done ? (e.kills ? <b className="live-tag is-bad">You have a new, empty database. Terraform did what the plan said.</b> : <b className="live-tag is-ok">The data is still there.</b>) : ''}</p>
      {id === 'name' && <LiveToggle on={moved} onChange={pick(setMoved)}>Add a moved block</LiveToggle>}
      <LiveToggle on={guard} onChange={pick(setGuard)}>Set prevent_destroy</LiveToggle>
      <p className="live-small">The plans are shortened. A bigger server means a short restart.</p>
    </LiveDemo>
  );
}

const ports = (list) => list.join(', ') || 'none';
/** Code, state and the real cloud, after a change by hand. */
export function SomebodyClicked() {
  const [s, setS] = useState({ code: ['443'], state: ['443'], real: ['443'], plan: null });
  const same = (a, b) => ports(a) === ports(b);
  const diff = !same(s.code, s.real);
  const plan = !diff ? [['No changes.', 'ok']] : s.real.includes('22') ? [['~ aws_security_group.app', 'warn'], ['    - port 22', 'bad', 'close it']] : [['~ aws_security_group.app', 'warn'], ['    + port 22', 'ok', 'open it']];

  return (
    <LiveDemo label="Somebody clicked: code, state and the real cloud">
      <p><b>At night, somebody opens port 22 by hand in the console.</b> What does Terraform do about it?</p>
      <div className="cu-three">{[['code', 'Your code'], ['state', 'The state file'], ['real', 'The real cloud']].map(([k, name]) => <div key={k} className={same(s[k], s.real) ? undefined : 'is-bad'}><small>{name}</small><b>{ports(s[k])}</b></div>)}</div>
      <div className="cu-steps">
        <button type="button" className="btn" disabled={s.real.includes('22')} onClick={() => setS({ ...s, real: ['22', '443'], plan: null })}>Open 22 by hand</button>
        <button type="button" className="btn" onClick={() => setS({ ...s, code: s.code.includes('22') ? ['443'] : ['22', '443'], plan: null })}>{s.code.includes('22') ? 'Take 22 out of the code' : 'Write 22 into the code'}</button>
        <button type="button" className="btn primary" onClick={() => setS({ ...s, plan })}>plan</button>
        <button type="button" className="btn primary" onClick={() => setS({ ...s, state: s.code, real: s.code, plan: null })}>apply</button>
      </div>
      <LiveCode label="Plan" lines={s.plan ?? [['', undefined], ['', undefined]]} />
      <p className="live-verdict" aria-live="polite">{s.plan ? (diff ? 'The plan compares your code with the real cloud. You decide: apply the code, or change the code.' : 'All the same. Nothing to do.') : diff ? <b className="live-tag is-warn">Code and cloud differ, and nobody knows until somebody runs a plan.</b> : ''}</p>
    </LiveDemo>
  );
}

const ACTIONS = [['stack', 'Delete the stack'], ['line', 'Remove it from the template'], ['key', 'Change its key']];
/** What two policies protect. */
export function KeepTheData() {
  const [act, setAct] = useState('key');
  const [del, setDel] = useState(true);
  const [rep, setRep] = useState(false);
  const kept = act === 'key' ? rep : del;

  return (
    <LiveDemo label="Keep the data: two policies in CloudFormation">
      <p><b>The table has <code>DeletionPolicy: Retain</code>. One of these three still deletes it.</b></p>
      <LiveChoice label="You do this" options={ACTIONS} value={act} onChange={setAct} />
      <LiveCode label="template.yaml" lines={[['PaymentsTable:'], ['  Type: AWS::DynamoDB::Table'], [`  DeletionPolicy: ${del ? 'Retain' : 'Delete'}`, act !== 'key' ? (del ? 'ok' : 'bad') : undefined], [`  UpdateReplacePolicy: ${rep ? 'Retain' : 'Delete'}`, act === 'key' ? (rep ? 'ok' : 'bad') : undefined]]} />
      <div className="cu-tables"><div className={kept ? 'is-ok' : 'is-bad'}><small>old table</small><b>{kept ? '5 million payments' : 'deleted'}</b></div>{act === 'key' && <div className="is-new"><small>new table</small><b>empty</b></div>}</div>
      <p className="live-verdict" aria-live="polite">{act === 'key' ? (rep ? <b className="live-tag is-ok">A new key needs a new table. The old one stays beside it, so you can copy the data.</b> : <b className="live-tag is-bad">A new key needs a new table, and the old one is deleted. For a replacement, only UpdateReplacePolicy counts.</b>) : kept ? <b className="live-tag is-ok">The table stays in your account, outside the stack.</b> : <b className="live-tag is-bad">The table is gone, with all payments.</b>}</p>
      <LiveToggle on={del} onChange={setDel}>DeletionPolicy: Retain</LiveToggle>
      <LiveToggle on={rep} onChange={setRep}>UpdateReplacePolicy: Retain</LiveToggle>
      <p className="live-small">Delete is what happens when you leave a policy out.</p>
    </LiveDemo>
  );
}

/** Deploying the same template does not repair a change by hand. */
export function SameTemplateAgain() {
  const [s, setS] = useState({ file: 512, last: 512, real: 512, log: null });
  const deploy = () => setS(s.file === s.last ? { ...s, log: ['warn', 'No updates are to be performed.'] } : { ...s, last: s.file, real: s.file, log: ['ok', 'UPDATE_COMPLETE'] });

  return (
    <LiveDemo label="Same template again: drift in CloudFormation">
      <p><b>Somebody gives a function 3,008 MB in the console.</b> Bring it back to 512 with CloudFormation only.</p>
      <div className="cu-three">{[['file', 'Your template'], ['last', 'Last deployed'], ['real', 'The real function']].map(([k, name]) => <div key={k} className={s[k] === s.real ? undefined : 'is-bad'}><small>{name}</small><b>{s[k]} MB</b></div>)}</div>
      <div className="cu-steps">
        <button type="button" className="btn" disabled={s.real === 3008} onClick={() => setS({ ...s, real: 3008, log: null })}>Change it by hand</button>
        <button type="button" className="btn" onClick={() => setS({ ...s, log: s.real === s.last ? ['ok', 'IN_SYNC'] : ['bad', `MODIFIED: expected ${s.last}, actual ${s.real}`] })}>Detect drift</button>
        <button type="button" className="btn" onClick={() => setS({ ...s, file: s.file === 512 ? 1024 : 512, log: null })}>Write {s.file === 512 ? 1024 : 512} in the template</button>
        <button type="button" className="btn primary" onClick={deploy}>Deploy</button>
      </div>
      <LiveCode label="Answer" lines={[s.log ? [s.log[1], s.log[0]] : ['']]} />
      <p className="live-verdict" aria-live="polite">{s.log?.[0] === 'warn' && s.real !== s.last ? <b className="live-tag is-bad">CloudFormation compares your template with the last template, not with reality. It sees no change.</b> : s.log?.[1] === 'UPDATE_COMPLETE' ? (s.real === 512 ? <b className="live-tag is-ok">Back at 512. You needed a detour.</b> : 'A real change in the template, so it was written.') : ''}</p>
    </LiveDemo>
  );
}

const GROUP = [['app', 'web app'], ['store', 'storage account'], ['db', 'database']];
/** Incremental or complete deployment into a resource group. */
export function NotInTheFile() {
  const [file, setFile] = useState(['app', 'store']);
  const [mode, setMode] = useState('Incremental');
  const [group, setGroup] = useState(['app', 'store', 'db', 'hand']);
  const type = (id) => (file.includes(id) ? (group.includes(id) ? 'NoChange' : 'Create') : !group.includes(id) ? '' : mode === 'Complete' ? 'Delete' : 'Ignore');
  const rows = [...GROUP, ['hand', 'alert, made by hand']];
  const gone = rows.filter(([id]) => type(id) === 'Delete').length;
  const lost = !group.includes('db') && !file.includes('db');

  return (
    <LiveDemo label="Not in the file: two modes of an Azure deployment">
      <p><b>Somebody forgot the database in the Bicep file.</b> What happens to it? Compare both modes.</p>
      <table className="cu-doors"><thead><tr><th scope="col">In Azure</th><th scope="col">In the file</th><th scope="col">what-if</th></tr></thead>
        <tbody>{rows.map(([id, name]) => { const t = type(id); return <tr key={id}><th scope="row" className={group.includes(id) ? undefined : 'is-gone'}>{name}</th><td>{id === 'hand' ? 'no' : <button type="button" className="cu-check" aria-pressed={file.includes(id)} aria-label={`${name} in the file`} onClick={() => setFile(file.includes(id) ? file.filter((x) => x !== id) : [...file, id])}>{file.includes(id) ? 'yes' : 'no'}</button>}</td><td className={t === 'Delete' ? 'is-bad' : t === 'Create' ? 'is-ok' : undefined}>{t || '–'}</td></tr>; })}</tbody></table>
      <LiveChoice label="Mode" options={[['Incremental', 'Incremental'], ['Complete', 'Complete']]} value={mode} onChange={setMode} />
      <div className="live-actions">
        <button type="button" className="btn primary" onClick={() => setGroup(rows.map(([id]) => id).filter((id) => file.includes(id) || (group.includes(id) && mode === 'Incremental')))}>Deploy</button>
        <button type="button" className="btn" onClick={() => { setGroup(['app', 'store', 'db', 'hand']); setFile(['app', 'store']); }}>Start again</button>
      </div>
      <p className="live-verdict" aria-live="polite">{lost ? <b className="live-tag is-bad">The database is gone, because it was not in the file.</b> : gone ? <b className="live-tag is-bad">{gone} {gone === 1 ? 'resource' : 'resources'} will be deleted. In complete mode, “not in the file” means “delete it”.</b> : mode === 'Incremental' ? <b className="live-tag is-ok">Nothing is deleted. What is not in the file is left alone.</b> : ''}</p>
    </LiveDemo>
  );
}
