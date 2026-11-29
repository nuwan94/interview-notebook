---
title: Resilience in microservices — timeouts, retries, circuit breakers, bulkheads and load shedding
nav: Resilience
slug: microservice-resilience
summary: How to design services that survive failure: why failures cascade, timeouts and deadlines, retries with backoff, jitter and budgets, circuit breakers, bulkheads, rate limiting, load shedding and backpressure, graceful degradation, health checks and Kubernetes probes, chaos testing, and Resilience4j in Spring Boot, with Java examples and interview questions.
tags: [Microservices, Resilience, Circuit breaker, Retry, Bulkhead, Timeout, Resilience4j, Load shedding]
order: 36
topic: Microservices / Communication
updated: 2026-11-29
subnav: true
---

"What happens when the card service is slow?" is the question behind most resilience interviews. The answer is not just "add a circuit breaker". It is a set of linked ideas:

- Every call has a timeout.
- Retries are limited and safe.
- A breaker stops calls to a sick service.
- Bulkheads stop one dependency from using everything.
- Overload is refused early.
- The user gets a reduced answer instead of an error.

This lesson explains each idea, how they fit together, and how to configure them. It goes beyond the overview in [microservice patterns](lesson:microservice-patterns) and the library tour in [Spring Cloud](lesson:spring-cloud). It also relates to these lessons:

- [Communication](lesson:microservice-communication) covers the calls being protected.
- [Messaging](lesson:messaging) covers buffering and backpressure.
- [Observability](lesson:spring-observability) covers how you see failures.
- [Kubernetes](lesson:kubernetes) covers probes and autoscaling.
- [Idempotency in state management](lesson:microservice-state) covers what makes retries safe.

Play the five scenes: timeouts and retries, the circuit breaker, bulkheads, load shedding, and graceful degradation.

```demo
name: resilience-walk
```

> **One sentence to remember:** *Assume every remote call can fail or hang, so limit its time, retry a little, and fall back to a smaller answer.*

In short: give every call a time limit, retry only what is safe, stop calling a service that keeps failing, keep dependencies apart, refuse work you cannot handle, and degrade instead of dying.

## Why failures cascade {#cascade}

In a monolith a method call either returns or throws. Over a network a call can also be **slow**, **lost**, or **succeed without the caller finding out**.

Slow is the most dangerous. A failing service fails fast and is easy to handle. A slow service holds threads and connections in every caller, and those callers become slow too. The slowness travels up the call chain until the whole system stops. This is a **cascading failure**. It is often triggered by a minor, non-critical dependency.

The numbers are unforgiving:

- If a request needs five services that are each 99.9 percent available, the request succeeds only about 99.5 percent of the time.
- **Retries multiply the load** on a service that is already struggling.

So resilience patterns have two aims. The first is to **fail fast**: do not hold resources while you wait for something that will not answer. The second is to **contain** the damage: stop one failure from spreading.

## Timeouts and deadlines {#timeouts}

The first rule is: **no remote call without a timeout.** The default is often infinite or very long. Set two timeouts:

- **The connect timeout** is how long to wait to open a connection. Keep it short, for example 1 second.
- **The read timeout** is how long to wait for the answer. Base it on the real latency, for example the 99th percentile times two.

Then work out a **timeout budget**. Suppose the user will wait 3 seconds, and the call chain is gateway, then payment, then card. The card timeout must be shorter than the payment timeout, and the payment timeout must be shorter than the gateway's. If an inner timeout is longer, the outer caller gives up while the inner work continues, and that work is wasted.

Some systems pass a **deadline** in a header. It is the absolute time after which the answer is no longer useful. Each service then uses the time that remains.

```java
@Bean
RestClient cardClient(RestClient.Builder builder) {
    var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(1)).build());
    factory.setReadTimeout(Duration.ofSeconds(2));           // never wait forever
    return builder.baseUrl("http://card-service").requestFactory(factory).build();
}
```

## Retries {#retries}

Many failures are **transient**. Examples are a dropped connection, a brief overload and a failover. A retry often succeeds. But a careless retry is dangerous. Follow these rules:

