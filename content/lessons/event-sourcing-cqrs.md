---
title: Event sourcing and CQRS — commands, events, projections and eventual consistency
nav: Event sourcing and CQRS
slug: event-sourcing-cqrs
summary: How event sourcing and CQRS work and when to use them: commands, events and aggregates, the event store with optimistic concurrency and snapshots, projections and read models, eventual consistency, event versioning and upcasting, corrections and privacy, publishing events, testing and Axon, with Java examples and interview questions.
tags: [Microservices, Event sourcing, CQRS, Events, Projections, Axon, Consistency]
order: 40
topic: Microservices / State and coordination
updated: 2026-11-24
subnav: true
---

Event sourcing and CQRS come up when an interviewer asks about audit trails, ledgers or scaling reads. Typical questions are:

- What is the difference between a command and an event?
- How do you handle two writers on one account?
- How do you rebuild a read model?
- What do you do when an event changes shape?
- When would you not use any of this?

This lesson goes deeper than the overview in [state management](lesson:microservice-state). Related lessons: the [saga pattern](lesson:saga) (processes that span services), [messaging](lesson:messaging) (how events travel), [microservice patterns](lesson:microservice-patterns) (database per service and the outbox) and [distributed systems](lesson:distributed-systems) (consistency).

The animation has five scenes: commands and events, the event store, read models, eventual consistency, and changing events.

```demo
name: event-sourcing-walk
```

> **One sentence to remember:** *Store every change as an event that never changes, and build the current state and all read views from those events.*

## The idea in one example {#idea}

A normal account table stores `balance = 80`. Each update overwrites the last one, so the reason for the number is lost.

With **event sourcing** you store the changes instead:

| Version | Event | Balance after |
| --- | --- | --- |
| 1 | `AccountOpened` | 0 |
| 2 | `MoneyDeposited 100` | 100 |
| 3 | `MoneyWithdrawn 20` | 80 |

The balance is not stored. It is **calculated by replaying the events**, one after another, from the start. The list of events is the source of truth.

Because nothing is overwritten, you get three things:

- You can answer "what was the balance last Tuesday?".
- You can prove how the balance got to its current value.
- You can send the same events to other systems.

A bank ledger already works this way. You never erase a transaction. You add a correcting one.

**CQRS** (Command Query Responsibility Segregation) is a separate idea that fits well with event sourcing. You use one model to **handle commands** (writes that follow business rules) and other models to **answer queries** (reads shaped for screens). The two sides can use different code, different tables and even different databases.

You can use either idea without the other. But with event sourcing alone, the only way to read is to replay a stream, which makes queries hard. So in practice the two are used together.

## Commands, events and aggregates {#commands}

| | Command | Event |
| --- | --- | --- |
| Meaning | It is a request to do something. | It is a fact that already happened. |
| Name | It uses the imperative: `WithdrawMoney`. | It uses the past tense: `MoneyWithdrawn`. |
| Can it be refused? | Yes, by the rules or by validation. | No, it is history. |
| Is it stored? | No. | Yes, forever. |
| Who receives it? | Exactly one handler. | Any number of listeners. |

An **aggregate** is an idea from domain-driven design. It is the object that owns the rules for one business thing, such as an account. It is also the unit of consistency: one command changes one aggregate in one transaction.

Each command goes through four steps:

1. **Load** the aggregate by replaying its events. Start from a snapshot if there is one.
2. **Check the rules** against the current state. Reject the command if a rule fails.
3. **Produce one or more events** and append them to the event store.
4. **Publish** the events, so projections and other services can react.

The aggregate's `apply` method changes the state from an event. It must **never fail and never decide anything**. All decisions happen before the event is created. That is why replaying old events is always safe.

Try it in the lab: [From command to event on a bank account](lab:ms-es-commands).

## The event store {#store}

An event store keeps **one ordered stream of events per aggregate**. It is append-only: you add events at the end, and you never update or delete them.

