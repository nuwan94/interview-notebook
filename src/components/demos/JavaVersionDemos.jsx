import { useState } from 'react';
import { PARTS, PROGRAMS, TARGETS } from '../../sim/javaVersions.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveDemo, LiveSlider, LiveStats } from './LiveDemo.jsx';
import './HashMapDemos.css';

const count = (p) => p.parts.join('\n').split('\n').length;
/** One program, written in the style of five Java versions. */
export function SameProgram() {
  const [i, setI] = useState(0);
  const p = PROGRAMS[i];
  const lines = p.parts.flatMap((part, k) => [...(k ? [['']] : []), ...part.split('\n').map((l) => [l, p.changed.includes(k) ? 'ok' : undefined])]);

  return (
    <LiveDemo label="Same program: one task in five Java versions">
      <p><b>A payment, a list of the big ones, and a text for one of them.</b> Move the slider to a newer Java.</p>
      <LiveSlider label="Java" value={i} show={String(p.v)} min={0} max={PROGRAMS.length - 1} step={1} onChange={setI} />
      <LiveStats items={[[count(p), 'lines for the same result', i > 2 ? 'ok' : undefined]]} />
      <p className="live-verdict" aria-live="polite">{p.news}</p>
      <div className="hm-program"><LiveCode label={`The program in Java ${p.v}`} lines={lines} /></div>
    </LiveDemo>
  );
}

const TONE = [['ok', 'works'], ['warn', 'warns'], ['bad', 'fails']];
/** Move an old application to a newer Java and repair what breaks. */
export function WillItStart() {
  const [t, setT] = useState(2);
  const [fixed, setFixed] = useState([]);
  const state = PARTS.map(([, s], i) => (fixed.includes(i) ? 0 : s[t]));
  const bad = state.filter((s) => s === 2).length;

  return (
    <LiveDemo label="Will it start: an application from Java 8">
      <p><b>This application was written for Java 8.</b> Choose the new version, then press what is broken to repair it.</p>
      <LiveSlider label="Run it on Java" value={t} show={String(TARGETS[t])} min={0} max={TARGETS.length - 1} step={1} onChange={setT} />
      <ul className="hm-parts">{PARTS.map(([name, , fix], i) => { const [tone, text] = TONE[state[i]]; return <li key={name}><button type="button" className={`is-${tone}`} disabled={!fix || fixed.includes(i) || !state[i]} onClick={() => setFixed([...fixed, i])}><b>{name}</b><small>{fixed.includes(i) ? fix : text}</small></button></li>; })}</ul>
      <p className="live-verdict" aria-live="polite">{bad ? <b className="live-tag is-bad">{bad} {bad === 1 ? 'thing fails' : 'things fail'} on Java {TARGETS[t]}.</b> : state.includes(1) ? <b className="live-tag is-warn">It runs. The warnings will be errors in a later version.</b> : <b className="live-tag is-ok">It runs on Java {TARGETS[t]}. Your own language features never broke.</b>}</p>
      <button type="button" className="btn" disabled={!fixed.length} onClick={() => setFixed([])}>Undo the repairs</button>
    </LiveDemo>
  );
}
