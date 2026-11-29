---
title: Service communication and the API gateway — REST, gRPC, events, BFF, contracts and versioning
nav: Communication and API gateway
slug: microservice-communication
summary: How microservices talk to each other and to clients: synchronous vs asynchronous, REST vs gRPC vs GraphQL vs events, API gateway and backend for frontend, API composition, contracts, backward compatibility and versioning, consumer-driven contract tests, error models, service discovery, and communication anti-patterns, with Java examples and interview questions.
tags: [Microservices, REST, gRPC, API gateway, BFF, Versioning, Contracts, Service discovery, Spring Cloud Gateway]
order: 35
topic: Microservices / Communication
updated: 2026-11-24
subnav: true
---

"How do your services talk to each other?" leads to a long list of follow-up questions:

- REST or gRPC?
- Why not just use events?
- What does the API gateway do?
- How do you change an API without breaking clients, and how do you version it?
- How do you find other services?
- What does a failed call look like to the caller?

This lesson answers them. It builds on [microservice patterns](lesson:microservice-patterns), which gives the overview, and [REST API design](lesson:rest-api-design), which covers the details of one HTTP API.

Related lessons:

- [messaging](lesson:messaging) and [Spring messaging](lesson:spring-messaging), for the asynchronous style,
- [Spring Cloud](lesson:spring-cloud), for Gateway, OpenFeign and discovery,
- [resilience](lesson:microservice-resilience), for timeouts, retries and breakers on these calls,
- [Kubernetes](lesson:kubernetes), for Services and DNS,
- [authentication](lesson:authn-authz) and [JWT](lesson:jwt), for what the gateway checks.

The animation has four scenes: REST, gRPC or events; the API gateway and BFF; contracts and versioning; and finding other services.

```demo
name: communication-walk
```

> **One sentence to remember:** *Use events when no answer is needed now, REST at the edge behind one gateway, and change every API only in steps that keep old callers working.*

## Two kinds of communication {#kinds}

| | Synchronous (request and response) | Asynchronous (messages and events) |
| --- | --- | --- |
| Pattern | The caller sends a request and waits. | The sender publishes a message and carries on. |
| Coupling | Tight in time: the called service must be up now. | Loose: the broker holds the messages. |
| Latency | The answer comes back directly. | The effect happens later. |
| Failure | If the called service is down, the caller fails or gives a reduced answer. | The consumer catches up later. |
| Use | Queries, and commands that need the result now. | Notifications, spreading changes, and long workflows. |
| Technology | REST, gRPC, GraphQL. | Kafka, RabbitMQ, SQS. |

Also tell **commands** apart from **events** (see [event sourcing](lesson:event-sourcing-cqrs)):

- A **command** says "do this". It has one receiver.
- An **event** says "this happened". Any number of listeners can react.

A **chain** of synchronous calls multiplies both the delay and the risk of failure. Five services that are each 99.9 percent available are only about 99.5 percent available together. The slowest one sets the pace for all.

So:

1. Prefer **asynchronous events** between services when an immediate answer is not needed.
2. Keep synchronous chains short, ideally one hop.
3. Protect every synchronous call with [timeouts, retries and breakers](lesson:microservice-resilience).

## REST, gRPC, GraphQL or events {#choices}

| | REST + JSON | gRPC | GraphQL | Events (Kafka, etc.) |
| --- | --- | --- | --- | --- |
| Best for | Public and partner APIs, and simple create, read, update and delete. | Calls between your own internal services. | Flexible client queries over many sources. | Reacting without tight coupling, and spreading data. |
| Contract | OpenAPI, which is optional. | A `.proto` file, which is required and typed. | A schema, which is required and typed. | An event schema (Avro, JSON Schema, Protobuf). |
| Format | Text that people can read. | Binary Protobuf, which is compact. | JSON. | Any, usually Avro or JSON. |
| Transport | HTTP/1.1 or 2. | HTTP/2, with streaming. | HTTP. | A broker. |
| Browser | Works natively. | Needs gRPC-Web. | Works natively. | No. |
| Caching | HTTP caching works well. | Harder. | Harder. | Does not apply. |
| Weakness | Wordy and loosely typed. | Harder to debug, and fewer tools at the edge. | Complex queries can overload services. | Eventual consistency and harder debugging. |

A common layout for a bank:

- **REST at the edge**, for mobile, web and partners, through the gateway.
- **gRPC or REST between a few internal services** that need very low delay.
- **Kafka events** for everything that can happen afterwards, such as notifications, reporting, audit and search indexing.

