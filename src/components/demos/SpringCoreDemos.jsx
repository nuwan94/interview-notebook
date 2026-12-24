import { useState } from 'react';
import { autoConfigure, wire } from '../../sim/spring.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './SpringDemos.css';

/** Add and remove beans until the container can start. */
export function WireTheBeans() {
  const [s, setS] = useState({ jdbc: false, memory: false, primary: false });
  const r = wire(s);
  const set = (k) => (v) => setS({ ...s, [k]: v });

  return (
    <LiveDemo label="Wire the beans: get the container to start">
      <p><b>This service needs an <code>AccountRepository</code>, which is an interface.</b> Give the container something to inject.</p>
      <LiveCode label="The classes" lines={[
        ['@Service class TransferService {'],
        ['  TransferService(AccountRepository accounts) {…}', r.bean ? 'ok' : 'bad', r.bean ?? (s.jdbc && s.memory ? 'which one?' : 'nothing to inject')],
        ['}'],
        ...(s.jdbc ? [[`@Repository ${s.primary ? '@Primary ' : ''}class JdbcAccounts`]] : []),
        ...(s.memory ? [['@Repository class MemoryAccounts']] : []),
      ]} />
      <div className="live-choice">
        <LiveToggle on={s.jdbc} onChange={set('jdbc')}>JdbcAccounts</LiveToggle>
        <LiveToggle on={s.memory} onChange={set('memory')}>MemoryAccounts</LiveToggle>
        <LiveToggle on={s.primary} onChange={set('primary')}>@Primary on JdbcAccounts</LiveToggle>
      </div>
      <p className="live-verdict" aria-live="polite">{r.error ? <b className="live-tag is-bad">The app does not start: {r.error}. {r.why}</b> : <b className="live-tag is-ok">Started. TransferService got {r.bean}, and its code did not change.</b>}</p>
    </LiveDemo>
  );
}

const TILL = { step: 0, ada: null, ben: null, shared: null };

/** One service object, two customers, and a field. */
export function SharedBean() {
  const [own, setOwn] = useState(false);
  const [s, setS] = useState(TILL);
  const ada = own ? s.ada : s.shared;
  const paid = s.step === 3;

  return (
    <LiveDemo label="Shared bean: a field in a singleton">
      <p><b>Ada and Ben use the shop at the same time.</b> The service remembers the amount in a field.</p>
      <LiveCode label="The service" lines={[[own ? '@Service @RequestScope' : '@Service', own ? 'ok' : undefined], ['class CheckoutService {'], ['  private int amount;', own ? undefined : 'warn'], ['}']]} />
      <LiveChoice label="Scope" options={[['one', 'Singleton (default)'], ['each', 'One for each request']]} value={own ? 'each' : 'one'} onChange={(v) => { setOwn(v === 'each'); setS(TILL); }} />
      <div className="sg-beans">
        {(own ? [['for Ada', s.ada], ['for Ben', s.ben]] : [['for everyone', s.shared]]).map(([who, n]) => <div key={who}><small>{who}</small><b>amount = {n ?? 0}</b></div>)}
      </div>
      <div className="live-actions">
        <button type="button" className="btn primary" disabled={s.step !== 0} onClick={() => setS({ ...s, step: 1, ada: 100, shared: 100 })}>Ada: £100</button>
        <button type="button" className="btn primary" disabled={s.step !== 1} onClick={() => setS({ ...s, step: 2, ben: 20, shared: 20 })}>Ben: £20</button>
        <button type="button" className="btn primary" disabled={s.step !== 2} onClick={() => setS({ ...s, step: 3 })}>Ada pays</button>
        <button type="button" className="btn" onClick={() => setS(TILL)}>Start again</button>
      </div>
      <p className="live-verdict" aria-live="polite">{paid && (ada === 100 ? <b className="live-tag is-ok">Ada pays £100.</b> : <b className="live-tag is-bad">Ada pays £{ada}. Ben’s request changed the same field.</b>)}</p>
      <p className="live-small">The usual cure is simpler: keep the bean a singleton, and pass the amount as a parameter instead of a field.</p>
    </LiveDemo>
  );
}