- **Retry only idempotent operations**, or operations that carry an idempotency key. A retried `POST /payments` can charge twice.
- **Retry only errors that can pass**: timeouts, connection errors, `503` and `429`. Never retry `400`, `401` or `404`, because they will fail again.
- **Use exponential backoff**, such as 100 ms, 200 ms and 400 ms, with **jitter**, which is random variation. Then a thousand clients do not retry in step.
- **Cap the attempts**, to two or three, and cap the total time.
- **Retry at one layer only.** If three layers each retry three times, one request can become 27 calls. This is a **retry storm**, and it can finish off a service that is trying to recover. Use a **retry budget**, for example extra calls of at most 10 percent of normal traffic.

A related technique is the **hedged request**. If no answer comes in the usual time, send a second request to another instance and use whichever reply arrives first. It cuts the slowest response times at the cost of extra load. Use it only for idempotent reads.

Try it in the lab: [Timeouts and retries on a card payment](lab:ms-timeouts-retries).

## Circuit breaker {#breaker}

A circuit breaker wraps the calls to a dependency and tracks the outcomes over a sliding window. It has three states:

| State | Behaviour |
| --- | --- |
| **Closed** | Calls pass through, and failures are counted. |
| **Open** | Calls fail at once, or use a fallback, for a wait time. The dependency is left alone. |
| **Half-open** | After the wait, a few trial calls are allowed. If they succeed, the breaker closes. If they fail, it opens again. |

The breaker trips when the **failure rate** (for example 50 percent) or the **slow-call rate** passes a threshold. A **minimum number of calls** stops it from opening after two failures out of three calls.

Decide what counts as a failure. Timeouts and server errors count. Business errors such as "insufficient funds" do not.

The benefits are clear:

- Callers get instant answers instead of timeouts.
- Threads are freed.
- The sick service gets quiet time to recover.

Use one breaker per dependency, and not one global breaker. Always pair it with a sensible **fallback**.

Try it in the lab: [A circuit breaker in front of the card service](lab:ms-circuit-breaker).

## Bulkheads {#bulkhead}

The name comes from the watertight walls in a ship. A bulkhead limits how much of your resources one dependency can use, so a slow dependency cannot starve the rest. There are two forms:

- **A thread-pool bulkhead** gives each dependency its own pool and queue. The calls run on those threads.
- **A semaphore bulkhead** limits the number of **concurrent calls** to the dependency. Extra calls are rejected at once. It is cheaper, and it is the right choice with virtual threads or reactive code.

Bulkheads also apply in other places:

- **Connection pools**, one per downstream host.
- **Limits per tenant or per client.**
- **Separate deployments** for critical and non-critical traffic. For example, run batch work on its own instances.

Try it in the lab: [Bulkheads: one slow dependency, one pool](lab:ms-bulkheads).

## Rate limiting, load shedding and backpressure {#load}

These three protect a service from too much work:

- **Rate limiting** caps the requests per client or per API key, using a token bucket or a sliding window. One noisy caller then cannot use everyone's capacity. Return `429 Too Many Requests` with a `Retry-After` header.
- **Load shedding** refuses extra work when the service itself is overloaded. It keeps the queues short, so the accepted requests stay fast. Shed by **priority**: keep payments, and drop reports first.
- **Backpressure** pushes the pressure back to the producer. Examples are bounded queues, a reactive stream that requests only what it can handle, a consumer that reads at its own pace, and a broker such as Kafka that buffers a spike.
- **Autoscaling** adds capacity, but it takes minutes. Shedding and queues cover the gap.

An **unbounded queue** is a hidden outage. It hides the overload until memory runs out and every request is too old to matter. Bound your queues and reject extra work.

Try it in the lab: [Shedding load when payments is flooded](lab:ms-load-shedding).

## Graceful degradation and fallbacks {#degrade}

When a dependency fails, return **less** and not nothing. Separate **essential** data from **optional** data. If the offers service fails, show the account summary without offers.

These are the usual fallbacks:

- A cached value, even if it is a little old.
- A default value.
- An empty list.
- Queueing the request for later, with a "pending" message.
- A simpler version of the feature.

Agree on the fallbacks with the business. Never choose an unsafe fallback. Approving a payment because the fraud service is down is not graceful. It is a vulnerability.

Try it in the lab: [An account screen that survives a failing offers service](lab:ms-graceful-degradation).

## Health, probes and self-healing {#health}

In [Kubernetes](lesson:kubernetes), probes tell the platform what to do with an instance:

| Probe | Question | Effect when it fails |
| --- | --- | --- |
| **Liveness** | Is the process stuck or dead? | The container is restarted. |
| **Readiness** | Can it take traffic now? | It is removed from load balancing until it is ready. |
| **Startup** | Has it finished starting? | The other probes wait. |