**gRPC** generates client and server code from a `.proto` file. So the contract is explicit and checked when the code compiles.

- It supports single calls (**unary**) and **streaming** in either direction.
- It uses **deadlines** (time limits) that are passed along to the next calls.
- It is fast and compact.
- Its costs: the binary payloads are harder to inspect, and browsers and proxies support it less well.

**GraphQL** lets the client ask for exactly the fields it needs, from several sources, in one call. This suits varied front ends. It needs care:

- limits on query depth and cost,
- a plan for caching,
- authorisation for each field.

A **federation** gateway can combine the schemas of several services into one.

Try it in the lab: [REST, gRPC or events between bank services](lab:ms-comm-styles).

## API gateway and backend for frontend {#gateway}

An **API gateway** is the single entry point for clients. It handles **cross-cutting concerns** in one place, so the services do not each repeat them:

- **routing** by path or header to the right service,
- **authentication** (check the token and reject bad requests early) and broad authorisation,
- **rate limiting** and quotas, **TLS termination** and limits on request size,
- the **correlation id**, access logs and metrics,
- optionally, **combining responses**, caching and **protocol translation** (for example REST outside and gRPC inside).

A **backend for frontend (BFF)** is a gateway built for one kind of client, such as a mobile BFF, a web BFF or a partner API. The client's team owns it. It shapes the responses for that client. For example, it combines three service calls into one small response for mobile. Then the shared services do not have to bend to fit each screen.

**API composition** means the BFF calls several services in parallel and merges the results. The rules:

1. Set a timeout on each call.
2. Run the calls in parallel.
3. Mark the optional parts, so a partial result can be returned.
4. Keep **business rules out of the gateway.** A gateway that grows logic becomes a new monolith and a bottleneck.

The gateway can also become a **single point of failure**. To prevent that:

- run several instances behind a load balancer,
- keep it stateless,
- keep its configuration in version control.

In the Spring world the gateway is **Spring Cloud Gateway**. Cloud providers and tools such as Kong, Apigee and Envoy-based gateways play the same role.

Try it in the lab: [One front door: gateway and backend for frontend](lab:ms-api-gateway-bff).

## Contracts, compatibility and versioning {#contracts}

An API is a **contract** between teams that deploy on their own schedules. You cannot change it and fix every caller at the same moment. So you change it in steps that never break a caller.

| Change | Safe? |
| --- | --- |
| Add an optional field to a response. | Yes, if callers ignore fields they do not know. |
| Add a new endpoint. | Yes. |
| Accept more input or loosen a rule. | Yes. |
| Remove or rename a field. | **No, it is breaking.** |
| Change a field's type or the meaning of a value. | **No, it is breaking.** |
| Make an optional request field required. | **No, it is breaking.** |
| Add a new enum value. | Risky, because old callers may not handle it. |

**Robustness principle:** be strict in what you send and **tolerant in what you accept**. Callers should ignore unknown fields. In Java this is `@JsonIgnoreProperties(ignoreUnknown = true)`, and Spring Boot's Jackson setup does it by default.

**Versioning** handles the breaking changes that are left. You can put the version in:

- the **path**, such as `/v2/payments`, which is the simplest and most visible,
- a **header**,
- the **media type**.

Then:

1. Run the old and the new version together.
2. Announce a **deprecation** date with the `Deprecation` and `Sunset` headers.
3. Watch the traffic on the old version.
4. Remove it when nobody uses it.

Prefer **evolving** the API with additive changes over creating new versions, because every version is one more thing to maintain.

**Protobuf and event schemas** have their own rules:

- Never reuse or renumber a field.
- Add new fields with new numbers.
- Mark removed fields as `reserved`.

Use a **schema registry** (for Avro, Protobuf or JSON Schema). It enforces a compatibility mode (backward, forward or full) whenever a schema is published.

**Contract testing.** Integration tests across many services are slow and fail at random. **Consumer-driven contract tests** (Pact, Spring Cloud Contract) work differently:

1. Each consumer records what it needs from a provider.
2. The provider's build checks those needs against its real code.
3. A breaking change fails before release, without starting every service together.

Add an **OpenAPI** file as documentation and to generate clients.

Try it in the lab: [Changing a payment API without breaking callers](lab:ms-contracts-versioning).

## Errors and the contract of failure {#errors}

A caller needs to know *what kind* of failure happened.

Use HTTP status codes consistently:

- **4xx** means the caller made a mistake.
- **5xx** means the service failed.
- **429** and **503** mean the caller may retry.

