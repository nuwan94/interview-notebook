---
title: Calling a model reliably
nav: Reliable model calls
slug: calling-models-reliably
summary: How to call a language model from a production service, timeouts and deadlines, which errors to retry, exponential backoff with jitter and the retry-after header, what SDKs already retry, fallback models, streaming and errors in the middle of a stream, rate limits for requests and tokens, prompt caching, idempotency, what to log, a Java example, a bank example, and interview questions.
tags: [AI engineering, LLM, Resilience, Retries, Streaming, Rate limiting, Prompt caching, Java]
order: 203
topic: AI engineering / Foundations
updated: 2026-12-23
subnav: true
---

A model is a remote service. It can be slow, busy or down, it limits how much you send, and every call costs money. This lesson is about calling it so that your service stays healthy when the model service is not. Expect questions like these:

- What timeout do you set on a model call?
- Which errors do you retry?
- What do you do when the model service is overloaded?
- How does streaming change error handling?
- How do you stay within rate limits?
- How does prompt caching lower the bill?

The model service fails while 50 customers are waiting. Change how your clients retry, and see how many get an answer.

```demo
name: outage-sim
```

> **One sentence to remember:** *Limit every wait and every retry, and decide in advance what happens when the model cannot answer.*

## Timeouts and deadlines {#timeouts}

A model call can take seconds, and a long answer can take minutes. So the limit is larger than for a normal API, but there must be one.

- Set the timeout to fit the task. A short classification and a long report need different values.
- Set a **deadline** for the whole operation, so retries cannot make the user wait forever.
- Check the SDK's default. The Claude SDKs wait up to about 10 minutes unless you change it, which is too long for a web request.
- A timed-out request may still have run and been billed.

## Which errors to retry {#errors}

| Status | Meaning (Claude API) | Retry? |
|---|---|---|
| 400 | Bad request, including input that is too long | No. Fix the request |
| 401, 403 | Key or permission problem | No |
| 413 | Request too large | No |
| 429 | Rate or spend limit | Yes for a rate limit, after waiting. A spend limit keeps failing |
| 500, 504 | Server error or timeout | Yes |
| 529 | Service overloaded | Yes, with backoff |

Other providers use similar codes, and 529 is not standard HTTP. Every Claude response carries a `request-id`. Log it, and quote it when you ask for support.

## Retries with backoff {#retries}

- Wait longer after each failure (**exponential backoff**).
- Add randomness (**jitter**), so many clients do not return at the same moment.
- If the response has a `retry-after` header, use it.
- Stop after a few attempts, and stop when the deadline would pass.

```java
static boolean canRetry(int status) {
    return status == 429 || status >= 500;
}

static Duration delay(int attempt, Duration retryAfter) {
    if (retryAfter != null) return retryAfter;
    long ceiling = Math.min(8_000, 500L << (attempt - 1));
    return Duration.ofMillis(ThreadLocalRandom.current().nextLong(ceiling / 2, ceiling + 1));
}

static <T> T call(Supplier<T> request, int maxAttempts, Instant deadline) throws InterruptedException {
    for (int attempt = 1; ; attempt++) {
        try {
            return request.get();
        } catch (ModelError e) {
            Duration wait = delay(attempt, e.retryAfter);
            if (!canRetry(e.status) || attempt == maxAttempts
                    || Instant.now().plus(wait).isAfter(deadline)) throw e;
            Thread.sleep(wait.toMillis());
        }
    }
}
```

You need both backoff and jitter, as the simulator at the top shows. With backoff alone, every client comes back at the same moment. With jitter alone, the tries run out before the service recovers.

**Check what your SDK already does.** The Claude SDKs retry connection errors, timeouts, 429 and server errors twice by default. If you add your own loop on top, three attempts times three attempts is nine calls. Use one layer: the SDK's, or yours with the SDK's set to zero.

## Fallback {#fallback}

Decide what happens when the retries are used up:

- A **second model**, often smaller or from another region or provider.
- A **saved or fixed answer**: "I cannot answer that now. A colleague will reply."
- A **queue**, for work that can wait.

```java
static <T> T withFallback(Supplier<T> primary, Supplier<T> fallback) throws InterruptedException {
    Instant deadline = Instant.now().plusSeconds(20);
    try {
        return call(primary, 3, deadline);
    } catch (ModelError e) {
        if (!canRetry(e.status)) throw e;
        return fallback.get();
    }
}
```

