---
title: Distributed tracing — spans, context propagation, OpenTelemetry, sampling and finding the slow hop
nav: Distributed tracing
slug: distributed-tracing
summary: How to follow one request across many services: the trace and span model, span kinds, attributes and status, W3C Trace Context propagation over HTTP, messaging and thread boundaries, OpenTelemetry (API, SDK, Java agent, OTLP, Collector, semantic conventions), Micrometer Tracing in Spring Boot 3, head and tail sampling, backends such as Jaeger, Tempo, Zipkin and X-Ray, reading a trace waterfall, linking traces with logs and metrics, privacy and cost, and the failure modes (broken traces, clock skew, cardinality), with examples and interview questions.
tags: [Tracing, OpenTelemetry, Micrometer, Spring Boot, Microservices, Observability, Sampling]
order: 42
topic: Microservices / Observability
updated: 2026-11-24
subnav: true
---

A customer says "the transfer took 8 seconds". The request went through a gateway, the payments service, the ledger, a fraud check, a database and a Kafka topic. The metrics show a slow p99 (the time within which 99 percent of requests finish) somewhere. The logs of each service look fine.

**Distributed tracing** answers the question that metrics and logs cannot: *where did the time go, in this one request, across all the services?*

Interviews ask:

- What is a trace, and what is a span?
- How does the context travel between services?
- What is OpenTelemetry?
- How do you sample?
- Why is my trace broken?
- How do you find the slow hop?

