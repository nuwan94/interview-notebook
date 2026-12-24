---
title: Migrating between SQL and NoSQL safely — backfill, sync, verify, cut over
nav: SQL and NoSQL migration
slug: sql-nosql-migration
summary: How to move data between a relational database and a NoSQL store without downtime or data loss, whether to migrate at all, what changes in the data model, the expand, migrate and contract phases, the backfill, keeping both stores in sync with change data capture, the outbox and why dual writes are unsafe, verifying with counts, checksums and shadow reads, shifting reads and then writes, rollback with reverse sync, the point of no return, and cleaning up, with Spring Batch, Spring and bank examples and interview questions.
tags: [Database, Migration, SQL, NoSQL, CDC, Outbox, Backfill, Zero downtime, Spring, DevOps]
order: 99
topic: Databases / Schema migrations
updated: 2026-12-24
subnav: true
---

Moving a system from a relational database to a NoSQL store, or back, is one of the riskiest changes a team can make. Interviewers ask about it because it shows whether you think about data, not only code. Expect questions like these:

- Should we migrate at all?
- How do you move a large table without downtime?
- How do you keep the old and the new store in sync while you move?
- How do you know the data is correct?
- How do you switch over, and how do you go back if it goes wrong?
- Why is a dual write dangerous?

This lesson builds on [SQL vs NoSQL](lesson:sql-vs-nosql#choosing), [schema migrations with Flyway and Liquibase](lesson:flyway-liquibase#safe) and [ACID and BASE](lesson:acid-base). The examples use a bank.

The hard part is keeping two stores the same while you move. Try to break the obvious way:

```demo
name: dual-write
```

> **One sentence to remember:** *Run the old and the new store side by side, check that they match, move reads and then writes in small steps, and keep a way back until you are sure.*

In more detail: never switch everything in one night. Every step must be small, checked and reversible, and the old store stays until the new one has proved itself.

## Why this is risky {#why}

A migration changes three things at once:

- **The data.** Every row must arrive, and arrive correctly. A missing or changed value in a bank ledger is a serious incident.
- **The behaviour.** The new store has different rules for transactions, consistency, queries and limits. Code that worked on the old store may break.
- **The load.** Copying millions of rows while customers use the system can slow it down.

The usual failure is a **big bang**: stop the system, copy everything, switch, and hope. It fails because the copy takes longer than planned, a problem is found after the switch, and there is no way back. The safe approach is the opposite:

1. Run both stores side by side.
2. Move in small steps.
3. Check each step.
4. Keep every step reversible until the last one.

## Should you migrate at all? {#decide}

Migration costs months of work and carries risk. Ask first whether you need it.

| Good reasons | Weak reasons |
| --- | --- |
| The data shape no longer fits: huge documents with no joins, or a graph of relationships. | The new database is fashionable. |
| The load cannot be handled by the current database, even after tuning, indexes and read replicas. | A single slow query that an index would fix. |
| A feature needs the other model, such as full-text search, time series or a key-value lookup at huge scale. | A wish to avoid learning SQL, or to avoid schema changes. |
| The licence or the cost of the current database is too high. | A belief that NoSQL is always faster. |
| The team already runs and understands the target store. | The team has never operated the target store. |

**Look at cheaper options first.**

- **Tune the current database:** indexes, query fixes, partitioning, read replicas ([scaling](lesson:sql-vs-nosql#scaling)).
- **Add a second store beside the first**, instead of replacing it. For example, keep the relational database as the source of truth and add a search index or a cache for the read-heavy part ([polyglot persistence](lesson:sql-vs-nosql#polyglot), [Redis caching](lesson:redis-caching)).
- **Move one part, not all.** Often only one table or one feature needs the new store.

Write down the reason, the expected gain and how you will measure it. If you cannot measure the gain, you cannot tell whether the migration worked.

## What changes between the two worlds {#differences}

Plan for these differences before you copy a single row:

| Area | Relational (SQL) | NoSQL (document, key-value, wide-column) |
| --- | --- | --- |
| **Shape of data** | Normalised tables, joined at read time. | Data shaped for the questions you ask, often embedded or duplicated. |
| **Relationships** | Foreign keys, enforced by the database. | Usually not enforced. The application checks. |
| **Transactions** | Multi-row ACID transactions. | Often one document or one item only, or limited transactions. |
| **Queries** | Any query with `JOIN`, `GROUP BY` and ad hoc filters. | Fast for the access paths you designed. Others are slow or impossible. |
| **Consistency** | Strong by default. | Often eventual, with options to choose. |
| **Schema** | Fixed, changed with migrations. | Flexible, so the application must handle old and new shapes. |
| **Identity** | Auto-increment ids or sequences. | Application-generated ids, such as UUIDs or composite keys. |
| **Types** | Exact `DECIMAL` for money, real dates. | Floating point by default in some stores. Dates and decimals need care. |

Three details cause many bugs, so check them early:

- **Money.** Never store money as a floating-point number. Use a decimal type, or whole minor units such as cents.
- **Time.** Store timestamps in UTC with one agreed precision. Different stores round differently.
- **Nulls and empty values.** An empty string, a missing field and `null` are three different things in a document store.

## Remodel the data for the target {#model}

A migration is not a copy. You **redesign** the data for the new store. The method is always the same:

1. **List the access patterns.** Write down every read and write the system does today: "get an account by id", "list the last fifty transactions of an account", "find a customer by email".
2. **Choose the keys and the shape** that make each one fast ([embed or reference](lesson:sql-vs-nosql#embed)).
3. **Decide what to duplicate.** Duplicated data is normal in NoSQL, but each copy needs an owner and a way to be updated.
4. **Decide what the database no longer guarantees,** and who guarantees it instead: foreign keys, unique rules, transactions.

**Example: relational to document.** A customer has addresses and accounts in three tables. In a document store, the customer and the addresses become one document, because they are read together. The accounts stay separate, because they grow and change on their own. Transactions stay in their own collection, keyed by account.

**Example: relational to a key-value or wide-column store.** Use the question to choose the key: `account_id` as the partition key and the time as the sort key. The "last fifty transactions of an account" then becomes one contiguous read.

**NoSQL to relational** is the same work in the other direction. Fields that every document has become columns. Rarely used or changing fields can go in a JSON column. The hard part is that old documents may have several shapes. Scan the data first and list the versions that exist.

**Keep an id map.** Keep the old primary key in the new record, for example in a field `legacyId`. It lets you compare the two stores key by key, and it helps if you must go back.

## The safe pattern: expand, migrate, contract {#phases}

This is the same idea as an [expand and contract](lesson:deployment-strategies#database) change for a column, applied to a whole store. There are seven phases. You move to the next only when the checks of the current one pass.

| Phase | What happens | Reversible? |
| --- | --- | --- |
| **0. Prepare** | Choose the model, build the new store, write the mapping, set up monitoring and a rollback plan. | Yes, nothing is live. |
| **1. Backfill** | Copy the existing data to the new store, in small batches. | Yes. Delete the copy. |
| **2. Sync** | Copy every new change from the old store to the new one, as it happens. | Yes. Stop the sync. |
| **3. Verify** | Compare the two stores. Fix differences. Repeat until they match. | Yes. |
| **4. Shift reads** | Read from the new store: first as a silent comparison, then for a small percentage of users, then for everyone. | Yes. Flip the flag back. |
| **5. Shift writes** | Make the new store the source of truth. Keep copying changes back to the old store. | Yes, because of the reverse sync. |
| **6. Contract** | After a safe period, make the old store read-only, then archive it and remove the old code. | **No.** This is the point of no return. |

The first picture in the demo shows these phases. The next sections go through them one by one.

## Phase 1: the backfill {#backfill}

The **backfill** copies the data that already exists. It must be safe to run while the system is live.

- **Work in small batches** by key range, for example 1,000 rows at a time. One huge query locks the table and fills the memory.
- **Throttle** the copy, and run it where it hurts least: off peak hours, and if possible from a **read replica**, not the primary.
- **Make it idempotent.** Writing the same record twice must give the same result. Use an upsert keyed by the primary key, so a retry never creates a duplicate.
- **Make it restartable.** Save a checkpoint (the last key done). After a crash, continue from the checkpoint, not from the start.
- **Transform in one place.** The mapping from the old shape to the new shape lives in one tested class. The backfill and the sync must use the same one.
- **Record the starting point.** Note exactly where in the old store's change log the snapshot began, so the sync can continue from there with no gap (see the next section).
- **Measure.** Track rows copied, rows failed, speed and the load on the old database.

For a large table (hundreds of millions of rows), the backfill can take days. That is fine. The sync keeps the new store current while the backfill runs.

## Phase 2: keeping the stores in sync {#sync}

After the backfill, the old store keeps changing. The new store must follow. There are four ways:

| Way | How it works | Verdict |
| --- | --- | --- |
| **Change data capture (CDC)** | A tool reads the database's own change log (the write-ahead log or binlog) and publishes every insert, update and delete as an event. A consumer applies them to the new store. | **Best.** No change to the application, no missed changes, and the order is kept. |
| **Transactional outbox** | The application writes the change to an outbox table in the **same transaction** as the data. A relay publishes it. | Good when you control the code and want events with a clear meaning ([outbox](lesson:spring-messaging#outbox)). |
| **Periodic diff or batch catch-up** | A job compares the stores by a modified timestamp and copies what changed. | Simple, but it misses deletes and has a delay. Useful as a safety net. |
| **Dual write in the application** | The code writes to both stores in the same request. | **Unsafe on its own.** See below. |

**Why a dual write is dangerous.** Two writes to two stores cannot be made atomic. If the first succeeds and the second fails, or the process crashes between them, the stores disagree, and nothing records that. Retries create duplicates or reorder changes. The error can stay hidden for weeks ([the dual write problem](lesson:microservice-patterns#outbox)).

If you must write from the application, write to **one** store, and let CDC or an outbox carry the change to the other. That way there is one source of truth for each moment, and one ordered log of changes.

**The gap between snapshot and stream.** If you start the backfill first and the CDC later, changes made in between are lost. The safe order:

1. Start CDC first, and let events queue up (or note the log position).
2. Take the snapshot.
3. Apply the queued events after the snapshot.

Because the consumer is idempotent, events that were already in the snapshot are applied again without harm.

**The sync consumer must be idempotent and ordered.**

- **Idempotent:** applying the same event twice gives the same result. Use an upsert by key.
- **Version check:** each record carries a version (a row version, a log position or an update timestamp). The consumer writes only if the incoming version is **newer** than the stored one. An old event that arrives late is ignored ([idempotent receiver](lesson:spring-messaging#idempotent)).
- **Ordering by key:** send all events for one key through the same partition, so they stay in order.
- **Deletes:** a delete is an event too. Either delete the record, or keep a **tombstone** (a marker with a version) so a late older update cannot bring the record back.
- **Failures:** events that cannot be applied go to a dead-letter queue, and an alarm fires. They are never dropped silently.
- **Lag:** measure the delay between a change in the old store and its arrival in the new one. A growing lag is an early warning.

## Phase 3: verify {#verify}

"The copy finished" does not mean "the data is right". Prove it with several checks, from cheap to detailed.

1. **Counts.** Compare the number of records per table, per day or per key range. A difference shows a missing or duplicate batch.
2. **Totals.** Compare business totals: the sum of all balances, the number of open accounts, the amount of transfers for each day. Auditors and the business understand these.
3. **Checksums per range.** Compute a hash of the records in each key range on both sides, and compare. A difference narrows the search to a small range.
4. **Field by field on a sample.** Pick random records and compare every field after mapping. Pick special cases on purpose: nulls, very long text, large numbers, old dates, odd characters.
5. **Full reconciliation.** A job that compares every record, by key, on a schedule, and writes the differences to a report. The first full run may be slow, so run it on replicas.
6. **Shadow reads.** In the next phase, compare real read results (see below). They test the data and the queries together.

Treat each difference as a bug to explain, not noise to ignore. The typical causes are a rounding rule, a time zone, a trimmed string, a character set, a missed delete and a late event.

Fix the cause in the mapping or the sync, then run the check again. You are ready for the next phase only when the differences are zero, or every remaining one is explained and accepted.

## Phase 4: shift the reads {#reads}

Reads are safer to move than writes, because a wrong read can be undone by reading from the old store again. Move in steps:

1. **Shadow reads (dark launch).** The application still reads from the old store and returns that result. In the background it also reads from the new store, compares the two results, and records any difference. Users see nothing. This tests your queries, your data and your latency under real traffic.
2. **A small percentage.** A feature flag sends 1 percent of reads, or one internal tenant, to the new store. Watch errors, latency and mismatches.
3. **Grow.** 5, 25, 50, 100 percent, with a pause at each step. Roll back at once if a metric turns bad.
4. **Keep the fallback.** For a while, if the new store fails or is slow, the application can read from the old one.

```demo
name: shift-reads
```

Watch these numbers: mismatch rate, error rate, latency (p95 and p99), the lag of the sync, and the load on both stores.

**Caches and replicas.** If the application caches data, clear or version the cache when you switch the source, or users will see the old data.

## Phase 5: shift the writes {#writes}

Moving writes is the hardest step, because now the new store holds the newest data. There are two ways:

**A short write freeze.** Stop writes for a short time (seconds or minutes), let the sync drain until both stores are identical, switch the source of truth, and resume writes. It is simple and safe, but it is a small outage. Use it when the business accepts a short window.

**No downtime, with reverse sync.** Flip the source of truth while the system runs:

1. Make sure the sync lag is near zero, and all checks pass.
2. Switch writes to the new store with a flag, one feature or one customer group at a time.
3. Turn on a **reverse sync**: changes in the new store are copied back to the old one. Now the old store is still complete, and you can go back.
4. Watch the same metrics as before.

**Avoid loops.** With a sync in both directions, a change can bounce forever. Mark every change with its **origin** (which store wrote it), and never send a change back to the store it came from.

**One writer at a time.** At any moment, exactly one store accepts writes for a given record. Two writers cause conflicts that are hard to repair. The flag that moves the writes must be atomic for each record or each tenant.

**Transactions that crossed tables.** If the old store updated two tables in one transaction, and the new store cannot, you must change the design. Keep the data that must change together in one document or partition, or use a [saga](lesson:saga) with compensation, and make each step idempotent.

## Rollback, the point of no return, and clean-up {#rollback}

Plan the way back before you start.

- **Define the triggers** in advance: for example a mismatch above a limit, a latency over a limit, or any data loss. A written rule is easier to follow in the middle of an incident.
- **Rollback of reads:** flip the flag. It takes seconds.
- **Rollback of writes:** needs the reverse sync, so the old store has the newest data. Flip the source of truth back.
- **Practise it** in a test environment. A rollback that was never tried tends to fail.

**The point of no return** is when you stop the reverse sync and make the old store read-only or delete it. After that, going back means restoring from a backup and losing recent changes. So:

1. Run on the new store for a **soak period** (weeks for a critical system), with the old store still synced and ready.
2. Confirm with the business owners that reports, month-end processes and audits work from the new store.
3. Make the old store **read-only**, and keep it for a defined time.
4. Take a final backup and **archive** it, following the retention rules.
5. Remove the old code, the flags, the sync jobs and the old credentials. Then shut the old database down.

Dead code and flags left behind confuse the next team. Put the clean-up on the plan, with a date.

## One part at a time: the strangler approach {#strangler}

For a large system, do not migrate the whole database at once. Move one **bounded context** or one table group at a time, like the [strangler fig](lesson:monolith-to-microservices#strangler) pattern: route one slice to the new store, prove it, then take the next. Each slice goes through all the phases. The first slice is the lesson: choose a small, low-risk one, and learn from it.

If the migration is part of a split into services, give each service its own store, and use events to share data ([database per service](lesson:microservice-patterns#db-per-service)).

## Tools you can use {#tools}

- **Change data capture:** Debezium (reads the log of PostgreSQL, MySQL and others, and publishes to Kafka), and the change streams of MongoDB and DynamoDB Streams for the other direction.
- **Managed migration services:** AWS Database Migration Service (DMS) can copy from relational databases to targets such as DynamoDB and MongoDB-compatible stores, with a full load and ongoing change capture ([DMS](lesson:aws-databases#migration)). Check how it maps types and how it handles deletes, and test it on real data.
- **Batch frameworks:** Spring Batch for backfills that are chunked, restartable and monitored.
- **Message brokers:** Kafka or a queue, to carry events between the stores.
- **Compare tools:** your own reconciliation job, plus data diff tools.
- **Feature flags:** to move reads and writes in steps and flip them back.
- **Test containers:** to run both databases in tests ([Testcontainers](lesson:spring-testing#testcontainers)).

Do not trust a tool's defaults. Test the type mapping, the character handling, the deletes and the performance with a copy of production data.

## In Java and Spring {#java}

- **Hide the store behind an interface.** Define a port such as `AccountRepository` with two adapters: `JdbcAccountRepository` and `MongoAccountRepository`. A router chooses the adapter by a flag. That keeps the switch in one place, and keeps the business code unchanged.
- **Backfill with Spring Batch.** A reader pages through the old table by key, a processor maps each row, and a writer upserts in chunks. Spring Batch keeps a checkpoint, so a restarted job continues where it stopped ([the coding example below](#coding-backfill)).
- **Sync consumer.** A Kafka listener applies Debezium events to the new store, with a version check and an upsert ([coding example](#coding-sync)).
- **Shadow reads.** A decorator calls the old repository, then compares with the new one in the background, and counts mismatches with Micrometer ([coding example](#coding-shadow)).
- **Flags in configuration.** Keep the read percentage and the write target in a feature flag service or a refreshable configuration, so you can change them without a release ([feature flags](lesson:deployment-strategies#flags)).
- **Test with real databases.** Run both stores in Testcontainers and test the mapping with real data samples, including awkward values.
- **Observability.** Add metrics for lag, mismatches and errors, and log the key of each mismatch, never the sensitive values ([observability](lesson:spring-observability)).

## An example for a bank {#bank}

- **The ledger first needs a plan, not a tool.** Money records must match to the last cent. The business agrees the totals that prove correctness, such as the sum of all balances per currency.
- **Parallel run.** Both stores run for a period, and a daily reconciliation report is signed off by the owners before each phase.
- **Change control.** Each phase is a change request, with a rollback plan, a test result and an approver. Switches happen in an agreed window, and not on a payment peak or at month-end.
- **Data protection.** The copy holds the same sensitive data, so it gets the same controls: encryption at rest and in transit, access limited by role, and masking in test environments. Never test with raw production data in a loose environment.
- **Audit trail.** Keep the history of who changed what. If the new store has no built-in audit, add it before the switch.
- **Retention and legal hold.** The old store may need to be kept for years. Archive it in a form that can be read later, and record where it is.
- **Regulators.** Moving core data may need notice to the regulator or an internal risk review. Tell them early.
- **Exit and resilience.** Test backup and restore on the new store before it becomes the source of truth, and measure the real recovery time.

## Common mistakes {#mistakes}

- **A big bang cut-over.** One night, no way back.
- **Dual writes with no log.** The stores drift apart and nobody knows.
- **No verification.** "It copied without errors" is not proof.
- **Copying the schema as it is.** The new store becomes slow and awkward, because the data was not remodelled.
- **Ignoring deletes.** Deleted rows come back, or never disappear.
- **Floating-point money and local time zones.** Small rounding and shifting errors.
- **Starting the sync after the snapshot.** The changes in between are lost.
- **No version check.** A late, old event overwrites newer data.
- **Removing the old store too soon.** No rollback, no comparison, no archive.
- **Forgetting the other consumers.** Reports, exports and batch jobs also read the old database.
- **No cache plan.** Users see old data after the switch.
- **No rehearsal.** The first run of the plan is the real one.

## Related pieces {#related}

- [SQL vs NoSQL](lesson:sql-vs-nosql#choosing): how to choose the store in the first place.
- [Flyway and Liquibase](lesson:flyway-liquibase#safe): schema changes inside one database, and the expand and contract idea.
- [Deployment strategies](lesson:deployment-strategies#database): releasing changes safely while the system runs.
- [Monolith to microservices](lesson:monolith-to-microservices#strangler): the strangler approach, one slice at a time.
- [Messaging and the outbox](lesson:spring-messaging#outbox): carrying changes between stores reliably.
- [Distributed systems](lesson:distributed-systems#replication): replication, lag and consistency.
- [AWS databases](lesson:aws-databases#migration): DMS and migration paths on AWS.

## Cheat sheet {#cheatsheet}

| Topic | Remember |
| --- | --- |
| first question | Do you need to migrate? Try tuning, or a second store beside the first. |
| model | List the access patterns, then design the keys and shape. It is a redesign, not a copy. |
| phases | Prepare, backfill, sync, verify, shift reads, shift writes, contract. |
| backfill | Small batches, throttled, idempotent upserts, restartable, from a replica. |
| sync | CDC is best. Outbox is good. Dual write alone is unsafe. |
| order | Start the change stream first, then take the snapshot, so no change falls in the gap. |
| consumer | Idempotent, ordered by key, version check, tombstones for deletes, dead-letter queue. |
| verify | Counts, business totals, checksums per range, sampled fields, full reconciliation. |
| reads | Shadow reads, then 1 percent, then more. A flag can flip it back. |
| writes | One writer at a time. Reverse sync keeps the way back. Avoid loops with an origin tag. |
| rollback | Triggers written in advance, practised, reverse sync for writes. |
| no return | Stopping the reverse sync and deleting the old store. After a soak period. |
| bank | Parallel run, signed reconciliation, change control, audit trail, retention. |
| traps | Money as float, time zones, deletes, late events, forgotten consumers. |

## Interview questions {#questions}

### [basic] Why is migrating between SQL and NoSQL risky? {#risk-q}

It changes the data, the behaviour and the load at the same time.

1. Every record must arrive correctly, and a wrong value in a bank ledger is a serious incident.
2. The new store has different rules for transactions, consistency and queries, so code that worked before can break.
3. Copying a lot of data slows a live system.

A switch in one step has no way back, so the safe approach is small, checked, reversible steps.

### [basic] When should you not migrate? {#not-migrate-q}

When a cheaper option solves the problem. Examples: a slow query that an index fixes, a read load that a replica or a cache handles, or one feature that needs a search index.

Do not migrate for fashion, or because the team wants to avoid schema changes. Write down the reason and how you will measure the gain. If you cannot measure it, you cannot tell whether the migration worked.

### [basic] What are the main phases of a safe migration? {#phases-q}

There are seven:

1. Prepare: model, new store, mapping, monitoring and rollback plan.
2. Backfill: copy the existing data.
3. Sync: copy new changes as they happen.
4. Verify: compare the stores until they match.
5. Shift reads, step by step.
6. Shift writes, with a way back.
7. Contract: make the old store read-only, archive it and remove the old code.

Each phase has checks, and everything is reversible until the last phase.

### [basic] What is a backfill? {#backfill-q}

A backfill copies the data that already exists in the old store to the new one. Do it in small batches by key range, throttled, from a replica if you can. It must be idempotent, so a retry never creates a duplicate, and restartable, with a checkpoint.

The same mapping code is used for the backfill and for the sync.

### [basic] What is change data capture? {#cdc-q}

Change data capture reads the change log of a database, such as the write-ahead log or the binlog, and publishes every insert, update and delete as an event. A consumer applies these events to the new store.

It needs no change in the application, it misses no change, and it keeps the order. Debezium is a common tool for it.

### [basic] What is a shadow read? {#shadow-q}

The application returns the result from the old store as usual. In the background it also reads from the new store and compares the two results, and records any difference.

Users see nothing. It tests the data, the queries and the latency of the new store under real traffic, before any user depends on it. It is also called a dark launch.

### [intermediate] Why is a dual write dangerous, and what do you do instead? {#dual-write-q}

Two writes to two stores cannot be made atomic. If the first succeeds and the second fails, or the process crashes between them, the stores disagree, and nothing records it. Retries add duplicates or reorder changes.

Instead, write to one store and carry the change to the other with change data capture or a transactional outbox. Then there is one source of truth and one ordered log of changes.

### [intermediate] How do you avoid losing changes between the snapshot and the sync? {#gap-q}

Start the change stream before you take the snapshot.

1. Start CDC and let the events queue up, or note the log position.
2. Take the snapshot and backfill it.
3. Apply the queued events after the snapshot.

Some events were already in the snapshot, so the consumer must be idempotent. Then applying them twice does no harm.

### [intermediate] How do you make the sync consumer safe? {#consumer-q}

Make it idempotent and ordered:

- Use an **upsert by key**, so a repeated event gives the same result.
- Add a **version check**: write only if the incoming version is newer than the stored one, so a late old event cannot overwrite newer data.
- Send events of the same key through the same partition to keep the order.
- Handle **deletes** with a delete or a tombstone that carries a version.
- Send events that fail to a **dead-letter queue** with an alarm. Never drop them silently.
- Measure the **lag**.

### [intermediate] How do you prove the two stores match? {#verify-q}

Use several checks, from cheap to detailed:

1. Counts per table or key range.
2. Business totals, such as the sum of balances per currency.
3. Checksums per key range, to find where a difference is.
4. Field-by-field comparison of a random sample, plus awkward cases such as nulls, large numbers and odd characters.
5. A full reconciliation job that compares every record on a schedule.
6. Shadow reads on real traffic.

Explain every difference. Move on only when the differences are zero or accepted.

### [intermediate] How do you move reads to the new store safely? {#reads-q}

Move in steps, with a feature flag:

1. Shadow reads: compare results silently.
2. A small share, such as 1 percent or one internal tenant.
3. Grow in steps: 5, 25, 50, 100 percent, with a pause at each.
4. Keep a fallback to the old store for a while.

Watch the mismatch rate, error rate, latency, sync lag and load. Flip the flag back at once if a number turns bad. Clear or version any cache when the source changes.

### [intermediate] How do you move writes without downtime, and keep a way back? {#writes-q}

Switch the source of truth with a flag, one feature or customer group at a time, when the sync lag is near zero and the checks pass. At the same moment, start a **reverse sync** from the new store to the old one. The old store then stays complete, so you can switch back.

Tag every change with its origin so changes do not bounce between the stores. Only one store accepts writes for a given record at a time. A short write freeze is the simpler choice if the business accepts a brief window.

### [intermediate] What changes when you move from relational to a document store? {#model-q}

You redesign the data, not only copy it:

- List the access patterns first, and shape the documents for them.
- Embed data that is read together, and reference data that grows or changes on its own.
- Replace foreign keys and unique rules with application checks, or rules in the new store.
- Replace multi-table transactions with a single document, or with a saga.
- Generate ids in the application, and keep the old id as `legacyId`.
- Take care with money (decimal types), time (UTC) and null versus missing.

### [deep] When is the point of no return and how do you reach it safely? {#no-return-q}

It is when you stop the reverse sync and make the old store read-only or delete it. After that, going back means restoring a backup and losing recent changes.

Reach it safely:

1. Run a soak period on the new store with the old one still synced, weeks for a critical system.
2. Confirm with the business that reports, month-end jobs and audits work.
3. Make the old store read-only and keep it for a set time.
4. Take a final backup and archive it under the retention rules.
5. Remove old code, flags, sync jobs and credentials, then shut the old database down.

### [deep] Plan the migration of a bank's transaction ledger from PostgreSQL to a wide-column store. {#design-q}

1. **Decide and model.** Write the reason and the target numbers. List the access patterns, such as the latest entries for an account. Use `account_id` as the partition key and time as the sort key, split by month for large partitions. Use decimal or minor units for money.
2. **Prepare.** Build the new store, the mapping, the dashboards and the rollback plan. Agree the proof totals with the business.
3. **Backfill and sync.** Start Debezium, take a snapshot from a replica, backfill in batches, and apply queued events with a version check.
4. **Verify.** Counts, totals, checksums and a daily reconciliation, signed off by the owners.
5. **Shift reads** with shadow reads, then a percentage.
6. **Shift writes** with a flag, outside peak hours, with reverse sync.
7. **Soak, archive, clean up.** Keep the old database read-only for the retention period, archive it, and remove the old code.

Every step is a change request with an approver and a rollback.

### [deep] The reconciliation shows 0.01 percent of records differ. What do you do? {#diff-q}

Do not ignore it. In a ledger, 0.01 percent is many real records.

1. Sample the differences and group them by cause.
2. Check the usual suspects: rounding or decimal types, time zones and precision, trimmed or re-encoded strings, a missed delete, a late event overwritten by an older one, and a record changed during the check.
3. Fix the cause in the mapping or the sync, and not by hand-editing records.
4. Re-sync the affected range and run the check again.
5. If a difference is accepted, write down why and who approved it.

Then add a test with an example of that cause, so it cannot return.

### [deep] How would you migrate in the other direction, from a document store to a relational database? {#reverse-q}

The phases are the same, but the modelling problem is different.

1. **Discover the shapes.** Scan the collection and list every version of a document, the optional fields and the types that vary.
2. **Design the tables.** Fields that every document has become columns. Arrays become child tables. Rarely used or changing fields can go in a JSON column. Add constraints and foreign keys.
3. **Clean on the way.** Decide what to do with missing, wrong or duplicate data, and record each rule.
4. **Backfill and sync** from the change stream of the document store, with a version check.
5. **Verify, shift reads, shift writes, contract,** as before.

The new database now enforces rules that the old one did not, so the first load will find bad data. Expect to fix data, not only move it.

### [coding] Write a Spring Batch job that backfills accounts from PostgreSQL into MongoDB, idempotently and restartably. {#coding-backfill}

```java
@Configuration
public class AccountBackfillJob {

    @Bean
    Job accountBackfill(JobRepository repo, Step copyAccounts) {
        return new JobBuilder("accountBackfill", repo).start(copyAccounts).build();
    }

    @Bean
    Step copyAccounts(JobRepository repo, PlatformTransactionManager tx,
                      JdbcPagingItemReader<AccountRow> reader,
                      ItemProcessor<AccountRow, AccountDoc> mapper,
                      MongoItemWriter<AccountDoc> writer) {
        return new StepBuilder("copyAccounts", repo)
                .<AccountRow, AccountDoc>chunk(500, tx)       // 500 rows per transaction and per write
                .reader(reader)
                .processor(mapper)
                .writer(writer)
                .faultTolerant()
                .skipLimit(20).skip(MappingException.class)   // bad rows are skipped, and counted
                .build();
    }

    @Bean
    @StepScope
    JdbcPagingItemReader<AccountRow> reader(DataSource replica) throws Exception {
        SqlPagingQueryProviderFactoryBean q = new SqlPagingQueryProviderFactoryBean();
        q.setDataSource(replica);                              // read from a replica, not the primary
        q.setSelectClause("select id, customer_id, currency, balance, version, updated_at");
        q.setFromClause("from account");
        q.setSortKey("id");                                    // a stable key lets the job restart
        return new JdbcPagingItemReaderBuilder<AccountRow>()
                .name("accountReader")
                .dataSource(replica)
                .queryProvider(q.getObject())
                .pageSize(500)
                .rowMapper(new BeanPropertyRowMapper<>(AccountRow.class))
                .build();
    }

    @Bean
    ItemProcessor<AccountRow, AccountDoc> mapper() {
        return row -> new AccountDoc(
                "acc-" + row.id(),                             // the document id, derived from the old key
                row.id(),                                      // legacyId, for comparison and rollback
                row.customerId(),
                row.currency(),
                new Decimal128(row.balance()),                 // an exact decimal, not a double
                row.version(),
                row.updatedAt().toInstant());                  // one agreed time format
    }

    @Bean
    MongoItemWriter<AccountDoc> writer(MongoTemplate mongo) {
        return new MongoItemWriterBuilder<AccountDoc>()
                .template(mongo)
                .collection("accounts")                        // save() is an upsert by _id, so a retry is harmless
                .build();
    }
}
```

Explain these points:

- The reader pages by a **stable sort key**, and Spring Batch stores the position. After a crash the job **continues** from the last committed chunk.
- It reads from a **replica**, so the primary is not slowed down.
- The writer saves by `_id`, so running a chunk twice gives the same result: it is **idempotent**.
- The processor is the **one place** for the mapping. The sync consumer reuses it.
- Money uses an exact decimal type, the old key is kept as `legacyId`, and times use one format.
- Rows that cannot be mapped are **skipped and counted**, up to a limit, so the job does not stop on one bad record. A report lists them, and they are fixed on purpose.
- To throttle, lower the chunk size or add a pause between chunks, and run the job off peak.

### [coding] Write a Kafka consumer that applies CDC events to MongoDB with a version check, so late and duplicate events are harmless. {#coding-sync}

```java
@Component
public class AccountSyncConsumer {

    private final MongoTemplate mongo;
    private final AccountMapper mapper;                        // the same mapping the backfill uses

    public AccountSyncConsumer(MongoTemplate mongo, AccountMapper mapper) {
        this.mongo = mongo;
        this.mapper = mapper;
    }

    @KafkaListener(topics = "pg.public.account", groupId = "account-sync")
    public void onChange(ChangeEvent event) {
        String id = "acc-" + event.key();
        long version = event.version();                        // a row version or the log position

        if (event.isDelete()) {
            upsertIfNewer(id, version, new Update().set("deleted", true));   // a tombstone, not a removal
            return;
        }
        AccountDoc doc = mapper.toDocument(event.after());
        Update update = new Update()
                .set("legacyId", doc.legacyId())
                .set("customerId", doc.customerId())
                .set("currency", doc.currency())
                .set("balance", doc.balance())
                .set("version", version)
                .set("deleted", false);
        upsertIfNewer(id, version, update);
    }

    private void upsertIfNewer(String id, long version, Update update) {
        // matches the document only if the stored version is older than the incoming one
        Query query = Query.query(Criteria.where("_id").is(id).and("version").lt(version));
        try {
            mongo.upsert(query, update.set("version", version), "accounts");
        } catch (DuplicateKeyException newerAlreadyStored) {
            // the filter did not match because the stored version is newer or equal:
            // the upsert tried to insert a second document with the same _id, so ignore the old event
        }
    }
}
```

Explain these points:

- The filter `version < incoming` makes the write **conditional**. A duplicate or a late old event does not match, and changes nothing.
- When the filter does not match, the upsert tries to insert a document with the same `_id`. That raises a duplicate key error, which is the signal to **ignore** the event.
- A delete is a **tombstone with a version**, so a late older update cannot bring the account back.
- Events of one key must be on one partition so they arrive in order. The version check is the second line of defence.
- The mapping class is shared with the backfill, so both paths produce the same document.
- Failed events should go to a dead-letter topic through the error handler, with an alarm, and the consumer lag is exported as a metric.

### [coding] Write a decorator that serves reads from the old repository, compares them with the new one in the background, and moves a percentage of reads by a flag. {#coding-shadow}

```java
@Component
public class MigratingAccountReader implements AccountReader {

    private final AccountReader oldStore;                      // JDBC
    private final AccountReader newStore;                      // MongoDB
    private final MigrationFlags flags;                        // refreshable configuration
    private final Executor background;
    private final Counter mismatches;
    private final Counter newStoreErrors;

    public MigratingAccountReader(@Qualifier("jdbcReader") AccountReader oldStore,
                                  @Qualifier("mongoReader") AccountReader newStore,
                                  MigrationFlags flags,
                                  @Qualifier("migrationExecutor") Executor background,
                                  MeterRegistry metrics) {
        this.oldStore = oldStore;
        this.newStore = newStore;
        this.flags = flags;
        this.background = background;
        this.mismatches = metrics.counter("migration.read.mismatch");
        this.newStoreErrors = metrics.counter("migration.read.new_store_error");
    }

    @Override
    public Optional<Account> find(String accountId) {
        if (flags.readFromNew(accountId)) {                    // for example 5 percent of accounts, chosen by a stable hash
            try {
                return newStore.find(accountId);
            } catch (RuntimeException e) {
                newStoreErrors.increment();
                return oldStore.find(accountId);               // the fallback keeps users safe
            }
        }
        Optional<Account> result = oldStore.find(accountId);   // users still get the old result
        if (flags.shadowReads()) {
            background.execute(() -> compare(accountId, result));
        }
        return result;
    }

    private void compare(String accountId, Optional<Account> expected) {
        try {
            Optional<Account> actual = newStore.find(accountId);
            if (!expected.equals(actual)) {
                mismatches.increment();
                // log only the key, never the values, because they are sensitive
                log.warn("migration mismatch for account {}", accountId);
            }
        } catch (RuntimeException e) {
            newStoreErrors.increment();
        }
    }
}
```

Explain these points:

- Business code depends on the `AccountReader` interface. The migration lives in **one class**, so no other code changes.
- **Shadow reads** run in the background, so users do not wait and are not affected. The result of the old store is returned.
- The percentage is chosen by a **stable hash of the account id**, so a given account always reads from the same store, and results do not flip back and forth.
- If the new store fails, the code **falls back** to the old one, and counts the error.
- The metrics `mismatch` and `new_store_error` feed a dashboard and an alarm. A rise stops the rollout, and a flag flip goes back.
- `Account` needs a proper `equals`: compare after mapping, with the same decimal scale and time precision.
- Only keys are logged, because the values are sensitive.

### [coding] Write SQL and a MongoDB aggregation that compare counts, totals and a checksum for each range of account ids. {#coding-verify}

```sql
-- PostgreSQL: one row per range of 10,000 ids
SELECT id / 10000                          AS bucket,
       count(*)                            AS n,
       sum(balance)                        AS total,
       md5(string_agg(id || ':' || version, ',' ORDER BY id)) AS checksum
FROM account
GROUP BY id / 10000
ORDER BY bucket;
```

```javascript
// MongoDB: the same buckets, using the legacyId that was kept on purpose
db.accounts.aggregate([
  { $match: { deleted: { $ne: true } } },
  { $group: {
      _id: { $floor: { $divide: ["$legacyId", 10000] } },
      n: { $sum: 1 },
      total: { $sum: "$balance" },
      ids: { $push: { $concat: [{ $toString: "$legacyId" }, ":", { $toString: "$version" }] } }
  } },
  { $sort: { _id: 1 } }
]);
```

Explain these points:

- Both sides use the **same buckets** of 10,000 ids, so you can compare row by row. Any bucket whose count, total or checksum differs is where to look.
- The count finds missing or extra records. The total finds wrong amounts. The checksum finds changes that keep the count and total the same.
- The SQL builds a hash of `id:version` in id order. On the Mongo side, sort the collected `ids` by number and hash them in the application, or compute the checksum there with the same rule. The rule must be identical on both sides.
- Soft-deleted records (tombstones) are excluded from the count on the new side, so the stores are compared like for like.
- Run these on **replicas**, off peak, and store each result with a time. Run them again after each fix, and on a schedule until the soak period ends.
- The exact balance type matters: use the decimal type on both sides, or the total will differ by rounding.