The store can be a plain relational table, an event database such as EventStoreDB, or Axon Server. A Kafka topic can carry events, but it is not a good store, because it cannot quickly load one aggregate's events or check for concurrent writes.

```sql
CREATE TABLE event (
  stream_id   VARCHAR(64)  NOT NULL,   -- the aggregate, e.g. account-42
  version     INT          NOT NULL,   -- 1, 2, 3 ...
  type        VARCHAR(100) NOT NULL,
  payload     JSONB        NOT NULL,
  occurred_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  PRIMARY KEY (stream_id, version)     -- the unique key is the concurrency check
);
```

**Optimistic concurrency.** Two requests may load the same aggregate at version 3, and both try to append version 4. The primary key lets only one of them succeed. The other gets a conflict. It reloads the stream, runs the rules again and retries. No locks are held while the command is being decided. That is what "optimistic" means here.

**Snapshots.** Long streams are slow to replay. So every N events, the aggregate's state is saved together with its version. This saved copy is a **snapshot**. Loading then means "the latest snapshot, then the events after it". A snapshot is only a cache. You can delete it and rebuild it from the events.

Try it in the lab: [The event store: streams, versions and snapshots](lab:ms-es-event-store).

## Projections and read models {#projections}

A **projection** (also called a projector or an event handler) listens to events and keeps a **read model** up to date. A read model is a table, document or index shaped to answer one question.

One stream can feed many read models, each in the store that suits it. For example, a relational table for statements, Elasticsearch for search and Redis for the balance shown in a mobile app.

Rules for good projections:

- **Idempotent.** Idempotent means that doing the same thing twice has the same effect as doing it once. Events are delivered at least once, so a projection may see an event twice. Store the last position you processed (a **checkpoint**) in the same transaction as the update, and skip events you have already applied.
- **Ordered per aggregate.** Process the events of one stream in order. Different streams can run in parallel.
- **Rebuildable.** When there is a bug or a new question, drop the read model and replay all events from the start. This is one of the biggest benefits, and it is the reason the events must be kept.
- **Own data only.** A projection reads events. It does not read other services' databases.

Try it in the lab: [Read models built from events](lab:ms-es-read-models).

## Eventual consistency {#consistency}

The read model is updated **after** the event is stored. So a screen that reads straight after a write may show old data for a short time. **Eventual consistency** means the two sides agree after a short delay, not at the same instant.

Ways to deal with it:

- **Return the version** with the command result. The query then waits until the read model has reached that version.
- **Optimistic UI.** Show the expected result from the command response, mark it as pending, and confirm it when the read model catches up.
- **Read from the write side** for decisions that must be exact, such as approving a payment or checking a limit. Load the aggregate. Never use a view that may lag behind.
- **Design the user experience for it.** A message such as "Your deposit is being processed" is honest and fine for most screens.

This is the same trade-off as in [ACID vs BASE](lesson:acid-base). The write side keeps strong consistency inside one aggregate, and the system as a whole is eventually consistent.

Try it in the lab: [A deposit that is not on the screen yet](lab:ms-es-consistency).

## Publishing events and processes across services {#publishing}

Other services need the events too. What you publish must never disagree with what you stored. There are two common setups:

- If the event store can also stream events to subscribers (EventStoreDB, Axon Server), subscribers read from it directly.
- If the events are in your own database, use the **transactional outbox**. You write the event and an outbox row in one transaction. A separate relay then publishes the outbox rows to Kafka or RabbitMQ. This is the same pattern used with [sagas](lesson:saga).

A **saga** can be driven by events. Either each service reacts to an event and emits the next one (choreography), or an orchestrator listens for events and sends commands. The events from the event store become the glue between services.

Keep a clear line between two kinds of events:

- **Internal events** are the aggregate's own detailed history.
- **Integration events** are stable, public messages for other services.

This lets you change your internals without breaking the services that consume your events.

## Changing events over time {#evolution}

