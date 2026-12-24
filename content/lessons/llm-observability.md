---
title: Observability for LLM apps
nav: LLM observability
slug: llm-observability
summary: Why a green dashboard says little about an AI feature, what to record for each model call, traces for agents, OpenTelemetry names for generative AI, tokens and cost by feature and version, quality signals in production, alerts, prompts and personal data in logs, a Java example, a bank example, and interview questions.
tags: [AI engineering, LLM, Observability, Tracing, OpenTelemetry, Cost, Privacy, Java]
order: 211
topic: AI engineering / Quality
updated: 2026-12-24
subnav: true
---

A normal service fails loudly: an error, a timeout, a stack trace. A model fails politely. It returns HTTP 200, on time, with a friendly and wrong answer. **Observability** for LLM apps means recording enough to see such failures and to explain them. Expect questions like these:

- What do you record for each model call?
- A customer got a wrong answer yesterday. How do you find out why?
- The bill doubled. Where do you look?
- How do you notice that quality is falling, when there are no errors?
- May you log the prompts?

```demo
name: all-green
```

> **One sentence to remember:** *Record every call so that you can answer three questions later: what did the model see, what did it cost, and was the answer good?*

If traces and spans are new to you, read [distributed tracing](lesson:distributed-tracing) first. This lesson adds what is special about models.

## What to record for each call {#record}

