---
title: State management in microservices — stateless services, sessions, idempotency and event sourcing
nav: State management
slug: microservice-state
summary: Where state lives in a microservice system and how to manage it: stateless vs stateful services, sticky sessions, externalised sessions and tokens, data ownership, idempotency keys and safe retries, optimistic locking, event sourcing and CQRS, and stateful workloads in Kubernetes, with Java examples and interview questions.
tags: [Microservices, State, Stateless, Sessions, Idempotency, Event sourcing, CQRS, Kubernetes]
order: 38
topic: Microservices / State and coordination
updated: 2026-11-29
subnav: true
---

"Is your service stateless?" is a favourite microservices question. It leads quickly to harder ones:

- Where do the sessions live?
- What happens when an instance dies?
- How do you stop a retried payment from being charged twice?
- Where does the data go when a pod is moved to another node?

This lesson answers them. It builds on these lessons:

- [microservice patterns](lesson:microservice-patterns) for database per service.
- [JWT](lesson:jwt) and [Spring Security](lesson:spring-security) for tokens instead of sessions.
- [Redis caching](lesson:redis-caching) for shared fast state.
- [the saga pattern](lesson:saga) and [messaging](lesson:messaging) for state that spans services.
- [Kubernetes](lesson:kubernetes) for where the instances run.

Play the five scenes: staying stateless, where each kind of state lives, idempotent retries, event sourcing with CQRS, and stateful workloads on Kubernetes.

```demo
name: microservice-state-walk
```

> **One sentence to remember:** *Keep services stateless, give every piece of state one owner, and make every call safe to retry.*

Stateless means any instance can handle any request. One owner and one home means each piece of data lives in a database, a shared store, a token or an event log, and not in two places.

## What state is, and why it matters {#what}

**State** is anything a service remembers between two requests. Examples are a login session, a shopping cart, an account balance, and the step a money transfer has reached.

A system can handle state in two ways. The choice decides how easily it scales and recovers.

| | Stateless service | Stateful service |
| --- | --- | --- |
| What it remembers between requests | Nothing. Everything it needs comes with the request or from a store. | Data in its own memory or on its own disk. |
| Can any instance serve any request? | Yes. | No. Only the instance that holds the state can. |
| Scaling out and replacing instances | You can add or kill instances freely. | You must plan data placement, replication and recovery. |
| Typical example | A payment API behind a load balancer. | A database, a message broker or a cache node. |

State does not disappear in a stateless design. It moves to a place built for it, so the services in front can stay simple and disposable.

## Stateless and stateful services {#stateless}

You can scale a stateless service by adding instances behind a load balancer. You can restart it at any time and deploy it with rolling updates, because no instance is special.

This is one of the [twelve-factor](lesson:microservice-patterns) ideas. Processes are stateless and share nothing. Anything that must last goes into a backing service, such as a database.

**Local state is the trap.** These all break when the service has two instances:

- An in-memory session.
- A file written to the container disk.
- A counter in a static field.
- A local cache.

Requests land on an instance that does not know the data. The data also vanishes when the instance restarts.

**Sticky sessions** make the load balancer send a customer to the same instance every time, by cookie or by IP address. This hides the problem and does not fix it:

- The sessions are still lost when the instance dies or is replaced in a deployment.
- The load can become uneven.
- Autoscaling gets harder.

Use stickiness only as a short-term step.

There are three ways to make a service stateless:

1. **Externalise the state.** Move it to a shared store, such as Redis for sessions and the database for business data.
2. **Move the state to the client.** Put it in a signed token (a [JWT](lesson:jwt)), and let the service verify the token on each call.
3. **Make the state derivable.** Rebuild it from a database or an event log when you need it.