Events live forever, so design them with care.

- **Never edit or delete an event.** Fix a mistake with a **new compensating event**, for example `WithdrawalReversed`. The history keeps both the mistake and the fix, which is what auditors expect.
- **Versioning.** Give each event a type and a version. Make changes backward compatible when you can, for example by adding optional fields. When you cannot, write an **upcaster**. An upcaster converts an old version of an event into the current shape while the events are read, so the handlers only need to know the newest version.
- **Naming.** Name events after business facts (`LoanApproved`), not table changes (`LoanStatusUpdated`). Events named after facts survive refactoring.
- **Personal data.** A log that never changes clashes with the legal right to have your data erased. One answer is to keep personal data out of events: store a reference, and keep the data in a table you can delete from. Another answer is to encrypt the data with a key per customer and delete the key when asked. This is called **crypto-shredding**.

Try it in the lab: [Fixing mistakes in an immutable history](lab:ms-es-evolution).

## Event sourcing in Java and Spring {#spring}

A hand-written aggregate is small (see the coding questions below). Many teams use the **Axon Framework** instead. It works with Spring Boot and gives you:

- annotations for aggregates, command handlers and event handlers,
- an event store (Axon Server or a database),
- snapshots and projections.

```java
@Aggregate
class Account {
    @AggregateIdentifier private String id;
    private BigDecimal balance = BigDecimal.ZERO;

    protected Account() {}                                    // required for replay

    @CommandHandler
    Account(OpenAccount cmd) {                               // creates the aggregate
        AggregateLifecycle.apply(new AccountOpened(cmd.accountId()));
    }

    @CommandHandler
    void handle(WithdrawMoney cmd) {                          // decision: may be refused
        if (balance.compareTo(cmd.amount()) < 0) throw new IllegalStateException("insufficient funds");
        AggregateLifecycle.apply(new MoneyWithdrawn(id, cmd.amount()));
    }

    @EventSourcingHandler
    void on(AccountOpened e) { this.id = e.accountId(); }     // state change only: never fails

    @EventSourcingHandler
    void on(MoneyWithdrawn e) { this.balance = balance.subtract(e.amount()); }
}

@Component
class BalanceProjection {
    private final BalanceRepository balances;

    @EventHandler
    void on(MoneyWithdrawn e) {                               // updates the read model
        balances.findById(e.accountId()).ifPresent(b -> b.subtract(e.amount()));
    }

    @QueryHandler
    BalanceView find(GetBalance q) { return balances.view(q.accountId()); }
}
```

**Testing** is a strength of event sourcing. You test an aggregate as *given these events, when this command, then expect these events*, with no database at all. Axon's `AggregateTestFixture` does exactly this:

`fixture.given(new AccountOpened("42"), new MoneyDeposited("42", 100)).when(new WithdrawMoney("42", 150)).expectException(IllegalStateException.class)`.

## When to use it and when not to {#when}

| Good fit | Poor fit |
| --- | --- |
| Ledgers, payments and trading, where the audit and the history are the product. | Simple admin screens that only create, read, update and delete (CRUD). |
| You need to rebuild past state, or fix a projection by replaying events. | A team that is new to the pattern and has a short deadline. |
| You need many different read shapes from the same facts. | Strong, immediate consistency is needed everywhere. |
| Events already drive other services. | The data is mostly personal and must be erased on request. |

Costs to name in an interview:

- eventual consistency,
- more components to run,
- event versioning,
- a steeper learning curve,
- harder ad-hoc queries, because you need read models,
- handling privacy.

A sensible path is to start small. Begin with separate read models in the CQRS style, or just an outbox and an audit table. Adopt full event sourcing only for the aggregates that need it.

## Cheat sheet {#cheatsheet}