Keep the liveness check **cheap and local**. Do not include the database in it. A database outage would then restart every instance and make things worse. The readiness check may include critical dependencies.

Add these safeguards too:

- A **graceful shutdown**: stop accepting traffic and finish the work in progress.
- **Pod disruption budgets**, and several replicas spread across zones, so losing a node does not become an outage.

## Testing resilience {#testing}

Resilience that is never tested does not work. Test in layers:

1. Unit tests of the fallbacks.
2. Integration tests with a fault-injecting proxy, such as Toxiproxy, WireMock delays and faults, or Testcontainers.
3. **Load tests** that go past capacity, to see how the service degrades.
4. **Chaos experiments**, such as killing instances, adding latency or dropping a dependency. Run them in a controlled way, first in test environments.

Define **SLOs** (service level objectives), for example "99.9 percent of payments finish in under 500 ms". Then watch the **error budget**. Together they decide how much risk you can take.

## Resilience4j in Spring Boot {#resilience4j}

Resilience4j provides a circuit breaker, a retry, a rate limiter, a bulkhead and a time limiter. You can use them as annotations or by composing them in code. It works with Spring Boot configuration and Micrometer metrics. The [Resilience4j lesson](lesson:resilience4j) covers the library in depth, with labs.

```yaml
resilience4j:
  circuitbreaker:
    instances:
      cardService:
        sliding-window-size: 20
        minimum-number-of-calls: 10
        failure-rate-threshold: 50
        slow-call-duration-threshold: 2s
        slow-call-rate-threshold: 80
        wait-duration-in-open-state: 30s
        permitted-number-of-calls-in-half-open-state: 3
        ignore-exceptions:
          - com.bank.cards.InsufficientFundsException     # business error, not a failure
  retry:
    instances:
      cardService:
        max-attempts: 3
        wait-duration: 200ms
        enable-exponential-backoff: true
        exponential-backoff-multiplier: 2
        enable-randomized-wait: true                       # jitter
        retry-exceptions:
          - java.io.IOException
          - org.springframework.web.client.ResourceAccessException
  bulkhead:
    instances:
      cardService:
        max-concurrent-calls: 10
        max-wait-duration: 0ms                             # reject at once when full
```

```java
@Service
class CardClient {
    private final RestClient client;

    @Retry(name = "cardService")                          // outermost
    @CircuitBreaker(name = "cardService", fallbackMethod = "fallback")
    @Bulkhead(name = "cardService")                       // innermost: limits concurrent calls
    CardLimits limits(String cardId) {
        return client.get().uri("/cards/{id}/limits", cardId).retrieve().body(CardLimits.class);
    }

    CardLimits fallback(String cardId, Throwable t) {
        return CardLimits.conservativeDefaults();          // safe default, not "unlimited"
    }
}
```

The default aspect order, from the outside in, is Retry, then CircuitBreaker, then RateLimiter, then TimeLimiter, then Bulkhead. So each retry attempt goes through the breaker, and every attempt counts as a call. Expose the breaker state through Actuator and metrics, so you can alert on it.

## Cheat sheet {#cheatsheet}

| Problem | Pattern |
| --- | --- |
| A call hangs. | Connect and read timeouts, and a timeout budget. |
| A brief failure. | A retry with backoff, jitter and a cap, but only if the call is idempotent. |
| A dependency keeps failing. | A circuit breaker with a fallback. |
| One slow dependency starves everything. | A bulkhead per dependency. |
| One noisy client. | A rate limit per client, answered with `429`. |
| The service is overloaded. | Load shedding by priority, and bounded queues. |
| The producer is faster than the consumer. | Backpressure and broker buffering. |
| An optional part failed. | Graceful degradation with a safe fallback. |
| An instance is stuck or not ready. | Liveness and readiness probes. |
| You are not sure it works. | Fault injection, load and chaos tests, and SLOs. |

## Interview questions {#questions}

### [basic] What is a cascading failure and how do you prevent it? {#cascading-q}

One slow or failing service makes its callers slow, because they hold threads and connections while they wait. The slowness spreads up the chain until the whole system is down.

You prevent it with these tools:

- Timeouts.
- Circuit breakers that fail fast.
- Bulkheads that limit resources per dependency.
- Load shedding.
- Fallbacks, so a non-critical failure does not fail the whole request.