A fallback model behaves differently, so test it with the same example set, and record which model answered. When failures are widespread, a [circuit breaker](lesson:microservice-resilience#retries) stops you sending calls that will fail.

## Streaming {#streaming}

With **streaming**, the answer arrives in pieces as it is made, over server-sent events. The user sees words early, and a long call does not sit silent until a timeout cuts it.

The catch: the HTTP status is already 200 when the stream starts. An error can still arrive **in the middle**, as an error event.

- Treat the answer as complete only when the stream says it finished, and check the stop reason.
- SDKs do not retry an error inside a stream for you.
- Decide what the user sees if it breaks: keep the partial text marked as incomplete, or start again.
- Never act on half a structured answer or half a tool call.

Ask both ways, then ask again and cut the connection halfway:

```demo
name: stream-race
```

## Rate limits {#limits}

Providers usually limit three things per minute: **requests**, **input tokens** and **output tokens**. You can hit the token limit with very few requests.

- The Claude API refills limits continuously, so a short burst can be refused even when the minute's total is fine. A sharp jump in traffic can be refused too.
- Read the rate limit headers to see what is left.
- Put a queue or a limiter in front of the model and cap how many calls run at once.
- Give each user or feature its own share, so one cannot use everything.
- Send work that can wait to a batch API, which is often cheaper.

## Prompt caching {#caching}

Many calls start the same way: the same instructions, tools and documents. **Prompt caching** lets the provider reuse that start, which is cheaper and faster.

- It matches the **start** of the request exactly. One changed character, such as a timestamp at the top, and nothing after it is reused.
- Put stable content first and changing content last.
- On the Claude API you mark it with `cache_control`. Entries last 5 minutes by default and are refreshed when used, with a 1 hour option.
- Writing to the cache costs a little more than normal input, and reading costs far less.
- Short prompts are below the minimum size and are silently not cached.
- Check the usage fields for cache reads. If they stay at zero, something in the start is changing.

Prices, minimum sizes and lifetimes differ by model and can change. [Cost and latency engineering](lesson:ai-cost-latency#caching) shows when caching pays off.

This prompt starts with the time, so the cache makes it more expensive. Fix it:

```demo
name: cache-editor
```

## Do not repeat side effects {#idempotency}

Repeating a model call is safe in itself: it only costs money. Repeating what your code **did** with the answer may not be. If a step sends an email or moves money, give it an [idempotency key](lesson:rest-api-design#idempotency) and store the result, so a retry does not do it twice.

## What to record {#observe}

For every call: model, prompt version, input and output tokens, cached tokens, time to first token, total time, stop reason, attempts and `request-id`. Do not log personal data in prompts without a reason and a retention rule.

## An example for a bank {#bank}

A chat helper on the bank's website:

| Concern | Decision |
|---|---|
| Waiting | Stream the answer. A deadline of 30 seconds |
| Errors | The SDK retries, no second retry layer |
| Still failing | A smaller model, then hand over to a person |
| Traffic | A limit per customer and a cap on calls in progress |
| Cost | Cache the instructions and the fee document |
| Actions | Blocking a card uses an idempotency key and asks the customer to confirm |
| Watching | Alert on error rate, time to first token and cost per hour |

## Common mistakes {#mistakes}

- No deadline, only a timeout per attempt.
- Retrying a 400.
- Retry layers stacked on each other.
- Retrying at once, with no backoff or jitter.
- Treating a broken stream as a complete answer.
- Watching request counts and ignoring token limits.
- A date or an ID at the start of a prompt that should be cached.
- A fallback that was never tested.

## Related pieces {#related}

- [Prompting and structured output](lesson:prompting-structured-output#repair): what to do when the call works and the answer is wrong.
- [How LLMs work](lesson:llm-basics#cost): tokens, cost and latency.
- [Resilience](lesson:microservice-resilience#retries) and [Resilience4j](lesson:resilience4j#retry): the same patterns for any remote service.

## Cheat sheet {#cheatsheet}

| Idea | In one line |
|---|---|
| Timeout | One per attempt, plus a deadline for all of them |
| Retry | 429 and server errors, with backoff, jitter and a cap |
| SDK retries | Know the default. Do not stack layers |
| Fallback | Another model, a safe answer or a queue |
| Streaming | Errors can arrive after the 200 |
| Rate limits | Requests, input tokens, output tokens |
| Caching | Stable content first |
| Side effects | Idempotency key |

## Interview questions {#questions}

### [basic] What timeout do you set on a model call? {#timeout-q}

One that fits the task, longer than for a normal API but never unlimited, with a deadline across all attempts. Check the SDK default, which can be many minutes. A timed-out call may still have been billed.

### [basic] Which errors do you retry? {#retry-which-q}

Those that can pass: rate limits, timeouts, connection errors, server errors and overload. Not bad requests or permission errors. A spend limit also returns 429 on the Claude API and will not pass by waiting.

### [basic] Why add jitter to backoff? {#jitter-q}

Without it, clients that failed together retry together and overload the service again. Randomness spreads them out. A `retry-after` header overrides your own calculation.

### [intermediate] The model service is overloaded. What happens in your system? {#overload-q}

A few retries with backoff inside a deadline, then a fallback: another model, a safe answer or a queue. A circuit breaker stops further calls for a while, and a cap on calls in progress stops threads piling up. The user is told plainly.

### [intermediate] How does streaming change error handling? {#stream-q}

The status is already 200, so errors arrive inside the stream and the SDK does not retry them. Mark the answer complete only when the stream says so, decide what to do with partial text, and never act on a partial tool call or partial JSON.

### [intermediate] You get 429 although you send few requests. Why? {#tokens-limit-q}

Limits also count input and output tokens, so a few large requests can use them up. Short bursts and sudden jumps in traffic can also be refused. Read the rate limit headers, send less, cap concurrency and smooth the traffic.

### [deep] How does prompt caching work and why might it never hit? {#cache-q}

The provider reuses the exact matching start of earlier requests. It misses if anything near the start changes, such as a timestamp, a different tool order or unsorted JSON, if the prompt is below the minimum size, or if calls are further apart than the lifetime. Check the cache read count in the usage.

### [deep] Where can retries multiply, and why does it matter for a model? {#multiply-q}

The SDK, your code, a gateway, a queue and the user can each retry. Three layers of three attempts is 27 calls, each billed in tokens, against a service that is already struggling. Retry in one layer, set a total budget and measure the attempts.

### [coding] Retry a model call with backoff, a deadline and a fallback {#coding-retry}

Explain these points:

- Retry only retryable statuses.
- Use `retry-after` when present, otherwise exponential backoff with jitter.
- Stop at a maximum number of attempts or at the deadline.
- Fall back only for errors that could have passed, and let a bad request fail.
- Make sure the SDK is not also retrying underneath.
