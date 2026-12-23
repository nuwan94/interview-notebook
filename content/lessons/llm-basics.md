---
title: How LLMs work, for engineers
nav: How LLMs work
slug: llm-basics
summary: What a language model does when you call it, explained for a developer, tokens and how to count them, the context window and what fills it, why a model has no memory between calls, sampling and temperature, why the same question gives different answers, stop reasons, hallucination, cost per call and latency, the limits you design around, Java examples for sampling and cost, a bank example, and interview questions.
tags: [AI engineering, LLM, Tokens, Context window, Temperature, Cost, Latency, Java]
order: 201
topic: AI engineering / Foundations
updated: 2026-12-23
subnav: true
---

You do not need the maths of neural networks to build with a language model. You do need to know what goes in, what comes out, what it costs and where it fails. This lesson covers that. Expect questions like these:

- What is a token, and why should you care?
- What is a context window?
- Does a model remember the last conversation?
- What does temperature do?
- Why does the same prompt give different answers?
- Why does a model state false things with confidence?
- How do you estimate the cost of a feature before you build it?

Start by doing the model's job. Pick each next word yourself, or let chance pick, and write the same answer a few times.

```demo
name: be-the-model
```

> **One sentence to remember:** *A model predicts the next token from the text you send, so it knows only what is in that text and its training.*

## What a model does {#what}

A **large language model** (LLM) is a program that has learned, from a very large amount of text, which piece of text is likely to come next.

When you call it:

1. You send text: your instructions, the conversation and any documents.
2. The model gives a score to every possible next piece of text.
3. One piece is picked.
4. That piece is added to the text, and the model goes again.
5. It stops when it decides the answer is finished, or when it reaches a limit you set.

So an answer is built one small piece at a time. This is why you can **stream** it: you can show the first words while the rest is still being made.

The model does not look anything up, run code or check facts while it does this. If you want any of that, your program has to give it a tool and run the tool for it.

## Tokens {#tokens}

A **token** is the unit a model reads and writes. It can be a whole word, part of a word, a punctuation mark or a space with a word. "Unbelievable" may be several tokens. "The" is usually one.

Tokens matter because you **pay per token**, and every limit is counted in tokens.

- As a rough guide, one token is about 3.5 characters of English on recent Claude models. Other models differ, and other languages and source code differ too.
- The same text can give a different count on a different model. Do not reuse a count after you change model.
- For a real number, ask the provider. The Claude API has a token counting endpoint you can call before sending a request. It returns an estimate.
- After a call, the response tells you how many **input** and **output** tokens were used. Record both.

## The context window {#context}

The **context window** is the most a model can work with in one request. It holds everything together:

- your system instructions
- the whole conversation so far
- documents you attach
- the definitions of your tools and the results they return
- the answer the model is writing, including any hidden reasoning (**thinking**)

Current large models have windows of hundreds of thousands to about a million tokens. The numbers change with each model, so read them from the provider's model page.

Two things happen at the edge:

- If the input alone is too big, the request is **rejected**.
- If the answer fills the window while being written, it is **cut off**, and the response says why.

A big window is not a reason to fill it. Quality tends to drop as the context grows, and every token is paid for on every call. Send what the task needs.

## A model has no memory {#memory}

Each call is separate. The model does not remember your last request.

A chat seems to remember because the program **sends the whole conversation again** every time. So turn 20 of a chat sends turns 1 to 19 as input, and you pay for them again.

That gives you three jobs:

- Store the conversation yourself.
- Decide what to send: all of it, the last few turns, or a summary.
- Watch the input size, because it grows with every turn.

