import { useState } from 'react';
import { gradleBuild, resolve } from '../../sim/javaRuntime.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './RuntimeDemos.css';

const EDITS = [['none', 'Nothing'], ['comment', 'A comment at the end of a line'], ['body', 'Code inside a method'], ['method', 'A new public method'], ['testfile', 'A test'], ['clean', 'Run clean first']];
const EDIT_NOTE = {
  none: 'Every input is the same as last time, so Gradle does nothing.',
  comment: 'compileJava had to run, but it made the same class files. So nothing after it runs.',
  body: 'The tests need not be compiled again, because no method they call has changed its shape.',
  method: 'The tests are compiled against your classes, so they are compiled again too.',
  testfile: 'Your main code is untouched.',
};

/** Change one thing and see which Gradle tasks still have to run. */
export function SkipTheWork() {
  const [edit, setEdit] = useState('comment');
  const [cache, setCache] = useState(false);
  const b = gradleBuild(edit, cache);

  return (
    <LiveDemo label="Skip the work: change one thing and build again">
      <p><b>You have just built the project. What do you change before the next build?</b></p>
      <LiveChoice label="Change" options={EDITS} value={edit} onChange={setEdit} />
      <ul className="bd-tasks">
        {b.rows.map((r) => <li key={r.name} className={`is-${r.state}`}><code>{r.name}</code><i style={{ width: `${r.cost * 2.2}%` }} /><b>{{ skip: 'UP-TO-DATE', cache: 'FROM-CACHE', run: `${r.cost} s` }[r.state]}</b></li>)}
      </ul>
      <LiveStats items={[[`${b.seconds} s`, 'of work', b.seconds > 40 ? 'warn' : 'ok']]} />
      <p className="live-verdict" aria-live="polite">{edit === 'clean' ? (cache ? 'The slow results come back from the cache. Copying small files is not worth caching.' : 'clean deletes every result, so all the work is done again.') : EDIT_NOTE[edit]}</p>
      <LiveToggle on={cache} onChange={setCache}>Build cache</LiveToggle>
      <p className="live-small">Example times.</p>
    </LiveDemo>
  );
}

/** Declare a library as api or implementation and see who is affected. */
export function ApiOrImplementation() {
  const [api, setApi] = useState(false);
  const [shown, setShown] = useState(true);
  const broken = shown && !api;

  return (
    <LiveDemo label="api or implementation: who sees your library">
      <p><b>Your module uses a money library. Four apps use your module.</b></p>
      <LiveCode label="Your module" lines={[[`${api ? 'api' : 'implementation'}("org.example:money:1.0")`, 'ok'], [shown ? 'public Money balance() { … }' : 'public long balanceInPence() { … }']]} />
      <LiveChoice label="Declared as" options={[['implementation', 'implementation'], ['api', 'api']]} value={api ? 'api' : 'implementation'} onChange={(v) => setApi(v === 'api')} />
      <LiveToggle on={shown} onChange={setShown}>A public method returns the library’s type</LiveToggle>
      <LiveStats items={[[broken ? 'no' : 'yes', 'the four apps compile', broken ? 'bad' : 'ok'], [broken ? '–' : api ? 5 : 1, 'modules to recompile when the library’s API changes', !broken && api && !shown ? 'bad' : undefined]]} />
      <p className="live-verdict" aria-live="polite">
        {broken
          ? <b className="live-tag is-bad">The apps call balance(), but they cannot see the class Money.</b>
          : api
            ? shown ? <b className="live-tag is-ok">Right. The type is part of what you offer.</b> : <b className="live-tag is-warn">It works, but every app now recompiles for a library it never uses.</b>
            : <b className="live-tag is-ok">Right. The library is your own business.</b>}
      </p>
    </LiveDemo>
  );
}

const PHASES = ['validate', 'compile', 'test', 'package', 'verify', 'install', 'deploy'];
const PLACES = [['target/', 'your project folder', 3], ['~/.m2', 'other projects on your machine', 5], ['team repo', 'the whole team', 6]];

/** Pick the phase you type. Everything before it runs too. */
export function HowFar() {
  const [to, setTo] = useState('test');
  const n = PHASES.indexOf(to);

  return (
    <LiveDemo label="How far: choose the Maven phase to run">
      <p><b>A colleague needs your library.</b> Which command do you run?</p>
      <div className="bd-phases" role="group" aria-label="Phase">
        {PHASES.map((p, i) => <button key={p} type="button" className={i <= n ? 'is-run' : undefined} aria-pressed={p === to} onClick={() => setTo(p)}>{p}</button>)}
      </div>
      <LiveCode label="Command" lines={[[`mvn ${to}`, 'ok', `runs ${n + 1} ${n ? 'phases' : 'phase'}`]]} />
      <ul className="bd-places">
        {PLACES.map(([name, who, at]) => <li key={name} className={n >= at ? 'is-on' : undefined}><b>{n >= at ? 'jar' : ''}</b><span><code>{name}</code><small>{who}</small></span></li>)}
      </ul>
      <p className="live-verdict" aria-live="polite">{n === 6 ? <b className="live-tag is-ok">Now your colleague can use it.</b> : n === 5 ? <b className="live-tag is-warn">install puts it only on your own machine.</b> : n >= 3 ? 'The jar exists, but only inside your project.' : 'There is no jar yet.'}</p>
    </LiveDemo>
  );
}

/** Two paths ask for two versions of one library. */
export function NearestWins() {
  const [tool, setTool] = useState('maven');
  const [direct, setDirect] = useState(false);
  const candidates = [...(direct ? [{ version: 17, depth: 1 }] : []), { version: 12, depth: 2 }, { version: 17, depth: 3 }];
  const got = resolve(tool, candidates);
  const row = (version, depth, path) => <li key={path} className={version === got ? 'is-on' : undefined} style={{ '--d': depth }}><span>{path}</span><b>jackson 2.{version}</b></li>;

  return (
    <LiveDemo label="Nearest wins: two versions of one library">
      <p><b>Two of your libraries bring along Jackson, in different versions.</b> Only one can be on the classpath.</p>
      <LiveChoice label="Tool" options={[['maven', 'Maven'], ['gradle', 'Gradle']]} value={tool} onChange={setTool} />
      <ul className="bd-paths">
        {direct && row(17, 1, 'your pom')}
        {row(12, 2, 'your pom → reports')}
        {row(17, 3, 'your pom → web-client → json-tools')}
      </ul>
      <LiveStats items={[[`2.${got}`, 'is used', got === 17 ? 'ok' : 'bad']]} />
      <p className="live-verdict" aria-live="polite">{got === 12 ? <b className="live-tag is-bad">It builds. Then json-tools calls a method that 2.12 does not have: NoSuchMethodError.</b> : tool === 'gradle' ? 'Gradle takes the highest version, wherever it is.' : <b className="live-tag is-ok">Your own pom is the nearest place, so your version wins.</b>}</p>
      <LiveToggle on={direct} onChange={setDirect}>Declare 2.17 yourself</LiveToggle>
    </LiveDemo>
  );
}
