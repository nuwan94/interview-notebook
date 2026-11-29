// Frame data for the distributed systems walk-through. Four scenes, each with the picture that fits it:
// CAP on MsBoardStage (replicas and clients), quorums on QuorumStage (replicas with versions and the write and
// read sets), Raft on RaftStage (five nodes with terms and logs), and consistent hashing on HashRingStage (the ring).

import { MsBoardStage } from './MsBoardStage.jsx';
import { QuorumStage } from './QuorumStage.jsx';
import { RaftStage } from './RaftStage.jsx';
import { HashRingStage } from './HashRingStage.jsx';

/* ---------- CAP ---------- */
const c = (id, x, y, w, title, lines, tone = 'none', badge) => ({ id, x, y, w, title, lines, tone, badge });
const rep = (id, x, lines, tone = 'ok', badge) => c(id, x, 110, 190, id === 'a' ? 'Replica A' : 'Replica B', lines, tone, badge);
const cli = (id, x, title, lines, tone = 'none') => c(id, x, 245, 170, title, lines, tone);
const link = (label, tone) => ({ from: 'a', to: 'b', label, tone, ly: -10 });

const capFrames = [
  {
    h: 330,
    line: 'balance = 100 on both replicas',
    result: { text: 'the link works, all is in sync', tone: 'ok' },
    cards: [rep('a', 20, ['balance = 100']), rep('b', 470, ['balance = 100']), cli('c1', 30, 'Client 1', ['near A']), cli('c2', 480, 'Client 2', ['near B'])],
    arrows: [link('replication link works', 'ok')],
    note: 'A balance is stored on two replicas in two data centers. Both hold balance = 100. A client in each region talks to its nearest replica.',
  },
  {
    h: 330,
    line: 'the network splits',
    result: { text: 'each side cannot tell if the other is dead', tone: 'warn' },
    cards: [rep('a', 20, ['balance = 100', 'cannot reach B'], 'warn'), rep('b', 470, ['balance = 100', 'cannot reach A'], 'warn')],
    arrows: [link('link down', 'bad')],
    note: 'A network partition cuts the link between the data centers. Both replicas are still running, but neither can tell whether the other is dead or only unreachable. Partitions are not optional in a real network, so the real question is what to do now.',
  },
  {
    h: 330,
    line: 'withdraw 40 through replica A',
    result: { text: 'A accepts it: A=60, B=100', tone: 'warn' },
    cards: [rep('a', 20, ['balance = 60'], 'ok', 'accepted'), rep('b', 470, ['balance = 100 (stale)'], 'warn'), cli('c1', 30, 'Client 1', ['withdraw 40'], 'new')],
    arrows: [{ from: 'c1', to: 'a', fs: 't', ts: 'b', label: 'write', tone: 'ok', lx: 30 }, link('cannot replicate', 'bad')],
    note: 'Client 1 withdraws 40 through Replica A, which accepts it. The balance is now 60. Replica B cannot hear about it, so it still believes the balance is 100.',
  },
  {
    h: 330,
    line: 'choice 1: CP, consistency first',
    result: { text: 'B refuses: an error, never a wrong balance', tone: 'ok' },
    cards: [rep('b', 470, ['cannot reach a majority', 'refuses the read'], 'bad', 'unavailable'), cli('c2', 480, 'Client 2', ['read balance'], 'new')],
    arrows: [
      { from: 'c2', to: 'b', fs: 't', ts: 'b', ff: 0.3, tf: 0.3, label: 'read', tone: 'ok', lx: -34 },
      { from: 'b', to: 'c2', fs: 'b', ts: 't', ff: 0.7, tf: 0.7, label: 'error', tone: 'bad', lx: 30 },
    ],
    note: 'Choice 1 is consistency over availability, called CP. Replica B refuses to answer, because it cannot confirm that it has the latest value. The system returns an error but never a wrong balance. It is used where correctness matters more than uptime, such as leader-based consensus stores.',
  },
  {
    h: 330,
    line: 'choice 2: AP, availability first',
    result: { text: 'B answers 100: stale but available', tone: 'warn' },
    cards: [rep('b', 470, ['answers 100', 'stale'], 'warn', 'stale read'), cli('c2', 480, 'Client 2', ['read balance'], 'new')],
    arrows: [
      { from: 'c2', to: 'b', fs: 't', ts: 'b', ff: 0.3, tf: 0.3, label: 'read', tone: 'ok', lx: -34 },
      { from: 'b', to: 'c2', fs: 'b', ts: 't', ff: 0.7, tf: 0.7, label: '100, stale', tone: 'warn', lx: 40 },
    ],
    note: 'Choice 2 is availability over consistency, called AP. Replica B answers with what it has, which is 100, and that is stale. The system stays up and every request gets an answer, but readers may see old data until the partition heals. It is used for carts, feeds and caches.',
  },
  {
    h: 330,
    line: 'the link is restored',
    result: { text: 'replicas reconcile: balance = 60', tone: 'ok' },
    cards: [rep('a', 20, ['balance = 60']), rep('b', 470, ['syncs: balance = 60'], 'ok', 'reconciled')],
    arrows: [link('exchange versions', 'ok')],
    note: 'When the partition heals, an AP system must reconcile. The replicas exchange versions and merge them, using last-write-wins, vector clocks or a merge rule for the business data. A CP system simply resumes. Even with no partition there is a trade-off between latency and consistency.',
  },
];