A provider may offer [prompt caching](lesson:calling-models-reliably#caching), which makes a repeated start of a request much cheaper. It does not give the model memory.

Send a few messages and watch what each one costs:

```demo
name: context-tank
```

## Sampling and temperature {#sampling}

At each step the model has a score for every possible token. **Sampling** is how one gets picked.

**Temperature** controls how adventurous the pick is:

- **Low** temperature makes the top choice much more likely. Answers are steadier.
- **High** temperature flattens the odds, so less likely choices appear more often.

Here it is in Java. The scores are made up, and a real model has many thousands of tokens to choose from:

```java
static Map<String, Double> probabilities(Map<String, Double> scores, double temperature) {
    Map<String, Double> result = new LinkedHashMap<>();
    double total = 0;
    for (var e : scores.entrySet()) {
        double weight = Math.exp(e.getValue() / temperature);
        result.put(e.getKey(), weight);
        total += weight;
    }
    double sum = total;
    result.replaceAll((token, weight) -> weight / sum);
    return result;
}

var scores = new LinkedHashMap<String, Double>();
scores.put("blocked", 3.0);   // "Your card has been ..."
scores.put("frozen", 2.0);
scores.put("sent", 1.0);
```

```text
t=0.2  blocked=0.99  frozen=0.01  sent=0.00
t=1.0  blocked=0.67  frozen=0.24  sent=0.09
t=2.0  blocked=0.51  frozen=0.31  sent=0.19
```

Move the slider, then pick 20 times at a low and a high temperature:

```demo
name: temperature-lab
```

**Check your model before you use this setting.** Many providers and older models let you set temperature. The newest Claude models do not: they reject a non-default `temperature`, `top_p` or `top_k` with an error. On those you steer the behaviour with your instructions, and with a fixed output shape when you need one.

## Why answers vary {#variation}

The same prompt can give different answers, because a token is picked from probabilities. One different pick early on changes everything after it.

Even temperature 0, where a model allows it, does **not** promise the same output every time.

So design for variation:

- Never compare a model's answer with one exact expected string in a test. Check the facts and the shape, over many cases.
- When a program must read the answer, ask for a fixed structure and validate it.
- When the same input must always give the same result, store the first result and reuse it, or do not use a model for that step.

## Why it stopped {#stop}

Every response says why the model stopped. Read it before you use the text.

| Stop reason | What it means | What to do |
|---|---|---|
| `end_turn` | Finished normally | Use the answer |
| `max_tokens` | Hit your output limit | The answer is incomplete, so do not use it as complete |
| `tool_use` | It wants you to run a tool | Run it and send the result back |
| `refusal` | It declined | Handle it as an outcome, not as a crash |
| `model_context_window_exceeded` | The window filled up | Send less |

These are the Claude API names. Other providers use other names for the same ideas. Note that a cut-off or refused answer can arrive as a **successful** HTTP response.

## Hallucination {#hallucination}

A model can state something false in the same confident tone as something true. This is called **hallucination**. It happens because the model produces likely text, and likely is not the same as true.

It is most common for:

- exact figures, dates, names and references
- things that happened after the model's training ended
- private facts it never saw, such as your customer's balance

What helps:

- Put the facts in the request, and tell the model to answer only from them.
- Say what to do when the answer is not there: "say you do not know".
- Ask for the source, then check in code that the source exists.
- Get live data with a tool, not from the model's memory.
- Keep a person in the loop when a wrong answer costs money.

None of these removes the problem. They make it rarer and easier to catch.

## Cost and latency {#cost}

You pay for **input tokens** and **output tokens** at different prices. Output usually costs several times more. Hidden reasoning is billed as output.

Estimate before you build:

```java
record Price(double inputPerMillion, double outputPerMillion) {
    double of(long inputTokens, long outputTokens) {
        return (inputTokens * inputPerMillion + outputTokens * outputPerMillion) / 1_000_000;
    }
}

var price = new Price(2.00, 10.00);          // example prices in dollars
double one = price.of(6_000, 500);           // 0.017
double perDay = one * 100_000;               // 1700.00
```

The prices are an example. Keep real ones in configuration, because they change.

Output is a small share of the tokens here, and a much larger share of the money:

```demo
name: cost-sim
```

**Latency** has two parts you should measure separately:

- **Time to first token:** how long before anything appears. Streaming makes this what the user feels.
- **Total time:** grows with the length of the answer.

To lower both cost and time: send less, ask for shorter answers, use a smaller model where it is good enough, and cache the parts that repeat.

## An example for a bank {#bank}

A bank wants a helper that answers questions about card fees.

| Question | Decision |
|---|---|
| What does it know? | Not the bank's current fees. Send the fee document with each question |
| What goes in the context? | Instructions, the fee section, the last few turns |
| What must not be guessed? | A customer's own balance or charges. Get them with a tool |
| How is a wrong answer handled? | It quotes the section it used, and the code checks that the section exists |
| What if it does not know? | It says so and offers a person |
| What does it cost? | Input and output tokens per call times calls per day, checked before launch |

## Common mistakes {#mistakes}

- Thinking the model remembers earlier calls.
- Sending every document "just in case".
- Using a cut-off answer because the HTTP status was 200.
- Testing for one exact string.
- Trusting a figure or a reference that the model produced.
- Setting temperature on a model that rejects it.
- Reusing token counts or prices after changing model.

## Related pieces {#related}

- [Prompting and structured output](lesson:prompting-structured-output#parts): how to ask, and how to read the answer.
- [Calling a model reliably](lesson:calling-models-reliably#timeouts): timeouts, retries, streaming and limits.
- [Resilience in microservices](lesson:microservice-resilience#timeouts): timeouts, retries and fallbacks for any remote call, including a model.

## Cheat sheet {#cheatsheet}

| Idea | In one line |
|---|---|
| Token | The unit you read, write and pay for |
| Context window | Everything in one request plus the answer |
| Memory | None. You resend what the model should know |
| Temperature | How adventurous the next pick is. Not on every model |
| Variation | Normal. Check meaning and shape, not exact text |
| Stop reason | Read it before using the answer |
| Hallucination | Likely is not true. Supply facts and check |
| Cost | Input and output tokens, priced separately |
| Latency | Time to first token, then total time |

## Interview questions {#questions}

### [basic] What is a token? {#token-q}

The unit a model reads and writes: a word, part of a word or punctuation. You pay per token and limits are counted in tokens. Character rules of thumb are rough and differ by model and language, so use the provider's token counting for real numbers.

### [basic] What is a context window? {#window-q}

The most a model can work with in one request. It includes the instructions, the conversation, documents, tool definitions and results, and the answer being written. Input that is too large is rejected. A large window is still not free: you pay for every token and quality tends to drop as it grows.

### [basic] Does a model remember previous conversations? {#memory-q}

No. Each call is separate. An application gets the effect of memory by storing the conversation and sending it again, in full or in part. Cost therefore grows with the length of a chat, so you trim or summarise.

### [basic] What does temperature do? {#temperature-q}

It changes how the next token is picked. Low values favour the most likely token and give steadier answers. High values give more variety. Temperature 0 still does not guarantee identical output, and some current models do not accept the setting at all.

### [intermediate] Why does the same prompt give different answers, and how do you design for it? {#vary-q}

The next token is picked from probabilities, and one early difference changes the rest. Design for it: validate structure, test facts over a set of cases instead of one exact string, and store a result when the same input must give the same outcome.

### [intermediate] What is hallucination and how do you reduce it? {#hallucination-q}

False statements made with confidence, because the model produces likely text. Put the facts in the request, tell it to say when the answer is missing, fetch live data with tools, check cited sources in code and keep a person on costly decisions. It reduces the rate and does not remove it.

### [intermediate] The response was HTTP 200 but the answer is half a sentence. Why? {#cutoff-q}

The model hit a limit: most likely the output limit, or the context window filled. The stop reason says which. Treat it as incomplete, then raise the limit, ask for a shorter answer or send less input. A refusal can also arrive as a 200.

### [intermediate] How do you estimate the cost of an LLM feature? {#estimate-q}

Count input and output tokens for typical and large requests, multiply by the two prices, then by calls per day. Include hidden reasoning, retries, growing chat history and each pass of an agent loop. Check the estimate against the usage the API reports.

### [deep] A chat gets slower and more expensive the longer it runs. What do you do? {#long-chat-q}

The whole history is sent on every turn. Keep the last few turns in full and summarise older ones, drop large tool results once used, cache the stable start of the request, and set a size limit that triggers this. Test that summaries keep the facts the user relies on.

### [deep] When should you not use a language model? {#when-not-q}

When ordinary code can do the job exactly: arithmetic, lookups, fixed rules, anything that must give the same result every time or must never be wrong. Use the model for language, such as understanding a request or writing a reply, and keep the decisions in code.
