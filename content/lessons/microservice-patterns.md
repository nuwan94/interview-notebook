---
title: Microservice patterns — decomposition, communication, resilience and data
nav: Microservice patterns
slug: microservice-patterns
summary: The core microservice patterns interviewers ask about: when to use microservices, decomposition, database per service, API gateway and discovery, sync vs async communication, circuit breaker and other resilience patterns, outbox, CQRS, event sourcing, observability and Spring Cloud, with examples and Java code.
tags: [Microservices, Architecture, Resilience, Spring Cloud, Patterns]
order: 33
topic: Microservices / Fundamentals
updated: 2026-11-24
subnav: true
---

"Tell me about microservice patterns" is a standard question for a Java and Spring Boot role. The interviewer does not want a list of names. They want to hear *which problem each pattern solves and what it costs*.

This lesson puts the patterns in five groups: structure, communication, resilience, data and operations.

- Distributed transactions have their own lesson: [the Saga pattern](lesson:saga).
- The security side (authentication at the gateway, tokens between services) is in [Spring Security](lesson:spring-security) and [OAuth 2.0](lesson:oauth2).

The examples use a small banking system with an account service, a ledger service, a transfer service and a notification service.

The animation has three scenes: the circuit breaker, the API gateway with service discovery, and the transactional outbox.

```demo
name: microservice-walk
```

> **One sentence to remember:** *Microservices buy independent teams and scaling with network failures and split data, and each pattern pays one of those costs.*

## When and why {#why}

### Monolith vs microservices {#monolith}

A **monolith** is one deployable unit with one database.

A **microservice** architecture splits the system into small services. Each service:

- owns one business capability and its data,
- is deployed and scaled on its own,
- talks to the others over the network.

| | Monolith | Microservices |
| --- | --- | --- |
| Deployment | One unit, which is simple. | Many units, which need automation. |
| Scaling | Everything scales together. | Each service scales on its own. |
| Team independence | One shared codebase, so teams must coordinate. | Each team owns its services. |
| Data | One database with ACID transactions. | One database per service, with eventual consistency. |
| Failure | Calls stay inside one process. | Calls go over the network, where they fail, time out and lag. |
| Technology | One stack. | Free choice, but more to maintain. |
| Complexity | It sits in the code. | It sits in the system: tracing, deployment and testing. |

**Do not start with microservices by default.** They pay off when you have large teams, clear domain boundaries and parts that need to scale differently.

For a small team, a well-structured **modular monolith** is usually faster and safer. You can split it later.

A **distributed monolith** is the worst case. Its services must be deployed and changed together, so it has the costs of both styles.

### Characteristics {#traits}

A good microservice has these traits:

- It has a single responsibility around a **business capability**.
- It owns its data.
- It talks to others through APIs or events.
- It can be deployed on its own.
- It is **built to fail**, which means it assumes the network is unreliable.
- Its build, test and deployment are automated.
- It is observable.

The **twelve-factor** app ideas also apply. Keep configuration in the environment, keep processes stateless and treat logs as streams.

## Structure {#structure}

### Decomposition {#decomposition}

**Decomposition** means deciding how to split a system into services.

- **By business capability or subdomain.** Split along what the business does, such as accounts, payments and notifications. Do not split along technical layers.
- **Bounded context** (from domain-driven design). Each service has its own model. The word "customer" can mean different things in different services, and that is fine. The boundaries should match which team owns what.
- **Strangler fig.** Move away from a monolith step by step. Put a facade in front of it. Move one capability at a time into a new service and send its traffic there. In the end, the old code has nothing left to do. This avoids a big-bang rewrite.
- **Anti-corruption layer.** A translation layer that keeps a legacy system's model from leaking into a new service's model.

### Database per service {#db-per-service}

Each service owns its data, and no other service reads its tables. Other services use its API or its events.

This has two benefits:

- Each service can change on its own.
- Each service can choose the kind of database that suits it.

The cost: **there are no joins and no ACID transactions across services.**