| Term | Meaning |
| --- | --- |
| Command | A request to change something. It can be refused. |
| Event | A fact in the past tense that never changes. It is stored forever. |
| Aggregate | The object that owns the rules. It is the consistency boundary. |
| Event store | An append-only stream per aggregate with a unique `(stream, version)` key. |
| Expected version | The optimistic concurrency check made when appending. |
| Snapshot | The state saved at some version. It is only an optimisation. |
| Projection | An event listener that builds a read model. It is idempotent and can be rebuilt. |
| Checkpoint | The last event position a projection has processed. |
| Upcaster | Code that converts old event versions to the current shape when they are read. |
| Compensating event | A new event that corrects history without editing it. |
| Eventual consistency | The read side is a short time behind the write side. |
| Crypto-shredding | Deleting a key so that encrypted personal data can no longer be read. |

## Interview questions {#questions}

### [basic] What is event sourcing? {#event-sourcing-q}

It means storing every change to an entity as an event in an append-only log, instead of storing only the current state. The events never change. The current state is calculated by replaying them.

What you gain:

1. A full history and audit trail.
2. The state at any point in time can be rebuilt.
3. Other systems can be fed from the same events.

### [basic] What is the difference between a command and an event? {#command-vs-event-q}

- A **command** is a request to do something. Its name is in the imperative (`WithdrawMoney`), and it can be rejected. It has exactly one handler.
- An **event** is a fact that has already happened. Its name is in the past tense (`MoneyWithdrawn`), and it can never be rejected or changed. It can have many listeners.

### [basic] What is CQRS? {#cqrs-q}

CQRS stands for Command Query Responsibility Segregation. It means using separate models for changing data and for reading data.

- The command side changes data and enforces the business rules.
- The query side reads data in shapes made for screens.

Each side can be designed, stored and scaled on its own. CQRS is a separate idea from event sourcing, but the two are often combined.

### [basic] Do you always need event sourcing with CQRS, or the other way around? {#independent-q}

**No.**

- CQRS works with an ordinary database. You write to normal tables and keep a separate read model that is fed by the changes.
- Event sourcing can exist without CQRS. But then reading anything other than "one aggregate by its id" means replaying events, so read models are almost always added.

### [intermediate] What is an aggregate? {#aggregate-q}

A group of objects treated as one unit, with a single root object that enforces the business rules. An account is a typical example.

- It is the consistency boundary: one command changes one aggregate in one transaction.
- In event sourcing, each aggregate has its own event stream.

Keep aggregates small. Refer to other aggregates by their id, not by holding the object.

### [intermediate] How does the event store prevent two writers from corrupting one aggregate? {#concurrency-q}

With **optimistic concurrency**.

1. Each event in a stream has a version, and the store has a unique key on (stream id, version).
2. A writer appends with the version it expects to be next.
3. If another writer got there first, the unique key rejects the second append.
4. The second writer reloads the stream, runs the rules again and retries.

No locks are held while the command is being decided.

### [intermediate] What is a snapshot and is it required? {#snapshot-q}

A snapshot is a saved copy of an aggregate's state at some version. Loading then means "the snapshot plus the events after it" instead of the whole history.

It is **not required**. It is an optimisation, not a source of truth, so it can be deleted and rebuilt. Add one only when replaying a stream becomes measurably slow.

### [intermediate] What is a projection and how do you make it reliable? {#projection-q}

A projection is a listener that turns events into a read model. To make it reliable:

1. **Make it idempotent**, because events are delivered at least once. Save the last processed position (the checkpoint) in the same transaction as the update, and skip events you have already applied.
2. **Process one stream's events in order.**
3. **Make it rebuildable**, so the read model can be dropped and rebuilt by replaying all the events.

### [intermediate] How do you rebuild a read model? {#rebuild-q}

1. Create the new read model, or empty the old one.
2. Reset its checkpoint to the start.
3. Replay all events through the projector. The old model usually keeps serving traffic meanwhile.
4. When the new model has caught up with the live position, switch reads to it.

This is how bugs are fixed and new views are added. It is also the main reason events are kept forever.