const PIECES = {
  boot: ['Spring Boot', [['new Tomcat(); tomcat.setPort(8080); …'], ['ctx.register(WebConfig.class, DataConfig.class);'], ['// and choose 40 library versions that fit together']], 'Nothing is lost. You set everything up yourself.'],
  data: ['Spring Data JPA', [['em.createQuery("select a from Account a where…")'], ['  .setParameter("owner", owner).getResultList();']], 'You write each query and repository class yourself, with the EntityManager.'],
  hibernate: ['Hibernate', [['ResultSet rs = ps.executeQuery();'], ['a.setId(rs.getLong("id"));'], ['a.setOwner(rs.getString("owner")); // every column']], 'JPA is only a set of interfaces. Without an implementation you are back to rows and columns.'],
  mvc: ['Spring MVC', [['String id = req.getPathInfo().substring(1);'], ['res.setContentType("application/json");'], ['res.getWriter().write(mapper.writeValueAsString(a));']], 'You read each URL and write each response by hand, in a servlet.'],
  core: ['Spring Framework', [['var repo = new AccountRepository(dataSource);'], ['var service = new AccountService(repo, audit);'], ['var web = new AccountController(service);']], 'You create and connect every object. The other projects cannot run at all.'],
};

/** Remove one piece of the stack and see what you must write yourself. */
export function TakeItAway() {
  const [gone, setGone] = useState('boot');
  const [, code, note] = PIECES[gone];

  return (
    <LiveDemo label="Take it away: what each Spring project does for you">
      <p><b>What does each project really do for you? Take one away and see.</b></p>
      <div className="sg-stack">{Object.entries(PIECES).map(([id, [name]]) => <button key={id} type="button" aria-pressed={id === gone} onClick={() => setGone(id)}>{name}</button>)}</div>
      <p>Without {PIECES[gone][0]}, you write this:</p>
      <LiveCode label={`Without ${PIECES[gone][0]}`} lines={code.map(([t]) => [t, 'warn'])} />
      <p className="live-verdict" aria-live="polite">{note}</p>
    </LiveDemo>
  );
}

/** Put jars on the classpath and see what Boot configures. */
export function StepBack() {
  const [s, setS] = useState({ web: true, jdbc: true, h2: false, own: false });
  const r = autoConfigure(s);
  const set = (k) => (v) => setS({ ...s, [k]: v });

  return (
    <LiveDemo label="Step back: what Boot sets up for you">
      <p><b>You wrote no configuration, and the app does not start.</b> Help it, and watch what Boot does on its own.</p>
      <div className="live-choice">
        <LiveToggle on={s.web} onChange={set('web')}>starter-web jar</LiveToggle>
        <LiveToggle on={s.jdbc} onChange={set('jdbc')}>starter-jdbc jar</LiveToggle>
        <LiveToggle on={s.h2} onChange={set('h2')}>H2 database jar</LiveToggle>
        <LiveToggle on={s.own} onChange={set('own')}>My own DataSource @Bean</LiveToggle>
      </div>
      <ul className="sg-chips">{r.beans.map(([name, by]) => <li key={name} className={by === 'you' ? 'is-you' : undefined}>{name}</li>)}</ul>
      <p className="live-verdict" aria-live="polite">
        {r.fails
          ? <b className="live-tag is-bad">Failed to configure a DataSource. You asked for JDBC, but Boot finds no database to connect to.</b>
          : s.own && s.jdbc
            ? <b className="live-tag is-ok">You made a DataSource, so Boot does not make one. It still adds the rest around yours.</b>
            : r.stops
              ? <b className="live-tag is-warn">It starts, and then it ends. There is no web server to keep it running.</b>
              : s.own ? <b className="live-tag is-warn">Your DataSource needs the JDBC classes, so it does not compile without the starter.</b> : <b className="live-tag is-ok">It runs. Boot set up everything in the list.</b>}
      </p>
    </LiveDemo>
  );
}

const SOURCES = [['Command line', '--bank.fee-rate=0.05', '0.05'], ['Environment variable', 'BANK_FEE_RATE=0.04', '0.04'], ['File next to the jar', 'bank.fee-rate: 0.03', '0.03'], ['application-prod.yml in the jar', 'bank.fee-rate: 0.02', '0.02'], ['application.yml in the jar', 'bank.fee-rate: 0.01', '0.01']];