This lesson goes deeper than the tracing section of [observability in Spring Boot](lesson:spring-observability#tracing). It connects to [microservice communication](lesson:microservice-communication), [messaging](lesson:messaging) and [logging](lesson:java-logging#mdc).

> **One sentence to remember:** *A trace only works if every service passes the trace context on to the next one.*

## The three signals {#signals}

| Signal | What it answers | Weakness on its own |
| --- | --- | --- |
| **Metrics** | *Is something wrong, and how bad is it?* They count rates and errors and measure percentiles. | They give no detail about one request. |
| **Logs** | *What happened here, and why?* | They show one service at a time and are hard to join. |
| **Traces** | *Where did this request spend its time, and which hop failed?* | They are sampled, so there is no total view. |

The three work as one chain:

1. An **alert** fires on a metric.
2. You open an **example trace** from that period, called an *exemplar*.
3. In the trace you find the **slow span**.
4. You read the **logs of that span**, found through the shared trace ID.

## The trace and span model {#model}

A **trace** is everything that happened because of one request. It is a tree of **spans**.

A **span** is one timed operation. Examples are an incoming HTTP request, an outgoing call, a database query, or a method you chose to time.

```text
trace 0af7651916cd43dd8448eb211c80319c                       total 1 200 ms
gateway    POST /transfers                  |==============================================|
payments    handle /transfers                |=============================================|
payments     call fraud-service                |=========|
payments     call ledger-service                          |==========================|
ledger        POST /entries                                 |========================|
ledger         SELECT balance (JDBC)                         |=|
ledger         INSERT entry (JDBC)                             |=====================|
```

Every span carries these fields:

| Field | Meaning |
| --- | --- |
| `traceId` | It is shared by all spans of the trace. It is 16 bytes, written as 32 hex characters. |
| `spanId`, `parentSpanId` | The id of this span (8 bytes) and of the span that caused it. The root span has no parent. |
| **name** | The operation. It must have **low cardinality** (few distinct values): `POST /transfers` or `GET /accounts/{id}`, never `/accounts/12345`. |
| **kind** | `SERVER` (handling a request), `CLIENT` (making one), `PRODUCER` / `CONSUMER` (a message) or `INTERNAL`. |
| start and end time | Together they give the duration. |
| **status** | `UNSET`, `OK` or `ERROR`. |
| **attributes** | Key-value pairs, such as `http.request.method`, `http.response.status_code`, `db.system` and `account.type`. |
| **events** | Notes with a timestamp inside the span, such as an exception with its stack trace. |
| **links** | References to spans in other traces. They are used for batches, where many requests feed into one. |

A call between two services makes **two spans**: a `CLIENT` span in the caller and a `SERVER` span in the service being called. The gap between them is **network and queueing time**. A metric inside either service never shows that gap.

Try it in the lab: [Anatomy of one trace](lab:trace-anatomy).

## Context propagation {#propagation}

For the spans of different services to join one trace, each service must learn the **trace context** from its caller. The context travels with the request:

```text
traceparent: 00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01
             │  └────── trace id (32 hex) ───────┘ └─ parent span id ─┘ └ flags (01 = sampled)
             version
tracestate:  vendor=specific-data         (optional, vendor extras)
baggage:     tenant=retail,channel=app     (optional, user-defined key-values)
```

- **W3C Trace Context** (`traceparent`, `tracestate`) is the standard. Older systems use **B3** headers, from Zipkin. The tracing library on each side reads and writes the headers. The **instrumented HTTP client** adds the header, and the **server instrumentation** reads it.
- The **sampled flag** in `traceparent` carries the head-sampling decision downstream. So a trace is kept or dropped as a whole.
- **Baggage** carries your own key-value pairs to every service in the trace. It is useful, for example to put a tenant or a channel on every span. But it is sent in **headers to every service you call, including third parties**. So never put secrets or personal data in it.
- **Inside a process**, the current span is held in a context. In classic Java this is a `ThreadLocal`. The context must also cross **thread boundaries**. Executors, `@Async`, `CompletableFuture` and reactive pipelines all need context propagation. This is the same problem as with the [MDC](lesson:java-logging#mdc).
- **Messaging.** A producer writes the context into the **message headers** (Kafka record headers or RabbitMQ properties), and the consumer reads it. The consumer span then continues the trace. For a batch, it **links** to the producer spans instead.

A trace **breaks** wherever the context is not passed on. The downstream spans then show up as a separate trace, or as orphans with no parent. Common places:

- a legacy service,
- a gateway that drops headers it does not know,
- an HTTP client you built by hand,
- a queue message without headers,
- a thread pool that did not copy the context.

Try it in the lab: [Where a trace breaks](lab:trace-propagation).

## OpenTelemetry {#otel}

**OpenTelemetry** (OTel) is the vendor-neutral standard for traces, metrics and logs. It provides:

- **APIs** and **SDKs** in each language,
- a wire protocol, **OTLP**, over gRPC on port 4317 or HTTP on port 4318,
- **semantic conventions**, which are agreed attribute names, so every tool understands `http.request.method`,
- the **Collector**.

| Piece | Role |
| --- | --- |
| **API** | What your code calls to create spans. Without an SDK it does nothing. |
| **SDK** | It samples, batches and exports spans. |
| **Instrumentation** | Libraries that create spans for you, for HTTP servers and clients, JDBC, Kafka and gRPC. |
| **Java agent** | `-javaagent:opentelemetry-javaagent.jar`. It instruments hundreds of libraries when their classes load, with **zero code** changes. |
| **Exporter (OTLP)** | It sends spans to a Collector or a backend. |
| **Resource** | It says who produced the data: `service.name`, `service.version`, `deployment.environment`. **`service.name` is essential.** |
| **Collector** | A separate process that **receives, processes and exports** telemetry. |

```mermaid
flowchart LR
  A[Service A<br/>OTel SDK] -->|OTLP| C[OTel Collector]
  B[Service B<br/>OTel SDK] -->|OTLP| C
  C -->|batch, filter, sample| P{processors}
  P --> T[(Tempo / Jaeger / X-Ray)]
  P --> M[(Metrics store)]
```

The **Collector** pipeline is `receivers → processors → exporters`. Running one has several benefits:

- The application stays simple, because it sends OTLP to one place.
- **Batching, retries, sampling and routing** move out of your code.
- You can change the backend without redeploying services.
- It can **remove sensitive attributes**.

It runs next to each service or node, as a sidecar or a DaemonSet (an *agent*), or as a central *gateway*. Often both are used.

Try it in the lab: [From SDK to backend through the Collector](lab:trace-collector-pipeline).

## Tracing in Spring Boot {#spring}

Spring Boot 3 uses **Micrometer Observation and Micrometer Tracing**. They replace Spring Cloud Sleuth, which ended with Boot 2.

One **observation** produces a timer, a span and a log context together. A **bridge** connects Micrometer Tracing to a tracer such as OpenTelemetry (or Brave).

```xml
<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-actuator</artifactId></dependency>
<dependency><groupId>io.micrometer</groupId><artifactId>micrometer-tracing-bridge-otel</artifactId></dependency>
<dependency><groupId>io.opentelemetry</groupId><artifactId>opentelemetry-exporter-otlp</artifactId></dependency>
```

```yaml
spring:
  application:
    name: payments               # becomes service.name
management:
  tracing:
    sampling:
      probability: 1.0           # default is 0.1; use a low value in production (see sampling)
  otlp:
    tracing:
      endpoint: http://otel-collector:4318/v1/traces
logging:
  pattern:
    correlation: "[${spring.application.name:},%X{traceId:-},%X{spanId:-}] "
```

What is traced automatically:

- incoming **Spring MVC and WebFlux** requests,
- outgoing calls made with a client **created from Spring's auto-configured builder** (`RestClient.Builder`, `RestTemplateBuilder`, `WebClient.Builder`).

A client built with `new RestTemplate()`, or a raw `HttpClient`, is **not** instrumented. So it does not send the context. This is the most common cause of broken traces.

For Kafka, add `spring.kafka.template.observation-enabled=true` and `spring.kafka.listener.observation-enabled=true`. For JDBC, add a datasource observation library. The trace ID and span ID go into the **MDC**, so every log line carries them.

A custom span for a piece of work that matters:

```java
@Service
class TransferService {
    private final Tracer tracer;
    private final ObservationRegistry registry;

    @Observed(name = "transfer.validate", contextualName = "validate-transfer")   // simplest: annotation (needs the AOP starter)
    void validate(Transfer t) { /* ... */ }

    Receipt execute(Transfer t) {
        Span span = tracer.nextSpan().name("transfer.execute").tag("transfer.type", t.type().name()).start();
        try (Tracer.SpanInScope ws = tracer.withSpan(span)) {
            return doTransfer(t);
        } catch (RuntimeException e) {
            span.error(e);                       // marks the span as an error and records the exception
            throw e;
        } finally {
            span.end();
        }
    }
}
```

**Java agent or Micrometer?**

- The OTel **agent** needs no code or dependency changes and covers many libraries. It suits quick coverage and legacy services.
- **Micrometer Tracing** is native to Spring. It works with Actuator and Boot configuration, and it turns the same observation into both a metric and a span.

Do not run both on one service, or you get duplicate spans.

## Sampling {#sampling}

Tracing every request costs CPU, network and storage. So you keep only a **sample**.

| Strategy | When it decides | Pros | Cons |
| --- | --- | --- | --- |
| **Head-based** | At the **start** of the trace. The first service decides, for example with a 10 percent ratio, and the sampled flag carries the decision. | It is cheap and simple, and needs no buffering. | It **cannot know** whether the trace will be slow or fail, so **rare problems are dropped**. |
| **Tail-based** | At the **end**, in the Collector, after it has seen the whole trace. | It keeps **all errors and slow traces**, plus a baseline. | It needs **buffering** (memory), all spans of a trace must reach **one** Collector instance, and it is more work to run. |
| **Always on / always off** | Not applicable. | Always on is complete. Always off is free. | Always on costs too much. Always off leaves you blind. |

A typical setup has two options:

- Services use **parent-based** head sampling, which means they respect the incoming sampled flag, at a modest ratio.
- Or services sample everything, and the Collector's **`tail_sampling` processor** keeps 100 percent of errors, 100 percent of traces slower than a threshold, and 5 percent of the rest.

Tail sampling needs a **load-balancing layer keyed by trace ID**, so that every span of a trace reaches the same Collector.

```yaml
processors:
  tail_sampling:
    decision_wait: 10s            # how long to buffer a trace before deciding
    num_traces: 50000
    policies:
      - { name: errors,  type: status_code,   status_code: { status_codes: [ERROR] } }
      - { name: slow,    type: latency,       latency: { threshold_ms: 1000 } }
      - { name: baseline, type: probabilistic, probabilistic: { sampling_percentage: 5 } }
```

Try it in the lab: [Head sampling loses the failure](lab:trace-sampling).

## Reading a trace {#reading}

Open the **waterfall**, a timeline view of the spans. Read it in this order:

1. **The widest span** on the critical path. That is where the time goes.
2. **Gaps** between a `CLIENT` span and its child `SERVER` span. They mean network delay, queueing or a full thread pool, not slow code in the called service.
3. **Calls in sequence that could run in parallel.** These are spans placed one after another with nothing in between.
4. **Many small identical spans**, such as dozens of `SELECT ... WHERE id = ?`. This is an **N+1 query** problem: one query for a list, then one more query per item. Only a trace shows it.
5. **Repeated spans for one call.** Retries, and retry storms, show up as stacked attempts.
6. **Red (error) spans** and their exception events. They show which hop failed first.

A **service map** built from the spans shows who calls whom, and where errors and latency gather. The Collector can also calculate **RED metrics** (rate, errors, duration) from the spans, with a span-metrics connector. So one instrumentation feeds both views.

**Tie the signals together** in three ways:

- The trace ID is in every log line. You can search for it, or click from the span to its logs in Grafana.
- Metrics carry **exemplars**. An exemplar is a sample trace ID attached to a histogram bucket, so a latency spike links to a real trace.
- Return the trace ID in the **error response and in a response header**. Then a customer or a support ticket can quote it.

## Backends {#backends}

| Backend | Notes |
| --- | --- |
| **Jaeger** | It is open source and a common default for traces. It uses its own storage (Elasticsearch or Cassandra). |
| **Grafana Tempo** | It is open source and stores traces in **object storage**, which is cheap at scale. It works with Loki logs and Prometheus metrics. |
| **Zipkin** | It is the original open-source tracer. It is simple and uses B3 propagation. |
| **AWS X-Ray** | It is managed and works with the AWS services ([AWS service map](lesson:aws-service-map)). OTel data can be exported to it with the ADOT Collector. |
| **Datadog, Honeycomb, Dynatrace** | They are commercial platforms with their own agents, and they accept OTLP. |

Because the application speaks **OTLP** to a Collector, choosing a backend is a **configuration change**, not a rewrite.

## Privacy, cost and safety {#safety}

- **Never put secrets or personal data in span attributes or baggage.** That means no passwords, tokens, full card numbers or full request bodies. Use identifiers instead. Spans are copied to a third-party store, and many people can read them. The same [rules as logging](lesson:java-logging#policy) apply.
- **Clean database statements.** Record the SQL with placeholders for the parameters, never the values.
- **Keep names low cardinality.** Use `GET /accounts/{id}`, not the real URL. Names with many distinct values blow up storage and break grouping.
- **Control the volume.** Sample, limit span attributes and events, and do not instrument every method. A trace of 5 000 spans is unreadable and expensive.
- **Export in batches**, asynchronously, so the exporter never blocks a request. Set queue and timeout limits.

## Failure modes {#failures}

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| The trace stops at one service, and the rest is a separate trace. | The context was not forwarded. A client was built with `new`, a gateway stripped `traceparent`, or a legacy hop dropped it. | Use instrumented builders, allow the headers, and add manual propagation. |
| Consumer spans are not linked to the producer. | Kafka observation is not enabled, or a mirror or transformer dropped the headers. | Enable observation, keep the headers, and use span links for batches. |
| Spans overlap, or appear before their parent. | **Clock skew** between hosts: their clocks disagree. | Run NTP or chrony on every node, and judge gaps between hosts with care. |
| The context vanishes inside a service. | Work moved to a thread pool or a reactive chain without propagation. | Use context-propagating executors and Reactor's automatic context propagation. |
| Every service shows as `unknown_service`. | `service.name` is not set. | Set `spring.application.name` or `OTEL_SERVICE_NAME`. |
| You never find the failing request. | Head sampling at 1 percent dropped it. | Use tail sampling, or always sample errors. |
| Duplicate spans. | Both the Java agent and Micrometer Tracing are active. | Choose one. |
| The storage bill explodes. | 100 percent sampling, huge attributes, or a span per method. | Sample, trim attributes, and instrument only the boundaries. |

## A routine for a bank team {#routine}

1. Use **one standard (OpenTelemetry) and one Collector tier**. The backend can then change.
2. Set **`service.name`, version and environment on every service**.
3. **Test propagation** end to end, including queues, scheduled jobs and thread pools. Add a pipeline test that fails if the trace breaks.
4. **Instrument the boundaries** (inbound, outbound, database, messaging) and a few business spans, not every method.
5. Use **tail sampling** that keeps all errors and slow traces, plus a small baseline.
6. Put the **trace ID in every log line and return it to the caller**. Add exemplars to latency histograms.
7. Allow **no personal data or secrets in attributes or baggage**. Clean the SQL and limit attributes.
8. Keep **time in sync (NTP)** on all hosts, and keep a dashboard of dropped spans and exporter failures.

## Cheat sheet {#cheatsheet}

| Need | Use |
| --- | --- |
| The header that carries the context | `traceparent: 00-<traceId>-<spanId>-<flags>` |
| Instrumentation with no code | The OpenTelemetry Java agent (`-javaagent`) |
| Tracing in Spring Boot 3 | `micrometer-tracing-bridge-otel` + `opentelemetry-exporter-otlp` |
| Where to send it | `management.otlp.tracing.endpoint` (OTLP HTTP 4318, gRPC 4317) |
| Sampling ratio | `management.tracing.sampling.probability` |
| Keep errors and slow traces | The Collector `tail_sampling` processor |
| An instrumented HTTP client | Build it from `RestClient.Builder`, `RestTemplateBuilder` or `WebClient.Builder` |
| Kafka spans | `spring.kafka.template.observation-enabled`, `...listener.observation-enabled` |
| A custom span | `@Observed` or `Tracer.nextSpan()` |
| Join logs and traces | `traceId` in the MDC, `%X{traceId}` |
| Service identity | The `service.name` resource attribute |
| Context lost across threads | A context-propagating executor, or the Reactor context |

## Interview questions {#questions}

### [basic] What is distributed tracing and what problem does it solve? {#what-q}

Distributed tracing follows one request across all the services, queues and databases it touches. It records each step as a timed span. So you can see where the time went and which hop failed.

Metrics show that something is slow, and logs show what one service did. Only a trace connects the whole path of a single request.

### [basic] What are a trace, a span, a trace ID and a span ID? {#terms-q}

- A **trace** is the whole journey of one request. It is a tree of spans.
- A **span** is one timed operation. It has a name, a start and an end, a status and attributes.
- The **trace ID** is shared by all spans of the trace.
- The **span ID** is each span's own id. Each span also points to its parent's span ID.

### [basic] What are the span kinds? {#kinds-q}

There are five:

- `SERVER`: handling an incoming request.
- `CLIENT`: making an outgoing call.
- `PRODUCER`: sending a message.
- `CONSUMER`: receiving a message.
- `INTERNAL`: work inside a process.

A call between services produces a client span and a server span. The gap between them is network and queueing time.

### [basic] How does the trace context travel from one service to another? {#propagate-q}

In a header. On HTTP calls it is the W3C `traceparent` header (`version-traceId-parentSpanId-flags`). With message brokers it is a message header.

1. The caller's instrumented client writes the header.
2. The receiving service's server instrumentation reads it, and creates its own span as a child.
3. The sampled flag carries the sampling decision along with it.

### [intermediate] What is OpenTelemetry and how does it relate to Micrometer Tracing? {#otel-q}

- **OpenTelemetry** is the vendor-neutral standard for traces, metrics and logs. It includes APIs, SDKs, the OTLP protocol, semantic conventions and the Collector.
- **Micrometer Tracing** is Spring's tracing facade (a simple front for a tracer), and it replaces Spring Cloud Sleuth. With the OTel bridge, it creates OpenTelemetry spans from Micrometer observations.

So one observation gives a metric, a span and a log context.

### [intermediate] What does the OpenTelemetry Collector do and why use one? {#collector-q}

The Collector is a separate process with receivers, processors and exporters. Applications send OTLP to it. It batches, retries, filters, samples and enriches the data, and routes it to one or more backends.

Why use one:

1. It keeps the services simple.
2. You can change backends without redeploying.
3. It puts sampling in one central place.
4. It can strip sensitive attributes.

### [intermediate] Java agent or Micrometer Tracing: which would you use? {#agent-q}

It depends on the service:

- The **Java agent** needs no code changes and instruments many libraries. It is quick for coverage, and good for legacy or non-Spring services.
- **Micrometer Tracing** is native to Spring Boot. You configure it through properties and Actuator, and it unifies metrics and spans.

Use one of them, not both, or the spans are duplicated.

### [intermediate] A trace stops at the payments service and the ledger spans form a separate trace. What do you check? {#broken-q}

Check whether the context was forwarded. Likely causes:

- The payments client was built with `new RestTemplate()` or a raw HTTP client, instead of the auto-configured builder.
- A gateway or proxy dropped `traceparent`.
- The call went through a thread pool or a reactive chain without context propagation.
- The hop is a queue message without headers.

Inspect the outgoing request headers, and fix the first place where the header is missing.

### [intermediate] What is the difference between head-based and tail-based sampling? {#sampling-q}

- **Head-based** sampling decides at the start of the trace, for example for 10 percent of requests. It is cheap. But it cannot know whether the trace will be slow or fail, so rare problems are dropped.
- **Tail-based** sampling decides in the Collector, after the trace is complete. So it can keep every error and every slow trace, plus a baseline. The cost is buffering, and all spans of a trace must be sent to the same Collector.

### [intermediate] How do you trace through Kafka? {#kafka-q}

1. The producer writes the trace context into the record headers.
2. The consumer reads it, so the consumer span continues the trace.

With Spring, enable observation on the template and on the listener container. For batch consumers, use span links to the producer spans instead of a single parent. Make sure mirror tools and transformations keep the headers.

### [intermediate] How do traces connect to logs and metrics? {#signals-q}

In three ways:

1. **Logs.** The trace ID and span ID are put in the MDC, so every log line carries them. You can search the logs of one request, or jump from a span to its logs.
2. **Metrics.** Exemplars attach a trace ID to a latency histogram bucket, so a spike in a metric links to a real trace.
3. **Support.** The trace ID is returned to the caller, so support tickets can quote it.

### [intermediate] What would you store as span attributes and what never? {#attributes-q}

**Store** low-risk identifiers and technical facts: the route template, the status code, the database system, the account type, the outcome, a business ID.

**Never store** passwords, tokens, full card numbers, personal data or request bodies. Clean SQL so that the values are not recorded.

Spans go to a shared backend that many people can read, so the same rules as logging apply.

### [deep] How would you find why one transfer took 8 seconds? {#slow-q}

1. Start from the metric, to confirm the percentile and the endpoint.
2. Take an exemplar, or a slow trace kept by tail sampling.
3. Read the waterfall. Look at the widest span on the critical path, the gaps between client and server spans (network or queueing), calls in sequence that could be parallel, repeated spans (N+1 queries or retries) and error spans.
4. Jump from the slow span to its logs by trace ID, and fix that specific hop.

### [deep] Why can spans appear out of order or overlap, and what do you do about it? {#skew-q}

Different hosts have slightly different clocks. So a child span recorded on another machine may seem to start before its parent, or end after it.

What to do:

- Keep NTP or chrony running on every node.
- Treat small differences between hosts as noise.
- Rely on durations inside one service, and on the parent-child structure, rather than on absolute timestamps across hosts.

### [deep] Design the tracing setup for 40 services at a bank. {#design-q}

1. **Instrument.** All services use OpenTelemetry: Micrometer Tracing with the OTel bridge for Spring, and the agent for the others. Each sets `service.name` and its version.
2. **Collect.** Services send OTLP to a Collector agent on each node. The agent forwards to a gateway tier through a load-balancing exporter keyed by trace ID.
3. **Sample.** The gateway tail-samples: all errors, all slow traces and a small baseline.
4. **Store.** It exports to Tempo or Jaeger, and to the metrics store (span metrics).
5. **Protect.** Propagation is tested in the pipeline, including Kafka and thread pools. Attributes are reviewed for personal data.
6. **Connect.** The trace ID is in the logs and is returned in error responses. Dashboards track dropped spans and exporter health.

### [deep] What does tracing cost and how do you keep it affordable? {#cost-q}

The costs are CPU and memory to create and export spans, network traffic, and above all storage and indexing.

Ways to keep it affordable:

- Sample, using tail sampling to keep the valuable traces.
- Instrument boundaries, not every method.
- Limit attributes and events.
- Export in batches, asynchronously.
- Use cheap storage, such as object storage, for traces.
- Keep traces only as long as you actually investigate.

### [deep] How do you propagate a trace over an asynchronous hop you wrote yourself? {#manual-q}

Capture the current context where the work is submitted, and restore it where the work runs.

- **Messages or tasks:** inject the `traceparent` into the message headers or the task object. In the consumer, extract it and start a span with that parent, or with a link.
- **Thread pools:** use a context-propagating executor, or wrap the `Runnable` with the current context.
- **Reactive code:** use Reactor's context propagation.

### [coding] Configure a Spring Boot service to export traces through the Collector and log the trace ID. {#coding-boot}

```xml
<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-actuator</artifactId></dependency>
<dependency><groupId>io.micrometer</groupId><artifactId>micrometer-tracing-bridge-otel</artifactId></dependency>
<dependency><groupId>io.opentelemetry</groupId><artifactId>opentelemetry-exporter-otlp</artifactId></dependency>
```

```yaml
spring:
  application:
    name: payments
management:
  tracing:
    sampling:
      probability: 1.0                         # sample everything here and let the Collector decide
  otlp:
    tracing:
      endpoint: http://otel-collector.observability:4318/v1/traces
  endpoints:
    web:
      exposure:
        include: health,info
logging:
  pattern:
    correlation: "[${spring.application.name:},%X{traceId:-},%X{spanId:-}] "
```

```java
@Configuration
class HttpClientsConfig {
    @Bean
    RestClient ledgerClient(RestClient.Builder builder) {            // the auto-configured builder is instrumented
        return builder.baseUrl("http://ledger-service").build();
    }
}
```

How it works:

- The OTel bridge and the OTLP exporter send spans to the Collector.
- `service.name` comes from the application name.
- Every log line gets `[payments,traceId,spanId]`.
- The client is built from the **injected builder**. Otherwise no `traceparent` header would be sent, and the trace would break at this hop.

### [coding] Write a Collector pipeline that keeps all errors, all slow traces and 5 percent of the rest. {#coding-collector}

```yaml
receivers:
  otlp:
    protocols:
      grpc: { endpoint: 0.0.0.0:4317 }
      http: { endpoint: 0.0.0.0:4318 }

processors:
  memory_limiter: { check_interval: 1s, limit_mib: 1500 }
  attributes/scrub:
    actions:
      - { key: http.request.header.authorization, action: delete }
      - { key: db.statement, action: delete }
  tail_sampling:
    decision_wait: 10s
    num_traces: 50000
    policies:
      - { name: errors,   type: status_code,   status_code: { status_codes: [ERROR] } }
      - { name: slow,     type: latency,       latency: { threshold_ms: 1000 } }
      - { name: baseline, type: probabilistic, probabilistic: { sampling_percentage: 5 } }
  batch: {}

exporters:
  otlp/tempo:
    endpoint: tempo.observability:4317
    tls: { insecure: true }

service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, attributes/scrub, tail_sampling, batch]
      exporters: [otlp/tempo]
```

How it works:

- The memory limiter protects the Collector from running out of memory.
- Sensitive attributes are removed before storage.
- The tail sampler keeps every error, every trace slower than one second, and a 5 percent baseline.
- Batching reduces the number of export calls.

It only works if all spans of a trace reach **this** Collector instance. So when there is more than one instance, an upstream tier uses the load-balancing exporter keyed by trace ID.
