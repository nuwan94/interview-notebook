// Frame data for the "Microservices back to a monolith" walk-through, drawn by BoardStage.

import { BoardStage } from './BoardStage.jsx';

const box = (id, x, y, w, title, lines, tone = 'none', o = {}) => ({ id, x, y, w, title, lines, mono: true, tone, ...o });
const C1 = 14, C2 = 230, C3 = 446, W = 180;

/* ---------- the signs ---------- */
const signsFrames = [
  {
    h: 250,
    line: 'change coupling in git',
    result: { text: '85% of changes touch both', tone: 'warn' },
    cards: [
      box('a', C1, 70, W, 'limits service', ['changes with fees'], 'warn'),
      box('b', C2, 70, W, 'fees service', ['changes with limits'], 'warn'),
      box('c', C3, 70, W, 'one feature', ['needs two releases,', 'in order'], 'bad'),
      box('x', C1, 180, 612, 'services that change together most of the time may really be one component', ['measure it from the git history, do not guess'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'b', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'b', to: 'c', fs: 'r', ts: 'l', tone: 'bad' }],
    note: 'Count how often one change touches two services. Pairs that change together are merge candidates.',
  },
  {
    h: 250,
    line: 'a request crosses five services',
    result: { text: 'slow and fragile', tone: 'bad' },
    cards: [
      box('a', C1, 70, W, 'validate', ['hop 1'], 'warn'),
      box('b', C2, 70, W, 'limits > fees', ['hops 2 and 3'], 'warn'),
      box('c', C3, 70, W, 'rates > payment', ['hops 4 and 5'], 'warn'),
      box('x', C1, 180, 612, 'each hop adds latency and a chance of failure, and retries can make it worse', ['read the distributed traces for depth and network time'], 'bad'),
    ],
    arrows: [{ from: 'a', to: 'b', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'b', to: 'c', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'Long synchronous chains are slow, and failures spread along them.',
  },
  {
    h: 250,
    line: 'the cost of each service',
    result: { text: 'a fixed cost, a small job', tone: 'warn' },
    cards: [
      box('p', C1, 70, W, 'fixed costs', ['pipeline, containers,', 'monitoring'], 'warn'),
      box('o', C2, 70, W, 'on-call', ['alerts, runbooks,', 'a rota'], 'warn'),
      box('t', C3, 70, W, 'traffic', ['very little'], 'ok'),
      box('x', C1, 180, 612, 'a service that costs a lot and does little is a candidate to merge', ['count services per engineer: too many leads to neglect'], 'none'),
    ],
    arrows: [],
    note: 'Every service has a fixed cost, whatever its traffic. Compare cost with value, and include people.',
  },
];

/* ---------- the merge steps ---------- */
const stepsFrames = [
  {
    h: 250,
    line: 'step 1: goals and numbers',
    result: { text: 'agree what success means', tone: 'ok' },
    cards: [
      box('g', C1, 70, W, 'goals', ['cut cost, remove', 'release dependencies'], 'new'),
      box('m', C2, 70, W, 'numbers', ['cost, latency,', 'lead time'], 'ok'),
      box('s', C3, 70, W, 'stop rule', ['when to pause or', 'go back'], 'warn'),
      box('x', C1, 180, 612, 'pick the most obvious group to merge first, not the most important one', ['write a decision record with the evidence'], 'none'),
    ],
    arrows: [{ from: 'g', to: 'm', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'm', to: 's', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'Agree the goals and the numbers first, and decide in advance what result would make you stop.',
  },
  {
    h: 270,
    line: 'step 2: one module for each old service',
    result: { text: 'the boundaries stay', tone: 'ok' },
    cards: [
      box('a', C1, 60, 140, 'limits', ['module,', 'public API'], 'new'),
      box('b', 174, 60, 140, 'fees', ['module,', 'public API'], 'new'),
      box('c', 334, 60, 140, 'rates', ['module,', 'public API'], 'new'),
      box('x', C1, 170, 612, 'one deployable unit, but each module keeps its interface, its tests and its own schema', ['a test fails if a module uses another module\'s internals'], 'ok'),
    ],
    arrows: [],
    note: 'Build the merged unit with the old boundaries as modules. The merge removes the network, not the structure.',
  },
  {
    h: 250,
    line: 'step 3: in-process calls',
    result: { text: 'callers do not notice', tone: 'ok' },
    cards: [
      box('c', C1, 70, W, 'payment code', ['uses LimitsClient'], 'none'),
      box('i', C2, 70, W, 'in-process client', ['calls the module,', 'no network'], 'new'),
      box('m', C3, 70, W, 'limits module', ['same result type'], 'ok'),
      box('x', C1, 180, 612, 'keep the old HTTP client behind a property, so one setting goes back', ['same interface, same answers'], 'none'),
    ],
    arrows: [{ from: 'c', to: 'i', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'i', to: 'm', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Replace the network call with a direct call behind the same interface. A property can switch back.',
  },
  {
    h: 250,
    line: 'step 4: parallel run, then re-route',
    result: { text: 'old services stay ready', tone: 'ok' },
    cards: [
      box('g', C1, 70, W, 'gateway', ['same paths,', 'a share to the new unit'], 'new'),
      box('n', C2, 70, W, 'merged unit', ['takes the share'], 'ok'),
      box('o', C3, 70, W, 'old services', ['still running and', 'in sync'], 'ok'),
      box('x', C1, 180, 612, 'compare the answers, grow the share in steps, and write kill criteria first', ['flip the weight to zero to go back in seconds'], 'none'),
    ],
    arrows: [{ from: 'g', to: 'n', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'n', to: 'o', fs: 'r', ts: 'l', tone: 'ok', dashed: true }],
    note: 'The outside contract is unchanged, so callers do not need a release. Move traffic in steps with a way back.',
  },
  {
    h: 250,
    line: 'step 5: retire',
    result: { text: 'after a soak period', tone: 'ok' },
    cards: [
      box('a', C1, 70, W, 'old services', ['routes, pipelines,', 'dashboards, alerts'], 'bad'),
      box('b', C2, 70, W, 'old databases', ['secrets and', 'infrastructure'], 'bad'),
      box('c', C3, 70, W, 'merged unit', ['one owner for each', 'module'], 'ok'),
      box('x', C1, 180, 612, 'update the docs and the on-call runbooks, or you pay for two systems', ['keep a decision record'], 'warn'),
    ],
    arrows: [],
    note: 'Remove everything the old services needed. A half-retired service means two systems to maintain.',
  },
];

/* ---------- the data ---------- */
const dataFrames = [
  {
    h: 250,
    line: 'three databases',
    result: { text: 'before the merge', tone: 'warn' },
    cards: [
      box('a', C1, 70, W, 'limits DB', ['owned by limits'], 'ok'),
      box('b', C2, 70, W, 'fees DB', ['owned by fees'], 'ok'),
      box('c', C3, 70, W, 'rates DB', ['owned by rates'], 'ok'),
      box('x', C1, 180, 612, 'a saga keeps them consistent, with compensation when a step fails', ['events travel through a broker between the services'], 'warn'),
    ],
    arrows: [],
    note: 'Before the merge each service owns a database, and sagas and events connect them.',
  },
  {
    h: 270,
    line: 'one database, one schema for each module',
    result: { text: 'the safe middle step', tone: 'ok' },
    cards: [
      box('a', C1, 60, 140, 'limits schema', ['owned by limits'], 'ok'),
      box('b', 174, 60, 140, 'fees schema', ['owned by fees'], 'ok'),
      box('c', 334, 60, 140, 'rates schema', ['owned by rates'], 'ok'),
      box('x', C1, 170, 612, 'do not merge tables unless two services really hold one concept', ['ids and meanings can collide: move with backfill, sync and checks'], 'none'),
    ],
    arrows: [],
    note: 'Put each module\'s tables in its own schema in one database. No module reads another module\'s schema directly.',
  },
  {
    h: 250,
    line: 'a local transaction',
    result: { text: 'the saga is no longer needed here', tone: 'ok' },
    cards: [
      box('s', C1, 70, W, 'old saga', ['steps and', 'compensation'], 'warn'),
      box('t', C2, 70, W, 'one transaction', ['ACID, inside one', 'database'], 'new'),
      box('k', C3, 70, W, 'still a saga', ['for steps that cross', 'a boundary'], 'ok'),
      box('x', C1, 180, 612, 'replace the saga only for steps that now share a database', ['keep the outbox for events that other systems read'], 'none'),
    ],
    arrows: [{ from: 's', to: 't', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Where both steps now live in one database, a local transaction is simpler and safer than a saga.',
  },
];

/* ---------- keep apart ---------- */
const apartFrames = [
  {
    h: 250,
    line: 'different scale',
    result: { text: 'keep it separate', tone: 'ok' },
    cards: [
      box('a', C1, 70, W, 'rates service', ['spiky, 20 times', 'the load'], 'warn'),
      box('b', C2, 70, W, 'rest of payments', ['steady load'], 'ok'),
      box('c', C3, 70, W, 'own scaling', ['worth its own', 'deployment'], 'ok'),
      box('x', C1, 180, 612, 'a part with very different load is a real reason to stay a service', ['merge the parts around it, not this one'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Services with a very different load need their own scaling. Keep them apart.',
  },
  {
    h: 250,
    line: 'different risk or compliance',
    result: { text: 'keep it separate', tone: 'ok' },
    cards: [
      box('a', C1, 70, W, 'card data service', ['stricter controls,', 'smaller audit scope'], 'warn'),
      box('b', C2, 70, W, 'payments unit', ['normal controls'], 'ok'),
      box('c', C3, 70, W, 'boundary', ['a security reason to', 'stay apart'], 'ok'),
      box('x', C1, 180, 612, 'a separate security or compliance boundary is a strong reason for a separate service', ['merging it would widen the audit scope'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'A service that holds card data may have to stay apart, to keep the audit scope small.',
  },
  {
    h: 250,
    line: 'different owner, different pace',
    result: { text: 'keep it separate', tone: 'ok' },
    cards: [
      box('a', C1, 70, W, 'team A', ['weekly releases'], 'ok'),
      box('b', C2, 70, W, 'team B', ['quarterly releases,', 'its own roadmap'], 'ok'),
      box('c', C3, 70, W, 'independence', ['still pays off'], 'ok'),
      box('x', C1, 180, 612, 'merging services with different owners can bring back the shared release train', ['the test: can this service be released alone? if yes, it earns its place'], 'none'),
    ],
    arrows: [],
    note: 'If two teams really need to move at different speeds, independent services still pay off.',
  },
];

export const MICROSERVICES_TO_MONOLITH_SCENES = [
  { id: 'signs', label: 'The signs', title: 'Evidence that a split went too far', stage: BoardStage, frames: signsFrames },
  { id: 'steps', label: 'Merge steps', title: 'Modules, in-process calls, parallel run, retire', stage: BoardStage, frames: stepsFrames },
  { id: 'data', label: 'The data', title: 'Schemas first, local transactions where possible', stage: BoardStage, frames: dataFrames },
  { id: 'apart', label: 'Keep apart', title: 'Good reasons to stay separate', stage: BoardStage, frames: apartFrames },
];
