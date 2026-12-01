// Frame data for the "Monolith vs microservices" walk-through, drawn by BoardStage.

import { BoardStage } from './BoardStage.jsx';

const box = (id, x, y, w, title, lines, tone = 'none', o = {}) => ({ id, x, y, w, title, lines, mono: true, tone, ...o });
const C1 = 14, C2 = 230, C3 = 446, W = 180;

/* ---------- the three styles ---------- */
const stylesFrames = [
  {
    h: 270,
    line: 'monolith',
    result: { text: 'one unit, one database', tone: 'ok' },
    cards: [
      box('a', C1, 50, 140, 'accounts', ['calls anything'], 'ok'),
      box('p', 174, 50, 140, 'payments', ['calls anything'], 'ok'),
      box('n', 334, 50, 140, 'notifications', ['calls anything'], 'ok'),
      box('d', C1, 160, 460, 'one shared database', ['every part can read every table, and joins are easy'], 'warn'),
    ],
    arrows: [],
    note: 'A monolith is one deployable unit with one database. It is simple to build, test and run, and it has ACID transactions.',
  },
  {
    h: 270,
    line: 'modular monolith',
    result: { text: 'one unit, clear boundaries inside', tone: 'ok' },
    cards: [
      box('a', C1, 50, 140, 'accounts', ['public interface', 'own tables'], 'new'),
      box('p', 174, 50, 140, 'payments', ['public interface', 'own tables'], 'new'),
      box('n', 334, 50, 140, 'notifications', ['public interface', 'own tables'], 'new'),
      box('d', C1, 160, 460, 'one database, one owner for each table', ['no module reads another module\'s tables, and a test fails if it does'], 'ok'),
    ],
    arrows: [{ from: 'a', to: 'p', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'p', to: 'n', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'A modular monolith is still one deployable unit, but the parts talk only through public interfaces. It is often enough.',
  },
  {
    h: 270,
    line: 'microservices',
    result: { text: 'many units, a database each', tone: 'warn' },
    cards: [
      box('a', C1, 40, 140, 'accounts', ['own database'], 'ok'),
      box('p', 174, 40, 140, 'payments', ['own database'], 'ok'),
      box('n', 334, 40, 140, 'notifications', ['own database'], 'ok'),
      box('x', C1, 150, 612, 'each service is deployed and scaled on its own, by its own team', ['the price: network calls, split data, eventual consistency and a platform to run'], 'warn'),
    ],
    arrows: [{ from: 'a', to: 'p', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'p', to: 'n', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'Microservices move the complexity from inside the code to the space between services.',
  },
  {
    h: 270,
    line: 'a call inside and across',
    result: { text: 'a network call can fail', tone: 'bad' },
    cards: [
      box('i', C1, 60, W, 'method call', ['in one process:', 'fast, rarely fails'], 'ok'),
      box('n', C3, 60, W, 'network call', ['slow, can time out,', 'fail or arrive twice'], 'bad'),
      box('x', C1, 170, 612, 'every call between services needs a timeout, a retry rule and an idempotent operation', ['this is the first hidden cost of splitting'], 'warn'),
    ],
    arrows: [{ from: 'i', to: 'n', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'In a monolith a call is a method call. Across services it is a network call, and it can fail in many ways.',
  },
];

/* ---------- the strangler fig ---------- */
const stranglerFrames = [
  {
    h: 250,
    line: 'step 1: a facade in front',
    result: { text: 'everything still goes to the monolith', tone: 'ok' },
    cards: [
      box('u', C1, 70, W, 'users', ['and other systems'], 'none'),
      box('f', C2, 70, W, 'gateway', ['the facade, forwards', 'everything'], 'new'),
      box('m', C3, 70, W, 'monolith', ['all the features'], 'ok'),
      box('x', C1, 180, 612, 'the facade changes nothing yet, but now you can route one slice at a time', ['an API gateway or a reverse proxy works'], 'none'),
    ],
    arrows: [{ from: 'u', to: 'f', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'f', to: 'm', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'First put a facade in front of the monolith. At this point it forwards everything.',
  },
  {
    h: 270,
    line: 'step 2: route one slice',
    result: { text: 'notifications now go to a service', tone: 'ok' },
    cards: [
      box('f', C1, 90, W, 'gateway', ['routes by path'], 'new'),
      box('s', C3, 40, W, 'notification service', ['the new slice'], 'ok'),
      box('m', C3, 140, W, 'monolith', ['everything else'], 'ok'),
      box('x', C1, 210, 612, 'if the new service misbehaves, route that path back to the monolith', ['choose a low-risk slice with clear boundaries first'], 'none'),
    ],
    arrows: [{ from: 'f', to: 's', fs: 'r', ts: 'l', fo: -4, tone: 'ok' }, { from: 'f', to: 'm', fs: 'r', ts: 'l', fo: 4, tone: 'ok' }],
    note: 'Route one slice to the new service. The rest of the traffic still goes to the monolith.',
  },
  {
    h: 270,
    line: 'step 3: repeat',
    result: { text: 'the monolith shrinks', tone: 'ok' },
    cards: [
      box('f', C1, 90, W, 'gateway', ['routes by path'], 'new'),
      box('a', C3, 20, W, 'notification service', ['moved'], 'ok'),
      box('b', C3, 90, W, 'document service', ['moved'], 'ok'),
      box('m', C3, 160, W, 'monolith', ['accounts, payments'], 'warn'),
    ],
    arrows: [{ from: 'f', to: 'a', fs: 'r', ts: 'l', fo: -6, tone: 'ok' }, { from: 'f', to: 'b', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'f', to: 'm', fs: 'r', ts: 'l', fo: 6, tone: 'warn' }],
    note: 'Repeat for the next slice. Leave the riskiest and most tangled parts, such as the ledger, for last, if ever.',
  },
  {
    h: 250,
    line: 'step 4: switch off',
    result: { text: 'or keep a small core, on purpose', tone: 'ok' },
    cards: [
      box('f', C1, 70, W, 'gateway', ['routes to services'], 'new'),
      box('s', C2, 70, W, 'services', ['each with an owner', 'and its own data'], 'ok'),
      box('m', C3, 70, W, 'old monolith', ['removed, or a small', 'core you keep'], 'warn'),
      box('x', C1, 180, 612, 'a half-removed slice means two systems to maintain: delete the old code and tables', ['stop when the numbers stop improving'], 'none'),
    ],
    arrows: [{ from: 'f', to: 's', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'When nothing is routed to the monolith, switch it off. Or stop earlier, and keep a small core on purpose.',
  },
];

/* ---------- extract one service ---------- */
const extractFrames = [
  {
    h: 250,
    line: 'find the seam, pin the behaviour',
    result: { text: 'golden master tests', tone: 'ok' },
    cards: [
      box('c', C1, 70, W, 'real calls', ['recorded from the', 'monolith'], 'none'),
      box('m', C2, 70, W, 'monolith', ['gives the answers'], 'ok'),
      box('g', C3, 70, W, 'golden master', ['the expected results', 'to match later'], 'new'),
      box('x', C1, 180, 612, 'tests that pin down what the code does today, including rules nobody wrote down', ['mask personal data in the recordings'], 'none'),
    ],
    arrows: [{ from: 'c', to: 'm', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'm', to: 'g', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Record real inputs and outputs from the monolith. They become the proof that the new service behaves the same.',
  },
  {
    h: 270,
    line: 'branch by abstraction',
    result: { text: 'callers do not change', tone: 'ok' },
    cards: [
      box('c', C1, 90, W, 'callers', ['use the interface'], 'none'),
      box('i', C2, 90, W, 'interface', ['NotificationSender', 'and a flag'], 'new'),
      box('o', C3, 40, W, 'old code', ['the first', 'implementation'], 'ok'),
      box('n', C3, 140, W, 'remote call', ['the new service'], 'ok'),
      box('x', C1, 215, 380, 'the build is never broken: one is always chosen', ['delete the flag and the old code at the end'], 'none'),
    ],
    arrows: [{ from: 'c', to: 'i', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'i', to: 'o', fs: 'r', ts: 'l', fo: -4, tone: 'ok' }, { from: 'i', to: 'n', fs: 'r', ts: 'l', fo: 4, tone: 'ok' }],
    note: 'Put an interface in the monolith. The old code is one implementation, and a call to the new service is the other.',
  },
  {
    h: 250,
    line: 'parallel run',
    result: { text: 'users get the old result', tone: 'ok' },
    cards: [
      box('r', C1, 70, W, 'real request', ['sent to both'], 'none'),
      box('o', C2, 70, W, 'old and new', ['both calculate', 'the answer'], 'new'),
      box('c', C3, 70, W, 'compare', ['record every', 'difference'], 'warn'),
      box('x', C1, 180, 612, 'switch only when the differences are zero or explained and accepted', ['use it for money: interest, fees and limits'], 'none'),
    ],
    arrows: [{ from: 'r', to: 'o', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'o', to: 'c', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'Run old and new on the same real input. The user gets the old answer, and you study the differences.',
  },
  {
    h: 250,
    line: 'route 1% > 5% > 25% > 100%',
    result: { text: 'kill criteria written in advance', tone: 'ok' },
    cards: [
      box('w', C1, 70, W, 'gateway weight', ['or a feature flag'], 'new'),
      box('s', C2, 70, W, 'new service', ['takes the share'], 'ok'),
      box('k', C3, 70, W, 'kill criteria', ['errors, latency,', 'mismatches'], 'warn'),
      box('x', C1, 180, 612, 'if a number crosses its limit, flip the weight back and investigate', ['practise the rollback before you need it'], 'none'),
    ],
    arrows: [{ from: 'w', to: 's', fs: 'r', ts: 'l', tone: 'ok' }, { from: 's', to: 'k', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'Move traffic in small steps. Write down in advance the limits that make you go back.',
  },
  {
    h: 250,
    line: 'delete the old code',
    result: { text: 'a slice is done only now', tone: 'ok' },
    cards: [
      box('a', C1, 70, W, 'old code', ['removed from the', 'monolith'], 'bad'),
      box('b', C2, 70, W, 'old tables', ['removed after the', 'soak period'], 'bad'),
      box('c', C3, 70, W, 'service', ['own pipeline,', 'dashboards, on-call'], 'ok'),
      box('x', C1, 180, 612, 'done means the old code and tables are gone, and one team owns the service', ['otherwise you maintain two systems'], 'warn'),
    ],
    arrows: [],
    note: 'A slice is finished when the old code and tables are removed and the service has an owner, a pipeline and on-call.',
  },
];

/* ---------- decide ---------- */
const decideFrames = [
  {
    h: 250,
    line: 'what is the pain?',
    result: { text: 'name it before you split', tone: 'warn' },
    cards: [
      box('a', C1, 70, W, 'teams block', ['each other on one', 'release train'], 'ok'),
      box('b', C2, 70, W, 'uneven scale', ['one part needs ten', 'times the capacity'], 'ok'),
      box('c', C3, 70, W, 'slow, risky releases', ['everything ships', 'together'], 'ok'),
      box('x', C1, 180, 612, 'if you cannot name the pain, stay with a monolith or a modular monolith', ['fashion is not a reason to split'], 'warn'),
    ],
    arrows: [],
    note: 'Good reasons to split are specific and measurable. If you cannot name the pain, do not migrate.',
  },
  {
    h: 250,
    line: 'start simple',
    result: { text: 'a modular monolith is the default', tone: 'ok' },
    cards: [
      box('a', C1, 70, W, 'new product', ['small team,', 'unclear domain'], 'ok'),
      box('b', C2, 70, W, 'modular monolith', ['clear boundaries,', 'one deployment'], 'new'),
      box('c', C3, 70, W, 'extract later', ['one slice, for a', 'real reason'], 'ok'),
      box('x', C1, 180, 612, 'keep the strongly consistent core, such as the ledger, together', ['build services around it, at the edge'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'b', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'b', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Learn the domain inside a modular monolith, and extract a service when a real reason appears.',
  },
  {
    h: 250,
    line: 'too many services?',
    result: { text: 'merge what changes together', tone: 'warn' },
    cards: [
      box('a', C1, 70, W, 'signs', ['most changes touch', 'five or more services'], 'bad'),
      box('b', C2, 70, W, 'merge', ['services that always', 'change together'], 'new'),
      box('c', C3, 70, W, 'fewer, larger', ['cheaper to run,', 'easier to change'], 'ok'),
      box('x', C1, 180, 612, 'merging is a correction, not a failure: use the same parallel run and traffic steps', ['measure again after each merge'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'b', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'b', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'If the split was too fine, merge the services that always change together. The migration can go both ways.',
  },
];

export const MONOLITH_MICROSERVICES_SCENES = [
  { id: 'styles', label: 'Three styles', title: 'Monolith, modular monolith, microservices', stage: BoardStage, frames: stylesFrames },
  { id: 'strangler', label: 'Strangler fig', title: 'Replace the monolith one slice at a time', stage: BoardStage, frames: stranglerFrames },
  { id: 'extract', label: 'Extract one service', title: 'Seam, abstraction, parallel run, route, delete', stage: BoardStage, frames: extractFrames },
  { id: 'decide', label: 'Decide', title: 'When to split, when to stay, when to merge', stage: BoardStage, frames: decideFrames },
];