- A query that needs data from several services uses **API composition** (a gateway or aggregator calls several services and merges the answers) or a **CQRS** read model.
- A change that spans several services uses the [Saga pattern](lesson:saga).

```mermaid
flowchart LR
  C["Mobile and web clients"] --> G["API gateway<br/>auth, routing, rate limits"]
  G --> A["Account service"]
  G --> T["Transfer service"]
  A --> AD[("Account DB")]
  T --> TD[("Transfer DB")]
  T -- "events" --> B["Message broker"]
  B --> N["Notification service"]
  B --> L["Ledger service"]
  L --> LD[("Ledger DB")]
  R["Service registry<br/>and config server"] -.-> G
  R -.-> A
  R -.-> T
```

## Communication {#communication}

### Synchronous vs asynchronous {#sync-async}

In a **synchronous** call, the caller waits for the answer. In an **asynchronous** call, the sender sends a message and carries on.

| | Synchronous (REST, gRPC) | Asynchronous (messaging, events) |
| --- | --- | --- |
| Coupling | The caller waits and knows who it calls. | The services do not need to run at the same time. Each knows only the message. |
| Failure | If the called service is down, the caller fails or gives a reduced answer. | The broker holds the messages, and the consumer catches up later. |
| Latency | The answer comes back directly. | The effect happens later. |
| Use | Queries, and commands that need an answer now. | Notifications, spreading changes, and long workflows. |
| Tools | Spring `RestClient`/`WebClient`, OpenFeign, gRPC. | Kafka, RabbitMQ, Spring Cloud Stream. |

**Prefer asynchronous events between services where you can.** A chain of synchronous calls multiplies the delay and the chance of failure. Five services that are each 99.9% available are only about 99.5% available together.

Know the difference between a command and an event:

- A **command**, such as "debit account", has one receiver and may fail.
- An **event**, such as "account debited", is a fact. Any number of services can subscribe to it.

Messaging brings new concerns:

- **At-least-once delivery.** A message can arrive more than once, so consumers must be idempotent.
- **Ordering.** Order is kept only per key or per partition.
- **Poison messages.** A message that always fails goes to a **dead-letter queue**.
- **Schema evolution.** Message formats change over time.

### API gateway and BFF {#gateway}

An **API gateway** is the single entry point for clients. It routes requests. It also handles **cross-cutting concerns** (work every service would otherwise repeat) in one place:

- authentication,
- rate limiting,
- TLS termination,
- request logging and correlation ids,
- response caching,
- and sometimes combining answers from several services.

Examples are Spring Cloud Gateway, Kong and the gateways of cloud providers. Keep business logic out of the gateway.

A **Backend for Frontend (BFF)** is a gateway built for one type of client, such as mobile or web. Each client gets an API shaped for its own needs.

### Service discovery and load balancing {#discovery}

Instances start and stop all the time, so you cannot hard-code their addresses. **Service discovery** keeps a list (a **registry**) of the healthy instances. There are two kinds:

- **Client-side discovery.** The caller asks the registry, for example Eureka or Consul, and spreads the load itself.
- **Server-side discovery.** A load balancer or the DNS of a Kubernetes `Service` does it.

In Kubernetes, DNS and `Service` objects usually replace a separate registry.

**Health checks** tell the platform which instances may receive traffic. Examples are liveness and readiness probes, and Spring Boot Actuator.

### Configuration {#config}

Keep configuration outside the built artifact, with one set per environment. Options are:

- environment variables,
- Kubernetes ConfigMaps and Secrets,
- Spring Cloud Config,
- a secret manager such as Vault.

The same image runs in every environment. Secrets are never stored in the repository.

Try it in the lab: [One front door: gateway and backend for frontend](lab:ms-api-gateway-bff).

## Resilience {#resilience}

### Failure is normal {#failure}

Every remote call can be slow, fail, or fail halfway. **Resilience patterns** stop one sick service from bringing down the services that call it. That chain reaction is called a **cascading failure**. The patterns are usually used together:

| Pattern | What it does |
| --- | --- |
| **Timeout** | Never wait forever. Always set a connect timeout and a read timeout. |
| **Retry** (with exponential backoff and jitter) | Repeat calls that failed for a short-lived reason. Only retry **idempotent** operations. Retries without a limit cause a **retry storm**. |
| **Circuit breaker** | Stop calling a failing service, fail fast and test now and then whether it has recovered. |
| **Bulkhead** | Give each dependency its own thread pool or connection pool, so one slow dependency cannot use up everything. |
| **Rate limiter** | Limit how often a service is called, to protect it. |
| **Fallback** | Give a reduced answer, such as a cached value or a default, when the call fails. |
| **Load shedding / back-pressure** | Reject extra work early instead of collapsing under it. |

**Exponential backoff** means waiting longer after each failed try, for example 200 ms, then 400 ms, then 800 ms. **Jitter** adds a small random amount to each wait, so many clients do not retry at the same moment.

### Circuit breaker {#circuit-breaker}

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: failure rate above threshold
  Open --> HalfOpen: wait time elapsed
  HalfOpen --> Closed: trial calls succeed
  HalfOpen --> Open: trial calls fail
```

A circuit breaker has three states:

1. **Closed.** Calls pass through, and the breaker counts the failures.
2. **Open.** When the failure rate goes above a threshold, the breaker opens. Calls now fail at once, usually with a fallback answer.
3. **Half-open.** After a wait, the breaker lets a few trial calls through. If they succeed, it closes again. If they fail, it opens again.

With Resilience4j and Spring Boot:

```java
@Service
class BalanceClient {

    @CircuitBreaker(name = "ledger", fallbackMethod = "cachedBalance")
    @Retry(name = "ledger")                                  // applied inside the breaker
    @TimeLimiter(name = "ledger")
    public Balance fetch(String accountId) {
        return ledgerClient.balanceOf(accountId);
    }

    Balance cachedBalance(String accountId, Throwable cause) {   // same signature plus the exception
        return cache.lastKnown(accountId);
    }
}
```

```yaml
resilience4j:
  circuitbreaker:
    instances:
      ledger:
        sliding-window-size: 10
        failure-rate-threshold: 50
        wait-duration-in-open-state: 30s
        permitted-number-of-calls-in-half-open-state: 3
  retry:
    instances:
      ledger:
        max-attempts: 3
        wait-duration: 200ms
        enable-exponential-backoff: true
```

### Idempotency {#idempotency}

Retries and at-least-once messaging can deliver the same request twice. So operations must be **idempotent**: doing them twice has the same effect as doing them once.

- Reads, `PUT` and `DELETE` are naturally idempotent.
- For a `POST`, such as "create a transfer", the client sends an **idempotency key**. The server stores the key together with the result. If the same key comes again, the server returns the stored result instead of doing the work again.
- On the consumer side, keep a table of the message ids you have already processed.

Try it in the lab: [A circuit breaker in front of the card service](lab:ms-circuit-breaker).

## Data patterns {#data}

### Transactional outbox {#outbox}

A service often has to update its database **and** publish an event. Doing these as two separate steps is not atomic:

- If the service crashes between them, the event is lost.
- If it publishes first and the database change then fails, the event describes something that never happened.

A distributed transaction over the database and the broker (2PC) is avoided in microservices.

The **outbox** pattern solves this:

1. In the **same local transaction** as the business change, the service writes the event into an `outbox` table.
2. A **relay** reads the unsent rows, publishes them to the broker and marks them as sent. The relay is either a polling job or **change data capture** (CDC), such as Debezium, which reads the database's change log.

Delivery is at-least-once, so pair the outbox with an **idempotent consumer**.

```java
@Transactional
public void createTransfer(TransferRequest req) {
    Transfer t = transferRepository.save(Transfer.from(req));
    outboxRepository.save(new OutboxEvent(
        UUID.randomUUID(), "Transfer", t.getId(), "TransferCreated", json.write(t)));   // same transaction
}

