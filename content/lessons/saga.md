---
title: The Saga pattern — distributed transactions with compensation
nav: Saga pattern
slug: saga
summary: How a saga keeps data consistent across microservices without distributed transactions: local transactions with compensating actions, orchestration vs choreography, designing compensations, isolation anomalies and countermeasures, reliability (outbox, idempotency, retries), frameworks, and interview questions with Java examples.
tags: [Microservices, Saga, Transactions, Consistency, Orchestration, Choreography]
order: 39
topic: Microservices / State and coordination
updated: 2026-11-29
subnav: true
---

"How do you keep data consistent when one business action touches several microservices?" is one of the most common architecture questions. The expected answer is the **saga**. Typical follow-up questions are:

- Why not use one big transaction?
- What happens if the last step fails?
- What is the difference between orchestration and choreography?
- What if a compensation fails, or arrives too early?

With [database per service](lesson:microservice-patterns#db-per-service) there is no single ACID transaction across services. Two-phase commit is avoided too ([why](lesson:microservice-patterns#q-two-phase)). The example is a trip booking: a flight, a hotel and a payment, each in its own service. This lesson builds on the [microservice patterns lesson](lesson:microservice-patterns), especially the [transactional outbox](lesson:microservice-patterns#outbox) and [idempotency](lesson:microservice-patterns#idempotency).

Play the three scenes: an orchestrated saga, a failure with compensation, and a choreographed saga.

```demo
name: saga-walk
```

> **One sentence to remember:** *A saga is a chain of small local transactions, and a failed step is repaired by undoing the earlier ones.*

A saga gives **eventual consistency** (the data becomes correct after a short delay) without holding locks across services.

## The problem and the idea {#idea}

### Why a normal transaction does not work {#problem}

Booking a trip touches three services with three databases. One `@Transactional` method cannot span them.

A distributed transaction (**two-phase commit**) would force every service to hold its locks until all of them have voted. One slow or dead service then blocks the others, and all of them depend on one coordinator.

The simple alternative is to call the services one after another. That is unsafe. If the third call fails, the first two have already committed. The customer has a seat and a room, but no payment.

### The saga {#saga}

A **saga** breaks the business action into a series of **local transactions** `T1, T2, ... Tn`. Each one commits in its own service. The idea comes from a 1987 paper by Garcia-Molina and Salem, and Chris Richardson and others applied it to microservices.

Each step `Ti` that can be undone has a **compensating transaction** `Ci`. If step `Tk` fails, the saga runs `C(k-1), ..., C1` in reverse order. This undoes the completed steps in business terms.

```mermaid
flowchart LR
  T1["T1 Reserve flight"] --> T2["T2 Reserve hotel"] --> T3["T3 Charge payment"] --> Done["Saga completed"]
  T3 -. fails .-> C2["C2 Cancel hotel"]
  C2 --> C1["C1 Cancel flight"]
  C1 --> Failed["Saga failed, nothing left half-done"]
  style Done fill:#dff3e6,stroke:#2f7d4f
  style Failed fill:#fbe0de,stroke:#b4332f
  style C1 fill:#fdeccd,stroke:#a65b0a
  style C2 fill:#fdeccd,stroke:#a65b0a
```

The price is **ACD without I**. Atomicity and durability hold in the end, because the saga either completes or is fully undone. Each local step is consistent. But there is **no isolation**: other requests can see the half-finished state, such as a reserved seat for a booking that will fail.

So the system is **eventually consistent**, and the design must cope with that. See [isolation](#isolation).

### Kinds of steps {#step-kinds}

| Kind | Meaning | Example |
| --- | --- | --- |
| **Compensable** | The step can be undone by a compensating transaction. | Reserve a flight, and cancel it later. |
| **Pivot** | The go or no-go point. If it succeeds, the saga will finish. It cannot be undone. | Charge the payment, or confirm the booking. |
| **Retriable** | The step comes after the pivot and must eventually succeed, so it is retried until it does. | Issue the ticket, or send the confirmation. |

Order the steps with care:

- Put the steps that are most likely to fail, and hardest to undo, as early as possible. For example, check and reserve before you charge.
- Put the steps that cannot be undone after the pivot.

## Two ways to coordinate {#coordination}

### Orchestration {#orchestration}

A central **orchestrator** knows the steps. It can be a service or a workflow engine. It sends a command to each participant and waits for the reply. Then it decides the next step. On failure it sends the compensating commands. The participants know nothing about the saga.

```mermaid
sequenceDiagram
  participant O as Booking orchestrator
  participant F as Flight service
  participant H as Hotel service
  participant P as Payment service
  O->>F: ReserveFlight
  F-->>O: FlightReserved
  O->>H: ReserveHotel
  H-->>O: HotelReserved
  O->>P: ChargePayment
  P-->>O: PaymentFailed
  O->>H: CancelHotel
  H-->>O: HotelCancelled
  O->>F: CancelFlight
  F-->>O: FlightCancelled
  Note over O: Saga ends in FAILED
```

The orchestrator is a **state machine**. It saves its state (`STARTED`, `FLIGHT_RESERVED`, `HOTEL_RESERVED`, `COMPLETED`, `COMPENSATING`, `FAILED`), so it survives a crash.

### Choreography {#choreography}

There is no coordinator. Each service does its local transaction and publishes an **event**. Other services subscribe and react. Compensation works the same way. A `PaymentFailed` event makes the hotel and flight services undo their own steps.

```mermaid
flowchart LR
  B["Booking service"] -- BookingCreated --> F["Flight service"]
  F -- FlightReserved --> H["Hotel service"]
  H -- HotelReserved --> P["Payment service"]
  P -- PaymentCharged --> B
  P -. PaymentFailed .-> H
  P -. PaymentFailed .-> F
  H -. HotelCancelled .-> F
```

### Which to choose {#choose}

| | Choreography | Orchestration |
| --- | --- | --- |
| Control | Control is spread out. Each service reacts to events. | One coordinator controls the flow. |
| Coupling | Each service must know the events of the others. | Each service knows only the commands of the orchestrator. |
| Visibility of the flow | The flow is implicit and spread over many subscriptions. | The flow is explicit in one place, so it is easy to monitor and change. |
| Complexity as steps grow | It grows fast, and cyclic dependencies can appear. | It stays manageable. |
| Extra component | None. | The orchestrator, which itself must be made resilient. |
| Good for | Short, simple flows of two to four steps. | Longer or branching flows, timeouts and human steps. |

A common answer is: **choreography for short, simple sagas, and orchestration once there are more than a few steps, any branching, or a need to see the state of each business transaction.**

Orchestration does not create a distributed monolith, as long as the orchestrator holds only the process and not the business rules of the participants.

Try it in the lab: [An orchestrated saga: booking a trip](lab:ms-saga-orchestrated), [A choreographed saga: services react to events](lab:ms-saga-choreography).

## Designing compensations {#compensation}

### Rules for compensating transactions {#compensation-rules}

- **A compensation is a semantic undo, not a database rollback.** The original step is already committed and visible. So you compensate with a new business action, such as cancelling a reservation or issuing a refund. You usually keep the record with a `CANCELLED` state for the audit trail, and do not delete it.
- **A compensation must be idempotent.** It may be delivered or retried several times. Running it twice must have the same effect as running it once.
- **A compensation must be retriable and must eventually succeed.** It must not fail for good. Retry it with a growing delay, and alert a person if it keeps failing.
- **A compensation must cope with messages that arrive out of order.** A `CancelHotel` can arrive **before** `ReserveHotel`, because the network can reorder messages. The participant should record the cancellation and refuse the late reservation.
- **Some actions cannot be undone.** An email was sent, or money was paid out. Move them after the pivot and make them retriable steps. Or use a countermeasure, such as a correction email or a refund as a new transaction.

### Isolation anomalies and countermeasures {#isolation}

Because other requests can see the half-finished state, a saga can suffer from these anomalies:

| Anomaly | Example | Countermeasure |
| --- | --- | --- |
| **Lost update** | One saga overwrites a change that another saga made between its steps. | Use versioned values, and read the value again before writing. |
| **Dirty read** | Another request sees a reserved seat that is cancelled later. | Use a **semantic lock**: mark the record `PENDING` and treat it that way. |
| **Non-repeatable read** | Two reads inside one saga return different data. | Use a pessimistic view by reordering the steps, or read the value again. |

These are the common countermeasures:

- **Semantic lock:** a state flag such as `RESERVATION_PENDING` that other transactions respect or wait on.
- **Commutative updates:** use "add 5" and "subtract 5" instead of "set to 20". The order then does not matter.
- **Pessimistic view:** order the steps so that the risky data is visible for a shorter time.
- **Re-read the value:** read it again just before you update it.
- **Version file:** record the operations so you can apply them in the right order.
- **By value:** choose the mechanism by the risk of the business request.

Show pending data to users as pending.

Try it in the lab: [When the payment fails: compensating transactions](lab:ms-saga-compensation).

## Making it reliable {#reliability}

### Atomic publish: outbox {#outbox}

Each step must update its database **and** send its reply or event. If only one of the two happens, the saga hangs or reports something false.

Use the [transactional outbox](lesson:microservice-patterns#outbox). The message is written in the same local transaction as the data. A relay (a poller or change data capture) publishes it later. Without the outbox, a crash between the commit and the send breaks the saga.

### Idempotent participants and at-least-once messages {#idempotent}

Messaging delivers a message **at least once**, and retries repeat work. So every participant must be an **idempotent consumer**. It records the id of each processed message, or a business key such as the saga id plus the step, and ignores duplicates. The check and the work happen in one transaction.

Put a **saga id** (a correlation id) in every message, so each reply reaches the right saga.

### Timeouts, retries and stuck sagas {#timeouts}

A participant may never reply. The orchestrator sets a **timeout** for each step. When it expires, the orchestrator either retries the command (commands are idempotent) or starts compensation.

Keep these safeguards in place:

- Save the saga state, and run a recovery job that finds sagas stuck in one state for too long.
- Send messages that keep failing to a **dead-letter queue**, so someone can investigate.
- Raise an alert for sagas that cannot compensate, so a person can handle them.

### Observability {#observability-saga}

The flow is spread over several services, so you must be able to answer "where is booking TRIP-7?". These practices help:

- Log and trace with the saga id.
- Expose the saga state. An orchestrator gives you this for free.
- Track metrics such as sagas started, completed, compensated, and the time spent in each state.

## Implementing it {#implementing}

### Orchestrator in Spring {#spring-orchestrator}

A small hand-written orchestrator is a saved state machine plus a reaction to each reply:

```java
@Entity
class BookingSaga {
    @Id UUID id;
    @Enumerated(EnumType.STRING) SagaState state = SagaState.STARTED;
    @Version long version;                       // optimistic locking: parallel replies cannot corrupt it
    Instant updatedAt = Instant.now();
}

@Service
class BookingOrchestrator {

    @Transactional
    public void start(BookingRequest req) {
        BookingSaga saga = sagas.save(new BookingSaga(req));
        outbox.send("flight.commands", new ReserveFlight(saga.id, req));     // outbox: same transaction
    }

    @KafkaListener(topics = "booking.replies")
    @Transactional
    public void on(SagaReply reply) {
        BookingSaga saga = sagas.findById(reply.sagaId()).orElseThrow();
        if (saga.state.isFinal()) return;                                    // duplicate or late reply: ignore
        switch (reply) {
            case FlightReserved r -> { saga.state = FLIGHT_RESERVED; outbox.send("hotel.commands", new ReserveHotel(saga.id)); }
            case HotelReserved r  -> { saga.state = HOTEL_RESERVED;  outbox.send("payment.commands", new ChargePayment(saga.id)); }
            case PaymentCharged r -> saga.state = COMPLETED;
            case PaymentFailed r  -> { saga.state = COMPENSATING;    outbox.send("hotel.commands", new CancelHotel(saga.id)); }
            case HotelCancelled r -> outbox.send("flight.commands", new CancelFlight(saga.id));
            case FlightCancelled r -> saga.state = FAILED;
            default -> throw new IllegalStateException("unexpected " + reply);
        }
    }
}
```

### A participant {#participant}

```java
@KafkaListener(topics = "hotel.commands")
@Transactional
public void on(HotelCommand cmd) {
    if (!processed.markIfNew(cmd.messageId())) return;           // idempotent consumer
    switch (cmd) {
        case ReserveHotel c -> {
            Reservation r = hotel.reserve(c.sagaId());           // local transaction
            outbox.send("booking.replies", new HotelReserved(c.sagaId(), r.id()));
        }
        case CancelHotel c -> {
            hotel.cancel(c.sagaId());                            // idempotent, also safe if nothing was reserved yet
            outbox.send("booking.replies", new HotelCancelled(c.sagaId()));
        }
    }
}
```

### Frameworks and tools {#tools}

Writing the orchestration by hand is fine for a small flow. For a larger one, use a tool:

- **Temporal** and **Cadence:** durable workflow code with retries and timers built in.
- **Camunda / Zeebe:** process engines that use BPMN diagrams.
- **Axon Framework:** sagas combined with event sourcing.
- **Eventuate Tram Sagas** and **Spring State Machine.**
- **AWS Step Functions:** a cloud service for workflows.

Choreography needs no special tool. It is just events on Kafka or RabbitMQ plus the outbox pattern.

### Saga compared with other approaches {#compare}

| Approach | Consistency | Isolation | Coupling and availability |
| --- | --- | --- | --- |
| Local ACID transaction | Strong. | Full. | It works for one database only. |
| **Two-phase commit (2PC)** | Atomic and immediate. | Locks are held. | It blocks on failures and couples the services tightly. |
| **Saga** | Eventual, with compensation. | None, so you add countermeasures. | The services stay loosely coupled and available. |
| **TCC** (Try-Confirm/Cancel) | Eventual. | Resources are reserved in the Try step. | It needs three operations in every service and a strict reservation model. |
| Do nothing and reconcile later | Eventual. | None. | A batch job fixes the mismatches afterwards. |

## Cheat sheet {#cheatsheet}

| Topic | Key point |
| --- | --- |
| What | A sequence of local transactions, plus compensations. |
| Why | There is no ACID across services, and 2PC blocks and couples. |
| Coordination | Orchestration is central and explicit. Choreography uses events and is spread out. |
| Compensation | It is a semantic undo, and it must be idempotent, retriable and safe against reordering. |
| Step kinds | Compensable, pivot and retriable. |
| Missing isolation | Use a semantic lock, commutative updates, re-reads and versions. |
| Reliability | Use the outbox, idempotent consumers, a saga id, timeouts and a dead-letter queue. |
| Failure | Compensate in reverse order, save the state, and alert if a compensation fails. |
| Tools | Temporal, Camunda, Axon, Eventuate and Step Functions. |

## Interview questions {#questions}

### [basic] What is the Saga pattern and why is it used? {#what-is-saga}

It keeps data consistent across several services without a distributed ACID transaction.

1. The business action is split into local transactions, one per service. Each commits on its own.
2. If a step fails, compensating transactions undo the earlier steps in reverse order.
3. It is used because each service owns its database, and two-phase commit blocks and couples the services.

The result is eventual consistency.

### [basic] What is a compensating transaction? {#compensation-q}

It is an action that undoes a completed step in business terms. Examples are cancelling a reservation or refunding a payment.

- It is not a database rollback, because the original transaction is already committed.
- It is a new business operation. It often leaves the original record in a `CANCELLED` state for the audit trail.
- It must be idempotent and retriable, because it is retried until it succeeds.

### [basic] What is the difference between choreography and orchestration? {#choreo-vs-orch}

In **choreography** each service reacts to events from others and publishes its own. There is no central controller. Coupling is low and short flows are simple. But the flow is implicit and gets hard to follow as it grows.

In **orchestration** a central orchestrator tells each participant what to do and tracks the saga state. The flow is explicit and easy to monitor. The cost is one extra component, and participants depend on its commands.

### [basic] Why not use two-phase commit between microservices? {#why-not-2pc}

Two-phase commit has four main problems:

1. It holds locks in every participant until the coordinator decides, so latency and lock contention rise.
2. One unavailable participant, or the coordinator itself, blocks everyone.
3. It couples the services tightly.
4. Many brokers and NoSQL stores do not support it.

It also conflicts with independent deployment. Sagas trade immediate consistency for availability and loose coupling.

### [basic] What consistency does a saga give? {#consistency-q}

Eventual consistency. Each local transaction is atomic. The saga as a whole ends either completed or fully compensated. But while it runs, other requests can see the half-finished state. So a saga gives atomicity (in the end), consistency and durability, but not isolation.

### [intermediate] What happens if a compensating transaction fails? {#compensation-fails}

A compensation must not fail for good, so it is retried with a growing delay until it succeeds.

- That requires the compensation to be idempotent and the command to be saved, which is what the outbox pattern does.
- If it still fails after many attempts, the saga is marked as needing attention. An alert is raised, and the case goes to a dead-letter queue or to manual resolution.
- Design compensations to be as simple and reliable as you can.

### [intermediate] What are compensable, pivot and retriable steps? {#step-kinds-q}

- **Compensable steps** can be undone by a compensation, such as reserving a flight.
- **The pivot** is the point of no return. If it succeeds, the saga will finish, and it is not compensated. Examples are the payment or the confirmation.
- **Retriable steps** come after the pivot and must eventually succeed. They are retried and not undone, such as issuing the ticket.

Put the compensable steps first, and the riskiest ones as early as possible.

### [intermediate] How do you make saga participants idempotent? {#idempotent-q}

Messages arrive at least once and commands are retried, so a participant must ignore repeats.

1. It records each processed message id, or a business key such as saga id plus step, with a unique constraint. The record is saved in the same transaction as the work.
2. It designs operations to be safe to repeat, for example by setting a state and not incrementing a number.
3. Replies carry the saga id, so the orchestrator can also discard duplicates and late replies.

### [intermediate] How do you guarantee that a service both updates its database and sends the saga message? {#outbox-q}

Use the transactional outbox.

1. The message is inserted into an outbox table in the same local transaction as the state change.
2. A relay (a poller or change data capture) publishes it to the broker later, and marks it as sent.

This makes the publish atomic with the change, without a distributed transaction. Delivery becomes at-least-once, which is why participants are idempotent.

### [intermediate] What problems come from the lack of isolation in sagas? {#isolation-q}

Three anomalies appear:

- **Lost updates:** another saga overwrites a change made between steps.
- **Dirty reads:** someone acts on data that a failing saga will compensate.
- **Non-repeatable reads:** two reads return different data.

The countermeasures are a semantic lock (a `PENDING` state that others respect), commutative updates, a pessimistic view that reorders steps, re-reading values before updating, versioning, and showing pending states to users.

### [intermediate] How do you handle a participant that never responds? {#timeout-q}

1. Set a timeout for each step.
2. On timeout, the orchestrator retries the idempotent command a limited number of times, and then starts compensation.
3. Save the saga state, and run a recovery job that finds sagas stuck in one state beyond a limit.
4. In choreography, the same job is done by a timeout event or a watchdog service.
5. Monitor stuck sagas and the dead-letter queues.

### [intermediate] What happens if a compensation arrives before the original command? {#out-of-order}

Messages can be delayed or reordered, so `CancelHotel` can reach the hotel service before `ReserveHotel`.

The participant must handle this. It records the cancellation, as a tombstone keyed by the saga id. When the late `ReserveHotel` arrives, it ignores it. Without this, the reservation is made after the cancellation and is never released.

### [intermediate] When would you choose choreography, and when orchestration? {#when-which}

Choose **choreography** for short, simple sagas with a few steps and independent teams, where a central component is not needed.

Choose **orchestration** when the saga has more steps or branches, needs visibility of its state, has timeouts or human steps, or has complex compensation. The flow is in one place, so it is easier to understand, test and change.

Avoid choreography when there are many steps and cyclic event dependencies.

### [intermediate] How do you track and debug a saga? {#debug-q}

- Give every saga an id, and put it in all messages, logs and trace spans. This is the correlation id.
- Keep the saga state saved and queryable. An orchestrator gives you this directly. Choreography needs a view that you build from the events.
- Emit metrics for sagas started, completed, compensated and stuck.
- Keep dead-letter queues and alerts.
- Use distributed tracing (OpenTelemetry) to see the path across services.

### [deep] How does a saga differ from TCC (Try-Confirm/Cancel)? {#tcc-q}

In TCC each service offers three operations:

1. **Try** reserves resources without making them final.
2. **Confirm** commits them.
3. **Cancel** releases them.

A coordinator tries all the services, and then confirms all or cancels all. Resources stay in a provisional state, so isolation is better than in a plain saga. But every service needs a reservation model and three endpoints.

A saga commits each step at once and compensates afterwards. That is simpler, but other requests can see the intermediate states.

### [deep] Is orchestration a single point of failure or a distributed monolith? {#orchestrator-risk}

It can be neither, if you design it well.

- **Single point of failure:** make the orchestrator resilient. Run several stateless instances over saved saga state, and recover the sagas that were in progress. Or use a durable workflow engine.
- **Distributed monolith:** keep only the process in the orchestrator, meaning the order of steps, the timeouts and the compensation. The participants keep their own business rules and local transactions. If the orchestrator starts to hold their domain logic, the services depend on it and it becomes a distributed monolith.

Each team can still deploy its participants independently.

### [deep] How would you model a money transfer between two services as a saga? {#transfer-saga}

1. Reserve the amount on the source account. Debit it into a `HELD` state, which acts as a semantic lock.
2. Credit the target account. This is the pivot.
3. Confirm the debit.

If the credit fails, release the hold as the compensation.

Each step is a local transaction with the outbox. Commands carry a transfer id for idempotency. The held state prevents double spending while the saga runs. A reconciliation job finds transfers stuck halfway. Money is never invisibly "in between", because the hold is explicit.

### [deep] Can sagas be nested, or run in parallel? {#parallel}

Yes.

- **Parallel:** independent steps can run at the same time, for example reserving the flight and the hotel together. The orchestrator waits for all the replies before the next step. If one fails, the others that succeeded are compensated.
- **Nested:** a step can itself be a saga in another service. This works, but failure handling and observability get harder.

Keep sagas flat where you can, and keep the number of steps small.

### [coding] Make a saga participant idempotent and safe against reordering. {#coding-participant}

```java
@KafkaListener(topics = "hotel.commands")
@Transactional
public void on(HotelCommand cmd) {
    if (!processed.markIfNew(cmd.messageId())) return;                 // duplicate delivery

    switch (cmd) {
        case ReserveHotel c -> {
            if (cancellations.exists(c.sagaId())) {                    // CancelHotel arrived first
                outbox.send("booking.replies", new HotelReservationRejected(c.sagaId()));
                return;
            }
            Reservation r = reservations.save(Reservation.pending(c.sagaId(), c.room()));
            outbox.send("booking.replies", new HotelReserved(c.sagaId(), r.getId()));
        }
        case CancelHotel c -> {
            cancellations.save(new Cancellation(c.sagaId()));          // tombstone for late reservations
            reservations.findBySagaId(c.sagaId()).ifPresent(Reservation::cancel);   // no-op if absent or already cancelled
            outbox.send("booking.replies", new HotelCancelled(c.sagaId()));
        }
    }
}
```

Explain these points:

- The processed-message table makes the consumer idempotent.
- The tombstone handles a cancellation that arrives early.
- The outbox makes the reply atomic with the state change.

### [coding] Write the orchestrator transition for a failed payment. {#coding-compensate}

```java
case PaymentFailed r -> {
    saga.state = SagaState.COMPENSATING;
    saga.failureReason = r.reason();
    outbox.send("hotel.commands", new CancelHotel(saga.id));      // compensate in reverse order: hotel, then flight
}
case HotelCancelled r -> outbox.send("flight.commands", new CancelFlight(saga.id));
case FlightCancelled r -> {
    saga.state = SagaState.FAILED;
    outbox.send("booking.events", new BookingFailed(saga.id, saga.failureReason));
}
```

Explain these points:

- The state and the outgoing command are saved in one transaction, through the outbox.
- A duplicate reply for a finished saga is ignored.
- Compensation runs in reverse order.
- A timeout job resends the commands for sagas stuck in `COMPENSATING`.

### [coding] Show a choreographed saga with Spring Cloud Stream or Kafka. {#coding-choreography}

```java
@Component
class FlightEvents {

    @KafkaListener(topics = "booking.events")
    @Transactional
    public void onBookingCreated(BookingCreated e) {
        if (!processed.markIfNew(e.eventId())) return;
        flights.reserve(e.bookingId(), e.flight());                        // local transaction
        outbox.send("flight.events", new FlightReserved(e.bookingId()));   // reliably published event
    }

    @KafkaListener(topics = "payment.events")
    @Transactional
    public void onPaymentFailed(PaymentFailed e) {                         // compensation by event
        if (!processed.markIfNew(e.eventId())) return;
        flights.cancel(e.bookingId());
        outbox.send("flight.events", new FlightCancelled(e.bookingId()));
    }
}
```

Explain these points:

- Each service knows only the events it consumes and produces.
- The key (the booking id) keeps the events of one saga in order inside a partition.
- This style gets hard to follow with many steps, because the process exists only as the sum of the subscriptions.