/* ---------- quorum ---------- */
const R = (id, name, val, ver, tone = 'none', badge) => ({ id, name, val, ver, tone, badge });
const quorumFrames = [
  {
    line: 'N = 3, W = 2, R = 2',
    result: { text: 'W + R = 4, which is more than N = 3', tone: 'ok' },
    coord: { lines: ['N=3, W=2, R=2'], tone: 'new' },
    replicas: [R('a', 'Replica A', 'old', 1), R('b', 'Replica B', 'old', 1), R('c', 'Replica C', 'old', 1)],
    note: 'Data is copied to N = 3 replicas. The system is set to a write quorum W = 2 and a read quorum R = 2. Because 2 + 2 is more than 3, any write set and any read set must share at least one replica.',
  },
  {
    line: 'write x = new (v2)',
    result: { text: '2 acks: the write succeeds', tone: 'ok' },
    coord: { lines: ['2 acks received', 'write succeeds'], tone: 'ok', badge: 'W=2 met' },
    replicas: [R('a', 'Replica A', 'new', 2, 'ok'), R('b', 'Replica B', 'new', 2, 'ok'), R('c', 'Replica C', 'old', 1, 'warn', 'missed the write')],
    arrows: [{ to: 'a', label: 'write v2', tone: 'ok' }, { to: 'b', label: 'write v2', tone: 'ok' }, { to: 'c', label: 'lost', tone: 'bad' }],
    write: ['a', 'b'],
    note: 'A write of x = new (v2) is sent to all three replicas. Replica A and Replica B acknowledge it. That is W = 2, so the write succeeds. Replica C is slow or unreachable and misses it.',
  },
  {
    line: 'read x from 2 replicas',
    result: { text: 'versions v2 and v1: return v2', tone: 'ok' },
    coord: { lines: ['got v2 and v1', 'returns v2 (newest)'], tone: 'ok', badge: 'R=2 met' },
    replicas: [R('a', 'Replica A', 'new', 2, 'ok'), R('b', 'Replica B', 'new', 2, 'ok'), R('c', 'Replica C', 'old', 1, 'warn')],
    arrows: [{ to: 'b', label: 'v2', tone: 'ok', up: true }, { to: 'c', label: 'v1', tone: 'warn', up: true }],
    write: ['a', 'b'],
    read: ['b', 'c'],
    note: 'A read asks two replicas, and by chance it gets Replica B (v2) and Replica C (v1). The coordinator compares the version numbers and returns the newest one, v2. At least one of any two replicas is guaranteed to hold the latest write.',
  },
  {
    line: 'read repair',
    result: { text: 'replica C catches up', tone: 'ok' },
    coord: { lines: ['repairs C in the background'], tone: 'new' },
    replicas: [R('a', 'Replica A', 'new', 2, 'ok'), R('b', 'Replica B', 'new', 2, 'ok'), R('c', 'Replica C', 'new', 2, 'ok', 'repaired')],
    arrows: [{ to: 'c', label: 'write v2', tone: 'ok' }],
    note: 'The coordinator saw that Replica C is behind, so it writes v2 to it. The replicas converge over time. Anti-entropy jobs and hinted handoff also repair replicas that were down.',
  },
  {
    line: 'W = 1, R = 1',
    result: { text: 'fast, but 1 + 1 is not more than 3', tone: 'warn' },
    coord: { lines: ['W=1, R=1: fast', 'stale reads possible'], tone: 'warn', badge: 'trade-off' },
    replicas: [R('a', 'Replica A', 'new', 2, 'ok'), R('b', 'Replica B', 'old', 1, 'warn'), R('c', 'Replica C', 'old', 1, 'warn')],
    arrows: [{ to: 'b', label: 'read v1', tone: 'warn', up: true }],
    write: ['a'],
    read: ['b'],
    note: 'Tuning is a trade-off. W = N gives fast reads, but writes fail if any replica is down. W = 1 and R = 1 is fast and always available, but it can return stale data, because W + R is not more than N. Sloppy quorums and concurrent writes can still break the guarantee, so use version numbers.',
  },
];