### [basic] Why must every remote call have a timeout? {#timeout-q}

Without a timeout a call can wait forever, holding a thread and a connection. A slow dependency can then use up the caller's resources.

Set a connect timeout and a read timeout based on real latency. Make the inner timeouts shorter than the outer ones, so the whole chain fits in the time the user will wait.

### [basic] What is a circuit breaker and what are its states? {#breaker-q}

It is a wrapper that tracks the outcome of calls to a dependency. It has three states:

- **Closed:** calls pass through and failures are counted.
- **Open:** the failure rate has passed a threshold, so calls fail at once or use a fallback for a wait time.
- **Half-open:** a few trial calls test whether the dependency has recovered. Success closes the breaker, and failure opens it again.

### [basic] When is it safe to retry a request? {#retry-safe-q}

When the operation is idempotent, or carries an idempotency key, and the error is transient. Transient errors are a timeout, a connection error, `503` and `429`.

Do not retry client errors such as `400` or `404`. Do not retry non-idempotent calls blindly, because a retried payment can be charged twice.

### [intermediate] Why do you add jitter to retries? {#jitter-q}

If many clients fail together and retry on the same schedule, they all hit the service again at the same moment. This causes waves of load, called a thundering herd.

Jitter adds a random amount to the backoff. The retries then spread out over time, and the recovering service is not hit all at once.

### [intermediate] What is a retry storm and how do you avoid it? {#storm-q}

It happens when several layers each retry failed calls, so the number of calls multiplies. Three layers with three attempts each make 27 calls for one request, against a service that is already struggling.

To avoid it:

1. Retry at one layer only.
2. Cap the attempts.
3. Use backoff and jitter.
4. Add a retry budget.
5. Let the circuit breaker stop retries when a dependency is clearly down.

### [intermediate] What is the bulkhead pattern? {#bulkhead-q}

It limits the resources that any one dependency can use, so a slow one cannot starve the others.

- Use a separate thread pool, or a cap on concurrent calls, for each dependency. Use separate connection pools too.
- When the limit is reached, reject the extra calls quickly and do not make them wait.

The name comes from the sealed compartments in a ship.

### [intermediate] How do you choose a timeout value? {#timeout-value-q}

Start from the latency you measure, for example the 99th percentile of the dependency, with some margin. Also start from the time the end user will wait.

Work backwards through the call chain, so each inner timeout is shorter than the outer one. A timeout that is too short causes false failures and extra retries. One that is too long ties up resources. Review the value with real metrics.

### [intermediate] What is the difference between rate limiting and load shedding? {#rate-vs-shed-q}

**Rate limiting** enforces a fair quota per client or key, whatever the current load is. It stops one caller from dominating.

**Load shedding** is a reaction to the service's own overload. It refuses some requests, ideally the least important ones, so the rest stay fast.

Both usually answer with `429` or `503` and a `Retry-After` header.

### [intermediate] What is backpressure? {#backpressure-q}

It is a way for a slow consumer to tell a fast producer to slow down, instead of buffering without limit. These are examples:

- Bounded queues that block or reject.
- Reactive streams, where the subscriber requests a number of items.
- Consumers that pull from Kafka at their own pace.

It keeps memory bounded and makes overload visible.

### [intermediate] What is graceful degradation and how do you choose a fallback? {#degradation-q}

It means returning a smaller but useful result when a dependency fails. You can leave out optional data, use a cached or default value, or queue the action.

Decide with the business which parts are essential and which are optional. Make sure the fallback is safe. For example, fall back to conservative limits, and never to skipping a fraud check.

### [intermediate] What is the difference between liveness and readiness probes? {#probes-q}

- **Liveness** asks "is the process alive or stuck?" A failure makes Kubernetes restart the container.
- **Readiness** asks "can it handle traffic now?" A failure removes the pod from the load balancer, and does not restart it.

Keep liveness local and cheap. Do not check the database in it, or a database outage restarts every instance.

### [deep] A downstream service is slow but not failing. What do you do? {#slow-q}

Slow is worse than down. Take these steps:

1. Make sure timeouts are set, so threads are freed.
2. Count slow calls, and not only errors, in the circuit breaker, so it opens.
3. Isolate the dependency with a bulkhead, so it cannot take all your threads.
4. Return a fallback.
5. Alert on the latency.

Do not retry hard, because retries add load to a service that is already slow.