Return a standard body: **Problem Details (RFC 9457)**. Spring supports it as `ProblemDetail`. It has a machine-readable `type`, a title, the status and a detail. You can add extra fields such as an error code and a correlation id.

Never leak stack traces or internal messages.

For gRPC, use the standard status codes (`UNAVAILABLE`, `DEADLINE_EXCEEDED`, `NOT_FOUND`) and rich error details.

Callers should handle each kind of error differently:

- Retry the short-lived ones, such as timeouts and 503, if the call is idempotent.
- Never retry validation errors.
- Show business errors, such as `INSUFFICIENT_FUNDS`, to the user.

## Finding services and balancing calls {#discovery}

Addresses change as instances come and go, so callers use a **name**, not an address.

- **Client-side discovery.** Instances register with a registry (Eureka, Consul) and send heartbeats. The caller asks the registry for the healthy instances and spreads the load itself, for example with Spring Cloud LoadBalancer.
- **Server-side discovery.** The caller uses one stable name or address, and a load balancer or the platform picks an instance. On **Kubernetes**, a `Service` gives a stable DNS name (`http://card-service`) and spreads calls across the ready pods. You rarely need a separate registry.
- **Health checks** decide which instances receive traffic. On Kubernetes these are readiness probes.
- **Load-balancing policies** include round robin, least connections and zone-aware. For long-lived gRPC connections, balance **per request**, not per connection. HTTP/2 sends many calls over one connection, so balancing per connection would send them all to one instance.
- A **service mesh** (Istio, Linkerd) moves discovery, load balancing, retries, mutual TLS and telemetry into sidecar proxies. The application code stays simple.

Try it in the lab: [Finding the card service when instances keep moving](lab:ms-service-discovery).

## Communication anti-patterns {#anti-patterns}

- **Chatty services.** One screen needs many small calls. Combine them in a BFF, give APIs larger operations, or copy the read data through events.
- **Long synchronous chains.** The delay adds up and availability falls. Shorten the chain or make a step asynchronous.
- **A shared domain library with business logic and DTOs.** It ties every service to one release. Share contracts (schemas), not code, and generate the clients from them.
- **Calling another service's database** instead of its API.
- **Business logic in the gateway.** The gateway becomes a bottleneck and a monolith.
- **No timeouts, or retries on calls that are not idempotent.**
- **Ignoring versioning** until the first breaking change takes down a consumer.
- **Using events as remote procedure calls.** That means publishing a message and waiting for the reply on another topic. You get the complexity of both styles. If you need the answer now, use a synchronous call.

## Cheat sheet {#cheatsheet}

| Need | Choice |
| --- | --- |
| Public or partner API | REST + JSON with OpenAPI, through the gateway. |
| Fast internal calls with strict contracts | gRPC. |
| The client picks fields across many sources | GraphQL. |
| Notify others, spread data, long workflows | Events on Kafka or RabbitMQ. |
| One door for clients, with authentication and limits | An API gateway. |
| Different needs for each client | A backend for frontend. |
| One screen needs several services | API composition in the BFF, in parallel. |
| Change an API safely | Additive changes, tolerant readers, and versions only for breaking changes. |
| Catch breaking changes before release | Consumer-driven contract tests and a schema registry. |
| Standard error body | Problem Details (RFC 9457). |
| Find instances | A Kubernetes Service, or a registry with client-side load balancing. |

## Interview questions {#questions}

### [basic] Synchronous or asynchronous communication: how do you choose? {#sync-async-q}

Use synchronous calls when the caller needs the answer now. Use asynchronous messages when the work can happen later.

- **Synchronous** (REST, gRPC) fits a balance query, for example. It is simpler to reason about, but a chain of calls multiplies the delay and the risk of failure.
- **Asynchronous** messaging fits work that many parties react to, such as notifications and reporting. The services do not need to be up at the same time, and the broker absorbs spikes. The cost is eventual consistency.

### [basic] What does an API gateway do? {#gateway-q}

It is the single entry point for clients. It routes requests to services and handles cross-cutting concerns:

- TLS termination,
- authentication,
- rate limiting,
- logging and correlation ids,
- and sometimes combining responses or translating protocols.

It keeps the services private and simpler. It should not contain business logic, and it must itself be highly available.

### [basic] What is a backend for frontend? {#bff-q}

A gateway built for one type of client, such as mobile or web, and owned by that client's team.

