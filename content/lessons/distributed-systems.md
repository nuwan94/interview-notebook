---
title: Distributed systems fundamentals — CAP, consistency, replication, consensus and time
nav: Distributed systems
slug: distributed-systems
summary: The theory behind microservices and databases that interviewers probe: failure models, CAP and PACELC, consistency models, replication and quorums, partitioning and consistent hashing, consensus with Raft, and clocks and ordering, with Java examples and interview questions.
tags: [Distributed systems, CAP, Consistency, Replication, Raft, Consensus]
order: 32
topic: Microservices / Fundamentals
updated: 2026-12-24
subnav: true
---

A **distributed system** is a system that runs on several machines that talk over a network. Once you split a system like this, new problems appear:

- Parts fail on their own while the rest keeps running.
- Messages are lost or delayed.
- No machine has a view of the whole system that it can trust.

Interviewers use these problems to check whether you know *why* some patterns exist. Examples are [sagas](lesson:saga), [leader election with fencing](lesson:distributed-scheduler#leader), [idempotent consumers](lesson:messaging#idempotent) and [circuit breakers](lesson:microservice-patterns#circuit-breaker).

Typical questions:

- What is the CAP theorem?
- What does eventual consistency mean?
- How do quorums work?
- How does Raft elect a leader?
- Why can't you trust timestamps?
- What is consistent hashing?

The examples use banking data. Start with the question behind the CAP theorem: what should a system do when its parts cannot talk?

```demo
name: cut-the-cable
```

> **One sentence to remember:** *The network will split and machines will fail, so every design trades consistency against availability and speed.*

## Why it is hard {#why}

### Partial failure and the network {#failure}

On one machine, a function either works or the whole process fails. In a distributed system, **one part can fail while the rest keeps running**, and you often cannot tell which part failed.

Take a request that times out. Three things may have happened:

- The request was lost.
- The request is still running.
- The request succeeded, but the reply was lost.

You also cannot tell a **crashed** machine (a **node**) from a **slow** one, or from one that is cut off by the network (**partitioned**). A **failure detector** usually works with heartbeats and a timeout: if a node stays silent for too long, it is marked as dead. Because of the problem above, every failure detector can be wrong.

What this means for your design:

1. Assume that any call can fail, **or** succeed without you knowing.
2. Make operations **idempotent**, which means running them twice has the same effect as running them once.
3. Put a timeout on every wait.

### The fallacies of distributed computing {#fallacies}

Peter Deutsch and others listed eight false beliefs that cause real outages:

1. **The network is reliable.**
2. **Latency is zero.**
3. **Bandwidth is infinite.**
4. **The network is secure.**
5. **Topology does not change.**
6. **There is one administrator.**
7. **Transport cost is zero.**
8. **The network is homogeneous** (all parts are the same kind).

Each one has a fix. Use retries and timeouts, caching and batching, TLS, service discovery, automation and standard protocols.

### Failure models {#models}

A **failure model** describes how a broken node behaves.

| Model | What a faulty node does |
| --- | --- |
| **Crash-stop** | It stops and never comes back. |
| **Crash-recovery** | It stops and may restart, with or without its disk. |
| **Omission** | It drops some messages. |
| **Timing (performance)** | It answers, but too late. |
| **Byzantine** | It does anything at all, even on purpose to cause harm. Handling this needs 3f+1 nodes to survive f bad ones. Blockchains and aircraft systems plan for it. |

Most business systems assume crash-recovery plus an unreliable network, not Byzantine faults.

A **network partition** splits the nodes into groups that cannot talk to each other. Every node may still be alive.

## CAP and consistency {#cap}

![CAP theorem Euler diagram](images/cap-theorem.png "Consistency, availability and partition tolerance: in a network partition you must give up one of the first two. | JamieMcCarthy, CC BY-SA 4.0, via Wikimedia Commons | https://commons.wikimedia.org/wiki/File:CAP_Theorem_Euler_Diagram.png")

### The CAP theorem {#cap-theorem}

The CAP theorem is about a data store that keeps copies of its data on several nodes (it is **replicated**). Eric Brewer stated it, and Gilbert and Lynch proved it. It says that during a **network partition (P)** you must choose one of two things:

- **Consistency (C).** Every read sees the latest write. The strict name is **linearizability**: the system behaves as if there were only one copy. A node that cannot confirm it is up to date must refuse to answer.
- **Availability (A).** Every request to a working node gets an answer that is not an error. The answer may not be the latest data.

Partitions happen in every real network, so **P is not optional**. The real choice is **CP or AP while a partition lasts**.

"Pick any two of three" is a misleading summary. When there is no partition, you can have both C and A.

```mermaid
sequenceDiagram
  participant C1 as Client 1
  participant A as Replica A
  participant B as Replica B
  participant C2 as Client 2
  Note over A,B: Network partition begins
  C1->>A: Withdraw 40
  A-->>C1: OK (balance 60)
  C2->>B: Read balance
  alt CP system
    B-->>C2: Error: cannot confirm latest value
  else AP system
    B-->>C2: 100 (stale)
  end
  Note over A,B: Partition heals, replicas reconcile
```

| | CP (consistency first) | AP (availability first) |
| --- | --- | --- |
| During a partition | The smaller side refuses requests. | Every node keeps answering, maybe with old data. |
| After the network heals | It simply continues. | It must merge writes that conflict. |
| Examples | ZooKeeper, etcd, Consul, HBase, MongoDB (default settings) and banking ledgers. | Cassandra and DynamoDB (both tunable), Riak, many caches and DNS. |
| Good for | Money, stock counts, locks and leader election. | Feeds, shopping carts, counters, session data and caches. |

Many systems let you **tune** the choice for each operation with quorum settings. So the answer to "is database X CP or AP?" is usually "it depends on the configuration".

### PACELC {#pacelc}

CAP only describes what happens during a partition. **PACELC** adds the normal case:

- If there is a **P**artition, choose **A**vailability or **C**onsistency.
- **E**lse (no partition), choose **L**atency or **C**onsistency.

Even on a healthy network, strong consistency costs time. The system must wait for replicas, which may be in other regions. So systems are described with both choices:

- **PA/EL** systems are fast and relaxed.
- **PC/EC** systems are always consistent.
- Other systems mix the two.

### Consistency models {#consistency}

A **consistency model** is the promise a system makes about what reads can see. From strongest to weakest:

| Model | Guarantee |
| --- | --- |
| **Linearizable (strong)** | Each operation seems to happen at one instant between the request and the response. All operations follow one real-time order, and reads see the latest write. |
| **Sequential** | Everyone sees the operations in the same order, but that order may not match real time. |
| **Causal** | Operations that depend on each other, such as a reply to a post, are seen in the right order by everyone. Unrelated operations may appear in different orders. |
| **Read-your-writes, monotonic reads, monotonic writes** (session guarantees) | A client sees its own updates. It never sees data go back in time. Its writes are applied in the order it made them. |
| **Eventual** | If writes stop, all replicas end up with the same value. There is no promise about when, or about what a read returns before then. |

Points to know:

- **Eventual consistency does not mean "inconsistent".** It is a promise that the copies will agree in the end. It is what makes high availability and low latency possible.
- **Choose the weakest model that keeps the business correct.** A bank transfer needs strong consistency on the balance. A "likes" counter does not.
- **Linearizability is not serializability.** Linearizability is about one object in real time. Serializability is about transactions over many objects that run in some serial order. A system with both is called *strictly serializable*.
- **ACID** describes the ideal transaction on one node. **BASE** (basically available, soft state, eventually consistent) describes the opposite end.

Try it in the lab: [A network split between two data centers](lab:ms-cap).

## Replication {#replication}

### Replication styles {#styles}

**Replication** means keeping copies of the same data on several nodes. Copies give you three things:

- **Availability**: the data survives when a node fails.
- **Lower latency**: the data sits near the users.
- **Read scaling**: more nodes can serve reads.

| Style | How it works | Trade-offs |
| --- | --- | --- |
| **Single-leader** (primary and replicas) | All writes go to the leader, which streams the changes to its followers. | It is simple and has no write conflicts. **Replication lag** (followers being behind) gives old reads on followers. Failover needs a leader election. |
| **Multi-leader** | Several leaders accept writes, for example one per data center. | Writes stay local and survive the loss of a site. **Write conflicts** must be resolved. |
| **Leaderless** (Dynamo-style) | The client or a coordinator writes to several replicas and reads from several. | There is no failover step, and quorums make consistency tunable. You must handle conflicts and read repair. |

There are also three timing choices:

- **Synchronous** replication waits for the followers before it confirms a write. No data is lost, but it is slower, and it blocks if a follower is down.
- **Asynchronous** replication confirms at once. It is fast, but a leader crash can lose the latest writes, and followers lag behind.
- **Semi-synchronous** replication waits for one follower.

Replication lag causes two classic problems:

- A user writes, then reads from a replica that is behind, and sees the old data. The fix is **read-your-writes**: read from the leader, or track a version number.
- A user sees data go backwards in time. The fix is **monotonic reads**: keep each user on one replica.

### Quorums {#quorums}

Say you have **N** replicas. A write waits for **W** confirmations, and a read asks **R** replicas. A **quorum** is this minimum number of replies.

If **W + R > N**, every group of replicas that a read asks shares at least one replica with every group that took a write. So a read always sees the latest confirmed write. The replica with the highest version number wins. A typical setting is N=3, W=2, R=2.

```demo
name: overlap-copies
```

| Setting | Effect |
| --- | --- |
| W = N, R = 1 | Reads are fast. Writes fail if any replica is down. |
| W = 1, R = N | Writes are fast. Reads are slow. |
| W = 1, R = 1 | Fast and available, but reads can be old, because W + R is not greater than N. |
| W + R > N | The groups overlap, so a read finds the latest write. This assumes no writes at the same time and no sloppy quorum. |

Mechanisms that support quorums:

- **Read repair.** A read that finds an older replica updates it.
- **Anti-entropy.** A background job compares replicas, often with **Merkle trees** (trees of hashes that show quickly which parts differ).
- **Hinted handoff.** A node keeps the writes for a replica that is down and passes them on later. With a **sloppy quorum**, the write may go to nodes outside the usual group, which trades the overlap guarantee for availability.

Quorums alone do not give linearizability when writes happen at the same time. For that you need versioning or consensus.

### Conflicts and merging {#conflicts}

Sometimes two replicas accept different writes to the same data at the same time. Then you must merge them:

- **Last write wins (LWW).** Keep the write with the highest timestamp. It is simple, but it silently **loses updates**, and it depends on clocks, which are unreliable.
- **Version vectors or vector clocks.** They detect that two versions are **concurrent**, which means neither one knew about the other. The system keeps both versions (called siblings), and the application or the user picks the result.
- **CRDTs** (conflict-free replicated data types). These are data structures built so that updates made at the same time always merge in the same, predictable way. Examples are counters, sets and registers. They are used in shared document editing and in AP stores.
- **Merging in the application.** You use business rules, for example "combine the two shopping carts".

Try it in the lab: [Quorums: why W + R > N finds the latest write](lab:ms-quorum).

## Partitioning {#partitioning}

### Sharding {#sharding}

When the data or the traffic is too big for one machine, you **partition** it, also called **sharding**. Each node holds part of the data. There are three ways to decide which part goes where:

- **Range partitioning.** Each shard holds a continuous range of keys. Range scans are easy. The risk is **hot spots**: for example, a key that always grows sends every new write to the last shard.
- **Hash partitioning.** A hash of the key picks the shard. Data spreads evenly, but a range query must ask every shard.
- **Directory (lookup).** A mapping table says where each key lives. It is flexible, but every request depends on the directory.

The challenges:

- **Rebalancing** data when nodes are added or removed.
- **Hot keys**, such as one very popular customer.
- **Queries and transactions across shards**, which are expensive. This is why [sagas](lesson:saga) exist.
- **Secondary indexes**, which are either kept on each shard, or global and updated later.

Replication and partitioning work together: each shard is replicated.

### Consistent hashing {#consistent-hashing}

With `hash(key) mod N`, changing N moves almost every key to a new node.

**Consistent hashing** fixes this. Nodes and keys sit on the same circle of hash values, called the **hash ring**. A key belongs to the first node you meet going clockwise from the key. When you add or remove a node, only the keys next to it move. That is about **1/N** of all keys.

```demo
name: move-the-keys
```

**Virtual nodes** improve this further. Each real node owns many points on the ring. This spreads the load evenly, and when a node fails, its keys go to many neighbours instead of one.

Consistent hashing is used in Dynamo-style stores, Cassandra, memcached clients, load balancers and CDNs. The ring also tells you where to put copies: store a key on the next R nodes clockwise.

Try it in the lab: [Adding a cache node without moving every key](lab:ms-consistent-hashing).

## Consensus {#consensus}

### The problem {#consensus-problem}

**Consensus** means getting several nodes to agree on one value, or on one ordered list (a **log**) of values. It must work even when nodes crash and messages are late.

Consensus is the base for:

- leader election,
- distributed locks,
- **atomic broadcast** (every node gets the same messages in the same order),
- configuration stores,
- **replicated state machines** (nodes that apply the same commands in the same order).

The **FLP impossibility result** proves a limit. In a fully asynchronous system, where messages can take any amount of time, no deterministic algorithm can always reach consensus if even one node may crash.

Real algorithms such as Paxos, Raft, Zab and Viewstamped Replication handle this in two parts:

- They are always **safe**: they never decide two different things.
- They are **live** (they make progress) when the network behaves reasonably well. They use timeouts and random delays to get there.

They need a **majority quorum**. A cluster of **2f + 1** nodes survives **f** failures: 3 nodes survive 1, and 5 survive 2. Any two majorities share at least one node, so two conflicting decisions are impossible.

### Raft {#raft}

**Raft** is a consensus algorithm designed to be easy to understand. Each node has one of three roles: follower, candidate or leader.

```mermaid
stateDiagram-v2
  [*] --> Follower
  Follower --> Candidate: election timeout, no heartbeat
  Candidate --> Leader: majority of votes
  Candidate --> Candidate: split vote, new term
  Candidate --> Follower: sees a leader or higher term
  Leader --> Follower: sees a higher term
```

Raft has three parts:

1. **Leader election.** Time is split into numbered **terms**. Each follower has a random **election timeout**. If it hears no heartbeat before the timeout, it becomes a candidate for a new term and asks for votes. Each node votes at most once per term. A candidate that gets a **majority** becomes the leader and sends heartbeats. The random timeouts make split votes rare.
2. **Log replication.** Clients send commands to the leader. The leader adds each command to its log and copies it to the followers with `AppendEntries`. An entry is **committed** once a majority has stored it. Then it is applied, and the client gets the answer.
3. **Safety.** A candidate can only win if its log is at least as up to date as the logs of a majority. So committed entries are never lost. An old leader's writes are rejected, because the others have moved to a higher term.

During a partition, the side with a majority keeps working. The smaller side cannot elect a leader or commit anything, so it is **unavailable but never wrong** (CP).

Where Raft is used:

- **etcd**, the store behind Kubernetes,
- **Consul**,
- CockroachDB,
- the quorum controller of recent Kafka versions.

**ZooKeeper** uses a similar protocol called Zab. **Paxos** is the older algorithm, and it is harder to implement.

Applications rarely implement consensus themselves. They **use** it through ZooKeeper, etcd or a database for locks, leader election and metadata, as in the [scheduler lesson](lesson:distributed-scheduler#leader).

### Atomic commit: 2PC {#two-pc}

**Two-phase commit (2PC)** makes one change commit on several resource managers (databases or brokers), or on none. It is atomic commit, not consensus. It works in two phases:

1. A coordinator asks every participant to *prepare*, which is a vote.
2. If all vote yes, the coordinator tells them to *commit*.

The problem: 2PC **blocks** if the coordinator fails after the participants have voted. The participants hold locks and cannot decide alone. This is why microservices avoid it ([why](lesson:microservice-patterns#q-two-phase)).

Commit protocols built on consensus remove the single coordinator as a point of failure. Examples are Paxos Commit, and Spanner, which runs 2PC across groups that each use Paxos.

Try it in the lab: [Five nodes agree: leader election and the log in Raft](lab:ms-raft).

## Time and ordering {#time}

### Why timestamps lie {#clocks}

Each machine has its own clock. Clocks **drift** (run a little fast or slow) and **jump**, for example after an NTP correction, a leap second or a paused virtual machine.

This has three effects:

- You cannot order two events on different machines by comparing their clock times.
- **Last-write-wins on timestamps silently drops writes.**
- Even a lock is not safe with two clocks. A lease that "expires at 10:00:05" means different moments on different nodes.

Use **monotonic clocks** (clocks that only move forward) to measure durations on one machine. Use **logical clocks** to order events.

### Logical clocks {#logical-clocks}

A **logical clock** orders events by counting, not by real time.

- **Happens-before (Lamport).** Event `a` happens before `b` if `a` comes before `b` in the same process, or if `a` sends a message that `b` receives. The rule also chains: if `a` is before `b` and `b` is before `c`, then `a` is before `c`. Events with no such path between them are **concurrent**.
- **Lamport clock.** Each process keeps a counter. It adds one on each event and attaches the counter to its messages. When it receives a message, it sets `counter = max(local, received) + 1`. If `a` happened before `b`, then `L(a) < L(b)`. The reverse is not true. So a Lamport clock gives a consistent order, but it cannot detect concurrent events.
- **Vector clock.** Each process keeps a list of counters, one per process. Comparing two lists tells you whether one event happened before the other, or whether they are **concurrent**. Conflict detection needs exactly this.
- **Hybrid logical clocks (HLC).** They combine real time with a logical counter. The timestamps stay close to real time, never go backwards and respect cause and effect. CockroachDB uses them.
- **TrueTime** (Google Spanner) uses GPS and atomic clocks to report how uncertain the time is. Spanner waits until that uncertainty has passed. This gives **external consistency**: transactions are ordered as they really happened.

```java
/** A Lamport logical clock. */
final class LamportClock {
    private long time;

    synchronized long tick() { return ++time; }                          // local event or before sending
    synchronized long onReceive(long remote) {                           // when a message arrives
        time = Math.max(time, remote) + 1;
        return time;
    }
}
```

## Building blocks in practice {#practice}

### Coordination and membership {#coordination}

- **Leader election, locks and configuration** use ZooKeeper, etcd or Consul, which are built on consensus. **Leases** (locks that expire) and **fencing tokens** (numbers that let a resource reject an old leader) handle nodes that pause ([details](lesson:distributed-scheduler#leader)).
- **Failure detection** uses heartbeats with timeouts. The **phi accrual** detector gives a level of suspicion instead of a yes or no.
- **Gossip protocols** let each node regularly swap state with a few random nodes. Membership and metadata spread like an epidemic, with no central point. Cassandra and Consul use gossip.
- **Idempotency, retries with backoff, timeouts and circuit breakers** make unreliable calls safe ([patterns](lesson:microservice-patterns#resilience)).

### Choosing consistency in a design {#design}

For each piece of data, ask: **what does it cost if a read is old, or if a write is lost or done twice?**

- **Strong consistency** is needed for money balances, uniqueness rules, locks and leader state. Use one primary, a consensus store or serializable transactions.
- **Eventual consistency** is fine for counters, feeds, search indexes, caches and read models. Show the delay to users, for example with a "pending" state. Where you can, make operations idempotent and **commutative** (the order does not change the result).

You can mix the two. Keep a strongly consistent core, and build eventually consistent read models and events around it. Connect them with the [outbox pattern](lesson:microservice-patterns#outbox) and [messaging](lesson:messaging).

## Cheat sheet {#cheatsheet}

| Topic | Key point |
| --- | --- |
| Failure | Failures are partial and look the same as slowness. Use timeouts, idempotency and retries. |
| CAP | During a partition, choose C (refuse) or A (answer, maybe with old data). P is not optional. |
| PACELC | Else (no partition), choose between latency and consistency. |
| Strongest to weakest | Linearizable, sequential, causal, session guarantees, eventual. |
| Replication | Single-leader, multi-leader or leaderless. Synchronous or asynchronous. Lag causes old reads. |
| Quorum | W + R > N means the groups overlap. A common setting is N=3, W=2, R=2. |
| Conflicts | LWW (loses data), vector clocks, CRDTs or a merge in the application. |
| Sharding | By range, hash or directory. Consistent hashing moves about 1/N of the keys. Use virtual nodes. |
| Consensus | A majority is needed (2f+1 nodes survive f failures). It covers leader election and log replication. Raft, Paxos and Zab. |
| 2PC | Atomic commit. It blocks when the coordinator fails. |
| Time | Clocks drift. Order events with logical (Lamport, vector) or hybrid clocks, not wall time. |
| Use consensus via | ZooKeeper, etcd or Consul. Do not write it yourself. |

## Interview questions {#questions}

### [basic] What makes distributed systems hard? {#hard-q}

Partial failure and an unreliable network.

- Nodes crash on their own.
- Messages are lost, duplicated, delayed or arrive out of order.
- You cannot tell a dead node from a slow one.
- There is no shared memory, no global clock and no instant view of the whole system.

So coordination, consistency and debugging are hard. Designs rely on timeouts, retries, idempotency, replication and consensus.

### [basic] Explain the CAP theorem. {#cap-q}

During a network partition, a replicated data store can be consistent or available, but not both.

- **Consistent** means every read sees the latest write. A node that cannot confirm it has the latest value must refuse.
- **Available** means every request to a live node gets an answer, which may be old.

Partitions cannot be avoided, so the real choice is CP or AP while a partition lasts. When there is no partition, you can have both. Many systems let you tune the choice for each operation.

Example: a balance of 100 is on two replicas. The link breaks, and a withdrawal of 40 goes to the first one. A CP system makes the second replica refuse reads. An AP system lets it answer 100.

### [basic] What is eventual consistency? {#eventual-q}

A promise that, if no new updates arrive, all replicas end up with the same value.

- Until then, reads may return old data.
- Writes made at the same time need merging.

It allows high availability and low latency across regions. It suits data that can be a little out of date, such as feeds, counters and caches. It does not suit account balances unless you add extra control.

### [basic] What is the difference between strong and eventual consistency? {#strong-vs-eventual}

Strong consistency waits for agreement. Eventual consistency answers now and agrees later.

- **Strong (linearizable)** consistency makes the system behave like one copy. After a write completes, every read returns it. The cost is the time spent coordinating, and less availability during a partition.
- **Eventual** consistency lets each replica accept reads and writes on its own and catch up later. It is fast and available, but reads can be old and writes can conflict.

### [basic] What is replication and why is it used? {#replication-q}

Replication is keeping copies of the same data on several nodes. It is used for three reasons:

1. **Availability**: the data survives a failure.
2. **Lower latency**: the data is near the users.
3. **Read throughput**: more nodes can serve reads.

There are three types. Single-leader has one writer, and followers copy it. Multi-leader has several writers, so writes can conflict. Leaderless uses quorums. The costs are replication lag, conflicts and complex failover.

### [basic] What is sharding (partitioning)? {#sharding-q}

Sharding splits a dataset across nodes, so each node holds a part. It lets storage and write throughput grow past one machine.

- You can split by key range, by hash or with a directory.
- It brings problems: rebalancing, hot spots, and slow queries and transactions across shards.
- Each shard is also replicated, so it stays available.

### [intermediate] What is PACELC? {#pacelc-q}

An extension of CAP that also covers normal operation.

- If there is a **P**artition, choose **A**vailability or **C**onsistency.
- **E**lse, when the system runs normally, choose **L**atency or **C**onsistency.

The point is that even without failures, stronger consistency means waiting for more replicas, which takes longer. So a system is described by both choices. For example, a fast eventually consistent store is PA/EL, and a strongly consistent one is PC/EC.

### [intermediate] How do quorums work, and what does W + R > N mean? {#quorum-q}

A quorum is the number of replicas that must reply. With N replicas, a write must be confirmed by W of them, and a read must ask R of them.

1. If W + R > N, the replicas that took the write and the replicas that answer the read must share at least one replica.
2. So every read includes the latest confirmed write, and the version numbers show which value that is.
3. You pick W and R to trade write speed against read speed and availability.

Example: with N=3, W=2, R=2, a write lands on A and B. A read that asks B and C still gets the new value from B.

Caveats: sloppy quorums, writes made at the same time and writes that only partly succeed weaken the guarantee.

### [intermediate] What is replication lag and what anomalies does it cause? {#lag-q}

With asynchronous replication, followers apply changes later than the leader. So a read from a follower can return old data.

The problems it causes:

- **Missing your own write.** A user writes, then reads from a replica that is behind, and does not see the update. This breaks read-your-writes.
- **Going back in time.** A user reads from two replicas and sees newer data, then older data. This breaks monotonic reads.
- **Effects before causes.** A user sees a reply before the message it answers.

Fixes: read from the leader for recent writes, send each user to the same replica, track the version and wait for it, or use synchronous replication where it matters.

### [intermediate] How are write conflicts resolved? {#conflicts-q}

There are four common ways, and avoiding the conflict is best.

1. **Last write wins** keeps the newest timestamp. It is simple, but it loses updates and depends on clocks.
2. **Vector clocks** detect writes that really happened at the same time and keep both versions, so the application can merge them.
3. **CRDTs** merge automatically and always give the same result, for data types that support it.
4. **Merges based on business rules**, such as combining items or adding up changes, work when the rules allow it.

Best of all, avoid conflicts by sending all writes for a key to one place.

### [intermediate] What is consistent hashing and why is it used? {#ch-q}

A way to spread keys over nodes so that adding or removing a node moves only a few keys.

- Nodes and keys sit on a ring, and each key belongs to the next node clockwise.
- Adding or removing a node moves only about 1/N of the keys. Modulo hashing would move almost all of them.
- Virtual nodes even out the spread and share a failed node's load among many nodes.

It is used to shard caches and databases, for load balancing and to place replicas.

### [intermediate] How does Raft elect a leader and replicate a log? {#raft-q}

By majority vote, and then by copying each command to a majority before it counts.

1. **Election.** Time is split into terms. A follower that hears no heartbeat before its random timeout becomes a candidate. It adds one to the term and asks for votes. Each node votes once per term. A candidate with a majority becomes the leader and sends heartbeats.
2. **Replication.** Clients send commands to the leader. The leader adds them to its log and copies them to the followers. Once a majority has stored an entry, it is committed and applied.
3. **Safety.** A candidate needs an up-to-date log to win, so committed entries survive a change of leader.

### [intermediate] Why are majorities (quorums) needed for consensus, and how many nodes do you deploy? {#majority-q}

Because any two majorities share a node. So two separated groups can never decide different values, and an outdated minority cannot commit.

- A cluster of 2f+1 nodes survives f failures. 3 nodes survive one, and 5 survive two.
- Even sizes cost more without surviving more: 4 nodes still survive only 1.
- Spread the nodes over failure domains such as availability zones.
- Do not run a consensus cluster over slow, long-distance links.

### [intermediate] What is a split brain and how do you prevent it? {#split-brain-q}

A split brain happens when, after a partition, two parts of a system each believe they are the leader and both accept writes that conflict.

Ways to prevent it:

- **Majority-based election.** Only one side can have a majority.
- **Leases** that expire, so an old leader loses its rights.
- **Fencing tokens**, which let a resource reject an old leader.
- **STONITH**-style isolation in clusters ("shoot the other node in the head"), which powers off the other node.

Consensus systems make split brain impossible for committed data.

### [intermediate] Why can't you rely on timestamps to order events across nodes? {#clock-q}

Because clocks on different machines do not agree closely enough.

- Clocks drift.
- NTP corrects them with jumps.
- They are not in sync to the precision you need.

So a later event on one machine can carry an earlier timestamp than an earlier event on another machine. Last-write-wins can then throw away the real latest update.

What to use instead: logical clocks (Lamport or vector) to capture cause and effect, hybrid logical clocks to stay close to real time, or a single sequencer that hands out numbers. Use monotonic clocks to measure elapsed time.

### [deep] What is the difference between linearizability and serializability? {#lin-vs-ser}

Linearizability is about single operations in real time. Serializability is about whole transactions.

- **Linearizability** applies to operations on one object. Each operation seems to happen at one instant between its start and end, in line with real time. So reads return the latest write.
- **Serializability** applies to transactions over many objects. The result equals some one-at-a-time order of the transactions, but that order does not have to match real time.

A database can be serializable without being linearizable. A key-value store can be linearizable without having transactions. **Strict serializability** gives both, at a high cost in coordination.

### [deep] Explain the FLP result and what it means in practice. {#flp-q}

Fischer, Lynch and Paterson proved that in a fully asynchronous system, no deterministic algorithm can guarantee that consensus finishes if even one process may crash. The reason is that you cannot tell a crashed process from a very slow one.

In practice, protocols such as Paxos and Raft give up the guarantee of always making progress, but never give up safety:

- They never decide two different things.
- They use timeouts and random election timers.
- So they make progress whenever the network eventually behaves well.

### [deep] How do Lamport and vector clocks differ? {#lamport-vs-vector}

A vector clock can detect concurrent events. A Lamport clock cannot.

- **A Lamport clock** is one counter. It goes up on each event and becomes `max + 1` when a message arrives. If `a` happened before `b`, then `L(a) < L(b)`. But a smaller timestamp does not prove that one event came first, so it cannot detect concurrent events.
- **A vector clock** keeps one counter per process. Comparing two vectors tells you whether one event came first or whether they are concurrent. So it supports conflict detection. The cost is that its size grows with the number of processes.

### [deep] How would you design a highly available but consistent counter, such as an account balance, across regions? {#balance-design}

Give each account one owner that decides all its writes, and accept that the smaller side of a partition cannot write.

1. **One owner per account.** Shard by account id. Each shard has a leader that is replicated with consensus, or a single-leader database with synchronous replication to a nearby replica. Writes are then linearizable, and an account never accepts conflicting updates.
2. **Idempotent operations.** Every request carries a request id, so a retry does not apply twice.
3. **Reads from replicas.** Serve reads from replicas, with a version check where the latest value is needed.
4. **CP for balances.** During a partition, the smaller side cannot write.
5. **A CRDT counter** for counters that can be a little out of date, such as page views.
6. **Transfers between accounts** use a saga or a design where both accounts sit on one shard, not a distributed transaction across regions.

### [coding] Implement consistent hashing with virtual nodes in Java. {#coding-ring}

```java
final class HashRing<N> {
    private final NavigableMap<Long, N> ring = new TreeMap<>();
    private final int virtualNodes;

    HashRing(int virtualNodes) { this.virtualNodes = virtualNodes; }

    void add(N node) {
        for (int i = 0; i < virtualNodes; i++) ring.put(hash(node + "#" + i), node);
    }

    void remove(N node) {
        for (int i = 0; i < virtualNodes; i++) ring.remove(hash(node + "#" + i));
    }

    N nodeFor(String key) {
        if (ring.isEmpty()) throw new IllegalStateException("no nodes");
        Map.Entry<Long, N> e = ring.ceilingEntry(hash(key));          // first node clockwise
        return (e != null ? e : ring.firstEntry()).getValue();        // wrap around the ring
    }

    private static long hash(String s) {                              // any well-distributed hash, not hashCode()
        byte[] d = MessageDigest.getInstance("MD5").digest(s.getBytes(StandardCharsets.UTF_8));   // checked exception handling omitted
        return ByteBuffer.wrap(d).getLong();
    }
}
```

How it works:

- `TreeMap.ceilingEntry` finds the next point clockwise from the key.
- `firstEntry` wraps around to the start of the ring.
- Virtual nodes spread the keys evenly. Use 100 or more per node.
- Adding a node only takes the keys in the ranges just before its points.
- For replication, take the next R different real nodes.

The real code handles `NoSuchAlgorithmException`. A fast non-cryptographic hash such as Murmur3 is also fine.

### [coding] Implement a vector clock comparison. {#coding-vector}

```java
enum Order { BEFORE, AFTER, EQUAL, CONCURRENT }

static Order compare(Map<String, Long> a, Map<String, Long> b) {
    boolean aLess = false, bLess = false;
    Set<String> nodes = new HashSet<>(a.keySet());
    nodes.addAll(b.keySet());
    for (String n : nodes) {
        long x = a.getOrDefault(n, 0L), y = b.getOrDefault(n, 0L);
        if (x < y) aLess = true;
        if (x > y) bLess = true;
    }
    if (aLess && bLess) return Order.CONCURRENT;     // each knows something the other does not: a conflict
    if (aLess) return Order.BEFORE;                  // a happened before b: b can safely replace a
    if (bLess) return Order.AFTER;
    return Order.EQUAL;
}
```

What to explain:

- **BEFORE** and **AFTER** mean one version replaces the other, so it is safe to overwrite.
- **CONCURRENT** means the two writes were independent, so they must be merged or kept side by side.
- This is better than comparing timestamps, because it does not depend on clocks.

### [coding] Write quorum read logic that returns the newest version. {#coding-quorum}

```java
record Versioned(String value, long version) {}

Versioned quorumRead(List<Replica> replicas, int r) throws InterruptedException {
    CompletionService<Versioned> cs = new ExecutorCompletionService<>(pool);
    replicas.forEach(rep -> cs.submit(() -> rep.read(key)));
    List<Versioned> answers = new ArrayList<>();
    for (int i = 0; i < replicas.size() && answers.size() < r; i++) {
        try { answers.add(cs.take().get(timeout, MILLISECONDS)); } catch (ExecutionException | TimeoutException ignored) { }
    }
    if (answers.size() < r) throw new UnavailableException("no read quorum");   // CP behaviour: refuse
    Versioned newest = Collections.max(answers, Comparator.comparingLong(Versioned::version));
    readRepair(replicas, newest);                                               // bring stale replicas up to date
    return newest;
}
```

What to point out:

- It answers only after R replicas have replied.
- It picks the highest version.
- It refuses when it cannot reach a quorum, which chooses consistency over availability.
- It repairs replicas that are behind.
- With W + R > N, this read is guaranteed to include the latest confirmed write.
