---
title: Prompt and release management
nav: Prompt releases
slug: prompt-releases
summary: Why a prompt is part of a release, what belongs in one version, where prompts should live, templates without holes, reviewing a prompt change, testing it in the pipeline, giving a new version to some customers first, stopping and rolling back, moving to a new model, a Java example, a bank example, and interview questions.
tags: [AI engineering, LLM, Prompts, Release, Canary, Rollback, Versioning, CI/CD, Java]
order: 212
topic: AI engineering / Quality
updated: 2026-12-24
subnav: true
---

One changed sentence in a prompt can change every answer of your product. No compiler complains, and no test turns red by itself. So a prompt change needs the same care as a code change: a version, a review, a test, a careful start and a way back. Expect questions like these:

- Where do you keep prompts, and who may change them?
- What belongs to one version?
- How do you test a prompt change before customers see it?
- The new version is bad. How do you go back?
- The provider switches off your model. What do you do?

```demo
name: roll-it-back
```

> **One sentence to remember:** *Release the prompt, model, settings, tools and parsing code as one tested package, first to a few customers, with a way back.*

## What is one version? {#version}

An answer is made by many parts together. Change one, and the behaviour changes:

| Part | Example of a surprise |
|---|---|
| Prompt text and examples | "Be brief" also shortens the safety warning |
| Model | A new model follows the same words more literally |
| Settings | Effort, longest answer, temperature |
| Tools and their descriptions | A renamed tool that the prompt still mentions |
| Output schema and the code that reads it | A field with a new name |
| Search index and document pieces | New cutting, other pieces |