/* ---------- Raft ---------- */
const N = (id, name, role, term, log = [], status, tone) => ({ id, name, role, term, log, status, tone });
const L = (t, tone = 'ok') => ({ t, tone });
const five = (over = {}) => [
  N('n1', 'Node 1', 'follower', 1, [], undefined, undefined),
  N('n2', 'Node 2', 'follower', 1),
  N('n3', 'Node 3', 'follower', 1),
  N('n4', 'Node 4', 'follower', 1),
  N('n5', 'Node 5', 'follower', 1),
].map((n) => ({ ...n, ...(over[n.id] || {}) }));

const raftFrames = [
  {
    line: 'all nodes start as followers',
    result: { text: 'each has a random election timeout', tone: 'ok' },
    nodes: five(),
    msg: { text: 'no leader yet, so no one sends heartbeats', tone: 'none' },
    note: 'Five nodes must agree on the same sequence of commands, even when some of them fail. Raft elects one leader per term. Everyone starts as a follower with a random election timeout.',
  },
  {
    line: 'node 2 times out first',
    result: { text: 'it becomes a candidate for term 2', tone: 'warn' },
    nodes: five({ n2: { role: 'candidate', term: 2, status: 'votes: 1' }, n1: { term: 2, status: 'voted yes' }, n3: { term: 2, status: 'voted yes' } }),
    arrows: [{ from: 'n2', to: 'n1', tone: 'warn' }, { from: 'n2', to: 'n3', tone: 'warn' }],
    msg: { text: 'RequestVote, term 2', tone: 'warn' },
    note: 'The timeout of Node 2 expires first. It becomes a candidate for term 2 and asks the others for votes. Each node votes once per term.',
  },
  {
    line: '3 of 5 votes',
    result: { text: 'a majority: node 2 is the leader', tone: 'ok' },
    nodes: five({ n2: { role: 'leader', term: 2, status: '3 of 5 votes' }, n1: { term: 2 }, n3: { term: 2 }, n4: { term: 2 }, n5: { term: 2 } }),
    arrows: [{ from: 'n2', to: 'n1', tone: 'ok' }, { from: 'n2', to: 'n3', tone: 'ok' }],
    msg: { text: 'heartbeats keep the followers calm', tone: 'ok' },
    note: 'Node 2 receives 3 of 5 votes, which is a majority. It becomes the leader and sends heartbeats so the others stay followers. Only one leader can win a majority per term, so there is never a split brain.',
  },
  {
    line: 'client: set x = 1',
    result: { text: 'committed after 3 acks', tone: 'ok' },
    nodes: five({
      n2: { role: 'leader', term: 2, log: [L('x=1')], status: 'committed' },
      n1: { term: 2, log: [L('x=1')] },
      n3: { term: 2, log: [L('x=1')] },
      n4: { term: 2, status: 'slow, catches up', tone: 'warn' },
      n5: { term: 2 },
    }),
    arrows: [{ from: 'n2', to: 'n1', tone: 'ok' }, { from: 'n2', to: 'n3', tone: 'ok' }],
    msg: { text: 'AppendEntries: set x = 1', tone: 'ok' },
    note: 'A client command goes to the leader. The leader appends it to its log and sends it to the followers. When a majority, 3 of 5 counting itself, have stored it, the entry is committed and applied, and the client gets the answer.',
  },
  {
    line: 'the leader crashes',
    result: { text: 'node 3 wins term 3 with 3 votes', tone: 'ok' },
    nodes: five({
      n2: { role: 'crashed', term: 2, log: [L('x=1')], status: 'down', tone: 'bad' },
      n3: { role: 'leader', term: 3, log: [L('x=1')], status: '3 votes' },
      n1: { term: 3, log: [L('x=1')] },
      n4: { term: 3 },
      n5: { term: 3 },
    }),
    arrows: [{ from: 'n3', to: 'n1', tone: 'ok' }, { from: 'n3', to: 'n4', tone: 'ok' }],
    msg: { text: 'RequestVote, term 3: 5 nodes survive 2 failures', tone: 'ok' },
    note: 'The leader crashes. The followers stop receiving heartbeats, a timeout fires, and a new election starts for term 3. A node with an up-to-date log wins, so committed entries are never lost. A cluster of 2f+1 nodes tolerates f failures, so 5 nodes survive 2.',
  },
  {
    line: 'a partition: 2 nodes | 3 nodes',
    result: { text: 'the minority cannot commit anything', tone: 'warn' },
    nodes: five({
      n1: { role: 'follower', term: 3, status: 'stalled', tone: 'bad' },
      n2: { role: 'follower', term: 3, status: 'stalled', tone: 'bad' },
      n3: { role: 'leader', term: 3, log: [L('x=1')], status: 'keeps committing' },
      n4: { term: 3, log: [L('x=1')] },
      n5: { term: 3, log: [L('x=1')] },
    }),
    split: 2,
    msg: { text: 'consensus picks consistency: the minority stays unavailable', tone: 'warn' },
    note: 'If a network partition leaves only 2 nodes on one side, they cannot reach a majority. They cannot elect a leader or commit anything. The 3-node side keeps working. Consensus chooses consistency: the minority is unavailable and is never wrong.',
  },
];