// relay: a scheduled job or CDC connector
@Scheduled(fixedDelay = 500)
@Transactional
public void publishPending() {
    for (OutboxEvent e : outboxRepository.findTop100BySentFalseOrderByCreatedAt()) {
        kafka.send("transfers", e.getAggregateId(), e.getPayload()).join();
        e.markSent();
    }
}
```

### CQRS and event sourcing {#cqrs}

**CQRS** (command query responsibility segregation) separates the model that changes data (the write model) from one or more models built for reading (read models). The read models are usually updated from events.

- It answers queries that span several services.
- Reads can scale and take their own shape.
- The cost is **eventual consistency** between the two sides.

**Event sourcing** stores the *list of events* as the source of truth, instead of the current state. You rebuild the current state by replaying the events.

- It gives a full audit trail, and you can see the state at any past moment.
- It adds complexity: events need versions, and you need snapshots and rebuilds.

The two are often used together. Most services need neither.

### Distributed transactions {#saga-link}

There is no transaction that spans services. So a business process that touches several services, such as moving money or booking a trip, is coordinated with a **saga**.

A saga is a sequence of local transactions. Each step has a **compensating action** that undoes it if a later step fails.

The [Saga lesson](lesson:saga) covers choreography and orchestration, compensation and failure handling. Two-phase commit is generally avoided in microservices, because it blocks and ties services to a coordinator.

Try it in the lab: [Saving a transfer and publishing its event reliably](lab:ms-outbox).

## Operating microservices {#operations}

### Observability {#observability}

You cannot debug what you cannot see, and a request now crosses many processes. **Observability** rests on three pillars:

1. **Logs.** Make them structured, collect them centrally and put a **correlation id** (one id per request) in every line.
2. **Metrics.** Measure rates, errors, durations and saturation (how full a resource is). Use Micrometer with Prometheus and Grafana.
3. **Distributed tracing.** A trace id follows a request across services. Tools are OpenTelemetry, Zipkin and Jaeger. Spring Boot 3 uses Micrometer Tracing.

Add health endpoints. Alert on the symptoms users feel.

### Deployment and the platform {#deployment}

Package each service as a container image. Run it on an orchestrator such as Kubernetes, with rolling updates.

Safer ways to release:

- **Blue-green.** Run two environments and switch the traffic from one to the other.
- **Canary.** Send a small percentage of traffic to the new version first.
- **Feature flags.** Turn new code on and off without a deployment.

A **service mesh** (Istio, Linkerd) moves cross-cutting work into **sidecar proxies** that run next to each service. Examples are mutual TLS, retries and telemetry. Then each service does not have to build them itself.

**Consumer-driven contract tests**, such as Pact or Spring Cloud Contract, catch API changes that would break callers. They do this without a full end-to-end environment.

### Spring Cloud in one table {#spring-cloud}

| Need | Spring option |
| --- | --- |
| Gateway | Spring Cloud Gateway |
| Discovery | Eureka, Consul, or Kubernetes DNS |
| Client calls | `RestClient`, `WebClient`, OpenFeign / HTTP interface clients, with load balancing |
| Resilience | Resilience4j (circuit breaker, retry, bulkhead, rate limiter) |
| Configuration | Spring Cloud Config, Kubernetes ConfigMaps, Vault |
| Messaging | Spring Cloud Stream, Spring for Apache Kafka, Spring AMQP |
| Tracing and metrics | Micrometer, Micrometer Tracing, Actuator |
| Security | Spring Security resource server, OAuth 2.0 client credentials |

## Cheat sheet {#cheatsheet}

| Problem | Pattern |
| --- | --- |
| Splitting a system | Business capability, bounded context, strangler fig. |
| Data ownership | Database per service. |
| Clients and many services | API gateway, BFF. |
| Finding services | Service discovery, health checks. |
| Slow or failing dependency | Timeout, retry with backoff, circuit breaker, bulkhead, fallback. |
| Duplicate delivery | Idempotency key, idempotent consumer. |
| Update the database and publish an event | Transactional outbox. |
| Query across services | API composition, CQRS. |
| Business transaction across services | Saga with compensation. |
| Debugging | Correlation id, tracing, central logs, metrics. |
| Configuration and secrets | Configuration outside the artifact, a secret manager. |

## Interview questions {#questions}

### [basic] What are microservices and what are their main trade-offs? {#what-are-ms}

Microservices are small services that are deployed on their own. Each one owns a business capability and its data, and they talk over the network.

Benefits:

- Each service can be deployed and scaled on its own.
- Teams work independently.
- Each service can choose its technology.
- A failure stays inside one service.

Costs:

- The complexity of a distributed system: network failures and delays.
- Keeping data consistent without transactions across services.
- Harder testing and debugging.
- More operations work: deployment and monitoring.

They fit large teams and clear domains. Small teams often do better with a modular monolith.

### [basic] What is an API gateway and what does it do? {#gateway-q}

It is the single entry point between clients and services. It:

- routes requests,
- checks tokens (authentication and authorization),
- applies rate limits,
- handles TLS,
- adds correlation ids,
- can cache responses and combine answers,
- hides the internal layout of the services from clients.

Keep it thin, because business logic belongs in the services. It can also become a single point of failure, so run more than one copy.

### [basic] What is service discovery? {#discovery-q}

A way for services to find each other without fixed addresses, because instances are created and destroyed all the time.

- Instances register with a registry such as Eureka or Consul.
- In **client-side discovery**, the caller looks them up itself.
- In **server-side discovery**, the caller calls a load balancer that does the lookup, such as a Kubernetes Service.
- Health checks remove instances that are not healthy.

### [basic] What is the database-per-service pattern and what are its consequences? {#db-per-service-q}

Each service has its own private database, and only that service uses it. So services stay loosely coupled and can change their schema or database technology on their own.

The consequences:

- There are no joins or ACID transactions across services.
- Queries across services use API composition or CQRS read models.
- Transactions across services use sagas, with eventual consistency.
- Some data is copied between services on purpose.

### [basic] Synchronous or asynchronous communication: how do you choose? {#sync-vs-async-q}

Use synchronous calls when the caller needs an answer now. Use asynchronous messages for everything else.

- **Synchronous** (REST, gRPC) fits queries. Both services must be up at the same time.
- **Asynchronous** messaging fits events and long workflows. One service can be down while the other works, the broker absorbs bursts of load, and many consumers can react.
- A long chain of synchronous calls multiplies the delay and the risk of failure.
- Asynchronous messaging brings its own concerns: eventual consistency, ordering, duplicate delivery and monitoring.

### [basic] What is a circuit breaker? {#circuit-breaker-q}

A wrapper around a remote call that stops calling a service while it is failing.

1. While it is **closed**, calls pass through and failures are counted.
2. When the failure rate goes above a threshold, it **opens**. Calls fail fast, usually with a fallback, instead of waiting on the failing service.
3. After a wait, it becomes **half-open** and lets a few trial calls through. If they succeed, it closes.

It prevents cascading failure, frees threads and gives the failing service time to recover. In Spring, use Resilience4j.

Example: the ledger service times out on 6 of the last 10 calls. The breaker opens, and the account service shows a cached balance for 30 seconds.

### [intermediate] How do retries go wrong, and how do you make them safe? {#retries-q}

Retries go wrong in two ways:

- If every client retries a failing service at once and at the same pace, the result is a **retry storm** that keeps the service down.
- Retrying an operation that is not idempotent can repeat its effect, for example making two transfers.

To make retries safe:

1. Limit the number of attempts.
2. Use **exponential backoff with jitter**.
3. Put a timeout on each attempt.
4. Retry only short-lived errors, not 4xx errors.
5. Use idempotency keys for writes.
6. Put a circuit breaker around the retries.

### [intermediate] What is the bulkhead pattern? {#bulkhead-q}

It gives each dependency its own share of resources, such as a separate thread pool, semaphore or connection pool for each downstream service. A slow dependency can then use up only its own share.

The name comes from ships: watertight walls keep a leak in one compartment.

Without bulkheads, one slow service can use up the shared thread pool and break features that have nothing to do with it.

### [intermediate] What is the transactional outbox pattern and what problem does it solve? {#outbox-q}

It saves a change and its event together, so the event is never lost or invented.

The problem: the database and the broker are two systems, so updating one and publishing to the other cannot be atomic. A crash in between loses the event, or publishes an event for a change that was rolled back.

How the outbox works:

1. The service writes the event to an outbox table, in the same local transaction as the business data.
2. Later, a relay (a polling job or change data capture) publishes the rows to the broker and marks them as sent.

This guarantees at-least-once publishing without a distributed transaction. So consumers must be idempotent.

### [intermediate] What is idempotency and how do you implement it? {#idempotency-q}

An operation is idempotent if doing it again has the same effect as doing it once. This matters because retries and at-least-once delivery create duplicates.

Three ways to implement it:

1. **Make the operation idempotent by nature.** For example, set a value instead of adding to it.
2. **Use an idempotency key.** The client sends a unique key. The server stores the key and the result in the same transaction. For a repeat, it returns the stored result.
3. **Record processed message ids** in the consumer, with a unique constraint on the id.

### [intermediate] What is CQRS and when is it worth it? {#cqrs-q}

CQRS splits the model that changes data (commands) from the model that reads it (queries). They often use separate stores, and the read side is updated from events.

- Reads can be optimised and scaled on their own.
- It can answer queries that span several services.
- It costs eventual consistency, duplicated data and complexity.

So use it where reading and writing need very different things, not as a default.

### [intermediate] What is the strangler fig pattern? {#strangler-q}

A way to move away from a monolith step by step.

1. Put a facade or proxy in front of the monolith.
2. Build one capability as a new service.
3. Send that capability's traffic to the new service, and keep the rest on the monolith.
4. Repeat until the monolith can be switched off.

It avoids a risky big-bang rewrite and delivers value all along. The facade lets you roll back one feature at a time.

### [intermediate] How do you handle distributed tracing and logging across services? {#tracing-q}

Create one id at the entry point and pass it along with every call.

1. The gateway creates a trace id and a correlation id.
2. The ids travel in headers (W3C `traceparent`) through HTTP calls and message headers.
3. Every service writes the id into its structured logs and creates **spans** (timed steps of the request).
4. Logs, metrics and traces go to central systems: ELK or Loki, Prometheus, and Jaeger or Tempo through OpenTelemetry.

In Spring Boot 3, Micrometer Tracing passes the ids along automatically for supported clients.

### [intermediate] How do you test microservices? {#testing-q}

With a test pyramid, plus tests of failure behaviour.

1. Many fast unit tests.
2. Slice and integration tests for each service, with real dependencies (database, broker) from Testcontainers.
3. **Consumer-driven contract tests** (Pact, Spring Cloud Contract). They check that providers and consumers agree on APIs and messages, without a shared environment.
4. A few end-to-end tests of the most important flows.

Also test what happens when things fail: timeouts, retries, the circuit breaker and duplicate messages.

### [deep] Why is a distributed transaction (two-phase commit) avoided between microservices? {#two-phase}

Because it blocks and ties services together.

- 2PC needs a coordinator, and every participant holds its locks until everyone has voted.
- If any participant or the coordinator is down, the others block, which lowers availability.
- It adds delay.
- It couples the services tightly.
- Many modern databases and brokers do not support it.

Microservices usually accept eventual consistency. They use [sagas](lesson:saga) with compensating transactions, plus the outbox pattern for reliable messaging.

### [deep] How do you prevent a cascading failure? {#cascading-q}

Combine patterns so that a failure stays local:

- timeouts on every call,
- circuit breakers to stop calling failing dependencies,
- bulkheads so a dependency cannot use up shared resources,
- a limited number of retries, with backoff,
- rate limiting and load shedding,
- fallbacks that give a reduced answer,
- asynchronous messaging that absorbs bursts of load,
- autoscaling,
- health checks, so traffic leaves unhealthy instances.

Then test it with **chaos experiments**, which break things on purpose to see what happens.

### [deep] How would you split a monolith, and how do you decide the boundaries? {#split-q}

Start from the business domain, not from technical layers.

1. **Find the bounded contexts.** Use domain analysis such as **event storming** (a workshop that maps business events on a wall). Look for capabilities that have their own data, their own words and their own pace of change. Match them to the teams that own them.
2. **Extract one capability first.** Pick the most independent or most valuable one, and put it behind a strangler facade.
3. **Give it its own database.** Copy the data with events or a migration.
4. **Keep contracts stable**, and measure before you split further.

Do not split too finely. Very small services talk to each other too much and become a distributed monolith.

### [deep] What is the difference between orchestration and choreography? {#orchestration-q}

Orchestration has a central coordinator. Choreography has none.

- **Orchestration.** A central coordinator tells each service what to do and tracks the state of the process. The flow is explicit and easy to monitor, but the orchestrator ties the services to it.
- **Choreography.** Services react to each other's events, with no central controller. It is loosely coupled and simple for short flows, but the overall flow is hidden and gets hard to follow as it grows.

Both are used for sagas. The [Saga lesson](lesson:saga) compares them.

### [coding] Add a circuit breaker and retry to a Spring Boot REST client. {#coding-breaker}

```java
@Service
class LedgerGateway {
    private final RestClient rest;