| Group | Fields | It answers |
|---|---|---|
| **Which call** | Trace ID, conversation ID, the provider's request ID | "Show me this one" |
| **Which version** | Prompt version, model that you asked for, model that answered, settings | "What changed on Wednesday?" |
| **How it went** | Total time, time to first token, stop reason, attempts, error type | "Why slow? Why cut off?" |
| **What it cost** | Input, cached and output tokens, price | "Who spends the money?" |
| **For whom** | Feature, customer group. Not a name | "Which part of the product?" |
| **Content** | Messages, tool inputs and results | "What did it see?" See [privacy](#privacy) |

Three fields are forgotten most often:

- **The prompt version.** Without it, nobody can connect a drop in quality with a change in the text.
- **The stop reason.** An answer that ended with `max_tokens` is cut off, and the HTTP status is still 200.
- **The provider's request ID.** Their support asks for it. The Claude API sends it in the `request-id` header.

## Read a trace {#trace}

One question to an [agent](lesson:agents) can be 20 model calls, 15 tool calls and 3 searches. A list of log lines does not help. A **trace** puts them in order, with one **span** for each part:

```demo
name: find-the-cause
```

The place where the bad sentence is *written* is rarely the place where the problem *began*. Read a trace from the start, and look for the first span whose output is wrong or missing.

So each span needs its input and its output. For a model call this is the full context, for a tool its arguments and result, and for a search the pieces it found, with their scores.

### Names from OpenTelemetry {#otel}

OpenTelemetry defines common names for this, so that tools from different makers understand your data. They are still marked as *in development* (December 2026) and can change:

| | Example |
|---|---|
| Span name | `chat claude-opus-5-6`: the operation and the model |
| Operations | `chat`, `execute_tool`, `invoke_agent`, `retrieval`, `embeddings` |
| Model | `gen_ai.request.model`, `gen_ai.response.model` |
| Tokens | `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens` |
| Cache | `gen_ai.usage.cache_read.input_tokens` |
| End | `gen_ai.response.finish_reasons` |

Two traps when you count tokens:

- **"Input tokens" is not the same everywhere.** On the Claude API, `input_tokens` counts only what was neither read from nor written to the cache. In OpenTelemetry, the input should include the cached tokens. If you copy the number, your totals are too low.
- **Do not add up all spans.** The span of an agent can hold the sum of the calls inside it. If you add both, you count twice.

## Follow the money {#cost}

A total tells you that something happened. Labels tell you where:

```demo
name: slice-the-bill
```

Watch these numbers:

- **Cost for each finished task**, and not for each call. A cheap call that must be repeated three times is not cheap.
- **Share of tokens read from the cache.** If it falls suddenly, somebody changed the start of the prompt.
- **The expensive end.** Average cost can look fine while 1 % of the runs loop for 80 turns. Look at the 95th and 99th percentile, and set a [limit](lesson:agents#stop) for each run.

Labels with few values, such as the feature or the model, belong in metrics. The conversation ID belongs only in traces and logs, because [every new value creates a new time series](lesson:spring-observability#metrics).

## Is the answer good? {#quality}

No error code tells you this. Collect weaker signals, and use several:

| Signal | Example | Careful |
|---|---|---|
| **Checks in code**, on every answer | Not valid JSON, an amount that is not in the source, empty search results | Cheap, but sees only the form |
| **A judge** on a sample | 2 % of the answers, "supported by the source?" | Costs money. [Compare it with people](lesson:evals#judge) |
| **What users do** | Ask the same again, copy the answer, change it, ask for a person | Needs interpretation |
| **What users say** | Thumbs down | Few people press it, mostly when they are angry |
| **People** who read | 20 answers each week | Slow, and finds what nobody expected |

Also watch the **input**. New kinds of questions, another language or longer documents can lower the quality although you changed nothing. This is called **drift**. The provider's model can be another reason, so ask for a fixed model version if there is one, and record which one answered.

A bad answer that you found becomes a new case in your [evals](lesson:evals). This closes the circle.

## Alerts {#alerts}

Wake somebody up only for things that need a person now:

- Error rate, or time for 95 % of the calls, above the limit for some minutes.
- Cost for one hour far above normal. A loop can burn a monthly budget in one night.
- Share of cut-off or refused answers suddenly higher.
- A safety check failed, even once.

Slow changes, such as two points less from the judge, belong in a weekly report. A single bad answer is not an alert, because models always produce some.

## Prompts and personal data {#privacy}

The content of the messages is the most useful data for debugging, and the most dangerous data to keep:

```demo
name: hide-the-names
```

- **Decide on purpose.** By the OpenTelemetry convention, content is *not* recorded unless you turn it on.
- **Store it separately** from the technical data: fewer people with access, encryption, and deletion after, for example, 30 days.
- **Keep the numbers longer.** Tokens, times and versions without content are harmless and useful for a year.
- **Mask before saving**, and know that masking is never complete.
- **Remember every copy.** Error trackers, tracing services and eval sets get the same texts. If a customer asks for deletion, you must find all of them.
- **Never log keys or tokens**, also not in tool arguments.

## The code {#code}

One wrapper around the model client records every call, also the failed ones. `Client` is your own interface:

```java
record Usage(long input, long cacheRead, long cacheWrite, long output) {
    long allInput() { return input + cacheRead + cacheWrite; }     // the Claude API reports them separately
}
record Reply(String text, String model, String stopReason, String requestId, Usage usage) {}
record Price(double input, double cacheRead, double cacheWrite, double output) {   // for one million tokens
    double of(Usage u) {
        return (u.input() * input + u.cacheRead() * cacheRead + u.cacheWrite() * cacheWrite + u.output() * output) / 1e6;
    }
}
record Labels(String traceId, String feature, String promptVersion, String model) {}
record CallRecord(Labels labels, String answeredBy, String requestId, long millis, String outcome,
                  Usage usage, OptionalDouble cost) {}
interface Client { Reply send(String prompt) throws Exception; }

static Reply observed(Client client, String prompt, Labels labels, Map<String, Price> prices,
                      Consumer<CallRecord> sink) throws Exception {
    long start = System.nanoTime();
    Reply reply = null;
    String outcome = "error";
    try {
        reply = client.send(prompt);
        outcome = reply.stopReason();                      // end_turn, max_tokens, refusal, ...
        return reply;
    } catch (Exception e) {
        outcome = "error:" + e.getClass().getSimpleName();
        throw e;                                           // recording never changes what the caller sees
    } finally {
        long millis = (System.nanoTime() - start) / 1_000_000;
        Usage usage = reply == null ? new Usage(0, 0, 0, 0) : reply.usage();
        Price price = prices.get(labels.model());
        OptionalDouble cost = reply == null || price == null
                ? OptionalDouble.empty() : OptionalDouble.of(price.of(usage));
        try {
            sink.accept(new CallRecord(labels, reply == null ? null : reply.model(),
                    reply == null ? null : reply.requestId(), millis, outcome, usage, cost));
        } catch (RuntimeException e) {
            System.err.println("could not record the call: " + e);   // a broken log must not break the answer
        }
    }
}
```

- **Unknown price means empty, not zero.** Otherwise a new model looks free.
- **No content in the record.** It is stored elsewhere, under the same trace ID.
- **The record is written in `finally`.** Failed calls are the ones you will look for.
- With Spring AI or an OpenTelemetry library, much of this comes ready-made. Feature and prompt version are yours to add.

## An example for a bank {#bank}

On Thursday, a team lead hears: "The assistant tells people the wrong fee."

1. **Find one case.** The customer's chat shows a conversation ID. The trace opens with it.
2. **Read from the start.** The search returned the fee page from 2025. The model quoted it correctly.
3. **How many?** All answers since Tuesday that used this page: 312.
4. **Why Tuesday?** On that day the search index was built again, from an old copy.
5. **Stop it.** Load the right page. Contact the customers with wrong information.
6. **Never again.** Two new eval cases, and a check that every page in the index has a date from this year.

Without the document IDs in the search span, the team would have changed the prompt for a week.

## Common mistakes {#mistakes}

- Watching only errors and speed.
- No prompt version in the data.
- Logging the answer but not what the model saw.
- Adding the tokens of an agent and of its calls.
- A price of zero for an unknown model.
- Full prompts in the normal log, forever, readable by everybody.
- An alert for each bad answer, until nobody reads alerts.
- Data that nobody looks at. Plan half an hour each week for reading real answers.

## Related pieces {#related}

- [Distributed tracing](lesson:distributed-tracing): traces, spans, sampling and OpenTelemetry.
- [Evals](lesson:evals): testing before the release, with cases found in production.
- [Cost and latency engineering](lesson:ai-cost-latency): what to do with the expensive calls that you found.
- [Calling a model reliably](lesson:calling-models-reliably#observe): stop reasons, retries and request IDs.
- [Spring observability](lesson:spring-observability): metrics, logs and alerts in Java.

## Cheat sheet {#cheatsheet}

| Idea | In one line |
|---|---|
| Polite failure | HTTP 200 and a wrong answer |
| Always record | Version, stop reason, tokens, time, request ID |
| Trace | All calls of one task, in order |
| First cause | The earliest span with a wrong output |
| Cost | For each finished task, by feature and version |
| Cache share | A sudden fall means the prompt start changed |
| Quality signals | Code checks, a judge, users, people |
| Drift | The questions change, and your prompt does not |
| Content | Separate store, masked, few readers, deleted soon |

## Interview questions {#questions}

### [basic] What is different about monitoring an LLM app? {#different-q}

A bad answer is not an error. The status is 200 and the time is normal. So besides errors and speed I need the versions, tokens and cost, the stop reason, and signals for quality, such as checks in code and a judge on a sample.

### [basic] What do you record for each model call? {#record-q}

Trace ID and request ID, feature, prompt version, the model, time, attempts, stop reason, tokens with the cached part, and cost. The content goes to a separate store with stricter access and a short lifetime.

### [basic] What is a trace of an agent run? {#trace-q}

All steps of one task in order: each model call, tool call and search is a span with its input, output, time and cost. It shows how the agent reached its answer.

### [intermediate] A user reports a wrong answer. How do you investigate? {#investigate-q}

I open the trace of this conversation and read it from the start. I look for the first span whose output is wrong: a search that returned an old page, a tool that failed quietly, or a model call that ignored correct facts. Then I check how many other answers have the same cause, repair it there, and add the case to the evals.

### [intermediate] The cost doubled, with the same traffic. Where do you look? {#cost-q}

I split the cost by feature, model, prompt version and day until one group stands out. Typical reasons are a broken prompt cache, longer inputs, a switch to a larger model, more retries, or agents that need more turns. The share of cached tokens and the tokens for each task show which one it is.

### [intermediate] May you log prompts and answers? {#privacy-q}

Only with a purpose, a legal basis and a limit. I keep technical data and content apart. The content is masked before it is saved, few people can read it, and it is deleted after a short time. Masking finds numbers but not every personal detail, so it does not replace the other measures.

### [deep] How do you notice falling quality in production? {#quality-q}

With several weak signals together. Code checks run on every answer, for example "every amount appears in the source". A judge that I have compared with people rates a random sample every day. Users give signals when they repeat a question or ask for a person. I look at these by prompt version, model and topic, because a total hides a lot. And I compare the questions with those of last month: often the input has changed and not the system.

### [deep] Design observability for an agent platform with many teams. {#platform-q}

One shared client or gateway records every call, so no team can forget it. The names follow OpenTelemetry, with required labels for team, feature and prompt version. Metrics hold only labels with few values. Traces are sampled, but failed, expensive and badly rated runs are always kept. Content goes to a separate store with access for each team and automatic deletion. Each team sees its cost, limits and quality signals, and has a budget with an alert. Finally there is a short way from a bad trace to a new eval case, because that is what improves the product.

### [coding] Write a wrapper that records every model call {#coding-wrapper}

Explain these points:

- Measure and record in `finally`, so failures are recorded too.
- Pass the exception on, and never let the recording break the answer.
- Add cached tokens to the input, and use the right price for each kind.
- An unknown price is empty and not zero.
- Labels for feature and prompt version, no content.