Give the whole package **one version number**, and save it with [every call](lesson:llm-observability#record). A version never changes after its release. A correction is a new version.

The search index is often too large to copy for each version. Then record which index was used, and keep the last good one for some days.

## Where prompts live {#where}

| | In the code repository | In a prompt store |
|---|---|---|
| Change | Pull request and deployment | Saved in a tool, live without a deployment |
| Good | One history for prompt, tools and code. Review and tests are already there | Experts without Git can work on the text. Fast |
| Bad | Slower, and needs a developer | Prompt and code can drift apart. Easy to skip the tests |

**Start with the repository.** Keep each prompt in its own file, not in the middle of a Java string, so that differences are easy to read.

If you use a store, it needs the same rules: fixed versions, a review by a second person, tests before the release, rights, and a log of who changed what. And the application must still work when the store is down, for example with the last version that it loaded.

A text field in production that anybody can edit is not a prompt store. It is an open door.

## Templates {#templates}

Most prompts have places for data. A place that stays empty gives no error:

```demo
name: fill-in-the-blanks
```

- **Fail on missing values**, before the call.
- **Mark data as data**, for example with tags, and remember that a customer's text can contain anything ([prompt injection](lesson:prompting-structured-output#data)).
- **Keep logic out of the template.** A prompt with ten `if` blocks is ten prompts that nobody has tested.
- **Fixed text first, changing data last**, so the [prompt cache](lesson:calling-models-reliably#caching) works.
- **Test the finished text.** Save an example of the complete prompt in the repository. A review then shows what the model really gets.

## Review and test a change {#test}

A good description of a prompt change answers three questions: which failure does it repair, what else could it change, and what do the numbers say?

A pipeline for prompts:

1. **Unit tests**, seconds: templates render, schemas and tools exist, the prompt fits the limit.
2. **A small eval**, minutes, on every pull request: 30 to 50 important cases.
3. **The full eval**, before the release: all groups, several runs, compared with the version that is live now.
4. **A person reads** the answers that changed. Not only the score.

[Evals](lesson:evals#compare) explains how to compare fairly. Change **one thing at a time**. If you change the model and the prompt together and the score falls, you do not know why.

Prompts also grow. Every incident adds a sentence, and nobody dares to remove one. From time to time, delete a rule and run the eval. If nothing gets worse, leave it out.

## Give it to a few first {#rollout}

Tests never contain everything that customers write. So let the new version meet the real world in small portions:

| Way | What happens | Good for |
|---|---|---|
| **Shadow** | Real questions go to both versions. Customers see only the old answer | New models. Costs double. Tools must not act |
| **Canary** | 1 %, 5 %, 25 %, 100 % get the new version | Every normal release |
| **A/B test** | Half and half for weeks, with a goal such as "problem solved" | Learning which one is really better |

[Deployment strategies](lesson:deployment-strategies#canary) explains these in general. For assistants, one more thing matters:

```demo
name: who-gets-it
```

Decide by customer, with a hash of the customer number. The same person then always gets the same version, and nobody who has the new version falls back when the share grows. Put the name of the release into the hash. Otherwise the same people are the first ones every time.

## Stop and go back {#rollback}

```demo
name: how-far-it-spreads
```

Write the stop rules **before** the start: for example more than 3 % invalid answers, 20 % more cost, or any broken safety rule. Let a program watch them. Judge scores take longer, so stay on a small share until enough of them exist.

Going back must be a switch, not a deployment. The old package stays loaded, and a configuration value chooses the version. Try it on a quiet day.

Three things do not go back by themselves:

- **Long conversations.** The history contains answers of the new version. Finish them with the version they started with, if you can.
- **Saved data**, such as summaries or [memories](lesson:context-memory#long-term) that the new version wrote.
- **The prompt cache.** The old prompt starts cold, so the first calls are slower and cost more.

## When the model changes {#models}

Models do not live forever. Providers announce an end date, and after this date calls fail. On the Claude API, Anthropic gives at least 60 days' notice for public models, and a retired model returns `404`.

- **Use a fixed version of a model**, and never "the latest". On the Claude API, every model ID is a fixed snapshot, except the old short names from before the 4.6 generation, which can move.
- **Keep the model ID in one place**, not in 14 files.
- **Know what you use.** A list of features and their models, and somebody who reads the provider's emails.
- **Plan the change like a release:** first the same prompt with the new model, then adjust. A prompt often contains workarounds for weaknesses that the new model no longer has.
- **Read the migration guide.** Settings can disappear. Some current Claude models refuse `temperature`, for example.
- **Test a second provider** if your product cannot stop. The [fallback](lesson:calling-models-reliably#fallback) needs its own prompt and its own eval.

## The code {#code}

A package with everything that belongs together, a template that refuses holes, and a stable choice for each customer:

```java
record Release(String version, String model, int maxTokens, String template, Set<String> tools) {
    private static final Pattern HOLE = Pattern.compile("\\{\\{(\\w+)}}");

    String render(Map<String, String> values) {
        Set<String> missing = new TreeSet<>();
        String text = HOLE.matcher(template).replaceAll(m -> {
            String value = values.get(m.group(1));
            if (value == null || value.isBlank()) missing.add(m.group(1));
            return Matcher.quoteReplacement(value == null ? "" : value);   // a "$" in the data stays a "$"
        });
        if (!missing.isEmpty()) throw new IllegalArgumentException(version + " needs " + missing);
        return text;
    }
}

/** stable: for everybody. next: for some customers. percent = 0 is the way back. */
record Rollout(Release stable, Release next, int percent) {
    Release forCustomer(String customerId) {
        return bucket(next.version() + ":" + customerId) < percent ? next : stable;
    }

    /** Always the same number from 0 to 99 for the same text, on every server. */
    static int bucket(String text) {
        CRC32 crc = new CRC32();
        crc.update(text.getBytes(StandardCharsets.UTF_8));
        return (int) (crc.getValue() % 100);
    }
}
```

- **Values are inserted once.** If a customer writes `{{fees}}`, it stays normal text, because the result is not searched again.
- **The hash needs no database.** Every server comes to the same result.
- **`percent` comes from configuration** that can be changed without a deployment. Set it to 0, and everybody has the old version again.
- **Do not use `Math.random()`** here. The customer would change versions with every message.

## An example for a bank {#bank}

The assistant should explain fees in simpler words.

| Step | What happens |
|---|---|
| Change | Prompt version 15, as a pull request. It names the 12 complaints that it should repair |
| Small eval | One case fails: the new text forgets to mention the exchange rate. Repaired |
| Full eval | "Fees" from 81 % to 90 %. No other group falls by more than 1 point |
| Second person | Somebody from the legal team reads 40 changed answers, because fee information is regulated |
| 5 % for one day | Invalid answers and cost are normal. More people ask "are you sure?" |
| Decision | Stay at 5 %, read these chats. The answers no longer name the source. Version 16 adds it |
| Two days later | 25 %, then 100 %. Version 14 stays ready for two weeks |

Every version, its tests and the approval are kept, so the bank can show later what its assistant said and why.

## Common mistakes {#mistakes}

- Changing a prompt directly in production, "only one word".
- Rolling back the prompt alone.
- A version number for the text, but not for the model and tools.
- Changing the model and the prompt at the same time.
- Choosing the version anew for each message.
- A canary without written stop rules.
- Reading the email about the end of a model four weeks too late.
- Prompts that only grow.

## Related pieces {#related}

- [Prompting and structured output](lesson:prompting-structured-output): writing the prompt itself.
- [Evals](lesson:evals): the test before the release.
- [Observability for LLM apps](lesson:llm-observability): the numbers during the release.
- [Deployment strategies](lesson:deployment-strategies): canary, shadow traffic and feature flags in general.

## Cheat sheet {#cheatsheet}

| Idea | In one line |
|---|---|
| Release package | Prompt, model, settings, tools, parser: one number |
| Fixed versions | A correction is a new version |
| Repository first | Review, history and tests are already there |
| Template | Fail on a missing value |
| One change at a time | Otherwise nobody knows the reason |
| Sticky choice | Hash of release and customer |
| Stop rules | Written before, watched by a program |
| Way back | A switch and not a deployment |
| End of a model | Plan it, 60 days are short |

## Interview questions {#questions}

### [basic] Why should prompts have versions? {#version-q}

Because a small change can alter every answer. With a version, I can see which text produced an answer, compare two versions in an eval and go back to the old one. The version should cover the model, settings and tools as well, because they work together.

### [basic] Where do you store prompts? {#store-q}

I start in the code repository, one file for each prompt. There I get review, history and tests for free, and the prompt fits the code. A separate store makes sense when experts without Git work on the texts. It then needs the same reviews, tests and fixed versions.

### [basic] What is a canary release for a prompt? {#canary-q}

A small share of the customers gets the new version first. I watch errors, cost, quality and what users do. If all is well, the share grows step by step. If not, I set it back to zero.

### [intermediate] What do you do before a prompt change goes live? {#before-q}

Check that the template renders and the tools exist, run a small eval on the pull request, and the full eval against the live version before the release. I look at the groups and read the answers that changed. Then it starts with a small share, with written stop rules.

### [intermediate] How do you decide who gets the new version? {#sticky-q}

With a hash of the release name and the customer number, compared with the percentage. So each customer always gets the same version, on every server and without a database. When the share grows, nobody loses the new version. A random choice for each message would mix styles in one conversation.

### [intermediate] You roll back the prompt, and it gets worse. Why? {#rollback-q}

Because the other parts are still new. The old prompt mentions a tool that has a new name, or the code expects a new field. So I roll back the whole package that was tested together. I also think of running conversations and of data that the new version has saved.

### [deep] Your provider retires the model in 60 days. What is your plan? {#retire-q}

First, find every use, which is easy if the model ID is in one place and recorded with each call. Then run the full eval with the new model and the unchanged prompt, to see the real differences. Adjust the prompt, remove old workarounds, and check settings, tools, cost, speed and token counts. Then shadow traffic or a small canary, feature by feature, starting with the least risky. I want to finish two weeks before the date. Afterwards I ask why this was a surprise.

### [deep] Design a release process for 20 teams that write prompts. {#process-q}

One format for a release package, in the teams' own repositories. A shared pipeline checks templates and tools and runs each team's evals. A shared safety eval is required for all. A central gateway knows the versions, chooses by customer hash, records every call, and has a switch for each feature. Stop rules are part of the package. Risky areas need a second person, for example from the legal team. Teams stay free in their text, and the way to production is the same for all. I would measure how long a change takes, because a slow process leads people to go around it.

### [coding] Write a template and a rollout for prompt versions {#coding-release}

Explain these points:

- One record holds everything that is released together.
- Rendering fails when a value is missing, and names it.
- Values are inserted once and are not searched for more places.
- The hash of release and customer gives a stable choice.
- Going back means setting the percentage to 0.
