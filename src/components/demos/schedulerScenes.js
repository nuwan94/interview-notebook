// Frame data for the distributed scheduler walk-through.
// Every scene is drawn by SchedTableStage: the instances on the left, the shared rows they coordinate through on
// the right (statements sent, the lock row, the lease, the task table) and arrows to the row each instance writes.
// tone: ok | bad | warn | new | none.

import { SchedTableStage } from './SchedTableStage.jsx';

const n = (id, title, lines = [], tone, badge, dim) => ({ id, title, lines, tone, badge, dim });
const a = (from, to, tone, label) => ({ from, to, tone, label });
const row = (id, cells, tone) => ({ id, cells, tone });

const sent = (rows) => ({ id: 'sent', title: 'statements_sent', cols: [{ h: 'customer', w: 100 }, { h: 'day', w: 112 }, { h: 'sent_by', w: 100 }], rows });
const shedlock = (rows) => ({ id: 'lock', title: 'shedlock', cols: [{ h: 'name', w: 140 }, { h: 'locked_by', w: 82 }, { h: 'lock_until', w: 90 }], rows });
const lease = (rows) => ({ id: 'lease', title: 'lease (coordination store)', cols: [{ h: 'holder', w: 90 }, { h: 'token', w: 90 }, { h: 'expires in', w: 132 }], rows });
const taskDb = (rows) => ({ id: 'db', title: 'task database', cols: [{ h: 'highest token seen', w: 170 }, { h: 'last writer', w: 142 }], rows });
const tasks = (rows) => ({
  id: 'task',
  title: 'task',
  cols: [{ h: 'id', w: 40 }, { h: 'due', w: 56 }, { h: 'status', w: 80 }, { h: 'owner', w: 46 }, { h: 'lease', w: 52 }, { h: 'tries', w: 38 }],
  rows,
});