### [deep] Where should the circuit breaker sit relative to retry? {#order-q}

Retry wraps the circuit breaker. Each attempt passes through the breaker, so failed attempts are counted. Once the breaker opens, further attempts fail at once and do not hammer the dependency.

In Resilience4j the default order from the outside in is Retry, CircuitBreaker, RateLimiter, TimeLimiter, Bulkhead. Configure the retry to ignore the "circuit open" exception.

### [deep] How do you test that your service is resilient? {#testing-q}

1. Inject faults, such as delays, errors and dropped connections, with WireMock, Toxiproxy or Testcontainers.
2. Run load tests beyond capacity, and watch how the service degrades.
3. Run chaos experiments, such as killing instances or adding latency. Start in test, and move to controlled production tests.
4. Check that the timeouts, breakers, fallbacks and alerts really behave.
5. Track SLOs and error budgets.

### [deep] Why can a circuit breaker make things worse if configured badly? {#breaker-wrong-q}

There are four common mistakes:

- It counts business errors such as "insufficient funds" as failures, so it opens for healthy dependencies.
- The window or the minimum number of calls is too small, so a few errors open it.
- The wait is too short, so it flaps between open and closed.
- One global breaker covers many dependencies, so one failure blocks all of them.

Use a breaker per dependency, count only real failures and slow calls, and tune it with real data.

### [coding] Configure a retry with backoff and jitter in code, and make it safe. {#coding-retry}

```java
RetryConfig config = RetryConfig.custom()
    .maxAttempts(3)
    .intervalFunction(IntervalFunction.ofExponentialRandomBackoff(
        Duration.ofMillis(200),   // initial interval
        2.0,                      // multiplier: 200, 400, 800 ms
        0.5))                     // randomisation factor: the jitter
    .retryOnException(e -> e instanceof IOException || e instanceof HttpServerErrorException.ServiceUnavailable)
    .ignoreExceptions(CallNotPermittedException.class)   // do not retry when the breaker is open
    .build();

Retry retry = Retry.of("cardService", config);

CardLimits limits = Retry.decorateSupplier(retry, () -> cardClient.limits(cardId)).get();
```

Explain these points:

- The backoff grows exponentially, with random jitter.
- Only transient errors are retried.
- A call-not-permitted error from an open breaker is not retried.
- The call itself must be idempotent, such as a `GET` here, or a `POST` with an idempotency key.

### [coding] Limit concurrent calls to one dependency with a bulkhead and fall back. {#coding-bulkhead}

```java
BulkheadConfig config = BulkheadConfig.custom()
    .maxConcurrentCalls(10)                    // at most 10 card calls at once
    .maxWaitDuration(Duration.ZERO)            // do not queue: reject immediately when full
    .build();
Bulkhead bulkhead = Bulkhead.of("cardService", config);

Supplier<CardLimits> guarded = Bulkhead.decorateSupplier(bulkhead, () -> cardClient.limits(cardId));

CardLimits limits;
try {
    limits = guarded.get();
} catch (BulkheadFullException e) {
    limits = CardLimits.conservativeDefaults();   // degrade: safe defaults, other work continues
}
```

Explain these points:

- The semaphore bulkhead caps concurrent calls, so the card service can never use more than ten threads.
- Rejection is immediate, so callers are not stuck.
- The fallback is conservative and not permissive.

### [coding] Shed load by priority with a simple servlet filter. {#coding-shed}

```java
@Component
class LoadSheddingFilter extends OncePerRequestFilter {
    private final Semaphore permits = new Semaphore(200);        // max concurrent requests
    private static final int RESERVED_FOR_CRITICAL = 50;

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        boolean critical = req.getRequestURI().startsWith("/payments");
        // non-critical requests may only use the permits above the reserved amount
        boolean admitted = critical ? permits.tryAcquire() : (permits.availablePermits() > RESERVED_FOR_CRITICAL && permits.tryAcquire());
        if (!admitted) {
            res.setStatus(429);
            res.setHeader("Retry-After", "2");
            return;                                              // refuse early, cheaply
        }
        try {
            chain.doFilter(req, res);
        } finally {
            permits.release();
        }
    }
}
```

Explain these points:

- A bounded number of concurrent requests keeps the queues short.
- Part of the capacity is reserved for payments, so reports are refused first.
- Rejected callers get `429` and a `Retry-After` header.
- In production this is usually done at the gateway or with a library, with metrics on how many requests were shed.