- It shapes and combines responses to fit that client.
- The shared services keep clean, general APIs.
- It avoids one generic API that suits no client well.

### [basic] When would you choose gRPC over REST? {#grpc-q}

For internal calls between services. gRPC fits when you need:

- low delay,
- a strict, typed contract,
- generated clients in several languages,
- streaming,
- deadlines.

REST is better for public APIs and browser clients, and where readability, tools and HTTP caching matter. Many systems use REST at the edge and gRPC inside.

### [basic] What is service discovery? {#discovery-q}

A way for callers to find healthy instances of a service by name. It is needed because instances change addresses when they scale or restart.

- **Client-side discovery** uses a registry (Eureka, Consul), and the caller spreads the load.
- **Server-side discovery** uses a load balancer or the platform.
- On Kubernetes, a Service and its DNS name do this for you.

### [intermediate] What is a breaking change in an API and how do you avoid it? {#breaking-q}

A change that makes existing callers fail. Examples:

- removing or renaming a field,
- changing a type or a meaning,
- making an optional request field required.

To avoid it:

1. Make only additive changes.
2. Keep callers tolerant, so they ignore unknown fields.
3. When a break cannot be avoided, add a new version, run both, and retire the old one on an announced date.

### [intermediate] How do you version an API? {#versioning-q}

Put the version in the URL path (`/v2/payments`), a header or the media type. The path is the simplest and most visible.

1. Prefer evolving the API with backward compatible changes.
2. Create a new version only for breaking changes.
3. Run the versions side by side.
4. Publish `Deprecation` and `Sunset` information.
5. Watch how much the old version is still used, and remove it when nobody uses it.

### [intermediate] What is consumer-driven contract testing? {#contract-test-q}

A test in which each consumer writes down what it needs, and the provider checks it.

1. Each consumer records the requests it makes and the responses it relies on. This is the contract, for example a Pact file.
2. The provider's build replays those contracts against its real code.
3. A change that would break a consumer fails the provider's pipeline before release.

It gives much of the safety of end-to-end tests without starting all the services.

### [intermediate] How do you handle a screen that needs data from several services? {#composition-q}

Use API composition in a BFF or gateway.

1. Call the services in parallel, with a timeout on each.
2. Merge the results.
3. Return a partial response when optional parts fail.

If the screen is used very often, or the calls are too many, build a read model fed by events, so the screen is served from one place. Avoid chains of synchronous calls between services to build one answer.

### [intermediate] How should an API report errors? {#errors-q}

With correct status codes and a consistent body.

- Use 4xx for caller errors, 5xx for service errors, and 429 and 503 when a retry may work.
- Return a standard body, ideally Problem Details (RFC 9457), with a type, title, status, detail, an error code and a correlation id.
- Never expose stack traces.

This lets callers decide whether to retry, fix the request or show a message.

### [intermediate] How do you evolve a Kafka event or Protobuf schema safely? {#schema-evolution-q}

Only add, never reuse, and let a registry check every change.

1. Add fields with new numbers, or optional fields with defaults.
2. Never reuse or renumber a field.
3. Mark removed fields as reserved.
4. Use a schema registry with a compatibility mode (backward, forward or full). It rejects incompatible schemas when they are published.

So a bad change fails in CI instead of breaking consumers in production.

### [intermediate] What is the difference between a gateway, a load balancer and a service mesh? {#mesh-q}

They work at different places.

- A **load balancer** spreads traffic across instances.
- An **API gateway** sits at the edge for outside clients. It handles routing, authentication and rate limiting.
- A **service mesh** handles traffic between services inside the cluster, with sidecar proxies. It covers discovery, retries, mutual TLS and telemetry.

They overlap and are often used together: the gateway at the edge and the mesh inside.

### [deep] Why can the API gateway become a problem and how do you prevent it? {#gateway-risk-q}

It sits on every request path, so it can fail for everyone and slow everyone down. It also tends to attract business logic, until it becomes a new monolith that nobody owns.

To prevent this:

- run several stateless instances,
- keep it thin: routing, security and composition only,
- give the BFFs to the client teams,
- monitor it closely,
- keep its configuration in version control.

### [deep] How do you propagate identity from the gateway to downstream services? {#identity-q}

The gateway checks the outside token, then passes identity on in a form the services can verify.

1. The gateway either forwards the token, and each service checks it again, or swaps it for an internal token that carries only the needed claims.
2. Services should not trust headers just because a request came from inside the network. Use mutual TLS or signed tokens.
3. Pass on a correlation id and the user or tenant id, for logging and authorisation.

