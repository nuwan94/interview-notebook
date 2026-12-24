---
title: Distributed scheduler — running jobs once across many instances
nav: Distributed scheduler
slug: distributed-scheduler
summary: How to run scheduled jobs correctly when a service has many instances: why @Scheduled duplicates work, distributed locks (ShedLock), leader election and fencing, Quartz clustering, database task queues with SKIP LOCKED, Kubernetes CronJobs, workflow engines, and the reliability rules (idempotency, misfires, leases), with Java examples and interview questions.
tags: [Scheduling, Distributed systems, Quartz, ShedLock, Spring, Kubernetes]
order: 41
topic: Microservices / State and coordination
updated: 2026-12-24
subnav: true
---

"We scaled the service to three instances, and now the nightly job runs three times." Every distributed scheduler question starts with that sentence. Interviewers then ask:

- How do you make a scheduled job run once in a cluster?
- What happens when the node running it dies?
- How do you avoid having two leaders?
- How would you design a scheduler for millions of jobs?

This lesson covers the options, from a one-line lock to a full scheduling service, and the reliability rules that apply to all of them.

It builds on [microservice patterns](lesson:microservice-patterns) and uses [idempotency](lesson:microservice-patterns#idempotency) a lot. Its coordination ideas are like [locks in Java](lesson:java-concurrency), but across processes instead of threads.

A job that is right on one server goes wrong on three. Fix it, and then make the job slower:

```demo
name: three-clocks
```

> **One sentence to remember:** *A scheduled job may run more than once in a cluster, so make it idempotent.*

## The problem {#problem}

### What goes wrong with @Scheduled {#scheduled}

Spring's `@Scheduled` is a **local** timer inside one JVM. So is `java.util.concurrent.ScheduledExecutorService`. Neither knows that other instances exist.

```java
@Scheduled(cron = "0 0 2 * * *", zone = "Asia/Singapore")     // every instance runs this at 02:00
public void generateDailyStatements() { ... }
```

With three instances, the method runs three times. The same happens with Kubernetes replicas, auto-scaling groups and rolling deploys.

A *distributed* scheduler must meet these requirements:

- **At most one run per tick** across the cluster, so there are no duplicates. Usually also **at least one** run, so nothing is missed. In practice you want the effect of *exactly one* run.
- **Survive failure.** If the node running the job dies, another node continues or retries.
- **No single point of failure** in the scheduler itself.
- **Scale.** Handle many jobs and many workers, and spread the load.
- **Observability and control.** You can see what ran, and you can pause, retry and backfill (run missed periods later).

### Vocabulary {#vocab}

| Term | Meaning |
| --- | --- |
| **Cron expression** | A schedule such as `0 0 2 * * *`. In Spring the six fields are second, minute, hour, day of month, month and day of week. |
| **Fixed rate / fixed delay** | Fixed rate runs every N ms counted from the start of the last run. Fixed delay counts from the end of the last run. |
| **Misfire** | A trigger could not run on time, because all nodes were down or the thread pool was busy. A policy decides whether to skip it, run it once now, or catch up every missed run. |
| **Overlap** | The next tick starts while the previous run is still going. |
| **Lease** | A lock with an expiry time that the holder must keep renewing. If the holder stops renewing, the lease runs out on its own. |
| **Fencing token** | An increasing number issued with each lease. Resources reject writes that carry an old token. |
| **Idempotent job** | Running it twice has the same effect as running it once. |
| **Time zone / DST** | On a daylight-saving day, a "02:30" job may not exist, or may happen twice. Prefer UTC or an explicit zone. |

Try it in the lab: [The statement job that ran three times](lab:ms-sched-duplicate).

## Approaches {#approaches}

### Overview {#overview}

| Approach | Idea | Good for | Weakness |
| --- | --- | --- | --- |
| **Single dedicated instance** | Only one deployment (replicas=1) runs the scheduled code. | Tiny systems. | It is a single point of failure, and nothing runs during a deploy. |
| **Distributed lock (ShedLock)** | Every instance tries to take a named lock, and the winner runs. | A few cron-style jobs in a Spring app. | Lock expiry and clocks cause edge cases. There is no scheduling state and no UI. |
| **Leader election** | One elected leader schedules everything. A lease handles failover. | Several jobs, when a coordination service already exists. | It needs fencing, and failover takes time. |
| **Clustered job scheduler (Quartz JDBC)** | Triggers and locks are stored in a shared database. | Many jobs, misfire handling and persistence. | The database becomes a bottleneck, and it needs tuning. |
| **Database task queue** | Tasks are rows. Workers claim due rows with `SKIP LOCKED`. | High volume, retries and dynamic jobs. | Polling adds load, and there is no strict order. |
| **Platform scheduler (Kubernetes CronJob, cloud scheduler)** | The platform starts a container or makes an HTTP call. | Batch containers and simple crons. | Read the run guarantees carefully, because a run can be skipped or doubled. Containers have a cold start. |
| **Workflow engine (Temporal, Airflow, Step Functions)** | Durable workflows with schedules, retries and history. | Long, multi-step processes you need to observe. | It is extra infrastructure to run. |

### Distributed lock with ShedLock {#shedlock}

**ShedLock** makes sure a scheduled method runs at most once at the same time. It does this by taking a named lock in a shared store, such as a JDBC table, Redis, ZooKeeper or MongoDB.

It is a lock, not a scheduler. The timers still live in every instance.

```java
@Configuration
@EnableScheduling
@EnableSchedulerLock(defaultLockAtMostFor = "10m")
class SchedulingConfig {
    @Bean
    LockProvider lockProvider(DataSource ds) {
        return new JdbcTemplateLockProvider(JdbcTemplateLockProvider.Configuration.builder()
            .withJdbcTemplate(new JdbcTemplate(ds)).usingDbTime().build());   // use the database clock, not the node clock
    }
}

@Component
class StatementJob {
    @Scheduled(cron = "0 0 2 * * *", zone = "UTC")
    @SchedulerLock(name = "daily-statements", lockAtMostFor = "30m", lockAtLeastFor = "1m")
    public void run() { ... }
}
```

The lock table has one row per lock name, with the columns `name`, `lock_until`, `locked_at` and `locked_by`. Taking the lock is one atomic statement, roughly:

`UPDATE shedlock SET lock_until = ?, locked_by = ? WHERE name = ? AND lock_until <= now()`

The instance that updates one row wins. The others update zero rows and skip this tick.

- **`lockAtMostFor`** is the safety net for a crash. If the winner dies, the lock expires after this time, so another instance can run the next tick. Set it **longer than the longest normal run**. Otherwise a second instance can start while the first one is still working.
- **`lockAtLeastFor`** keeps the lock for at least this long, even if the job finished early. This stops a node whose clock is slightly fast from running the same tick again. Use the database time (`usingDbTime`) to avoid clock skew (clocks on different machines that disagree).
- ShedLock does **not** extend the lock while the job runs, and it does **not** fence. A job that runs longer than `lockAtMostFor` can overlap with the next run. So make jobs idempotent, and choose a generous timeout.

### Leader election and fencing {#leader}

Instead of locking every run, you can elect **one leader** that does all the scheduling. The other nodes stand by.

Ways to elect a leader:

- **ZooKeeper**, using ephemeral sequential nodes or Curator's `LeaderLatch`.
- **etcd** or **Consul**, using sessions and leases.
- **Kubernetes**, using a `Lease` object, as the `leader-election` libraries do.
- **Redis** locks with an expiry, or a **database row** used as a lease.
- In Spring, Spring Integration offers `LockRegistryLeaderInitiator`, and Spring Cloud Kubernetes has leader election too.

The leader holds a **lease** (a lock with a time to live, or TTL) and **renews** it every few seconds. If it stops renewing, because of a crash, a network partition or a long garbage collection pause, the lease expires after the TTL. Then another node takes over. So failover takes about one TTL.

The hard part is the **zombie leader**. A paused node wakes up after a new leader was elected. It still believes it is the leader, and it acts. A lease alone cannot prevent this, because the node cannot know it was paused.

The fix is a **fencing token**:

1. Every time the lease is acquired, the store returns a strictly increasing number.
2. The leader sends this number with each write.
3. The resource (a database, storage or a downstream API) **rejects tokens lower than the highest it has seen**.

Try it with and without the check:

```demo
name: old-leader
```

```mermaid
sequenceDiagram
  participant A as Instance A
  participant B as Instance B
  participant S as Coordination store
  participant D as Task database
  A->>S: acquire lease
  S-->>A: granted, token 33
  A->>D: write with token 33
  Note over A: GC pause, stops renewing
  B->>S: acquire lease (A's expired)
  S-->>B: granted, token 34
  B->>D: write with token 34
  A->>D: write with token 33 (waking up)
  D-->>A: rejected: token 33 is older than 34
```

### Quartz in cluster mode {#quartz}

**Quartz** is the classic Java job scheduler. It has jobs, triggers (cron and simple), calendars, misfire policies and persistence.

In **clustered mode**, every node uses the same JDBC job store. Nodes claim triggers with row locks in the database, so each trigger fires on exactly one node. If a node dies, another node can recover its unfinished jobs (`requestsRecovery`).

```properties
org.quartz.scheduler.instanceName = statements
org.quartz.scheduler.instanceId = AUTO
org.quartz.jobStore.class = org.quartz.impl.jdbcjobstore.JobStoreTX
org.quartz.jobStore.driverDelegateClass = org.quartz.impl.jdbcjobstore.PostgreSQLDelegate
org.quartz.jobStore.dataSource = app
org.quartz.jobStore.isClustered = true
org.quartz.jobStore.clusterCheckinInterval = 7500
org.quartz.jobStore.misfireThreshold = 60000
org.quartz.threadPool.threadCount = 10
```

Spring Boot integrates Quartz with `spring-boot-starter-quartz` (`spring.quartz.job-store-type=jdbc`).

Points to know:

- All nodes need **synchronised clocks**.
- The database is the coordinator, so locks compete when triggers fire at a high rate.
- Nodes do not share the work *inside* one job. Each job runs on one node.
- Misfire instructions (`DO_NOTHING`, `FIRE_ONCE_NOW`, `IGNORE_MISFIRE_POLICY`) decide what happens to runs missed during downtime.

Lighter tools with the same database-backed idea are **db-scheduler** and **JobRunr** (background jobs with a dashboard).

### Database task queue with SKIP LOCKED {#skip-locked}

For high volume or dynamic jobs, make each task a **row**, and let workers claim the rows that are due.

The key is `SELECT ... FOR UPDATE SKIP LOCKED`, which PostgreSQL, MySQL 8 and Oracle support. A worker locks the rows it takes and ignores rows that other workers have locked. So workers never block each other and never take the same row.

```demo
name: claim-jobs
```

```sql
-- claim up to 10 due tasks, with a lease
WITH picked AS (
  SELECT id FROM task
  WHERE status IN ('NEW', 'RETRY') AND run_at <= now()
     OR status = 'RUNNING' AND locked_until < now()          -- reclaim tasks of dead workers
  ORDER BY run_at
  LIMIT 10
  FOR UPDATE SKIP LOCKED
)
UPDATE task t
SET status = 'RUNNING', locked_by = :worker, locked_until = now() + interval '5 minutes', attempts = attempts + 1
FROM picked WHERE t.id = picked.id
RETURNING t.*;
```

```java
@Scheduled(fixedDelay = 1000)
void poll() {
    for (Task t : taskRepository.claimDue(workerId, 10)) {      // the query above
        executor.submit(() -> {
            try {
                handler.handle(t);                               // must be idempotent
                taskRepository.markDone(t.getId(), workerId);
            } catch (Exception e) {
                taskRepository.markFailed(t.getId(), workerId, backoff(t.getAttempts()), e);
            }
        });
    }
}
```

What this design gives you:

- retries with backoff (waiting longer after each failure),
- a lease, so the tasks of crashed workers are reclaimed,
- more parallel work as you add workers,
- simple observability, because the table is the state.

What it costs:

- Polling adds load. Tune the interval, or use `LISTEN/NOTIFY` to wake the workers up.
- There is no strict global order.
- The database sets the limit on throughput.

The same design works with Redis (a sorted set scored by run time), SQS delay queues or Kafka retry topics on other stacks.

### Kubernetes CronJob and platform schedulers {#k8s}

A Kubernetes **CronJob** creates a Job (a pod) on a schedule. The platform is the scheduler, not your app, so no instances compete.

```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: daily-statements
spec:
  schedule: "0 2 * * *"
  timeZone: "Asia/Singapore"
  concurrencyPolicy: Forbid          # Allow | Forbid (skip if still running) | Replace
  startingDeadlineSeconds: 300       # how late a missed run may still start
  successfulJobsHistoryLimit: 3
  failedJobsHistoryLimit: 3
  jobTemplate:
    spec:
      backoffLimit: 2                # retries of a failed pod
      activeDeadlineSeconds: 3600
      template:
        spec:
          restartPolicy: OnFailure
          containers:
            - name: statements
              image: registry.example.com/statements:1.4.0
```

Read the documented guarantees carefully. A run can occasionally be **skipped or started twice**, so jobs should still be idempotent. The control plane is itself the single scheduler, so you depend on its availability.

Cloud equivalents are AWS EventBridge Scheduler, Google Cloud Scheduler and Azure Logic Apps. They are best for "run this container or HTTP endpoint at 02:00".

### Workflow engines {#workflow}

For work that has many steps, runs for a long time and must be observable, use a **workflow engine**:

- **Temporal** runs durable code with built-in schedules, retries, timers and history. It is also useful for [sagas](lesson:saga).
- **Apache Airflow** runs batch DAGs (graphs of steps) and data pipelines.
- **Camunda** and **AWS Step Functions** run workflows too.
- **Spring Batch**, together with a scheduler, handles batch processing in chunks.

These engines save the state of each run. So a crashed worker continues where it stopped. The cost is running and learning another platform.

Try it in the lab: [A leader that freezes: leases and fencing tokens](lab:ms-sched-leader), [Workers claiming due tasks from a table](lab:ms-sched-claim).

## Designing a scheduler service {#design}

### Architecture {#architecture}

"Design a system that schedules millions of jobs" is a classic design question. Split it into three concerns:

- **storage** of job definitions and run state,
- the **trigger** component, which decides what is due,
- **workers**, which run the jobs.

```mermaid
flowchart LR
  API["Scheduler API<br/>create, pause, cancel"] --> DB[("Job store<br/>definitions, next_run, state")]
  T1["Trigger node 1<br/>shard 0"] --> DB
  T2["Trigger node 2<br/>shard 1"] --> DB
  T1 --> Q["Queue or broker"]
  T2 --> Q
  Q --> W1["Worker 1"]
  Q --> W2["Worker 2"]
  Q --> W3["Worker 3"]
  W1 --> DB
  W2 --> DB
  W3 --> DB
  M["Metrics, alerts, dashboard"] -.-> DB
```

- **Job store.** It holds the job id, the schedule (cron or a one-off time), the payload, `next_run_at`, the state, the attempt count, the owner and the lease expiry. It has an index on `(state, next_run_at)`.
- **Triggers.** They find jobs with `next_run_at <= now`, put them on the queue, and calculate the next run. **Shard** the jobs, for example by a hash of the job id, so each trigger node handles its own slice. A lease or a coordinator decides who owns each shard. This scales the search for due jobs and removes the single leader.
- **Queue and workers.** The queue separates *deciding* from *doing*. The trigger only puts jobs on the queue, which is cheap and fast. Workers pull jobs and run them. They scale on their own and apply retries and concurrency limits per job type.
- **Timers at scale.** Polling the table every second works up to a point. For very large numbers of jobs, keep an in-memory **priority queue** or a **timing wheel** per shard. A timing wheel is a ring of time slots, and a hierarchical one handles long delays. Refill it from the store, for example with the next minute of jobs. The database is then read in batches instead of once per job.

### Execution semantics {#semantics}

You cannot get exactly-once execution when failures happen. You get **at-least-once** execution, and you make the effect happen once:

- Give each run an id, such as `jobId + scheduledTime`. Pass it to the job as an **idempotency key**. Remove duplicates in the target, with a unique constraint or an "already processed" table, as with [idempotent consumers](lesson:microservice-patterns#idempotency).
- **At-most-once** (no retry) is acceptable only for jobs where a skipped run does no harm.
- Record each change of run state (`SCHEDULED`, `RUNNING`, `SUCCEEDED`, `FAILED`, `DEAD`). Use **heartbeats or leases** to find stuck runs, and reclaim them after the lease expires.
- **Retry** with exponential backoff and a maximum. After N attempts, move the job to a **dead-letter** state and send an alert.
- Control **overlap**: skip, queue or kill the previous run. Set **timeouts**, and enforce **concurrency limits** per job type.
- Choose the **misfire** policy on purpose: run once on recovery, run every missed tick, or skip.

### Pitfalls {#pitfalls}

| Pitfall | Consequence | Fix |
| --- | --- | --- |
| `@Scheduled` with several instances. | The job runs several times. | Use a lock, a leader or a platform scheduler. |
| `lockAtMostFor` is shorter than the job. | A second run overlaps the first. | Make it longer than the longest run, and make the job idempotent. |
| Trusting node clocks. | Skew causes early or double runs. | Use database time, NTP and `lockAtLeastFor`. |
| A lease without fencing. | A zombie leader writes after failover. | Have the resource check fencing tokens. |
| Jobs that are not idempotent. | Duplicates after a retry or failover. | Use idempotency keys and unique constraints. |
| A long job in the scheduler thread. | It blocks other triggers and starves the thread pool. | Hand the work off to a worker pool or a queue. |
| Cron and time zones. | Runs are skipped or doubled when daylight saving changes. | Use UTC or an explicit zone, and avoid 02:00 to 03:00 local time. |
| Everything polls every second. | High database load. | Claim in batches, back off, and wake workers with notifications. |
| No visibility. | Stuck jobs go unnoticed. | Track metrics (lag, duration, failures) and alert on "not run since". |
| Thundering herd at :00. | A load spike on the hour. | Add jitter (a small random delay) and spread the schedule. |

## Cheat sheet {#cheatsheet}

| Need | Use |
| --- | --- |
| A few cron jobs in a Spring service with many instances | ShedLock (`@SchedulerLock`) |
| One scheduling brain with failover | Leader election with a lease and a fencing token |
| Many jobs, misfire handling and persistence | A Quartz JDBC cluster, db-scheduler or JobRunr |
| High volume, retries and dynamic tasks | A database task table with `FOR UPDATE SKIP LOCKED` and leases |
| Run a container on a schedule | A Kubernetes CronJob (`concurrencyPolicy: Forbid`) |
| Long, multi-step and observable work | Temporal, Airflow or Step Functions |
| Never trust | Node clocks, "exactly once", or an expiring lock without idempotency |
| Always use | Idempotent jobs, leases, retries with backoff, a dead-letter state and metrics |

## Interview questions {#questions}

### [basic] Why does @Scheduled misbehave when you scale a service out? {#scheduled-q}

Because `@Scheduled` is a local timer inside each JVM. It does not know about the other instances.

With three instances, the method fires three times per tick. That causes duplicate emails, charges or reports. You need coordination, so that only one instance runs each tick. The options are a distributed lock, a leader, a clustered scheduler or a platform scheduler.

### [basic] What is a distributed lock and how does ShedLock use it? {#shedlock-q}

A distributed lock is a lock kept in a shared store, so that processes on different machines can keep each other out.

How ShedLock uses it:

1. It keeps one row per lock name in a database (or in Redis or ZooKeeper).
2. It takes the lock with one atomic conditional update: "only if `lock_until` is in the past".
3. The one instance that updates the row runs the job. The others skip that tick.

`lockAtMostFor` frees the lock if the holder dies. `lockAtLeastFor` prevents a quick second run caused by clocks that disagree.

### [basic] What does idempotent mean for a scheduled job, and why does it matter? {#idempotent-q}

Idempotent means running the job twice has the same effect as running it once.

It matters because distributed schedulers only guarantee at-least-once execution. Failover, retries and lock expiry all cause duplicates, so duplicates will happen.

Make the effect safe in three ways:

- Key the work on an id, such as the job id plus the scheduled time.
- Use unique constraints, or check whether the work was already done.
- Write results with upserts (insert, or update if the row exists).

### [basic] What is the difference between fixedRate, fixedDelay and a cron expression? {#timers-q}

- **`fixedRate`** starts runs at a constant interval, counted from the **start** of the previous run. If a run is slow, runs can overlap or queue up.
- **`fixedDelay`** waits a set time after the previous run **finishes**. So runs never overlap.
- **A cron expression** fires at calendar times, for example every day at 02:00 in a given time zone.

Use cron for business times and `fixedDelay` for polling.

### [basic] How does a Kubernetes CronJob avoid duplicate runs? {#cronjob-q}

The control plane creates one Job per schedule tick, so your replicas do not compete.

- `concurrencyPolicy: Forbid` skips a tick while the previous Job is still running.
- `startingDeadlineSeconds` limits how late a missed run may still start.
- `backoffLimit` retries failed pods.

Occasional skips or double runs are still possible, so the job should be idempotent.

### [intermediate] Compare ShedLock with Quartz in cluster mode. {#shedlock-vs-quartz}

- **ShedLock** is only a lock around methods. Every instance still schedules them locally. It is tiny to adopt, but it has no job persistence, no misfire handling, no dynamic jobs and no UI.
- **Quartz in cluster mode** stores jobs, triggers and state in the database. It fires each trigger on exactly one node and recovers the jobs of dead nodes. It supports misfire policies and dynamic scheduling. The cost is more configuration, more database tables and competition for locks.

Choose ShedLock for a few cron methods. Choose Quartz (or db-scheduler, JobRunr or Temporal) when jobs are many, dynamic, or must survive restarts with their history.

### [intermediate] How does leader election work, and why do you need a fencing token? {#leader-q}

How it works:

1. Nodes compete for a lease in a coordination store, such as ZooKeeper, etcd, Consul, a Kubernetes Lease or a database row.
2. The node that holds the lease is the leader, and it keeps renewing the lease.
3. If it fails to renew, the lease expires and another node wins.

Why you need a fencing token: an old leader that was paused or cut off by the network may not know that it lost the lease, and it can still act. A **fencing token** is an increasing number issued with each lease and checked by the resource. The resource rejects writes from the stale leader. This is the only way to make failover safe.

### [intermediate] What happens if the node running a job crashes in the middle? {#crash-q}

The lock or lease expires (`lockAtMostFor`, the TTL, or `locked_until`). Then another node takes over at the next tick, or reclaims the task. The job runs again, from the start or from a checkpoint.

That is why execution is at-least-once, and why the job must be idempotent or able to resume. A heartbeat or a lease on the task row lets the system notice the dead worker quickly. Quartz recovers jobs that are flagged `requestsRecovery`.

### [intermediate] What is SELECT ... FOR UPDATE SKIP LOCKED and why is it useful for job queues? {#skip-locked-q}

It locks the rows that a transaction selects. If a row is already locked by another transaction, it skips that row instead of waiting.

So several workers can run the same claim query at the same time, and each gets different tasks. They never block each other and never claim the same task twice. Add a `status` column, a `locked_until` lease and an attempts counter, and you get a reliable, scalable queue directly in PostgreSQL or MySQL 8.

### [intermediate] What is a misfire and how do you handle it? {#misfire-q}

A misfire is a trigger that could not fire on time, because all nodes were down or busy.

The policy must be chosen on purpose. There are three choices:

1. **Skip it.** This is fine for a periodic cache refresh.
2. **Run once immediately on recovery.** This suits a daily report.
3. **Catch up every missed run.** This is rare, and only needed when each tick carries its own data.

Quartz has misfire instructions per trigger. Kubernetes uses `startingDeadlineSeconds`. In your own scheduler, store `next_run_at` and decide when polling.

### [intermediate] How do you prevent overlapping runs of the same job? {#overlap-q}

It depends on where the job runs:

- **Locally**, use `fixedDelay` instead of `fixedRate`.
- **Across nodes**, hold a lock for the whole run. Size it above the longest run, or extend it with a heartbeat.
- **In Quartz**, use `@DisallowConcurrentExecution`.
- **In Kubernetes**, use `concurrencyPolicy: Forbid`.
- **In a task table**, mark a run `RUNNING` with a lease, and skip the job while that lease is active.

Also set a job timeout, so a run that hangs does not block forever.

### [intermediate] How do clocks affect distributed scheduling? {#clocks-q}

The clocks on different nodes drift apart. So one node may think a tick is due earlier than another does, or that a lock has expired when it has not.

Ways to reduce the risk:

- Use the database or the coordination service as the single source of time (`now()` in the SQL).
- Run NTP to keep clocks in sync.
- Give locks a `lockAtLeastFor`.
- Never rely on local timestamps for correctness.

Fencing tokens give an order that does not depend on clocks at all.

### [intermediate] How would you schedule jobs per time zone and handle daylight-saving changes? {#timezone-q}

Store each schedule with an explicit time zone. Calculate the next run with a library that knows the daylight-saving (DST) rules, such as `CronExpression` with a `ZoneId`, or Quartz `inTimeZone`.

Some local times do not exist (the gap when clocks spring forward), and some happen twice (when clocks fall back). Both need a policy. For system jobs the safest choice is UTC. Always keep `next_run_at` in UTC in the store.

### [deep] Design a scheduler that can run millions of jobs reliably. {#design-q}

Separate storage, triggering and execution. Then:

1. **Store** job definitions and run state in a database, with an index on `(state, next_run_at)`.
2. **Shard** the jobs by a hash, so several trigger nodes each own a shard. Hold shard ownership with leases.
3. **Trigger.** Each trigger node loads the next window of due jobs into an in-memory timing wheel or priority queue, and puts each job on a queue when it is due.
4. **Execute.** Workers take jobs from the queue, with concurrency limits per job type. A worker takes a lease, runs the job with an idempotency key, sends heartbeats and writes the outcome.
5. **Handle failure.** Failed jobs are retried with backoff, then moved to a dead state. Expired leases are reclaimed.
6. **Watch it.** Metrics such as scheduling lag, failures and stuck runs drive alerts.

Also add an API to create, pause, cancel and backfill jobs, add jitter to spread out peaks, and use fencing tokens for shard owners.

### [deep] Can a distributed scheduler guarantee exactly-once execution? {#exactly-once-q}

**No**, not when crashes and network partitions happen.

A worker may finish the work and then die before recording it. The scheduler cannot know whether the work was done, so it must choose: retry (at-least-once) or not retry (at-most-once).

Practical systems give **at-least-once delivery and make the effect idempotent**. They use an idempotency key per run, writes that remove duplicates, and the transactional outbox. The result is *effectively-once* processing. When the work and its bookkeeping happen in one database transaction, the guarantee is exact.

### [deep] What are the problems with using Redis for a scheduler lock? {#redis-lock-q}

A single Redis lock (`SET key value NX PX ttl`) is fast, but its safety depends on timing. Three problems:

1. If the holder pauses for longer than the TTL, another client gets the lock, and both run.
2. If Redis fails over to a replica, a lock that was not yet copied to the replica can be lost.
3. Releasing the lock must check the owner token. Otherwise a client can delete someone else's lock.

Redlock spreads the lock across several Redis instances. That improves availability, but people still debate whether it is correct.

For critical exclusion, use a store based on consensus (ZooKeeper, etcd) or a database. In either case, add fencing tokens and make the work idempotent.

### [deep] How would you run a job on every node, or on exactly one node per shard? {#sharding-q}

- **On every node** (a cache refresh or local cleanup): a plain `@Scheduled` is the right tool.
- **On exactly one node per shard:** assign shards with consistent hashing or a coordinator. Give each node a lease per shard. ZooKeeper, a Kafka consumer group or Kubernetes StatefulSet ordinals can also assign them. When a node leaves, its shards are reassigned after the lease expires.

The job processes only the keys in its own shard, and it uses fencing for writes.

### [coding] Run a nightly job once across all instances with ShedLock. {#coding-shedlock}

```java
@Component
class StatementJob {

    @Scheduled(cron = "0 0 2 * * *", zone = "UTC")
    @SchedulerLock(name = "daily-statements", lockAtMostFor = "PT30M", lockAtLeastFor = "PT1M")
    public void generate() {
        LocalDate day = LocalDate.now(ZoneOffset.UTC).minusDays(1);
        for (Account a : accounts.findActive()) {
            statements.generateIfAbsent(a.getId(), day);        // idempotent: unique (account_id, day)
        }
    }
}
```

How it works:

- All instances share the same lock name.
- `lockAtMostFor` is longer than the longest run, so the lock does not expire in the middle of the job.
- `lockAtLeastFor` protects against clock skew.
- The lock table lives in the shared database.
- The work is idempotent, so running it again after a crash does no harm.

### [coding] Claim tasks safely from a table with Spring Data JPA. {#coding-claim}

```java
public interface TaskRepository extends JpaRepository<Task, Long> {

    @Query(value = """
        SELECT * FROM task
        WHERE (status IN ('NEW','RETRY') AND run_at <= now())
           OR (status = 'RUNNING' AND locked_until < now())
        ORDER BY run_at
        LIMIT :n
        FOR UPDATE SKIP LOCKED
        """, nativeQuery = true)
    List<Task> lockDue(@Param("n") int n);
}

@Service
class TaskClaimer {
    @Transactional
    public List<Task> claim(String worker, int n) {
        List<Task> tasks = repository.lockDue(n);                        // rows locked until commit
        Instant lease = Instant.now().plus(Duration.ofMinutes(5));
        tasks.forEach(t -> t.start(worker, lease));                      // RUNNING, locked_by, locked_until, attempts + 1
        return tasks;                                                    // commit releases row locks; the lease now protects them
    }
}
```

How it works:

- The claim transaction is short: claim, mark as `RUNNING`, commit. The work runs outside it.
- The lease handles workers that crash.
- `attempts` drives the backoff and the move to a dead state.
- The handler must be idempotent. A slow worker can lose its lease, and then the task runs again.

### [coding] Add a fencing check to a write. {#coding-fencing}

```java
@Transactional
public void updateProgress(long taskId, long fencingToken, int done) {
    int rows = jdbc.update("""
        UPDATE task_progress
        SET done = ?, last_token = ?
        WHERE task_id = ? AND last_token <= ?            -- reject anything older than the latest seen token
        """, done, fencingToken, taskId, fencingToken);
    if (rows == 0) {
        throw new StaleLeaderException("token " + fencingToken + " is stale");
    }
}
```

How it works:

- The resource enforces the rule, not the leader.
- Each write carries the token the leader received with its lease.
- The database keeps the highest token it has seen.
- A zombie leader with an older token is refused. So the data stays correct even when the lease timing goes wrong.