/** Five places set the same property. */
export function WhoWins() {
  const [on, setOn] = useState([false, true, false, true, true]);
  const win = on.indexOf(true);

  return (
    <LiveDemo label="Who wins: one property set in five places">
      <p><b>The same property is set in several places.</b> Switch them off and on. Which value does the app use?</p>
      <ol className="sg-layers">{SOURCES.map(([name, text], i) => <li key={name}><button type="button" aria-pressed={on[i]} className={i === win ? 'is-win' : undefined} onClick={() => setOn(on.map((x, k) => (k === i ? !x : x)))}><span>{name}</span><code>{on[i] ? text : 'not set'}</code></button></li>)}</ol>
      <LiveStats items={[[win < 0 ? 'none' : SOURCES[win][2], 'is the fee rate', win < 0 ? 'bad' : 'ok']]} />
      <p className="live-verdict" aria-live="polite">{win < 0 ? <b className="live-tag is-bad">Nobody sets it. @Value(&quot;$&#123;bank.fee-rate&#125;&quot;) would stop the app at startup.</b> : win < 3 ? 'A place outside the jar wins, so you can change the value without a new build.' : 'Only the jar sets it, so a new value needs a new build.'}</p>
    </LiveDemo>
  );
}

const FIXES = [
  ['jdk', 'Use Java 17', 'class file has wrong version 61.0, should be 55.0', 'Spring 6 is compiled for Java 17. Your compiler is Java 11.'],
  ['jakarta', 'Rename javax to jakarta', 'package javax.persistence does not exist', 'Java EE became Jakarta EE, and its packages were renamed.'],
  ['security', 'Write a SecurityFilterChain bean', 'cannot find symbol: class WebSecurityConfigurerAdapter', 'Spring Security 6 removed the old base class.'],
  ['slash', 'Fix links that end in a slash', 'GET /accounts/ → 404', 'It compiles and starts. But /accounts/ no longer matches /accounts, and no compiler told you.'],
];

/** Fix one error after another, the way a real upgrade goes. */
export function UpgradeToThree() {
  const [done, setDone] = useState([]);
  const next = FIXES.find(([id]) => !done.includes(id));

  return (
    <LiveDemo label="Upgrade to three: fix one error after another">
      <p><b>You change one number in the build file: 2.7 becomes 3.</b> Read the error, then choose the fix.</p>
      <pre className="sg-console" aria-live="polite">{next ? next[2] : 'All tests pass.'}</pre>
      <p className="live-verdict">{next ? next[3] : <b className="live-tag is-ok">Done. The last problem showed up only in a test, so have tests before you upgrade.</b>}</p>
      <div className="live-actions">{[2, 0, 3, 1].map((i) => FIXES[i]).map(([id, label]) => <button key={id} type="button" className="btn" disabled={done.includes(id)} onClick={() => setDone([...done, id])}>{label}</button>)}<button type="button" className="btn" onClick={() => setDone([])}>Start again</button></div>
    </LiveDemo>
  );
}

const LIVES = [1, 10, 100, 1000, 10000, 100000, 1000000];

/** How long an instance lives decides between the JVM and a native image. */
export function NativeOrJvm() {
  const [i, setI] = useState(1);
  const n = LIVES[i];
  const jvm = 3000 + n;
  const native = 60 + n * 1.4;
  const max = Math.max(jvm, native);
  const show = (ms) => (ms < 1000 ? `${Math.round(ms)} ms` : ms < 60000 ? `${(ms / 1000).toFixed(1)} s` : `${(ms / 60000).toFixed(1)} min`);

  return (
    <LiveDemo label="Native or JVM: how long does an instance live">
      <p><b>How many requests does one instance handle before it stops?</b></p>
      <div className="sg-bars">
        <div className={jvm <= native ? 'is-ok' : undefined}><span>JVM: slow start, then faster</span><i style={{ width: `${Math.max(1, (jvm / max) * 100)}%` }} /><b>{show(jvm)}</b></div>
        <div className={native < jvm ? 'is-ok' : undefined}><span>Native image: instant start</span><i style={{ width: `${Math.max(1, (native / max) * 100)}%` }} /><b>{show(native)}</b></div>
      </div>
      <LiveSlider label="Requests" value={i} show={n.toLocaleString('en-GB')} min={0} max={6} step={1} onChange={setI} />
      <p className="live-verdict" aria-live="polite">{native < jvm ? 'For short lives, like a serverless function, the start is most of the cost.' : 'For long lives, the JVM wins. It keeps improving the code while it runs.'}</p>
      <p className="live-small">Example numbers: the JVM starts in 3 s and needs 1 ms a request. The native image starts in 60 ms and needs 1.4 ms. Measure your own app.</p>
    </LiveDemo>
  );
}