    LedgerGateway(RestClient.Builder builder) {
        this.rest = builder.baseUrl("http://ledger-service").build();
    }

    @CircuitBreaker(name = "ledger", fallbackMethod = "unavailable")
    @Retry(name = "ledger")
    public Balance balance(String accountId) {
        return rest.get().uri("/accounts/{id}/balance", accountId)
                   .retrieve().body(Balance.class);
    }

    private Balance unavailable(String accountId, Throwable t) {
        return Balance.unknown(accountId);                     // degrade instead of failing the whole page
    }
}
```

What to explain:

- The configuration sets the sliding window, the failure-rate threshold, the wait in the open state, and the retry attempts with exponential backoff.
- The retry runs inside the breaker, so each attempt is counted.
- The call needs a timeout.
- Only idempotent calls, such as this GET, are retried.

### [coding] Make a message consumer idempotent. {#coding-idempotent}

```java
@KafkaListener(topics = "transfers")
@Transactional
public void on(TransferCreated event) {
    // unique constraint on message_id makes the insert fail for a duplicate delivery
    try {
        processedMessages.saveAndFlush(new ProcessedMessage(event.messageId()));
    } catch (DataIntegrityViolationException duplicate) {
        return;                                                  // already handled: ignore
    }
    notificationService.sendTransferNotice(event);               // same transaction as the marker
}
```

What to explain:

- Recording the id and doing the work happen in one transaction. So after a crash, either both happened or neither did.
- The broker may deliver the message again, and the unique constraint catches the repeat.
- For side effects outside the database, such as sending an email, you need an idempotency key at the downstream system, or an outbox of your own.

### [coding] Implement a transactional outbox in Spring. {#coding-outbox}

```java
@Entity
class OutboxEvent {
    @Id UUID id;
    String aggregateType;
    String aggregateId;
    String type;
    @Column(columnDefinition = "text") String payload;
    Instant createdAt = Instant.now();
    boolean sent;
}

@Service
class TransferService {
    @Transactional
    public Transfer create(TransferRequest req) {
        Transfer t = transfers.save(Transfer.from(req));
        outbox.save(OutboxEvent.of("Transfer", t.getId(), "TransferCreated", json.write(t)));
        return t;                                               // both rows commit together, or neither
    }
}

@Component
class OutboxRelay {
    @Scheduled(fixedDelay = 500)
    @Transactional
    void publish() {
        for (OutboxEvent e : outbox.findTop100BySentFalseOrderByCreatedAt()) {
            kafka.send("transfers", e.getAggregateId(), e.getPayload()).join();
            e.setSent(true);
        }
    }
}
```

What to mention:

- Change data capture with Debezium can replace the polling job.
- Publishing is at-least-once, so consumers must be idempotent.
- The message key keeps the events of one aggregate in order within a partition.
- Old rows that were sent are cleaned up.