Try it in the lab: [Why a login must not live in one instance's memory](lab:ms-stateless).

## Where each kind of state lives {#where}

| Kind of state | Example | Natural home | If it is lost |
| --- | --- | --- | --- |
| Request state | The parsed request body and local variables. | Memory, for the length of the request. | Nothing is lost, because the request is retried. |
| Session state | Who is logged in, or a step in a wizard. | A shared store such as Redis, or a token. | The user logs in again. |
| Cached state | Exchange rates and product lookups. | A cache (Redis or local) with a time to live. | The cache fills again. |
| Business data | Accounts, balances and payments. | The service's own database. | It is a serious incident, so you need backups. |
| Workflow state | Transfer 91 is at step 2 of 3. | A database table or a workflow engine. | The process cannot continue safely. |
| Event history | Payment completed, card blocked. | An event log (Kafka) or an event store. | Other services miss the changes. |

Two rules keep this tidy:

- **Every piece of state has exactly one owner.** That is the service responsible for it. Other services read it through that service's API or through events, and never straight from its database.
- **A cache or session store must never be the only copy** of something that matters.

Try it in the lab: [Where each kind of state should live](lab:ms-state-homes).

## Sessions and tokens {#sessions}

There are two common ways to keep a service stateless while users stay logged in:

| | Server-side session in a shared store | Token held by the client (JWT) |
| --- | --- | --- |
| What the client sends | A session id in a cookie. | A signed token in the `Authorization` header. |
| Where the data is | In Redis or a database, looked up on each request. | Inside the token, as claims. |
| Revoking at once | Easy. You delete the session. | Hard. You wait for expiry or keep a deny list. |
| Cost per request | A network call to the store. | A signature check and no call. |
| Size and exposure | A tiny cookie, and the data stays on the server. | A larger header, and the client can read the claims. |

Banks often keep web sessions short and on the server, because they are easy to revoke and nothing sensitive sits in the browser. They use short-lived tokens between services.

In Spring, **Spring Session** moves the HTTP session into Redis with one dependency and a few properties. The rest of the code keeps using `HttpSession`:

```properties
# build.gradle / pom.xml: spring-session-data-redis
spring.session.timeout=30m
spring.data.redis.host=redis.internal
```

## Data ownership and consistency {#data}

Each microservice owns its data ([database per service](lesson:microservice-patterns)), so there is no single transaction across services. That makes consistency a state problem. Use these tools:

- **Inside one service**, use the database transaction ([ACID](lesson:acid-base), [Spring transactions](lesson:spring-transactions)).
- **Across services**, use a [saga](lesson:saga) with compensating actions. Publish events through the **outbox** pattern, so the database change and the message cannot disagree.
- **For concurrent updates to the same record**, use a guard. **Optimistic locking** adds a `version` column. An update succeeds only if the version is unchanged. Otherwise the second writer gets a conflict and retries. In JPA this is one `@Version` field.

```java
@Entity
class Account {
    @Id Long id;
    BigDecimal balance;
    @Version long version;   // the update fails with OptimisticLockException if someone else changed the row
}
```

- **Copies of data** held by other services, such as a read model or a cache, are eventually consistent. Decide how stale each copy may be. Never base a payment approval on a copy.

## Idempotency: making retries safe {#idempotency}

Networks lose responses, clients time out, and brokers deliver messages at least once. So **every call may arrive more than once**.

An operation is **idempotent** if doing it twice has the same effect as doing it once. `GET`, `PUT` and `DELETE` are idempotent by definition. `POST /payments` is not, so you make it idempotent.

The standard technique is an **idempotency key**:

1. The client creates a unique key for the intent, such as a UUID. It sends the key on every attempt, including retries, in an `Idempotency-Key` header.
2. The service stores the key with the result in a table with a **unique constraint**. This happens in the same transaction as the business change.
3. A repeat with the same key returns the stored result and does not run the change again.
4. A repeat with the same key but a different body is rejected, because it is a client bug.

The same idea protects **message consumers**. Store the id of each processed message in the same transaction as its effect, and skip the duplicates.

Try it in the lab: [A retried payment and the idempotency key](lab:ms-idempotency).

## Event sourcing and CQRS {#events}

**Event sourcing** stores the **sequence of changes** and not the current value. An account is `Opened`, `Deposited 100`, `Withdrawn 20`. You compute the balance (80) by replaying the events.

The events are append-only and are never edited. This gives you three benefits:

- A full audit trail.
- The ability to rebuild the state at any past moment.
- A natural stream to publish.

**Snapshots** keep the replay fast.

**CQRS** (Command Query Responsibility Segregation) separates the **write model** from one or more **read models**. The write model takes commands, enforces the rules and produces events. A read model is a table shaped for a screen, and it is built by projecting the events. Reads and writes can then use different stores and scale separately.

The two ideas are often used together, but each one works alone. The costs are real:

- Read models are **eventually consistent**.
- Events need **versioning** as their shape changes.
- You correct mistakes with new compensating events, and not by editing old ones.
- There is more to run.

Choose them where history and audit are central, such as ledgers, trading and claims. Do not use them for every CRUD service.

Try it in the lab: [From command to event on a bank account](lab:ms-es-commands).

## Stateful workloads in Kubernetes {#kubernetes}

In [Kubernetes](lesson:kubernetes), pods are disposable. They are killed and rescheduled freely, and their own filesystem goes with them. So:

- **Stateless services** run as a `Deployment` of identical pods. Keep the configuration in `ConfigMap`s and `Secret`s, and not in files baked into the pod.
- **Data that must survive a pod** uses a **PersistentVolumeClaim**. It binds to a **PersistentVolume** that outlives the pod.
- **Databases and brokers** that need a stable identity use a **StatefulSet**. The pods get stable names (`db-0`, `db-1`) and each keeps its own volume. They start and stop in order.
- **Running stateful systems yourself** means you own backups, failover and upgrades. Many teams use a **managed** database or Redis and keep only stateless services in the cluster. An **operator** can automate the work when you do run them.

Try it in the lab: [Disposable pods and the data that must survive them](lab:ms-stateful-workloads).

## Cheat sheet {#cheatsheet}

| Problem | Reach for |
| --- | --- |
| A session is lost when an instance dies. | A shared session store (Spring Session with Redis) or tokens. |
| You need to scale out freely. | Stateless services with external state. |
| A request is retried and charged twice. | An idempotency key with a unique constraint. |
| A duplicate message is delivered. | An idempotent consumer with a processed-id table. |
| Two writers update one row. | Optimistic locking (`@Version`). |
| A database change and a message must agree. | The transactional outbox. |
| A process spans several services. | A saga, with its state kept in a table. |
| You need full history and audit. | Event sourcing, with snapshots. |
| You need fast read screens from complex data. | A CQRS read model. |
| You need a database inside Kubernetes. | A StatefulSet with a PersistentVolumeClaim, or a managed service. |

## Interview questions {#questions}

### [basic] What does it mean for a service to be stateless? {#stateless-q}

It means the service keeps nothing between requests in its own memory or on its own disk.

- Everything it needs comes with the request, such as a token or parameters, or it reads it from a shared store like a database or Redis.
- Any instance can then serve any request, so you can add, remove and restart instances freely.
- Stateless does not mean the system has no state. The state lives in a store built for it.

### [basic] Why are stateless services easier to scale? {#scale-q}

Because the instances are interchangeable.

1. A load balancer can send each request anywhere.
2. Autoscaling can add instances without moving data.
3. A crashed instance loses nothing.
4. A rolling deployment can replace the instances one at a time.

A stateful service needs data placement, replication and recovery for every instance.

### [basic] What are sticky sessions and what is wrong with them? {#sticky-q}

The load balancer routes a customer to the same instance every time, so that instance can keep the session in memory.

The problems are:

- The session is lost when that instance restarts, crashes or is replaced in a deployment.
- The load can become uneven.
- Scaling in is awkward.

Prefer a shared session store or tokens. Use stickiness only as a stopgap.

### [basic] How do you keep sessions when you run several instances? {#session-q}

Move them out of the instance. There are two ways:

- Store the session in Redis or in a database that all instances share. Spring Session does this and keeps the `HttpSession` API unchanged.
- Avoid a server session. Give the client a signed token (a JWT) that each service verifies.

Set a time to live, so abandoned sessions disappear.

### [basic] Where should each kind of state live in a microservice system? {#where-q}

- Request state lives in memory, for the length of the request.
- Session state lives in a shared store or in a token.
- Cached data lives in a cache with a time to live.
- Business data lives in the owning service's own database.
- Workflow state lives in a table or a workflow engine.
- Changes that other services need to know about live in an event log such as Kafka.

Each piece has one owner. No cache or session store is the only copy of important data.

### [intermediate] Session in Redis or a JWT: how do you choose? {#session-vs-jwt-q}

A server-side session is easy to revoke and keeps data off the client. It costs a store lookup on every request, and you must run a shared store.

A JWT needs no lookup and works across services. But it is hard to revoke before it expires, and the client can read its claims.

A common compromise is a short-lived access token plus a refresh token that is kept on the server. Then you can revoke access when the token is refreshed.

### [intermediate] Can a service that uses a database be stateless? {#db-stateless-q}

Yes. Stateless means the service instance holds no state of its own between requests. It reads and writes through a database or another store, and the state belongs to that store. What you avoid is state that exists only in one instance's memory or disk.

### [intermediate] What is idempotency and why does it matter in microservices? {#idempotent-q}

An operation is idempotent when repeating it has the same effect as doing it once.

It matters because networks fail, clients retry after timeouts, and brokers deliver messages at least once. So a service will see duplicates. Without idempotency, a retried payment charges twice.

`GET`, `PUT` and `DELETE` are idempotent by design. `POST` needs an idempotency key or a natural unique business key.

### [intermediate] How do you implement an idempotency key? {#idempotency-key-q}

1. The client sends a unique key with each attempt.
2. The service inserts the key, with a hash of the request, into a table with a unique constraint. This happens in the same transaction as the business change, and the service stores the response.
3. A repeat with the same key returns the stored response.
4. A repeat with a different body is rejected.
5. A concurrent duplicate loses the insert race, and it waits or gets a conflict.

Keys expire after a retention period, such as 24 hours.

### [intermediate] How do you make a message consumer idempotent? {#consumer-q}

Brokers such as Kafka and RabbitMQ deliver at least once, so the same message can arrive twice.

- Record the id of each processed message in the same database transaction as its effect, with a unique constraint. Skip the message when the id is already there.
- Or make the effect idempotent by nature. For example, use `SET status = 'PAID'` and not `balance = balance - 50`.

### [intermediate] What is optimistic locking and when do you use it? {#optimistic-q}

It is a `version` column that is checked on every update: `UPDATE ... WHERE id = ? AND version = ?`.

If someone else changed the row first, no row matches and the update fails. The caller then reloads the row and retries, and does not overwrite the other change.

Use it when conflicts are rare, because it avoids holding database locks. When many writers hit the same row, pessimistic locking or a redesign is better. In JPA, add `@Version` to the entity.

### [intermediate] How do you keep data consistent when each service owns its own database? {#consistency-q}

1. Use a local ACID transaction inside each service.
2. Use a saga across services. It is a sequence of local steps with compensating actions for failures.
3. Publish events through a transactional outbox, so the database change and the message are atomic.
4. Accept that copies in other services are eventually consistent. Design the user experience and the checks around that. For example, read the source of truth before you approve a payment.

### [intermediate] What is event sourcing? {#event-sourcing-q}

Instead of storing the current state, you store every change as an immutable event in an append-only log. You compute the current state by replaying the events, with snapshots for speed.

You get a complete audit trail. You can rebuild past states, and you can feed other services from the same events.

The costs are harder queries (so you pair it with read models), event versioning, and eventual consistency between the log and its views.

### [intermediate] What is CQRS and how does it relate to event sourcing? {#cqrs-q}

CQRS separates the model that handles commands (writes and rules) from the models that answer queries (reads). Read models are built by projecting events or changes into tables shaped for each screen.

It is often used with event sourcing, because the event stream feeds the read models. But each one can be used without the other. The trade-off is eventual consistency and more moving parts.

### [intermediate] How do you run a database or other stateful system on Kubernetes? {#stateful-k8s-q}

Use a StatefulSet. It gives the pods stable names and one PersistentVolumeClaim each. A rescheduled pod then returns with the same identity and data.

Add backups, a readiness probe, anti-affinity across nodes and, ideally, an operator that handles failover and upgrades. Many teams prefer a managed database outside the cluster, because running stateful systems well is a lot of work.

### [deep] A pod holding data is rescheduled to another node. What happens to the data? {#reschedule-q}

It depends on where the data is.

- With only the container filesystem, the data is lost.
- With a PersistentVolume, the data survives. But the volume must be attachable from the new node. Network storage, such as a cloud disk, can move. A local volume ties the pod to its node.
- A StatefulSet keeps the same pod name and claim, so the replacement reattaches to the same volume.
- Replication to other pods covers the loss of a whole node.

### [deep] How do you handle a payment retried after a timeout when you do not know if it succeeded? {#timeout-q}

The client retries with the same idempotency key.

- If the first attempt completed, the service returns the stored result.
- If it did not, the service processes the payment now.

The service must not guess. It stores the outcome of each key. For calls to downstream systems, it uses their own idempotency keys, or it asks for the status before it acts again. Unknown outcomes can also be settled afterwards by reconciliation with the other side.

### [deep] How does event sourcing handle a change in the event structure? {#event-version-q}

Events are immutable and stay in the log forever, so you never rewrite old ones.

1. Give each event a type and a version.
2. Add **upcasters**, which convert old versions to the current shape when the events are read. Or write new event types next to the old ones.
3. Make changes backward compatible. Add optional fields, and do not remove fields.
4. Correct mistakes with new compensating events, and not with edits.

### [deep] When would you not make a service stateless? {#not-stateless-q}

When the state is large, sensitive to latency, or expensive to move. Examples are databases, brokers, in-memory data grids and stream processors with local state.

These are stateful on purpose. They need replication, a stable identity and careful recovery. The rest of the architecture stays stateless around them.

For a local cache inside a stateless service, accept that each instance has its own copy, and keep the time to live short.

### [coding] Make a payment endpoint idempotent with an idempotency key. {#coding-idempotency}

```java
@Entity
@Table(name = "idempotency_key")
class IdempotencyRecord {
    @Id String key;                 // unique: the primary key is the constraint
    String requestHash;
    @Lob String responseJson;
    Instant createdAt = Instant.now();
}

@Service
class PaymentService {
    private final IdempotencyRepository keys;
    private final LedgerRepository ledger;
    private final ObjectMapper mapper;

    @Transactional
    public PaymentResult pay(String key, PaymentRequest request) throws JsonProcessingException {
        String hash = Integer.toHexString(request.hashCode());
        Optional<IdempotencyRecord> seen = keys.findById(key);
        if (seen.isPresent()) {
            if (!seen.get().requestHash.equals(hash)) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "key reused with a different request");
            }
            return mapper.readValue(seen.get().responseJson, PaymentResult.class);   // repeat: same answer, no new debit
        }
        PaymentResult result = ledger.debit(request.accountId(), request.amount());  // same transaction as the key
        IdempotencyRecord record = new IdempotencyRecord();
        record.key = key;
        record.requestHash = hash;
        record.responseJson = mapper.writeValueAsString(result);
        keys.saveAndFlush(record);       // a concurrent duplicate fails here with DataIntegrityViolationException
        return result;
    }
}
```

Explain these points:

- The key row and the debit commit together.
- The primary key is the unique constraint.
- A repeat returns the saved response.
- A different body with the same key is a client error.
- A concurrent duplicate is rejected by the constraint. Map it to `409 Conflict` or to a retry.
- Add a cleanup job for old keys.

### [coding] Move the HTTP session into Redis with Spring Session. {#coding-session}

```java
// dependency: spring-boot-starter-web, spring-session-data-redis, spring-boot-starter-data-redis
// application.properties
//   spring.session.timeout=30m
//   spring.data.redis.host=redis.internal

@RestController
class CartController {
    @PostMapping("/cart/items")
    void add(@RequestBody Item item, HttpSession session) {
        @SuppressWarnings("unchecked")
        List<Item> cart = (List<Item>) session.getAttribute("cart");
        if (cart == null) cart = new ArrayList<>();
        cart.add(item);
        session.setAttribute("cart", cart);     // stored in Redis, visible to every instance
    }
}
```

Explain these points:

- The controller code does not change.
- Spring Session replaces the container's session store with Redis.
- Any instance can serve the next request.
- The stored objects must be serialisable.
- The session expires after the timeout.
- If the session holds sensitive data, protect Redis with TLS and authentication.

### [coding] Rebuild an account balance from events. {#coding-events}

```java
sealed interface AccountEvent permits Opened, Deposited, Withdrawn {}
record Opened(String accountId) implements AccountEvent {}
record Deposited(BigDecimal amount) implements AccountEvent {}
record Withdrawn(BigDecimal amount) implements AccountEvent {}

class Account {
    private BigDecimal balance = BigDecimal.ZERO;
    private final List<AccountEvent> newEvents = new ArrayList<>();

    static Account replay(List<AccountEvent> history) {
        Account account = new Account();
        history.forEach(account::apply);            // state is the fold of the events
        return account;
    }

    void withdraw(BigDecimal amount) {
        if (balance.compareTo(amount) < 0) throw new IllegalStateException("insufficient funds");
        AccountEvent event = new Withdrawn(amount);
        apply(event);
        newEvents.add(event);                       // appended to the event store by the caller
    }

    private void apply(AccountEvent event) {
        switch (event) {
            case Opened e -> balance = BigDecimal.ZERO;
            case Deposited e -> balance = balance.add(e.amount());
            case Withdrawn e -> balance = balance.subtract(e.amount());
        }
    }
}
```

Explain these points:

- The command checks the rule and produces an event.
- `apply` only changes the state and never fails, so a replay is safe.
- The current balance is the fold of the history.
- The caller appends `newEvents` to the store with an expected version, so two writers cannot both succeed.
