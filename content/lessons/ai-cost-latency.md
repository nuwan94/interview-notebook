---
title: Cost and latency engineering
nav: Cost and latency
slug: ai-cost-latency
summary: Where the money and the seconds of a model call go, which changes help most, prompt caching with its break-even, sending less, choosing model and effort, batches at half the price, faster first words, running steps in parallel, saved answers and their danger, a Java example, a bank example, and interview questions.
tags: [AI engineering, LLM, Cost, Latency, Prompt caching, Batch, Streaming, Java]
order: 214
topic: AI engineering / Safety and production
updated: 2026-12-24
subnav: true
---

A demo that costs 9 cents and takes 15 seconds is impressive. The same feature for 100,000 questions a day costs 9,000 dollars a day, and customers leave before the answer comes. This lesson is about making it cheaper and faster **without making it worse**. Expect questions like these:

- An AI feature is too expensive. What do you do first?
- What makes an answer slow?
- How does prompt caching pay off?
- When do you use a batch?
- Is it safe to save and reuse answers?

```demo
name: two-changes
```

> **One sentence to remember:** *Measure first, then send less, reuse what repeats, and let only those wait who can.*

## Measure first {#measure}

Most teams guess, and most guesses are wrong. Look at the parts of one typical answer, with numbers from [your traces](lesson:llm-observability#cost):

- fixed input: rules, tool definitions, examples,
- changing input: documents, conversation, tool results,
- output, and the hidden thinking, which is billed as output,
- repeated calls: retries, turns of an agent, checks.

Then use the right number to compare: **cost for each finished task**. A model at half the price that needs three attempts is more expensive.

And have an [eval](lesson:evals) ready before you change anything. Every idea below can make answers worse, and without an eval you will not notice.

## What to try, in this order {#order}

| | Change | Risk for quality |
|---|---|---|
| 1 | Use the prompt cache | None |
| 2 | Send less: fewer documents, shorter tool results | Small, often it gets *better* |
| 3 | Move work that can wait into a batch | None |
| 4 | Stop useless calls: retries, extra turns, double checks | Small |
| 5 | Less thinking (effort) | Test it |
| 6 | A smaller model, for all or for the easy part | Test it well |

The first three cost only engineering time. Do them before you argue about models.

## Prompt caching {#caching}

[How the cache works](lesson:calling-models-reliably#caching) is covered elsewhere. Here is when it pays. Example prices for Claude Opus 5.6 in December 2026, for a million input tokens:

| | Price | Compared with normal input |
|---|---|---|
| Normal input | $4.00 | 1 × |
| Write to the cache, lives 5 minutes | $5.00 | 1.25 × |
| Write to the cache, lives 1 hour | $8.00 | 2 × |
| Read from the cache | $0.20 | 0.05 × |

With 5 minutes, you pay 0.25 more once and save 0.95 at each reuse. So **one reuse is enough**. With 1 hour, the write costs 1 more, so you need **two**.

If your first users in the morning always meet a cold cache, fill it in advance. On the Claude API, a request with `max_tokens: 0` writes the cache and produces no answer.

## Send less {#less}

- **Documents:** the best 4 pieces after [sorting again](lesson:rag) are often better than 14.
- **Tool results:** return the 5 fields that matter, and not the whole record.
- **History:** [summaries and notes](lesson:context-memory) instead of 60 old messages.
- **Tools:** only those that this task needs.
- **Pictures:** make them smaller before sending, if the detail is not needed.

Shorter answers save time more than money in many apps, because the input is often much larger. In your app it may be the other way round. Measure.

## Model and effort {#model}

Prices differ by a factor of 40 between a small and a large model. Two ways to use this:

- **A router** sends easy requests to the small model ([workflows](lesson:ai-workflows#router)).
- **A cascade** asks the small model first, checks the answer, and asks the large one only if the check fails. It works when the check is cheap and reliable, such as a schema or a sum.

Many models also have a setting for how much they think. On the Claude API it is called **effort**, from `low` to `max`, and it affects thinking, text and tool calls. Before you build a router, try the better model with less effort. It is one line, there is only one model to test, and the cache is not divided.

## Work that can wait {#batch}

```demo
name: who-can-wait
```

A **batch** takes many requests at once and returns the results later. On the Claude API it costs half. Most batches finish within an hour, but only 24 hours are promised, and what is not finished by then expires. So plan for failed and missing results, and give each request your own ID, because results can come in another order.

## Faster answers {#latency}

```demo
name: where-the-seconds-go
```

The time has three parts:

1. **Before the model:** search, checks, database. Often forgotten, and often easy to run in parallel.
2. **Time to first token:** the network, a queue at the provider, reading the input. The cache makes reading faster. Thinking comes before the first visible word.
3. **Writing:** one token after another. Twice as many words take twice as long.

What helps:

- **Stream.** The total time stays the same, but the user reads after 2 seconds and not after 12.
- **Ask for less text**, and put the answer first and the explanation after it.
- **Fewer round trips.** Three tool calls [in one turn](lesson:tool-use#parallel) are faster than three turns.
- **Do things at the same time**, for example a safety check and the search. Throw the result away if the check fails.
- **Show progress.** "Reading your contract…" makes 8 seconds acceptable.
- **Set a longest time.** The slowest 1 % of the calls ruins the impression. Decide what happens after, for example, 20 seconds.

Some providers sell speed. Fast mode for Claude Opus 5.6 costs twice as much, and it is not available in batches. That can be right for a person who waits, and never for a job at night.

**Cost and time do not always go together.** A batch is cheap and slow. Parallel calls are faster and not cheaper. Know which of the two is your problem.

## Saved answers {#saved}

The cheapest call is the one you do not make. If the same question comes often, save the answer. **The same** is the hard part:

```demo
name: close-enough
```

- **Exactly the same input:** safe, and useful for classification, translation or the summary of one document.
- **Similar input** (*semantic cache*): dangerous. A small word changes the meaning, and the error looks like a normal answer. Use it only for general questions, with a high limit, and test it with pairs that look alike and mean different things.
- **The key must contain everything that changes the answer:** the release, the documents' version, the language, and the rights of the user. Otherwise Ada sees an answer that was written for somebody else.
- **Personal questions are never shared.**

For the ten most common questions, a normal help page is even better.

## The code {#code}

An exact cache in front of the model. Two equal questions at the same moment lead to one call:

```java
record Key(String release, String docsVersion, String language, String audience, String question) {
    static Key of(String release, String docsVersion, String language, String audience, String question) {
        // only harmless differences: spaces and capital letters
        return new Key(release, docsVersion, language, audience,
                question.strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT));
    }
}

static final class AnswerCache {
    private record Entry(CompletableFuture<String> answer, long expires) {}
    private final ConcurrentHashMap<Key, Entry> entries = new ConcurrentHashMap<>();
    private final long lifeMillis;
    private final LongSupplier clock;

    AnswerCache(Duration life, LongSupplier clock) { this.lifeMillis = life.toMillis(); this.clock = clock; }

    String get(Key key, Supplier<String> model) {
        var mine = new CompletableFuture<String>();
        long now = clock.getAsLong();
        Entry entry = entries.compute(key, (k, old) ->
                old != null && old.expires() > now ? old : new Entry(mine, now + lifeMillis));
        if (entry.answer() != mine) return entry.answer().join();   // somebody else asks, or has asked
        try {
            String answer = model.get();
            mine.complete(answer);
            return answer;
        } catch (RuntimeException e) {
            entries.remove(key, entry);                             // never keep a failure
            mine.completeExceptionally(e);
            throw e;
        }
    }
}
```

- **`audience`** is a group with the same rights, such as "public". For personal data there is no key, because such answers do not go through this cache.
- **The release is in the key.** A new prompt starts with an empty cache, and a rollback finds its old answers.
- **Failures are removed**, so that the next question tries again.
- In production, use a library such as Caffeine, which also limits the size. With several servers, use [Redis](lesson:redis-caching).

## An example for a bank {#bank}

The assistant costs $26,000 a month, and the first word needs 7 seconds.

| Finding | Change | Result |
|---|---|---|
| 55 % of the money is the same 9,000 tokens of rules and tools | The date moved from the first line to the end, cache switched on | −$12,800 |
| 14 document pieces for each question | A reranker, then 5 pieces | −$3,100, and quality +2 points |
| Conversation summaries for the archive | Batch at night | −$1,200 |
| A check of the question, before the search | Both at the same time | −0.9 s |
| High effort for all questions | Medium. The eval shows no difference | −$2,000 and −2.5 s |
| Smaller model for everything | Eval: complaints −9 points | **Not done** |

Now it costs $6,900, and the first word comes after 3.6 seconds. The last line is as important as the others: they had a number that allowed them to say no.

## Common mistakes {#mistakes}

- Starting with a smaller model.
- Changing things without an eval.
- Looking at the price for each call and not for each finished task.
- A date or a user name in the first line, so nothing is cached.
- Paying the full price for work at night.
- Reusing answers for similar questions with a low limit.
- A shared cache without rights in the key.
- Looking at the average time and not at the slowest calls.

## Related pieces {#related}

- [Calling a model reliably](lesson:calling-models-reliably#caching): how the prompt cache and streaming work.
- [Observability for LLM apps](lesson:llm-observability#cost): finding the expensive calls.
- [Workflows and multi-agent systems](lesson:ai-workflows#router): routers and parallel calls.
- [Prompting, RAG or fine-tuning?](lesson:fine-tuning): when an own small model pays off.
- [Caching with Redis](lesson:redis-caching): expiry and invalidation in general.

## Cheat sheet {#cheatsheet}

| Idea | In one line |
|---|---|
| First step | Measure the parts of one answer |
| Right number | Cost for each finished task |
| Prompt cache | Pays off after one reuse (5 minutes) or two (1 hour) |
| Send less | Often cheaper *and* better |
| Batch | Half the price, up to 24 hours |
| Effort | One line, try it before a router |
| First word | Before the model, reading, thinking |
| Total time | Grows with the length of the answer |
| Streaming | Feels faster, takes the same time |
| Similar questions | A saved answer can be politely wrong |

## Interview questions {#questions}

### [basic] What do you pay for when you call a model? {#pay-q}

For input and output tokens, and output costs several times more. Hidden thinking counts as output. Cached input is much cheaper, and writing to the cache a little more expensive. In many apps, the input is still the largest part, because it is so much longer.

### [basic] Why does streaming help, if the total time is the same? {#stream-q}

Because people judge by the first reaction. With streaming they start to read after one or two seconds. The rest arrives while they read.

### [basic] When do you use a batch? {#batch-q}

When nobody is waiting: monthly letters, sorting old data, evals at night. It costs half on the Claude API. Results can take up to 24 hours, so it does not fit a chat or a check before a payment.

### [intermediate] Your AI feature costs too much. What do you do? {#cost-q}

I measure the parts of a typical answer and the cost for each finished task. Then I take the changes without risk first: prompt cache, less input, batches for work that can wait. After that I test less effort and a smaller model with an eval. I stop when the next change costs quality.

### [intermediate] When does prompt caching pay off? {#cache-q}

When the start of the prompt is long, stays exactly the same, and comes again before it expires. With the Claude prices of today, a write costs 1.25 times the normal input and a read 0.05 times, so it pays off after one reuse within 5 minutes. For the 1 hour version it is two. It does not help when something at the start changes each time.

### [intermediate] What is a semantic cache, and what is its danger? {#semantic-q}

It saves answers and reuses them for questions with a similar meaning, measured with embeddings. The danger is that similar is not the same: "abroad" and "at home" are close, and the answers differ. Such an error looks like a normal answer. I use it only for general questions, with a high limit and tests with tricky pairs.

### [deep] The first word takes 9 seconds. How do you get below 3? {#latency-q}

I look at a trace and split the time. Before the model: run search and checks in parallel, and remove slow calls. Reading: shorter input and the prompt cache. Thinking: less effort for simple questions, because it comes before the first visible word. Then streaming, so writing no longer counts. For agents, fewer turns and parallel tool calls. If it is still slow, I show progress, or try a smaller or faster model with an eval. I check the slowest 5 % and not only the average.

### [deep] When is a more expensive model cheaper? {#model-q}

When I count finished tasks. The better model may need one attempt and not three, fewer turns as an agent, less correction by people, and less effort. I run both on the same tasks and compare total cost, time and success. The comparison is only fair with the cache switched on and with the price of failures included, for example a call to the hotline.

### [coding] Write a cache for model answers {#coding-cache}

Explain these points:

- The key holds the release, the version of the documents, the language and the rights.
- Only harmless differences are removed from the question.
- Two equal questions at the same time lead to one call.
- Failures are not kept, and entries expire.
- Personal answers do not go into a shared cache.
