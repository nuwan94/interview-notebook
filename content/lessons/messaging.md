---
title: Messaging and asynchronous communication — queues, topics, delivery and ordering
nav: Messaging
slug: messaging
summary: Broker-independent messaging concepts for microservices: queues vs publish/subscribe, commands vs events, acknowledgements and delivery guarantees, idempotent consumers, ordering, retries and dead-letter queues, backpressure, message design and schema evolution, with Spring examples and interview questions.
tags: [Messaging, Microservices, Events, Queues, Reliability]
order: 37
topic: Microservices / Communication
updated: 2026-12-24
subnav: true
---

Almost every microservice interview includes this question: "How do your services talk asynchronously, and what happens when a message is lost, duplicated, or arrives out of order?"

The answer does not depend on a product. RabbitMQ, ActiveMQ, Amazon SQS and SNS, Azure Service Bus, Google Pub/Sub, Pulsar and Kafka all share the same ideas. This lesson teaches those ideas first, and treats each broker as one way to implement them.

It deepens the [asynchronous communication section](lesson:microservice-patterns#sync-async) of the patterns lesson. It is also the base for the [outbox pattern](lesson:microservice-patterns#outbox), [sagas](lesson:saga) and [reliable job queues](lesson:distributed-scheduler#skip-locked). The examples use a banking-style system.

A broker sends a message again when it hears no confirmation. See what that does to money:

```demo
name: twice-delivered
```

> **One sentence to remember:** *Messaging decouples services, but it brings duplicates and reordering, so consumers must handle both.*

In short: messaging separates services in time and load. In return you must make consumers idempotent, tolerant of order changes and easy to observe, and you must give failing messages somewhere to go.

## Why messaging {#why}

![Kafka as a central platform](images/kafka-apis.png "Producers, consumers, connectors and stream processors all talk to the Kafka cluster. | Apache Kafka documentation, Apache-2.0 | https://kafka.apache.org/documentation/")

### What it buys and what it costs {#tradeoffs}

A **message broker** sits between a **producer** (the sender) and one or more **consumers** (the receivers). It stores messages until they are handled. Here is how this compares with calling a service directly:

| Benefit | Meaning |
| --- | --- |
| **Temporal decoupling** | The consumer can be down or slow. The producer does not wait and does not fail. |
| **Load leveling** | A burst fills the queue, and the consumers work through it at their own pace. |
| **Fan-out** | One event can feed many consumers, and the producer does not need to know them. |
| **Resilience** | The broker buffers messages during outages and makes retries possible. |
| **Independent scaling** | You add consumers to increase throughput. |

| Cost | Meaning |
| --- | --- |
| **Eventual consistency** | The result is not ready when the producer's call returns. |
| **Duplicates and reordering** | They are normal behaviour, and you must design for them. |
| **Harder debugging** | There is no single call stack, so you need correlation ids and tracing. |
| **Operations** | The broker is critical infrastructure that you must run and monitor. |
| **No immediate answer** | Request-reply needs extra design. |

Use messaging for these jobs:

- Notifications.
- Passing changes on to other services.
- Long or heavy work.
- Integration between bounded contexts.

Use a synchronous call when the caller needs the answer now.

### Commands, events and documents {#message-types}

| Kind | Meaning | Receivers | Naming |
| --- | --- | --- | --- |
| **Command** | "Do this." It is an intent that the receiver can reject. | One. | Imperative, such as `DebitAccount`. |
| **Event** | "This happened." It is a fact and cannot be rejected. | Any number. | Past tense, such as `AccountDebited`. |
| **Document or query reply** | Data that is being transferred, or a response. | One. | A noun, such as `StatementReady`. |

Events decouple best. The publisher announces a fact and does not care who reacts. A command ties the sender to the capability of one specific receiver. So use commands when exactly one service must act, as in an orchestrated [saga](lesson:saga#orchestration).

### Anatomy of a message {#anatomy}

A message has two parts:

- **The payload** is the body, often JSON or Avro.
- **The headers** carry metadata.

The headers usually hold these values:

- A unique **message id**, used to remove duplicates.
- A **correlation id**, which ties a reply or a whole flow together.
- A type and a schema version.
- A timestamp.
- A routing key or **partition key**.
- Optionally a reply-to address and an expiry time.

The message id and the correlation id are what make idempotency and tracing possible.

## Models and brokers {#models}

![Anatomy of a Kafka topic](images/kafka-log-anatomy.png "A topic is split into partitions; each partition is an ordered log that producers append to. | Apache Kafka documentation, Apache-2.0 | https://kafka.apache.org/documentation/")

### Queue and publish/subscribe {#queue-pubsub}

```mermaid
flowchart LR
  P1["Producer"] --> Q["Queue"]
  Q --> C1["Consumer 1"]
  Q --> C2["Consumer 2"]
  P2["Publisher"] --> T["Topic"]
  T --> S1["Subscription: Ledger"]
  T --> S2["Subscription: Notification"]
  T --> S3["Subscription: Audit"]
  S2 --> N1["Notification instance A"]
  S2 --> N2["Notification instance B"]
```

- **Point-to-point (a queue):** each message is processed by exactly **one** consumer. Several consumers on the same queue are **competing consumers**. This is how you scale the work.
- **Publish/subscribe (a topic):** each message is delivered to **every subscription**. Each subscriber gets its own copy. The instances of one subscriber share that copy, and they form a **consumer group**. So you get fan-out and scaling together.
- **Routing:** brokers route by exchange and binding rules (direct, topic pattern, fanout, headers), or by topic name. With content-based routing, a router picks the destination from the message.
- **Request-reply:** the requester sends a message with a **reply-to** queue and a **correlation id**. It matches the reply by that id. Use it sparingly, because a synchronous call is often simpler.

### Queue brokers and log brokers {#broker-types}

| | Queue-style broker | Log-style broker |
| --- | --- | --- |
| Examples | RabbitMQ, ActiveMQ, SQS, Azure Service Bus. | Kafka, Pulsar, Kinesis. |
| After consumption | The message is **removed** once it is acknowledged. | The message **stays** in a retained log. Consumers track their position, called the offset. |
| Replay | Normally not possible. | Possible. You can re-read history, rebuild state, and add new consumers later. |
| Ordering | Per queue, and competing consumers break it. | Per partition. |
| Routing | Rich: exchanges, filters, priorities and a time to live for each message. | Simple: a topic and a partition key. |
| Per-message features | Delays, priorities and dead-letter handling are built in. | The consumers implement retries and parking themselves. |
| Typical fit | Task distribution, workflows and request routing. | Event streaming, high throughput, audit, replay and analytics. |

Neither one is better. Pick a log when you need **replay and throughput**. Pick a queue when you need **rich routing and per-message handling**. Cloud brokers, such as SQS plus SNS and Pub/Sub, blur the lines. The rest of this lesson applies to both kinds.

### Choosing messaging or REST {#choose}

| Situation | Prefer |
| --- | --- |
| The caller needs a result now. | A synchronous call (REST or gRPC). |
| Fire and forget, or notifications. | Messaging. |
| Spikes of work and background processing. | A queue. |
| Several services react to one fact. | Publish/subscribe events. |
| Services must keep working while another one is down. | Messaging. |
| You need strong, immediate consistency across data. | Avoid messaging. Restructure the data, or accept eventual consistency. |

Try it in the lab: [Queue or topic? Sharing work versus announcing facts](lab:ms-queue-vs-pubsub).

## Reliability {#reliability}

### Delivery guarantees {#delivery}

| Guarantee | Meaning | How it works |
| --- | --- | --- |
| **At-most-once** | The message is delivered zero or one time. It may be lost. | Acknowledge before processing, and do not retry. |
| **At-least-once** | The message is delivered one or more times. It is never lost, but it **may be duplicated**. | Acknowledge after processing, and redeliver if no acknowledgement arrives. |
| **Exactly-once** | The message is processed exactly once. | Delivery alone cannot do this end to end. You get **effectively-once** results with at-least-once delivery plus idempotent processing, or with transactions inside one system. |

At-least-once is the default for serious systems. On the producer side you need two things:

- **Publisher confirms**, so the broker confirms that it stored the message.
- The **outbox pattern**, which makes "update the database and publish" atomic.

On the consumer side, acknowledge **after** the work is durable.

### Acknowledgement and redelivery {#ack}

```mermaid
sequenceDiagram
  participant B as Broker
  participant C as Consumer
  participant D as Database
  B->>C: Deliver message 7
  C->>D: Debit account (commit)
  Note over C: Crash before ack
  B->>C: Redeliver message 7 (no ack received)
  C->>D: Check processed ids
  D-->>C: Already processed
  C->>B: Ack (skip the work)
```

The broker keeps a delivered message **in flight** until it is acknowledged. If the consumer disconnects, or a **visibility timeout** (in SQS) or an **ack timeout** passes, the broker delivers it again.

- If you acknowledge **before** the work, you risk losing the message. That is at-most-once.
- If you acknowledge **after** the work, you risk duplicates. That is at-least-once.

Set the visibility timeout above the longest processing time, or extend it with heartbeats. Otherwise a slow message is delivered a second time while the first run is still going.

### Idempotent consumers {#idempotent}

Duplicates are certain, so every consumer must be an **idempotent receiver**. Processing a message twice must have the same effect as processing it once. There are four techniques:

- **Natural idempotency:** set a value and do not increment it, or upsert by key.
- **A deduplication table:** insert the **message id** into a `processed_message` table with a unique constraint, **in the same transaction** as the business change. A duplicate breaks the constraint and is skipped.
- **Business keys:** use an idempotency key that belongs to the domain, such as the transfer id. Then even different messages for the same operation are safe.
- **Side effects outside the database,** such as an email or a call to another API, need an idempotency key at the target, or their own outbox.

### Retries and dead letters {#retries}

Failures are of two kinds:

- **Transient failures,** such as a database that is briefly down. A retry will work.
- **Permanent failures,** such as a malformed message or a bug. A retry never works. This is a **poison message**.

```demo
name: poison-message
```

Handle both kinds in this way:

1. Retry transient failures with **exponential backoff and jitter**. Use delayed redelivery or a retry queue, with a **maximum number of attempts**. Do not retry in a tight loop, because it blocks the queue.
2. After the limit, move the message to a **dead-letter queue (DLQ)**. Put the error and the attempt count in its headers. The message then no longer blocks the flow.
3. **Alert on the DLQ depth.** Inspect the messages, fix the cause, and **redrive** them. Keep watching the DLQ, because an unwatched DLQ is silent data loss.
4. Tell the error types apart. Validation errors go straight to the DLQ. Transient errors are retried.

### Ordering {#ordering}

A distributed broker has **no global order**. You can get these kinds of order:

- **Per queue,** in first-in first-out order. **Competing consumers** and retries break it, because several messages are in progress at once.
- **Per key.** Route the messages with the same key, such as an account id, to the same queue or partition. You can do this with consistent hashing, FIFO message groups or partition keys. Process each key one message at a time. Different keys run in parallel.
- **Detect and tolerate disorder.** Put a **sequence or version number** in the message. Reject or park messages that arrive out of order, and ignore stale ones. Prefer designs where the order does not matter, such as commutative updates, last-writer-wins by version, and events that carry the full new state.

Strict ordering costs parallelism, so require it per entity and not globally.

### Backpressure and capacity {#backpressure}

Queues turn overload into **delay** and not into failure. But an unbounded queue only hides a consumer that cannot keep up. Control it with these tools:

- Limit the **prefetch**, which is how many unacknowledged messages a consumer holds.
- Set the concurrency for each consumer.
- Scale the consumers on **queue depth or the age of the oldest message**.
- Apply **rate limits** and **bounded queues** with an overflow rule: reject, drop, or push back to the producer.
- Use a **message TTL** for data that becomes useless.

Track **consumer lag** and message age as the key health metrics.

Try it in the lab: [A lost acknowledgement and a double debit](lab:ms-ack-duplicates), [A poison message and the dead-letter queue](lab:ms-retry-dlq), [Deposit then withdraw: keeping messages in order](lab:ms-ordering).

## Message design {#design}

### Events: thin or fat {#events}

| Style | Content | Trade-off |
| --- | --- | --- |
| **Event notification** | It is thin and holds only ids, such as "AccountOpened, id 42". | It is small, but consumers call back for details, which adds coupling and load. |
| **Event-carried state transfer** | It is fat and holds the data consumers need, such as `AccountOpened` with the owner and the limits. | There is no callback, and consumers keep a local copy. The message is larger, and schema changes matter. |
| **Domain event** | It says what happened in business terms. | It is a stable contract between bounded contexts. |

Keep events as **facts about the past**, and not as remote procedure calls in disguise. Do not publish your internal database rows as the public contract.

### Schemas and evolution {#schema}

Producers and consumers deploy independently, so message formats must evolve safely. Follow these rules:

- **Add optional fields.** This is backward compatible.
- Never remove or reuse a field, and never change its type.
- Give every message a **type and a version**.
- Let consumers **ignore unknown fields**. This is the tolerant reader.
- Use a **schema registry** with a format such as Avro, Protobuf or JSON Schema, and check compatibility in the build.
- Test with **consumer-driven contracts**.

A breaking change means a new message type, or a new version published in parallel, until all consumers have moved.

### Large payloads and sensitive data {#claim-check}

Brokers work best with small messages. For a large payload, use the **claim check pattern**. Store the data in object storage, and send only a reference.

Never put secrets or unnecessary personal data in messages. Messages are kept, copied to dead-letter queues, and visible to many readers. Encrypt sensitive fields or send a reference to them. Secure the broker with TLS and access control (see [security](lesson:authn-authz)).

## Enterprise integration patterns {#eip}

A few named patterns appear in interviews:

| Pattern | Idea |
| --- | --- |
| **Competing consumers** | Several consumers on one queue share the work. |
| **Publish/subscribe channel** | One message is copied to all subscribers. |
| **Idempotent receiver** | The consumer tolerates duplicates. |
| **Dead letter channel** | Messages that cannot be processed are parked. |
| **Message router / content-based router** | The destination is chosen from the content. |
| **Splitter and aggregator** | A batch is split into messages, and the results are combined later. |
| **Claim check** | A reference is sent instead of the data. |
| **Request-reply (correlation id)** | A response is matched to its request. |
| **Transactional outbox / inbox** | The database change and the publish are atomic, and consumption is deduplicated. |
| **Priority queue / delayed message** | Urgent messages go first, or delivery is delayed. |

## In Spring {#spring}

### Broker-independent consumers with Spring Cloud Stream {#stream}

Spring Cloud Stream describes processing as functions. It connects them to a broker through a **binder** (RabbitMQ, Kafka and others). So the business code does not name the broker:

```java
@Configuration
class TransferHandlers {

    @Bean
    Consumer<TransferCompleted> notify(NotificationService notifications, ProcessedMessages processed) {
        return event -> {
            if (!processed.markIfNew(event.eventId())) return;             // idempotent receiver
            notifications.sendTransferNotice(event);
        };
    }
}
```

```yaml
spring:
  cloud:
    function:
      definition: notify
    stream:
      bindings:
        notify-in-0:
          destination: transfers            # topic or exchange
          group: notification-service        # consumer group: instances compete, other groups get their own copy
          consumer:
            max-attempts: 4                  # retries with backoff before the DLQ
            back-off-initial-interval: 1000
            back-off-multiplier: 3.0
```

### A broker-specific listener: RabbitMQ and Spring AMQP {#amqp}

When you need the features of one broker directly, use its own template. With Spring AMQP:

```java
@RabbitListener(queues = "payments")
public void handle(PaymentCommand cmd, Message raw) {
    // throwing here triggers the configured retry; after the last attempt the message goes to the DLQ
    paymentService.process(cmd);
}
```

```yaml
spring:
  rabbitmq:
    listener:
      simple:
        acknowledge-mode: auto          # ack after the method returns normally
        prefetch: 20                    # unacknowledged messages per consumer (backpressure)
        retry:
          enabled: true
          max-attempts: 4
          initial-interval: 1s
          multiplier: 3.0
        default-requeue-rejected: false # rejected messages go to the dead-letter exchange, not back to the queue
```

Declare the queue with `x-dead-letter-exchange`, so exhausted messages are parked. Other brokers use other names for the same ideas. Kafka consumers implement retries and dead-letter topics through error handlers. SQS uses a redrive policy and a visibility timeout.

### Producing reliably {#producing}

Do not publish inside a database transaction and hope for the best. Use these practices:

- Use the [transactional outbox](lesson:microservice-patterns#q-outbox-q): write the event with the data, and publish it from a relay. An equivalent design also works.
- Use **publisher confirms**, so the application knows that the broker stored the message.
- Include a message id and a correlation id in every message.
- Publish **after the commit**, never before.

### Testing {#testing}

Follow these steps:

1. Run a real broker in tests with **Testcontainers** (RabbitMQ, Kafka, or localstack for SQS).
2. Assert the behaviour. For example, the notification is sent once, even if the message is delivered twice.
3. Test the failure paths. A poison message ends in the DLQ, and a consumer crash causes a redelivery.
4. Use **contract tests** for the message schemas between teams.

## Cheat sheet {#cheatsheet}

| Topic | Key point |
| --- | --- |
| Models | A queue gives each message to one consumer. A topic copies it to every subscription. A consumer group shares one subscription among instances. |
| Message kinds | A command (do this), an event (it happened), and a document. |
| Guarantees | At-most-once may lose messages. **At-least-once** may duplicate them. Exactly-once means at-least-once plus idempotency. |
| Ack | Acknowledge after the work is durable. The broker redelivers if there is no ack. |
| Consumers | Make them idempotent with a processed-id table, business keys and upserts. |
| Failures | Retry with backoff and jitter, limit the attempts, then use a DLQ, an alert and a redrive. |
| Ordering | It exists only per key or per queue. Use keys, versions and a tolerant design. |
| Capacity | Use prefetch, concurrency, scaling on depth and age, bounded queues and TTLs. |
| Producer | Use the outbox plus publisher confirms, and publish after the commit. |
| Evolution | Add optional fields, use a tolerant reader, a schema registry and versioned types. |
| Observe | Watch queue depth, oldest message age, consumer lag, DLQ size and correlation ids. |

## Interview questions {#questions}

### [basic] What is a message broker and why use asynchronous messaging? {#broker-q}

A broker stores and routes messages between producers and consumers.

Asynchronous messaging has four benefits:

1. It separates services in time, so a consumer can be down or slow.
2. It smooths load spikes with a queue.
3. It lets one fact fan out to many consumers.
4. It lets consumers scale independently.

The costs are eventual consistency, duplicates and reordering, harder debugging, and one more system to operate.

### [basic] What is the difference between a queue and a topic (publish/subscribe)? {#queue-vs-topic}

In a **queue**, each message goes to exactly one consumer. Several consumers compete to share the work.

In a **topic**, each message goes to every subscription, so many independent services each get a copy.

In practice, subscribers use consumer groups. Each subscription is a queue that is shared by the instances of that service.

### [basic] What is the difference between a command and an event? {#command-vs-event}

A **command** is an instruction to a specific receiver to do something. The receiver may reject it. An example is `DebitAccount`.

An **event** is a fact that already happened, and it is published to anyone who is interested. An example is `AccountDebited`.

Events decouple the producer from the consumers. Commands tie the sender to the receiver, which is right when exactly one service must act.

### [basic] What delivery guarantees exist? {#guarantees-q}

There are three:

- **At-most-once:** you acknowledge first. There are no duplicates, but messages can be lost.
- **At-least-once:** you acknowledge after processing. Nothing is lost, but duplicates are possible.
- **Exactly-once:** every message is processed once.

True exactly-once across independent systems is not possible with delivery alone. In practice you use at-least-once delivery with idempotent processing. This gives an effectively-once result.

### [basic] What is a dead-letter queue? {#dlq-q}

It is a queue where messages are moved when they cannot be processed after the allowed attempts. Rejected, expired and malformed messages go there too.

- It stops poison messages from blocking the main flow.
- It keeps the messages, with the error details, for inspection and redrive.
- You must monitor it and alert on it. Otherwise failures go unnoticed.

### [basic] Why must message consumers be idempotent? {#idempotent-q}

At-least-once delivery, retries, and redelivery after a crash all produce duplicates. Processing a duplicate must not repeat the business effect, such as a second debit.

There are two ways to get there:

- Use operations that are naturally idempotent.
- Record the processed message ids with a unique constraint, in the same transaction as the work.

### [intermediate] A consumer processes a message and crashes before acknowledging it. What happens? {#crash-q}

1. The broker never got the ack.
2. When the connection drops, or the visibility or ack timeout passes, it redelivers the message to the same or another consumer.
3. That consumer processes the message a second time.

The first run's effects are already committed. Without idempotency you get a duplicate effect. The fix is the idempotent receiver, plus acknowledging only after the work is committed.

### [intermediate] How do you guarantee ordering? {#ordering-q}

Global order is too expensive, so you guarantee the order **per key**.

1. Route all the messages of one entity, such as an account id, to the same queue or partition. Process them one at a time. Different keys run in parallel.
2. Competing consumers and retries break the order inside a queue. So add sequence or version numbers, and let consumers reject, park or ignore messages that are out of order or stale.
3. Better still, design the system so that the order does not matter.

### [intermediate] How do you handle poison messages and retries? {#poison-q}

Sort the failures into two kinds:

- **Transient failures** are retried with exponential backoff and jitter, up to a maximum. Use delayed redelivery or retry queues.
- **Permanent failures**, such as an invalid payload, go straight to the dead-letter queue.

The DLQ holds the message with its error and attempt count. An alert fires on its depth. After the fix, the messages are redriven. Never retry in a tight loop that blocks the queue.

### [intermediate] How do you update a database and publish a message atomically? {#atomic-publish}

You cannot do it with one transaction across a database and a broker, unless you use 2PC. Use the **transactional outbox** instead.

1. Insert the message into an outbox table, in the same local transaction as the data change.
2. A relay, using polling or change data capture, publishes it afterwards. It retries until the broker confirms.

Delivery is at-least-once, so the consumers are idempotent. The mirror image on the consumer side is the inbox, which is a table of processed messages.

### [intermediate] What is backpressure and how do you apply it with queues? {#backpressure-q}

Backpressure stops a slow consumer from being overwhelmed. A queue absorbs bursts as delay, but a growing queue means the consumers are too slow.

- Limit the prefetch and the concurrency.
- Scale the consumers on queue depth and message age.
- Bound the queues with a policy: reject, drop, or slow the producer.
- Use TTLs for stale work.
- Alert on consumer lag.

Do not rely on an infinite queue.

### [intermediate] How do you evolve message formats without breaking consumers? {#schema-q}

Treat the message as a public contract.

1. Add only optional fields. Never remove a field, and never change the meaning or type of an existing one.
2. Include a type and a version.
3. Let consumers ignore unknown fields.
4. Check compatibility in the build with a schema registry (Avro, Protobuf or JSON Schema) and consumer-driven contract tests.
5. For a breaking change, publish a new version in parallel until all consumers have moved.

### [intermediate] What is a consumer group? {#consumer-group-q}

It is a set of consumer instances that share one subscription. Each message is handled by one instance in the group, which gives horizontal scaling.

Different groups, which are different services, each receive all the messages independently. In log-based brokers the group also tracks the shared position in the log.

### [intermediate] When would you choose a queue-style broker and when a log-style broker? {#queue-vs-log-q}

Choose a **queue-style** broker, such as RabbitMQ or SQS, for task distribution and workflows. They need rich routing, per-message delay, priority and built-in dead-letter handling. A message is done once it is acknowledged.

Choose a **log-style** broker, such as Kafka or Pulsar, for high-throughput event streams. Consumers can replay history, rebuild state, add new consumers later, or process in order per partition.

Many systems use both, for different needs.

### [intermediate] What is the claim check pattern? {#claim-check-q}

Instead of sending a large payload through the broker, you store it in external storage, such as an object store. The message carries only a reference or key. Consumers fetch the payload when they need it.

- It keeps messages small and avoids the broker's size limits.
- It keeps sensitive data out of retained messages and dead-letter queues.
- The cost is an extra storage dependency, and you must manage the lifecycle of the stored data.

### [deep] Is exactly-once delivery possible? {#exactly-once-q}

Not end to end between independent systems. After a failure, the sender cannot know whether the receiver processed the message. So it must either resend, which is at-least-once, or not resend, which is at-most-once.

Systems offer "exactly-once" as **effectively-once**. There are two ways:

- At-least-once delivery plus deduplication or idempotent writes.
- An atomic read-process-write inside one system that supports transactions.

External side effects, such as emails and payments to third parties, still need idempotency keys.

### [deep] How would you design reliable request-reply over messaging? {#request-reply-q}

1. The requester creates a correlation id and a reply-to address, which is a temporary or dedicated reply queue.
2. It sends the request, and matches the reply by the correlation id, with a timeout, because the reply may never come.
3. The responder must be idempotent, in case the request is delivered again.
4. Handle replies that arrive after the timeout.

Prefer a synchronous call, or a callback event, when the latency of the reply matters. Request-reply over a broker adds complexity.

### [deep] What problems appear when a consumer is slower than the producer, and how do you diagnose them? {#lag-q}

The problems are:

- The queue depth and the age of the oldest message grow. This is consumer lag.
- Latency rises.
- Memory or disk fills up.
- TTLs expire useful work.
- Recovery takes longer than the outage did.

To diagnose it, look at the lag and age metrics, the consumer concurrency and prefetch, the processing time per message, slow dependencies, and errors that cause redeliveries.

To fix it, scale the consumers, speed up the handler, batch the work, shed load, or limit the producer. Set alerts on age and not only on depth.

### [coding] Write an idempotent message handler. {#coding-idempotent}

```java
@Transactional
public void handle(TransferCompleted event) {
    try {
        processedMessages.saveAndFlush(new ProcessedMessage(event.eventId()));   // unique constraint on event_id
    } catch (DataIntegrityViolationException duplicate) {
        log.info("duplicate {}, skipping", event.eventId());
        return;                                                                  // the broker will be acked, no work repeated
    }
    notifications.sendTransferNotice(event);        // same transaction as the marker; rolls back together on failure
}
```

Explain these points:

- The marker and the work commit together, so a crash does both or neither.
- The message is acknowledged only after the method returns.
- Old ids are purged on a schedule.
- External side effects need their own idempotency key.

### [coding] Configure retries with a dead-letter queue in Spring. {#coding-retry-dlq}

```java
@Bean
Queue payments() {
    return QueueBuilder.durable("payments")
        .deadLetterExchange("payments.dlx")
        .deadLetterRoutingKey("payments.dead")
        .build();
}

@Bean Queue paymentsDead() { return QueueBuilder.durable("payments.dead").build(); }
@Bean DirectExchange dlx() { return new DirectExchange("payments.dlx"); }
@Bean Binding deadBinding() { return BindingBuilder.bind(paymentsDead()).to(dlx()).with("payments.dead"); }
```

```yaml
spring.rabbitmq.listener.simple:
  retry: { enabled: true, max-attempts: 4, initial-interval: 1s, multiplier: 3.0 }
  default-requeue-rejected: false
```

Walk through the result:

- The listener retries up to four times, with growing delays.
- Then the message is rejected, and RabbitMQ routes it to the dead-letter exchange and queue.
- An alert watches `payments.dead`.
- A redrive tool moves the messages back after the fix.
- Mark validation exceptions as non-retryable, so they go straight to the DLQ.

### [coding] Keep messages of one account in order while processing in parallel. {#coding-keyed}

```java
// producer: the key decides the queue or partition
messageSender.send("transfers", event.accountId(), event);     // same account id -> same queue/partition

// consumer: process by version to tolerate retries and reordering
@Transactional
public void apply(AccountEvent e) {
    Account acc = accounts.findById(e.accountId()).orElseThrow();
    if (e.version() <= acc.getVersion()) return;                      // stale or duplicate: ignore
    if (e.version() > acc.getVersion() + 1) throw new OutOfOrderException();   // gap: retry later, version in between not yet seen
    acc.apply(e);                                                     // version becomes e.version()
}
```

Explain these points:

- The key gives ordering per account. One consumer handles that key at a time, while other accounts go on in parallel.
- The version check makes the handler safe against duplicates and against reordering from retries.
- The out-of-order exception triggers a delayed retry until the missing message arrives.