/* ---------- consistent hashing ---------- */
const keys6 = [{ id: 'k1', pos: 0.08 }, { id: 'k2', pos: 0.25 }, { id: 'k3', pos: 0.4 }, { id: 'k4', pos: 0.5 }, { id: 'k5', pos: 0.6 }, { id: 'k6', pos: 0.93 }];
const ring3 = [{ id: 'A', owner: 'A', pos: 0.1 }, { id: 'B', owner: 'B', pos: 0.4 }, { id: 'C', owner: 'C', pos: 0.7 }];
const keysRing = [{ id: 'k1', pos: 0.05 }, { id: 'k2', pos: 0.25 }, { id: 'k3', pos: 0.45 }, { id: 'k4', pos: 0.52 }, { id: 'k5', pos: 0.62 }, { id: 'k6', pos: 0.85 }];
const vn = (down) => [
  ...[0.05, 0.31, 0.62, 0.88].map((p, i) => ({ id: `A${i + 1}`, owner: 'A', pos: p })),
  ...[0.12, 0.44, 0.7, 0.95].map((p, i) => ({ id: `B${i + 1}`, owner: 'B', pos: p, down })),
  ...[0.2, 0.38, 0.55, 0.81].map((p, i) => ({ id: `C${i + 1}`, owner: 'C', pos: p })),
];

const hashFrames = [
  {
    line: 'hash(key) mod N',
    result: { text: 'most keys move when N changes', tone: 'bad' },
    modulo: [10, 11, 12, 13, 14, 15, 16, 17].map((h) => ({ k: `acct-${h}`, h })),
    note: 'Naive sharding uses hash(key) mod N. With N = 3 nodes that works. But changing N to 4 remaps most keys, so nearly all cached or stored data has to move.',
  },
  {
    line: 'nodes and keys on a ring',
    result: { text: 'a key belongs to the next node clockwise', tone: 'ok' },
    nodes: ring3,
    keys: keysRing,
    note: 'Consistent hashing places both nodes and keys on the same circular hash space, called a ring. A key belongs to the first node found going clockwise from the key\'s position.',
  },
  {
    line: 'node D joins at 0.55',
    result: { text: 'only 2 of 6 keys move', tone: 'ok' },
    nodes: [...ring3, { id: 'D', owner: 'D', pos: 0.55, isNew: true }],
    keys: keysRing,
    moved: ['k3', 'k4'],
    note: 'Node D joins at position 0.55, between B and C. It takes over only the keys from 0.4 to 0.55 that used to belong to Node C. Nodes A and B are untouched. On average only about 1 in N of the keys move.',
  },
  {
    line: 'virtual nodes: 4 points per node',
    result: { text: 'the load is more even', tone: 'ok' },
    nodes: vn(false),
    keys: keys6,
    note: 'One position per node has a problem: the ranges can be very uneven, so one node gets much more load. The fix is virtual nodes. Each physical node owns many small points on the ring, which evens out the load.',
  },
  {
    line: 'node B fails',
    result: { text: 'its keys spread over its neighbours', tone: 'ok' },
    nodes: vn(true),
    keys: keys6,
    moved: ['k1', 'k3', 'k6'],
    note: 'When node B fails, each of its points hands its keys to the next live point. Those points belong to different nodes, so the keys of B are spread across several neighbours and not dumped on one.',
  },
];

export const DISTRIBUTED_SCENES = [
  { id: 'cap', label: 'Partition: consistency or availability', title: 'CAP in practice: when the network splits, choose between answering and being correct', stage: MsBoardStage, frames: capFrames },
  { id: 'quorum', label: 'Quorum reads and writes', title: 'Quorums: with W + R > N, every read overlaps the latest write', stage: QuorumStage, frames: quorumFrames },
  { id: 'raft', label: 'Consensus (Raft)', title: 'Raft: a majority elects a leader and agrees on a replicated log', stage: RaftStage, frames: raftFrames },
  { id: 'hashing', label: 'Consistent hashing', title: 'Consistent hashing: adding a node moves only a fraction of the keys', stage: HashRingStage, frames: hashFrames },
];