### [deep] Why are events not a good way to implement request and response? {#rpc-over-events-q}

Because you get the complexity of both styles for a result you still need right now.

Publishing a request on one topic and waiting for the reply on another needs correlation ids, reply topics and timeouts, and there is no simple error handling.

If the caller needs the answer now, use a synchronous call with timeouts and resilience. Use events for facts that others may react to later.

### [coding] Write a gRPC contract and a service implementation. {#coding-grpc}

```protobuf
// account.proto
syntax = "proto3";
option java_package = "com.bank.account.grpc";
option java_multiple_files = true;

service AccountService {
  rpc GetBalance (BalanceRequest) returns (BalanceReply);
}

message BalanceRequest { string account_id = 1; }
message BalanceReply {
  string account_id = 1;
  string amount = 2;        // decimal as a string, never a float
  string currency = 3;
  // field 4 is reserved: removed fields are never reused
  reserved 4;
}
```

```java
@GrpcService                                           // from a Spring gRPC starter
class AccountGrpcService extends AccountServiceGrpc.AccountServiceImplBase {
    private final AccountRepository accounts;

    @Override
    public void getBalance(BalanceRequest request, StreamObserver<BalanceReply> response) {
        accounts.findById(request.getAccountId()).ifPresentOrElse(account -> {
            response.onNext(BalanceReply.newBuilder()
                .setAccountId(account.id())
                .setAmount(account.balance().toPlainString())
                .setCurrency("SGD")
                .build());
            response.onCompleted();
        }, () -> response.onError(Status.NOT_FOUND.withDescription("unknown account").asRuntimeException()));
    }
}
```

What to explain:

- The `.proto` file is the contract. It generates typed client and server code.
- Field numbers are never reused, which is why field 4 is `reserved`.
- Money is sent as a string, not a float, so it does not lose precision.
- Errors use gRPC status codes.
- Callers set a deadline on the stub: `stub.withDeadlineAfter(2, TimeUnit.SECONDS)`.

### [coding] Compose a response from several services in parallel with timeouts. {#coding-composition}

```java
@Service
class SummaryService {
    private final AccountClient accounts;
    private final CardClient cards;
    private final OffersClient offers;

    AccountSummary summary(String customerId) {
        CompletableFuture<Balance> balance = CompletableFuture
            .supplyAsync(() -> accounts.balance(customerId))
            .orTimeout(1, TimeUnit.SECONDS);                       // essential: failure fails the call

        CompletableFuture<List<CardInfo>> cardList = CompletableFuture
            .supplyAsync(() -> cards.forCustomer(customerId))
            .orTimeout(1, TimeUnit.SECONDS);

        CompletableFuture<List<Offer>> offerList = CompletableFuture
            .supplyAsync(() -> offers.forCustomer(customerId))
            .orTimeout(500, TimeUnit.MILLISECONDS)
            .exceptionally(e -> List.of());                         // optional: fall back to an empty list

        return new AccountSummary(balance.join(), cardList.join(), offerList.join());
    }
}
```

What to explain:

- The three calls run in parallel, so the total time is that of the slowest call, not the sum.
- Each call has its own timeout.
- The offers call is optional. It falls back to an empty list, which is called **graceful degradation**. Balances and cards are essential.
- The executor should be a bounded pool or virtual threads, and each downstream service should sit behind a circuit breaker.

### [coding] Return errors as Problem Details in Spring. {#coding-problem}

```java
@RestControllerAdvice
class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    @ExceptionHandler(InsufficientFundsException.class)
    ProblemDetail insufficientFunds(InsufficientFundsException e, HttpServletRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_ENTITY, e.getMessage());
        problem.setType(URI.create("https://api.bank.example/problems/insufficient-funds"));
        problem.setTitle("Insufficient funds");
        problem.setProperty("code", "INSUFFICIENT_FUNDS");                       // machine-readable
        problem.setProperty("correlationId", MDC.get("correlationId"));          // for support and tracing
        return problem;
    }

    @ExceptionHandler(Exception.class)
    ProblemDetail unexpected(Exception e) {
        log.error("unexpected error", e);                                         // details stay in the log
        return ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong");
    }
}
```

What to explain:

- Spring returns `application/problem+json` with the standard fields.
- The `type` and `code` let callers react in code.
- The correlation id links the response to the logs and traces.
- Internal details and stack traces are logged, but never returned.
- Set `spring.mvc.problemdetails.enabled=true` to use Problem Details for the framework's own errors too.