### [intermediate] What is eventual consistency here and how do you handle it in the UI? {#eventual-q}

After a command, the event is stored at once, but the read model is updated a moment later. So a read made straight after the write may show old data.

Options for the user interface:

- Return the new version in the command result, and let the query wait for that version.
- Show the result straight away, marked as pending (optimistic UI).
- Tell the user that the request is being processed.

Do not use the read model for decisions that need exact data. Use the aggregate for those.

### [intermediate] How do you correct a wrong event? {#correction-q}

You **never edit or delete it**, because other consumers may already have acted on it. Instead you append a compensating event that corrects it, for example `WithdrawalReversed` followed by the right `MoneyWithdrawn`.

The history then shows both what happened and what was fixed, which is what auditors want. Projections handle the new events like any others.

### [intermediate] How do you publish events to other services reliably? {#publish-q}

The database change and the message must never disagree. Use the **transactional outbox**:

1. Write the event and an outbox row in the same transaction.
2. A separate relay publishes the outbox rows to Kafka or RabbitMQ, at least once.
3. Make the consumers idempotent, because they may receive a message twice.

If the event store itself offers subscriptions (EventStoreDB, Axon Server), consumers can read from it directly.

### [intermediate] What is the difference between internal and integration events? {#integration-q}

- **Internal events** are the detailed history of one aggregate. They may change when the model changes.
- **Integration events** are stable messages, designed on purpose for other services.

If you publish internal events directly, the consumers become tied to your internal design. So many teams translate internal events into integration events at the edge of the service.

### [deep] How do you handle a change in an event's structure? {#versioning-q}

Events never change, so old events stay in their old shape. The approach:

1. Give each event a type and a version.
2. Prefer backward-compatible changes, such as adding optional fields.
3. For changes that are not compatible, write an **upcaster**. It converts old versions to the current shape when events are read, so handlers only see the newest version.

Another option is to create new event types and keep handling both the old and the new ones.

### [deep] How do you reconcile an immutable log with the right to be forgotten? {#gdpr-q}

Two techniques:

1. **Keep personal data out of events** where possible. Store a reference, such as the customer id, and keep the data itself in a normal table that can be deleted.
2. **Crypto-shredding**, when the data must be in events. Encrypt it with a key per customer, and delete the key on request. The events stay, but the personal data in them can no longer be read.

Decide this before the first event is stored, because it is hard to add later.

### [deep] Why is Kafka not an ideal event store for event sourcing? {#kafka-q}

Kafka is excellent for distributing events. But an event store must do two things Kafka does not do well:

1. **Load all events of one aggregate quickly.** Kafka topics are split into partitions by key, but they have no index per aggregate.
2. **Reject concurrent appends.** Kafka has no built-in "append only if the expected version matches" check.

So use a database table, EventStoreDB or Axon Server as the store, and use Kafka to publish events to other services.

### [deep] When would you advise against event sourcing? {#against-q}

In four cases:

1. Simple CRUD, where history does not matter.
2. A team with no experience of the pattern and a tight deadline.
3. Strongly consistent reads are needed everywhere.
4. The data is mostly personal and must be erased on request.

Event sourcing adds eventual consistency, event versioning, more infrastructure and harder ad-hoc queries. A cheaper step is an audit table, or CQRS with an ordinary database. Use event sourcing only for the few aggregates where history is the product.

### [coding] Write an event-sourced account aggregate in plain Java. {#coding-aggregate}

