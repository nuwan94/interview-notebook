---
title: AWS databases — RDS, Aurora, DynamoDB and ElastiCache
nav: AWS databases
slug: aws-databases
summary: How to choose and run databases on AWS for Java and Spring Boot, the purpose-built database families, RDS engines with Multi-AZ, read replicas, backups and encryption, Aurora with shared storage, readers, failover, Serverless v2 and Global Database, DynamoDB keys, indexes, capacity modes, conditional writes, streams and global tables, ElastiCache and MemoryDB patterns, RDS Proxy and connection pooling, migration with DMS, disaster recovery, cost, and what a bank adds, with examples and interview questions.
tags: [AWS, RDS, Aurora, DynamoDB, ElastiCache, Database, Java, Spring Boot, High availability]
order: 57
topic: Cloud / AWS
updated: 2026-11-30
subnav: true
---

AWS does not offer one database. It offers a family of them, and each is built for one kind of data and one kind of question. Interviews ask how you choose between RDS, Aurora and DynamoDB. They ask what Multi-AZ and a read replica are, and how they differ. They ask how Aurora is built, how DynamoDB tables and indexes are designed, and how you protect a database from too many connections. They also ask how caching fits in, how you fail over and recover, and how a bank secures and audits it.

This lesson follows the [service map](lesson:aws-service-map#databases) and builds on [SQL and NoSQL](lesson:sql-vs-nosql) and [ACID](lesson:acid-base). Play the four scenes: RDS high availability, Aurora, DynamoDB, and caching and connections.

```demo
name: aws-database-walk
```

*The AWS service icons in the diagrams are the official AWS Architecture Icons, shown unmodified. This site is not affiliated with, endorsed by or sponsored by Amazon Web Services.*

> **One sentence to remember:** *Use RDS or Aurora for transactions and queries, DynamoDB for access by key at any scale, a cache for hot reads, and protect them all with Multi-AZ, encryption, pooled connections and tested backups.*

```demo
name: aws-map-databases
```

## Choosing a database {#choosing}

AWS offers **purpose-built** databases. So the first question is what your data and your access pattern look like:

| Need | Service | Notes |
| --- | --- | --- |
| Relational data, transactions, joins and SQL | **RDS** (PostgreSQL, MySQL, MariaDB, Oracle, SQL Server, Db2) | Managed servers, familiar engines. |
| Relational at a higher scale, with fast failover | **Aurora** (MySQL and PostgreSQL compatible) | Cloud-built storage and up to 15 readers. |
| Key-value or documents at any scale, with single-digit millisecond reads | **DynamoDB** | Serverless. You design it around access patterns. |
| An in-memory cache, sessions, counters | **ElastiCache** (Redis OSS, Valkey, Memcached) | Microsecond reads. Not durable by default. |
| A durable in-memory primary database | **MemoryDB** | Redis-compatible, with a multi-AZ transaction log. |
| MongoDB workloads | **DocumentDB** | Compatible with the MongoDB API. |
| Relationships and graphs | **Neptune** | Property graph and RDF. |
| Cassandra workloads | **Keyspaces** | Serverless and Cassandra compatible. |
| Time series | **Timestream** | Ingestion and queries by time. |
| Analytics and a warehouse | **Redshift** | Columnar, for large analytical queries. |
| Search and log analytics | **OpenSearch Service** | Full-text search. |

A sensible default for a banking service:

- **Aurora or RDS PostgreSQL** for the system of record.
- **DynamoDB** for high-volume data that you read by key, such as idempotency records, sessions or event stores.
- **ElastiCache** for hot reads.

Do not use one database for everything. Do not use DynamoDB as a relational database ([ACID and BASE](lesson:acid-base)).

## Amazon RDS {#rds}

RDS runs a standard engine for you. It handles provisioning, patching, backups, failover and monitoring. You keep the schema, the queries and the tuning.

- **Instances and storage.** You choose an **instance class**: memory optimised `r`, general `m`, burstable `t`, or Graviton `g`. You also choose **storage**: gp3 by default, io2 for high IOPS, with **storage autoscaling**. You cannot log in to the host (except with RDS Custom).
- **Multi-AZ** (the first scene). A **synchronous standby** in another zone. A write is acknowledged only after the standby has it, so a failure loses no committed data. On failure, RDS **promotes the standby and moves the DNS name of the endpoint**. This takes about one to two minutes.
  - In the classic *Multi-AZ instance* mode, the standby cannot serve reads.
  - The newer **Multi-AZ DB cluster** has **two readable standbys** and faster failover.
- **Read replicas.** **Asynchronous** copies that serve reads, to scale read traffic.
  - They can be in another region.
  - You can **promote** one to a standalone database. That is a tool for migration and disaster recovery.
  - They **lag**, so a read right after a write may not see it.
  - A replica is **not** a high-availability mechanism for the primary. Multi-AZ is not a read-scaling mechanism. They solve different problems.
- **Backups.** **Automated backups** give **point-in-time recovery** to any second in the retention period (up to **35 days**). **Manual snapshots** stay until you delete them. A restore always creates a **new instance**. Test it.
- **Encryption.** At rest with KMS, chosen **when you create the instance**. To encrypt an existing unencrypted instance, restore it from an encrypted copy of a snapshot. In transit, require TLS (`rds.force_ssl`).
- **Access.** Put the instance in **private subnets**, with a security group that admits only the application. Never make it publicly accessible. Use **IAM database authentication** (a short-lived token instead of a password), or a master password that **Secrets Manager** stores and **rotates**.
- **Operations.**
  - A **maintenance window** for patching, and **parameter groups** for settings.
  - **Performance Insights** and **Enhanced Monitoring** for diagnosis.
  - **Blue/Green Deployments** for safe major upgrades and schema changes. You switch to a synchronised copy.
  - **Deletion protection.**
- **Licensing.** Oracle and SQL Server can be *license included* or *bring your own license*. High licence cost is a reason to move to PostgreSQL or Aurora.

## Amazon Aurora {#aurora}

Aurora keeps the MySQL or PostgreSQL interface and replaces the storage layer (the second scene):

- **Shared cluster storage.** One volume for each cluster, stored as **six copies across three zones**. It is made of 10 GB pieces, grows automatically up to 128 TiB, and heals itself. The compute instances do not own the data, so adding or replacing one is quick.
- **Writer and readers.** One **writer** and up to **15 readers**, all on the same storage. Replica lag is typically in the **milliseconds**. A **cluster endpoint** always points to the writer. A **reader endpoint** load-balances over the readers.
- **Failover.** A reader is promoted, usually in **under a minute** (about 30 seconds). No data has to be copied.
- **Aurora Serverless v2.** Capacity scales in small steps, measured in **ACUs** (Aurora capacity units). A cluster follows a variable load and can scale down to a minimum. It is good for spiky or unpredictable workloads, and for development.
- **Global Database.** Replication at the storage level to other regions, typically with **under one second** of lag. It has a managed **cross-region failover** with an RTO of about a minute, and gives local reads in each region ([disaster recovery](lesson:cloud-basics#availability)).
- **Other features.** **Cloning** (a copy-on-write copy in minutes, ideal for test data). **Backtrack** (rewind a MySQL cluster without a restore). Parallel query. **I/O-Optimized** pricing. Encryption and IAM authentication, as in RDS.
- **RDS or Aurora?** Aurora costs more per instance. In return it gives faster failover, more readers, shared storage and better scaling. Plain RDS is simpler and cheaper for a modest, steady database, or for an engine that Aurora does not offer.

## Amazon DynamoDB {#dynamodb}

DynamoDB is a **serverless key-value and document store**. It gives single-digit millisecond reads and writes at any scale (the third scene). It is not a relational database in a new place. You **design the table around the questions you will ask**.

- **Keys.** A **partition key** is hashed to spread items over partitions. An optional **sort key** keeps the items that share a partition key in order, so you can query a range. Together they identify an item. Choose a partition key with **many distinct, evenly used values**.
- **Items.** Up to **400 KB**, with flexible attributes. A `Query` reads one partition by key (and a sort key condition), and it is efficient. A `Scan` reads everything. Avoid it on production paths.
- **Access patterns first.** List every question (by customer, by status, by date). Design the keys and indexes to answer each one. **Single-table design** puts several entity types in one table, so one call answers related questions. It is powerful, but harder to understand and change. Use it on purpose.
- **Secondary indexes.**
  - A **global secondary index (GSI)** has its own partition and sort key and spans the table. Its reads are eventually consistent, and it has its own capacity.
  - A **local secondary index (LSI)** shares the partition key. You must create it with the table.
- **Capacity modes.**
  - **On-demand**: pay per request, scale instantly, no planning. Best for spiky or unknown traffic.
  - **Provisioned**: set read and write capacity units, with **auto scaling**. Cheaper for a steady load.
  - Throttling happens when one partition exceeds its share. A **hot partition** comes from a skewed key, such as today's date, or from a few customers who dominate.
- **Consistency.** Reads are **eventually consistent** by default, which is cheaper. **Strongly consistent** reads are an option on the base table (not on a GSI). **Transactions** (`TransactWriteItems`) are all-or-nothing across up to 100 items.
- **Conditional writes.** `attribute_not_exists(id)` makes a repeated request harmless (**idempotency**). A **version attribute** gives **optimistic locking**. This is how you get safe concurrency without locks.
- **TTL.** Items expire automatically at a timestamp. Use it for sessions and idempotency keys.
- **Streams.** An ordered log of item changes, kept for 24 hours. **Lambda** or Kinesis consume it, for change data capture, projections and event publishing. It is an outbox without a polling job.
- **DAX.** An in-memory cache in front of DynamoDB, for microsecond reads of hot items.
- **Global Tables.** Multi-region, **active-active** replication, with last-writer-wins conflict resolution. They give local latency and regional resilience.
- **Backups.** **Point-in-time recovery** (35 days) and on-demand backups, with AWS Backup for policy and copies.
- **Java.** The **Enhanced Client** maps annotated beans to items, with `@DynamoDbPartitionKey`, `@DynamoDbSortKey`, `@DynamoDbSecondaryPartitionKey` and `@DynamoDbVersionAttribute` (see the coding questions).
- **When not to use it.** Ad hoc queries, many-to-many joins, reports across arbitrary fields, or a team that cannot yet list its access patterns.

## ElastiCache and MemoryDB {#cache}

In-memory stores answer in microseconds and take load off the database (the fourth scene). The [Redis caching lesson](lesson:redis-caching) covers the patterns and the Spring integration.

- **ElastiCache** runs **Redis OSS or Valkey** (with replication, automatic Multi-AZ failover and optional cluster mode for sharding), or **Memcached** (simple, multi-threaded, no persistence). The cache is a **copy**. The database stays the source of truth.
- **Patterns.** **Cache-aside**: read the cache, and on a miss read the database and fill the cache. **Write-through.** **TTLs** with explicit invalidation. Decide how stale each entity may be.
- **Uses.** Session stores, rate limiting, leaderboards, distributed locks (with care), idempotency keys and hot lookups.
- **Pitfalls.**
  - A **cache stampede**: a popular key expires and thousands of requests hit the database. Use jitter, locking or an early refresh.
  - **Stale data.**
  - A **cold cache** after a restart.
  - Unbounded memory. Set a maximum memory and an eviction policy.
- **MemoryDB** is Redis-compatible but **durable**, with a multi-AZ transaction log. It can be the primary database for data that fits in memory. It is not only a cache.

## Connections and Java {#connections}

A database has a limited number of connections, and cloud workloads create many (the last scene):

- **Pool size.** Use **HikariCP** (the default in Spring Boot) with a **small pool**. A few dozen connections can serve thousands of requests. A pool of 20 for each instance, times 100 instances, is 2,000 connections, which can overwhelm a database. Size the pool from the `max_connections` of the database and the number of application instances.
- **RDS Proxy.** A managed **connection pool** between the application and the database.
  - It multiplexes many client connections onto fewer database connections.
  - It **keeps connections alive during a failover**, which cuts the recovery time.
  - It can use IAM authentication and Secrets Manager.
  - It helps most with **Lambda**, where each environment would otherwise open its own connection.
- **Failover handling.** A failover changes where the DNS name points. So cached DNS entries and long-lived connections break for a while. Keep the **JVM DNS TTL** short (`networkaddress.cache.ttl`). Set connection **validation and timeouts**. Consider the **AWS Advanced JDBC Wrapper**, which understands the cluster topology and fails over faster.
- **Read/write splitting.** Send writes to the cluster (writer) endpoint and read-only transactions to the reader endpoint. In Spring, use a routing `DataSource` chosen by `@Transactional(readOnly = true)` (see the coding questions). Keep reads that must see their own write on the writer ([replica lag](lesson:distributed-systems)).
- **Authentication.** An **IAM token**, valid for 15 minutes, replaces the password. The application role signs it, and Spring refreshes the credentials of the connection. Or read the password from **Secrets Manager** at start-up, with rotation handled by the Proxy or a reload.
- **Transactions and migrations.** Keep schema changes in Flyway or Liquibase. Make them **backward compatible** for rolling releases ([expand and contract](lesson:deployment-strategies#database)).

## Migration to AWS {#migration}

- **DMS (Database Migration Service).** It copies a database to AWS with a **full load plus change data capture**. The source stays live until the cut-over. For a different engine (Oracle to PostgreSQL), the **Schema Conversion Tool** converts the schema and code first, and you must test the application code.
- **Homogeneous** moves (the same engine) can use native tools: a backup and restore, logical replication, or an RDS read replica that you promote at the cut-over.
- **Steps.**
  1. Assess, and choose the target.
  2. Build the landing zone.
  3. Run a full load.
  4. Replicate the changes.
  5. **Validate** the data and the performance.
  6. Switch the application in a short window.
  7. Keep the source read-only for a time, as a fallback.
- **Modernisation** (to Aurora or DynamoDB) is a separate and larger change than rehosting. Decide whether to move first and refactor later.

## Disaster recovery and backup {#dr}

| Level | RDS | Aurora | DynamoDB |
| --- | --- | --- | --- |
| A zone fails | Multi-AZ failover, 1 to 2 minutes. | A reader is promoted, under a minute. | Built in. No action. |
| An accidental delete or a bad deploy | Point-in-time recovery to a new instance. | PITR, Backtrack (MySQL), clones. | Point-in-time recovery to a new table. |
| A region is lost | A cross-region read replica, or a snapshot copy. | Global Database, about a minute. | Global Tables, active-active. |
| Protecting the backups | AWS Backup, a locked vault, a copy in another account. | The same. | The same. |

Set the **RTO and RPO** with the business. Choose the cheapest design that meets them. **Test the failover and the restore** on a schedule, and measure the real times ([RTO and RPO](lesson:cloud-basics#availability), [AWS Backup](lesson:aws-storage#backup)).

## Cost levers {#cost}

- **Right-size** instances by their real CPU, memory and connections. Prefer **Graviton**. Buy **Reserved Instances or Savings Plans** for steady databases.
- **Aurora Serverless v2** for variable load and for development. **Stop or scale down** non-production at night.
- **Storage and I/O.** Pick the storage type for the need. Watch **Aurora I/O charges** (I/O-Optimized helps heavy workloads). Expire old snapshots and backups.
- **Read replicas and caches** cost money too. Add them for a measured reason.
- **DynamoDB.** On-demand for spiky loads. Provisioned with auto scaling, or reserved capacity, for steady ones. **TTL** removes old items. The Standard-IA table class suits rarely read data. Avoid scans and too many indexes, because every GSI multiplies the write cost.
- **Data transfer** across zones and regions (replicas, Global Database) and **backup retention** add to the bill.

## In a bank {#bank}

- **The system of record is relational,** at least Multi-AZ. It uses **encryption with customer-managed KMS keys** and enforced TLS, with no public access. Only the application subnets can reach it.
- **No stored passwords.** Use IAM authentication, or Secrets Manager with rotation. Administrators use audited, time-limited roles.
- **Audit and monitoring.** Database audit logging (pgaudit or the audit plugin of the engine) goes to CloudWatch and a protected log account. CloudTrail covers the control plane. Alarms watch connections, replica lag, failovers and storage.
- **Data protection.** Column-level protection or tokenisation for card and personal data. Data classification, and masking in non-production. Clones and snapshots are restored only into approved accounts.
- **Resilience and DR.** A documented RTO and RPO for each system. Tested failover and restore. Cross-region copies in a permitted jurisdiction. Backups in a locked vault in a separate account.
- **Change control.** Schema changes go through a pipeline with approvals and backward-compatible migrations. Blue/Green Deployments handle upgrades. Individuals make no direct production changes.
- **Residency and exit.** The choice of region follows data residency rules. An exit plan covers how the data would be exported, and how much you depend on features of one engine.

Try it in the lab: [RDS: Multi-AZ failover and read replicas](lab:aws-rds-multi-az).

## Cheat sheet {#cheatsheet}

| Topic | Remember |
| --- | --- |
| Relational | RDS (standard engines) or Aurora (cloud-built, faster failover, up to 15 readers). |
| Multi-AZ | A synchronous standby. Automatic failover in 1 to 2 minutes. For availability. |
| Read replica | Asynchronous. Scales reads. Lags. Can be promoted. For scale. |
| Aurora | Shared storage across 3 zones, a writer plus readers, Serverless v2, Global Database. |
| DynamoDB | Design for access patterns. A partition key with an even spread. GSIs. No joins. |
| Capacity | On-demand for spiky. Provisioned with auto scaling for steady. |
| Safe writes | A conditional put (idempotency), a version attribute (optimistic lock), transactions. |
| Streams | Change events to Lambda. |
| Cache | ElastiCache. Cache-aside with a TTL. Watch for stampedes and staleness. |
| Connections | A small Hikari pool. RDS Proxy for Lambda and bursts. A short DNS TTL. |
| Authentication | An IAM token or Secrets Manager rotation. Never a stored password. |
| Backup | PITR up to 35 days. Snapshots. Restore to a new instance. Test it. |
| DR | Multi-AZ, Aurora Global Database, DynamoDB Global Tables, AWS Backup. |
| Migration | DMS full load plus CDC. SCT for different engines. |

## Interview questions {#questions}

### [basic] How do you choose between RDS, Aurora and DynamoDB? {#choose-q}

- **RDS** for a standard relational workload on a familiar engine, with managed operations.
- **Aurora** when you need relational with higher throughput, faster failover, more read replicas or cross-region replication, at a higher price.
- **DynamoDB** for access by key at very large scale with predictable low latency, when you can design for the access patterns and do not need joins or ad hoc queries.

Many systems use more than one: a relational system of record plus DynamoDB for specific high-volume data.

### [basic] What is the difference between Multi-AZ and a read replica? {#multi-az-q}

**Multi-AZ is for availability.** A standby in another zone receives every write synchronously. It takes over automatically on a failure, with no data loss. In the classic mode it does not serve reads.

**A read replica is for scaling reads.** It is an asynchronous copy that serves queries and lags behind the primary. You promote it by hand, and it can live in another region.

Use Multi-AZ for resilience and replicas for read load. Often you use both.

### [basic] What is Amazon Aurora? {#aurora-q}

Aurora is a MySQL and PostgreSQL compatible relational database built for the cloud. Its storage is a shared cluster volume with six copies across three zones, and it grows automatically.

A writer and up to 15 readers share that storage. So replicas lag by milliseconds, and failover promotes a reader in under a minute. It adds Serverless v2 for variable load, Global Database for cross-region replication, and cloning.

### [basic] What are the partition key and the sort key in DynamoDB? {#keys-q}

The **partition key** is hashed to decide which partition stores an item. So it spreads the load, and it is required.

The optional **sort key** orders the items that share a partition key. That allows range queries and several items for each key.

Together they identify an item. A good partition key has many evenly used values, to avoid a hot partition.

### [basic] What is ElastiCache and when would you use it? {#elasticache-q}

It is a managed in-memory data store (Redis OSS or Valkey, and Memcached). You use it to cache hot reads, store sessions, count and rate-limit, and hold short-lived data. Latency is in microseconds. It reduces the load on the database and speeds up responses.

It is a copy, so you handle staleness with TTLs and invalidation. The database stays the source of truth. MemoryDB is the durable alternative when the in-memory store is the primary database.

### [basic] How are backups and recovery handled in RDS? {#rds-backup-q}

Automated backups take daily snapshots and keep the transaction logs. So you can restore to any second in the retention period, up to 35 days (point-in-time recovery). Manual snapshots are kept until you delete them.

A restore creates a new instance with a new endpoint, so you must point the application at it. Use AWS Backup for copies across accounts and regions, and test the restore regularly.

### [intermediate] A read right after a write returns old data from a read replica. Why, and what do you do? {#lag-q}

Replication to a replica is asynchronous. So the replica can lag the primary by milliseconds or more under load.

- For reads that must see the user's own write, read from the writer. For example, read in the same transaction, or for a short time after the write. Or use a strongly consistent store.
- Use replicas for reports and read-heavy queries that tolerate staleness.
- Monitor the replica lag metric. In Aurora the lag is usually small, because the storage is shared.

### [intermediate] How do you design a DynamoDB table for a payments service? {#dynamodb-design-q}

List the access patterns first: get a payment by id, list the payments of a customer by time, list payments by status.

- Use the payment id as the partition key of the base table.
- Add a global secondary index on customerId, with createdAt as the sort key. Add another on status if you need it.
- Keep the keys evenly distributed.
- Use conditional puts for idempotency, a version attribute for optimistic locking, TTL for temporary items, and Streams to publish changes.
- Avoid scans. Remember that every index adds write cost.

### [intermediate] What causes DynamoDB throttling and how do you fix it? {#throttling-q}

Throttling happens when requests exceed the provisioned or burst capacity of the table, of an index, or of a single partition.

Common causes:

- A hot partition from a skewed key, such as all traffic on today's date or on one big customer.
- Too little provisioned capacity, or slow auto scaling.
- A GSI with less capacity than the writes it must absorb.

Fixes:

- Choose a better-distributed key. For example, add a suffix to spread a hot key.
- Use on-demand mode, or more capacity.
- Add DAX or a cache for hot reads.
- Batch requests.
- Retry with exponential backoff and jitter. The SDK does this by default.

### [intermediate] How do you implement idempotency and optimistic locking with DynamoDB? {#conditional-q}

Use conditional writes.

- **Idempotency.** Put the item with the condition `attribute_not_exists(requestId)`. The first request succeeds. A repeat fails the condition, and you treat that as "already processed".
- **Optimistic locking.** Store a version number. Update with the condition that the version equals the value you read, and increment it. If the condition fails, someone else changed the item. Reload and retry.

The Java Enhanced Client does this with `@DynamoDbVersionAttribute`.

### [intermediate] How do you protect a database from too many connections when using Lambda? {#proxy-q}

Each Lambda environment can open its own connection. So a burst of hundreds can exhaust the database.

- Use RDS Proxy to pool and multiplex connections, and to keep them across a failover.
- Cap the function with reserved concurrency.
- Create the connection outside the handler, so warm calls reuse it.
- Use short timeouts and a tiny pool for each environment.
- For the highest fan-out, use a data API or DynamoDB.
- Monitor connection counts, and use IAM authentication with the proxy.

### [intermediate] What happens during an RDS Multi-AZ failover and how should the application behave? {#failover-q}

RDS detects the failure, promotes the standby and moves the DNS name of the endpoint to it. This takes one to two minutes, and open connections drop.

The application should:

- Use the endpoint name, never an IP.
- Keep a short DNS cache TTL.
- Validate connections in the pool.
- Set connection and query timeouts.
- Retry transient errors for idempotent operations, with backoff.
- Fail health checks gracefully.

RDS Proxy or the AWS JDBC wrapper shortens the disruption. Test it by forcing a failover in a non-production environment.

### [intermediate] How would you cache data in front of a database and keep it correct? {#cache-q}

Use cache-aside. Read the cache. On a miss, read the database and store the value with a TTL. On a write, update the database and then delete or update the cache entry.

- Choose the TTL from the staleness the business accepts.
- Add jitter, so many keys do not expire together.
- Protect a popular key from a stampede with locking or an early refresh.
- Bound memory with an eviction policy.
- Do not cache data where staleness is unacceptable, such as an account balance that authorises a payment.

### [intermediate] How do you encrypt an existing unencrypted RDS instance? {#encrypt-q}

You can enable encryption only when a database is created. So:

1. Take a snapshot.
2. Copy it with encryption enabled, using a KMS key.
3. Restore the copy to a new encrypted instance.
4. Switch the application to the new endpoint. For less downtime, you can use an encrypted read replica and promote it.
5. Validate, and delete the old instance after a retention period.

Enforce encryption by default for new databases with a service control policy or an AWS Config rule.

### [deep] Design the database layer for a bank's payment platform. {#design-q}

1. **System of record.** An Aurora PostgreSQL cluster in private subnets across three zones. It has a writer and at least two readers. It is encrypted with a customer-managed KMS key, enforces TLS, and uses IAM authentication through RDS Proxy.
2. **Payments** are written in ACID transactions. Idempotency keys sit in a table with a unique constraint. Read-only reports use the reader endpoint.
3. **DynamoDB** holds high-volume data that you read by key, such as idempotency records and sessions. It uses conditional writes, TTL and Streams to publish events.
4. **ElastiCache** caches reference data only.
5. **Disaster recovery.** Aurora Global Database replicates to a second permitted region, with a tested RTO of about a minute. AWS Backup keeps point-in-time and copied backups in a locked vault in a separate account.
6. **Governance.** Audit logs go to a protected account. Schema changes run through a pipeline with backward-compatible migrations. Monitoring watches latency, connections, replica lag and failover events.

### [deep] How would you migrate a 2 TB Oracle database to AWS with minimal downtime? {#oracle-q}

First decide the target. RDS Oracle if the application depends on Oracle features and licences. Aurora PostgreSQL to remove licence costs, which needs a schema and code conversion.

For the path to a different engine:

1. Use the Schema Conversion Tool to convert the schema and assess the PL/SQL. Fix the incompatibilities.
2. Run DMS with a full load, then change data capture, so the target follows the source.
3. Test the application and its performance against the replica.
4. Validate the data with row counts and checksums.
5. Rehearse the cut-over. Then stop writes, let replication drain, switch the application, and keep the source as a fallback for a time.

Network throughput (Direct Connect) and the transaction rate set the schedule.

### [deep] Compare DynamoDB Global Tables with Aurora Global Database. {#global-q}

Both replicate across regions, but in different ways.

- **Aurora Global Database** has one writer region and read-only secondary regions. It replicates at the storage layer, typically in under a second. It keeps strong relational semantics and fails over to a secondary region in about a minute. It suits a relational system of record that needs fast regional DR and local reads.
- **DynamoDB Global Tables** are multi-region and active-active. Every region accepts writes. Conflicts are resolved by last-writer-wins, and replication is asynchronous. They suit data where eventual consistency across regions is acceptable and local low-latency writes matter. The application must tolerate conflicts and lag.

### [coding] Write a DynamoDB Enhanced Client bean and code for an idempotent insert, an optimistic update and a query by customer. {#coding-dynamodb}

```java
@DynamoDbBean
public class Payment {
    private String paymentId;
    private String customerId;
    private Instant createdAt;
    private String status;
    private Long version;

    @DynamoDbPartitionKey
    public String getPaymentId() { return paymentId; }
    public void setPaymentId(String paymentId) { this.paymentId = paymentId; }

    @DynamoDbSecondaryPartitionKey(indexNames = "customer-index")
    public String getCustomerId() { return customerId; }
    public void setCustomerId(String customerId) { this.customerId = customerId; }

    @DynamoDbSecondarySortKey(indexNames = "customer-index")
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    @DynamoDbVersionAttribute          // enables optimistic locking
    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }
}
```

```java
@Repository
public class PaymentRepository {

    private final DynamoDbTable<Payment> table;

    public PaymentRepository(DynamoDbEnhancedClient client) {
        this.table = client.table("payments", TableSchema.fromBean(Payment.class));
    }

    /** Insert only if the id is new: a repeated request is rejected, not duplicated. */
    public boolean insertOnce(Payment p) {
        try {
            table.putItem(PutItemEnhancedRequest.builder(Payment.class)
                    .item(p)
                    .conditionExpression(Expression.builder().expression("attribute_not_exists(paymentId)").build())
                    .build());
            return true;
        } catch (ConditionalCheckFailedException duplicate) {
            return false;
        }
    }

    /** Read, change, write back: fails if someone updated the item in between (version mismatch). */
    public void markSettled(String paymentId) {
        Payment p = table.getItem(Key.builder().partitionValue(paymentId).build());
        p.setStatus("SETTLED");
        table.updateItem(p);               // the version attribute makes this conditional and increments it
    }

    /** All payments of a customer, newest first, through the secondary index. */
    public List<Payment> forCustomer(String customerId) {
        return table.index("customer-index")
                .query(QueryEnhancedRequest.builder()
                        .queryConditional(QueryConditional.keyEqualTo(Key.builder().partitionValue(customerId).build()))
                        .scanIndexForward(false)
                        .limit(50)
                        .build())
                .stream().flatMap(page -> page.items().stream()).limit(50).toList();
    }
}
```

Explain these points:

- `insertOnce` uses a **conditional put**. So the same request twice creates one item (idempotency), and the caller learns that it was a duplicate.
- `markSettled` relies on the **version attribute**. A concurrent update makes `updateItem` throw a `ConditionalCheckFailedException`, and the caller reloads and retries (optimistic locking).
- The customer query uses a **global secondary index**. That is the right tool for a second access pattern. Never use a scan for it.
- Credentials come from the task role.
- A GSI is eventually consistent, and every index adds write cost.

### [coding] Configure Spring Boot to send writes to the Aurora writer endpoint and read-only transactions to the reader endpoint. {#coding-routing}

```java
public class ReplicaRoutingDataSource extends AbstractRoutingDataSource {
    @Override
    protected Object determineCurrentLookupKey() {
        return TransactionSynchronizationManager.isCurrentTransactionReadOnly() ? "reader" : "writer";
    }
}

@Configuration
public class DataSourceConfig {

    @Bean
    DataSource writerDataSource(@Value("${db.writer.url}") String url, @Value("${db.user}") String user,
                                @Value("${db.password}") String password) {
        return pool(url, user, password, 10);
    }

    @Bean
    DataSource readerDataSource(@Value("${db.reader.url}") String url, @Value("${db.user}") String user,
                                @Value("${db.password}") String password) {
        return pool(url, user, password, 10);
    }

    @Bean
    @Primary
    DataSource routingDataSource(DataSource writerDataSource, DataSource readerDataSource) {
        ReplicaRoutingDataSource routing = new ReplicaRoutingDataSource();
        routing.setTargetDataSources(Map.of("writer", writerDataSource, "reader", readerDataSource));
        routing.setDefaultTargetDataSource(writerDataSource);
        // the lookup must happen after the transaction is started, so defer the real connection
        return new LazyConnectionDataSourceProxy(routing);
    }

    private HikariDataSource pool(String url, String user, String password, int size) {
        HikariConfig c = new HikariConfig();
        c.setJdbcUrl(url);                    // cluster endpoint for the writer, reader endpoint for the reader
        c.setUsername(user);
        c.setPassword(password);              // in production from Secrets Manager or an IAM token
        c.setMaximumPoolSize(size);           // small pool: many instances times this must stay under max_connections
        c.setConnectionTimeout(3000);
        c.setMaxLifetime(Duration.ofMinutes(10).toMillis());   // recycle connections so failovers are picked up
        return new HikariDataSource(c);
    }
}
```

```java
@Service
public class StatementService {
    @Transactional(readOnly = true)       // routed to the reader endpoint
    public List<Entry> history(String accountId) { /* ... */ return List.of(); }

    @Transactional                        // routed to the writer endpoint
    public void post(Entry entry) { /* ... */ }
}
```

Explain these points:

- The writer URL is the **cluster endpoint** and the reader URL is the **reader endpoint**. So a failover or a new replica needs no change in the application.
- `readOnly = true` sends the query to a reader. Everything else goes to the writer.
- The `LazyConnectionDataSourceProxy` delays the choice of connection until the read-only flag of the transaction is known.
- The pools are **small** and recycle their connections. That keeps the total below the database limit and lets the application follow a failover.
- Reads that must see their own write should not be marked read-only, because of replica lag.
- Use the AWS JDBC Wrapper or RDS Proxy for faster failover handling.

### [coding] Write a CloudFormation RDS PostgreSQL instance that is Multi-AZ, encrypted, private, with 35-day backups and no stored password. {#coding-rds}

```yaml
Resources:
  PaymentsDb:
    Type: AWS::RDS::DBInstance
    DeletionPolicy: Snapshot
    UpdateReplacePolicy: Snapshot
    Properties:
      DBInstanceIdentifier: payments-db
      Engine: postgres
      EngineVersion: '16.4'
      DBInstanceClass: db.m7g.large                    # Graviton
      AllocatedStorage: '100'
      MaxAllocatedStorage: 500                         # storage autoscaling
      StorageType: gp3
      StorageEncrypted: true
      KmsKeyId: !Ref DatabaseKey                       # customer-managed key
      MultiAZ: true
      PubliclyAccessible: false
      DBSubnetGroupName: !Ref PrivateDbSubnets
      VPCSecurityGroups: [!Ref DatabaseSecurityGroup]  # only the application security group may connect
      ManageMasterUserPassword: true                   # the password lives in Secrets Manager and is rotated
      MasterUsername: dbadmin
      EnableIAMDatabaseAuthentication: true
      BackupRetentionPeriod: 35                        # point-in-time recovery window
      PreferredBackupWindow: '17:00-18:00'
      PreferredMaintenanceWindow: sun:18:30-sun:19:30
      DeletionProtection: true
      CopyTagsToSnapshot: true
      EnablePerformanceInsights: true
      MonitoringInterval: 60
      MonitoringRoleArn: !GetAtt MonitoringRole.Arn
      EnableCloudwatchLogsExports: [postgresql, upgrade]
      DBParameterGroupName: !Ref ForceSslParameterGroup   # rds.force_ssl = 1
```

Explain these points:

- `MultiAZ` gives the synchronous standby and automatic failover.
- The instance is **encrypted with a customer-managed key** and **not publicly accessible**. It sits in private subnets behind a security group that admits only the application.
- `ManageMasterUserPassword` lets RDS keep the master password in **Secrets Manager**, with rotation. So no password appears in the template. IAM authentication is on for the application.
- 35 days of automated backups allow **point-in-time recovery**.
- `DeletionProtection` and the `Snapshot` deletion policies stop an accidental stack deletion from destroying the data.
- A parameter group forces TLS.
- Performance Insights and exported logs support diagnosis and audit.
- AWS Backup would also copy the backups to a locked vault in another account.