export const SCHEDULER_SCENES = [
  {
    id: 'duplicate',
    label: 'Duplicate runs and a lock',
    title: 'Every instance has its own @Scheduled timer, so the job runs once per instance unless a lock stops it',
    stage: SchedTableStage,
    frames: [
      {
        clock: '02:00:00',
        line: '@Scheduled(cron = "0 0 2 * * *")',
        nodes: [n('A', 'Instance A', ['own timer: 02:00'], 'new'), n('B', 'Instance B', ['own timer: 02:00'], 'new'), n('C', 'Instance C', ['own timer: 02:00'], 'new')],
        tables: [sent([])],
        arrows: [],
        note: 'The service runs as three instances. Each one has the same @Scheduled method, which sends the daily statements at 02:00. Each instance has its own timer and does not know about the others.',
      },
      {
        clock: '02:00:01',
        line: 'generateDailyStatements()',
        result: { text: 'customer 42 gets 3 statements', tone: 'bad' },
        nodes: [n('A', 'Instance A', ['runs the job'], 'bad', 'run 1'), n('B', 'Instance B', ['runs the job'], 'bad', 'run 2'), n('C', 'Instance C', ['runs the job'], 'bad', 'run 3')],
        tables: [sent([row('s1', ['42', '2026-11-23', 'A'], 'bad'), row('s2', ['42', '2026-11-23', 'B'], 'bad'), row('s3', ['42', '2026-11-23', 'C'], 'bad')])],
        arrows: [a('A', 's1', 'bad', 'sends'), a('B', 's2', 'bad', 'sends'), a('C', 's3', 'bad', 'sends')],
        note: 'All three timers fire at the same time, and all three instances run the job. Every customer gets the same statement three times. Scaling out made the scheduled work wrong. The fix is to let only one instance run each tick.',
      },
      {
        clock: '02:00:00',
        line: 'UPDATE shedlock ... WHERE name = ? AND lock_until <= now()',
        result: { text: 'only A may run', tone: 'ok' },
        nodes: [n('A', 'Instance A', ['lock taken until 02:05'], 'ok', 'winner'), n('B', 'Instance B', ['lock is held: skip'], 'warn', 'skipped'), n('C', 'Instance C', ['lock is held: skip'], 'warn', 'skipped')],
        tables: [shedlock([row('l1', ['daily-statements', 'A', '02:05'], 'new')]), sent([])],
        arrows: [a('A', 'l1', 'ok', '1 row'), a('B', 'l1', 'bad', '0 rows'), a('C', 'l1', 'bad', '0 rows')],
        note: 'Now the method also has a distributed lock, such as ShedLock. Each instance first runs one atomic UPDATE on the lock row: "take it only if lock_until is in the past". The database lets exactly one UPDATE change the row. A changed one row and won. B and C changed zero rows, so they skip this tick.',
      },
      {
        clock: '02:00:40',
        line: '@SchedulerLock(lockAtMostFor = "30m", lockAtLeastFor = "1m")',
        result: { text: 'one statement per customer', tone: 'ok' },
        nodes: [n('A', 'Instance A', ['job done in 40 s'], 'ok', 'ran once'), n('B', 'Instance B', ['skipped this tick'], 'none', null, true), n('C', 'Instance C', ['skipped this tick'], 'none', null, true)],
        tables: [shedlock([row('l1', ['daily-statements', 'A', '02:01'], 'ok')]), sent([row('s1', ['42', '2026-11-23', 'A'], 'ok')])],
        arrows: [a('A', 'l1', 'ok', 'unlock'), a('A', 's1', 'ok', 'sends')],
        note: 'Only A runs the job. If A crashes, the lock expires by itself after lockAtMostFor. Here the job finished early, but lockAtLeastFor keeps the lock until 02:01, so an instance with a slightly early clock cannot run the same tick again. The job should still be idempotent: running it twice must do no harm.',
      },
    ],
  },
  {
    id: 'failover',
    label: 'Leader failover and fencing',
    title: 'A leader holds a lease, and a fencing token stops an old leader that wakes up too late',
    stage: SchedTableStage,
    frames: [
      {
        clock: '10:00:00',
        line: 'lease time to live = 15 s',
        nodes: [n('A', 'Instance A', ['leader', 'renews every 5 s'], 'ok', 'leader'), n('B', 'Instance B', ['standby'], 'none'), n('C', 'Instance C', ['standby'], 'none')],
        tables: [lease([row('ls', ['A', '33', '15 s'], 'new')]), taskDb([row('db', ['33', 'A'], 'none')])],
        arrows: [a('A', 'ls', 'ok', 'renew')],
        note: 'Instead of locking each run, the instances elect one leader that does all the scheduling. The leader holds a lease in a coordination store, such as etcd, ZooKeeper, Consul or a Kubernetes Lease. It must renew the lease every few seconds. Each lease comes with a fencing token, here 33. The others stand by.',
      },
      {
        clock: '10:00:12',
        line: 'no renewal for 12 s',
        result: { text: 'dead or just slow? nobody can tell', tone: 'warn' },
        nodes: [n('A', 'Instance A', ['frozen: GC pause', 'no renewals'], 'bad', 'paused'), n('B', 'Instance B', ['standby, waiting'], 'none'), n('C', 'Instance C', ['standby, waiting'], 'none')],
        tables: [lease([row('ls', ['A', '33', '3 s left'], 'warn')]), taskDb([row('db', ['33', 'A'], 'none')])],
        arrows: [],
        note: 'A freezes. The cause could be a long garbage collection pause, a network partition or a crash. A stops renewing. The others cannot tell "dead" from "slow", so they wait for the lease to expire.',
      },
      {
        clock: '10:00:15',
        line: 'lease expired: B acquires it',
        result: { text: 'failover took about one TTL', tone: 'ok' },
        nodes: [n('A', 'Instance A', ['still frozen'], 'bad', 'paused'), n('B', 'Instance B', ['new leader', 'fencing token 34'], 'ok', 'leader'), n('C', 'Instance C', ['standby'], 'none')],
        tables: [lease([row('ls', ['B', '34', '15 s'], 'new')]), taskDb([row('db', ['34', 'B'], 'ok')])],
        arrows: [a('B', 'ls', 'ok', 'acquire'), a('B', 'db', 'ok', 'token 34')],
        note: 'The lease expires. B takes it and receives a higher fencing token, 34. B is the new leader and starts scheduling. Its writes carry token 34, so the task database now remembers 34 as the highest token it has seen.',
      },
      {
        clock: '10:00:20',
        line: 'UPDATE ... WHERE last_token <= 33',
        result: { text: 'rejected: 33 is older than 34', tone: 'ok' },
        nodes: [n('A', 'Instance A', ['wakes up', 'thinks it is leader'], 'bad', 'stale'), n('B', 'Instance B', ['leader', 'fencing token 34'], 'ok', 'leader'), n('C', 'Instance C', ['standby'], 'none')],
        tables: [lease([row('ls', ['B', '34', '10 s'], 'none')]), taskDb([row('db', ['34', 'B'], 'ok')])],
        arrows: [a('A', 'db', 'bad', 'token 33')],
        note: 'A wakes up. It still believes it is the leader and tries to write. Its write carries the old token 33, and the database rejects any token lower than the highest it has seen. A lease alone cannot stop this old leader, but the fencing token makes it harmless.',
      },
    ],
  },
  {
    id: 'claim',
    label: 'Workers claim tasks',
    title: 'Tasks are rows: workers claim due rows with SKIP LOCKED, and a lease lets them recover from a crash',
    stage: SchedTableStage,
    frames: [
      {
        clock: '02:00:00',
        line: 'tasks wait in the table until they are due',
        nodesTitle: 'Workers',
        nodes: [n('w1', 'Worker 1', ['polls every second'], 'ok'), n('w2', 'Worker 2', ['polls every second'], 'ok')],
        tables: [tasks([row('t1', ['T1', '02:00', 'NEW', '-', '-', '0']), row('t2', ['T2', '02:00', 'NEW', '-', '-', '0']), row('t3', ['T3', '02:05', 'NEW', '-', '-', '0'])])],
        arrows: [],
        note: 'Each task is a row in a table, with a due time. Several workers poll the table. The scheduling state lives in the database, so any worker can run any task, and there is no leader that can fail.',
      },
      {
        clock: '02:00:01',
        line: 'SELECT ... WHERE due <= now() FOR UPDATE SKIP LOCKED LIMIT 1',
        result: { text: 'no waiting, no double claim', tone: 'ok' },
        nodesTitle: 'Workers',
        nodes: [n('w1', 'Worker 1', ['claimed T1'], 'ok', 'T1'), n('w2', 'Worker 2', ['T1 is locked: skip it', 'claimed T2'], 'ok', 'T2')],
        tables: [tasks([row('t1', ['T1', '02:00', 'RUNNING', 'W1', '02:05', '1'], 'new'), row('t2', ['T2', '02:00', 'RUNNING', 'W2', '02:05', '1'], 'new'), row('t3', ['T3', '02:05', 'NEW', '-', '-', '0'])])],
        arrows: [a('w1', 't1', 'ok', 'claim'), a('w2', 't2', 'ok', 'claim')],
        note: 'Each worker runs the claim query. It locks the row it takes and marks it RUNNING with a lease (the "lease" column, locked_until in SQL). SKIP LOCKED means a worker ignores rows that another worker has locked. So Worker 2 skips T1 and takes T2. The workers never wait for each other and never claim the same row.',
      },
      {
        clock: '02:03:00',
        line: 'Worker 2 crashes',
        result: { text: 'T2 still says RUNNING', tone: 'warn' },
        nodesTitle: 'Workers',
        nodes: [n('w1', 'Worker 1', ['working on T1'], 'ok'), n('w2', 'Worker 2', ['crashed halfway', 'through T2'], 'bad', 'dead')],
        tables: [tasks([row('t1', ['T1', '02:00', 'RUNNING', 'W1', '02:05', '1']), row('t2', ['T2', '02:00', 'RUNNING', 'W2', '02:05', '1'], 'warn'), row('t3', ['T3', '02:05', 'NEW', '-', '-', '0'])])],
        arrows: [],
        note: 'Worker 2 crashes halfway through T2. Nothing tells the table, so T2 still says RUNNING. But its lease runs out at 02:05.',
      },
      {
        clock: '02:06:00',
        line: "... OR (status = 'RUNNING' AND locked_until < now())",
        result: { text: 'T2 runs again: at least once', tone: 'warn' },
        nodesTitle: 'Workers',
        nodes: [n('w1', 'Worker 1', ['T1 done', 'T2 lease expired', 'reclaims T2'], 'ok', 'recovery'), n('w2', 'Worker 2', ['down'], 'none', null, true)],
        tables: [tasks([row('t1', ['T1', '02:00', 'DONE', 'W1', '-', '1'], 'ok'), row('t2', ['T2', '02:00', 'RUNNING', 'W1', '02:11', '2'], 'new'), row('t3', ['T3', '02:05', 'NEW', '-', '-', '0'])])],
        arrows: [a('w1', 't2', 'ok', 'reclaim')],
        note: 'After 02:05 the lease on T2 has expired. Worker 1 polls again, finds T2 RUNNING with an expired lease, and reclaims it. T2 runs a second time from the start, so tries is now 2. Tasks run at least once, so they must be idempotent, for example keyed by task id and scheduled time.',
      },
      {
        clock: '02:12:00',
        line: 'retry with backoff, then a dead state',
        result: { text: 'more workers, more throughput', tone: 'ok' },
        nodesTitle: 'Workers',
        nodes: [n('w1', 'Worker 1', ['idle'], 'none'), n('w2', 'Worker 2', ['restarted, idle'], 'none')],
        tables: [tasks([row('t1', ['T1', '02:00', 'DONE', 'W1', '-', '1'], 'ok'), row('t2', ['T2', '02:00', 'DONE', 'W1', '-', '2'], 'ok'), row('t3', ['T3', '02:05', 'DONE', 'W2', '-', '1'], 'ok')])],
        arrows: [],
        note: 'All tasks are done. Workers also retry failed tasks with backoff, and move a task that fails too often to a dead state for a person to inspect. Adding workers adds throughput, because the database hands a different row to each worker.',
      },
    ],
  },
];