```java
sealed interface AccountEvent permits AccountOpened, MoneyDeposited, MoneyWithdrawn {}
record AccountOpened(String accountId) implements AccountEvent {}
record MoneyDeposited(BigDecimal amount) implements AccountEvent {}
record MoneyWithdrawn(BigDecimal amount) implements AccountEvent {}

class Account {
    private String id;
    private BigDecimal balance = BigDecimal.ZERO;
    private int version;                                        // number of events applied
    private final List<AccountEvent> uncommitted = new ArrayList<>();

    static Account replay(List<AccountEvent> history) {
        Account account = new Account();
        history.forEach(account::apply);                        // state = fold of the events
        return account;
    }

    void withdraw(BigDecimal amount) {                          // command: decide first
        if (amount.signum() <= 0) throw new IllegalArgumentException("amount must be positive");
        if (balance.compareTo(amount) < 0) throw new IllegalStateException("insufficient funds");
        AccountEvent event = new MoneyWithdrawn(amount);
        apply(event);
        uncommitted.add(event);
    }

    private void apply(AccountEvent event) {                    // never fails, never decides
        switch (event) {
            case AccountOpened e -> id = e.accountId();
            case MoneyDeposited e -> balance = balance.add(e.amount());
            case MoneyWithdrawn e -> balance = balance.subtract(e.amount());
        }
        version++;
    }

    int version() { return version; }
    List<AccountEvent> uncommitted() { return uncommitted; }
}
```

How it works:

- The command method (`withdraw`) checks the rules first, then produces an event.
- `apply` only changes the state, so replaying history is always safe.
- The current balance is the result of applying every event in order (a "fold" of the history).
- The caller appends `uncommitted()` to the store, together with the expected version.

### [coding] Append events with an expected-version check. {#coding-append}

```java
@Repository
class JdbcEventStore {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    @Transactional
    void append(String streamId, int expectedVersion, List<AccountEvent> events) {
        int version = expectedVersion;
        for (AccountEvent event : events) {
            version++;
            try {
                jdbc.update("INSERT INTO event (stream_id, version, type, payload) VALUES (?, ?, ?, ?::jsonb)",
                    streamId, version, event.getClass().getSimpleName(), toJson(event));
            } catch (DuplicateKeyException e) {                  // someone appended this version first
                throw new ConcurrentModificationException("stream " + streamId + " changed, retry");
            }
        }
    }

    List<StoredEvent> load(String streamId) {
        return jdbc.query("SELECT version, type, payload FROM event WHERE stream_id = ? ORDER BY version",
            (rs, i) -> new StoredEvent(rs.getInt("version"), rs.getString("type"), rs.getString("payload")), streamId);
    }

    private String toJson(Object o) {
        try { return mapper.writeValueAsString(o); } catch (JsonProcessingException e) { throw new IllegalStateException(e); }
    }
}
```

How it works:

- The primary key on `(stream_id, version)` is the concurrency check.
- A duplicate key means another writer won. The caller reloads the stream and retries.
- All events of one command are written in one transaction.
- In real code, the event type and payload mapping would use a registry, not `getSimpleName`.

### [coding] Write an idempotent projection with a checkpoint. {#coding-projection}

```java
@Component
class BalanceProjector {
    private final JdbcTemplate jdbc;

    @Transactional
    public void handle(long position, String accountId, AccountEvent event) {
        Long last = jdbc.queryForObject("SELECT COALESCE(MAX(position), 0) FROM projection_checkpoint WHERE name = 'balance'", Long.class);
        if (position <= last) return;                            // already applied: skip the duplicate

        switch (event) {
            case MoneyDeposited e -> jdbc.update("UPDATE balance_view SET balance = balance + ? WHERE account_id = ?", e.amount(), accountId);
            case MoneyWithdrawn e -> jdbc.update("UPDATE balance_view SET balance = balance - ? WHERE account_id = ?", e.amount(), accountId);
            case AccountOpened e -> jdbc.update("INSERT INTO balance_view (account_id, balance) VALUES (?, 0)", accountId);
        }
        jdbc.update("INSERT INTO projection_checkpoint (name, position) VALUES ('balance', ?)", position);   // same transaction
    }
}
```

How it works:

- The checkpoint and the view update commit together. So a crash can never apply an event without also recording it.
- An event whose position was already processed is skipped, which makes the projection idempotent.
- To rebuild, empty `balance_view` and the checkpoint, then replay from position 1.
