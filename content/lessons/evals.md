---
title: Evals, testing what a model does
nav: Evals
slug: evals
summary: Why normal tests are not enough for AI features, how to collect a test set from real cases, checks in code, by a model and by people, how many examples you need, comparing two versions fairly, how to trust a model as a judge, evals for RAG and agents, a release gate, a Java example, a bank example, and interview questions.
tags: [AI engineering, LLM, Evals, Testing, LLM judge, Quality, Statistics, Java]
order: 210
topic: AI engineering / Quality
updated: 2026-12-24
subnav: true
---

You change one sentence in a prompt. Three answers get better. Did 300 others get worse? An **eval** answers this: a set of examples, a way to check the answers, and a score. It is for AI features what a test suite is for code. Expect questions like these:

- How do you test something that gives a different answer each time?
- Where do the examples come from, and how many do you need?
- Can a model grade another model?
- How do you decide if a new prompt or model may go live?

The most common mistake is to trust a small difference:

```demo
name: is-it-better
```

> **One sentence to remember:** *Collect real cases, check them automatically, and release only when the score is better by more than luck.*

## Why unit tests are not enough {#why}

| | Unit test | Eval |
|---|---|---|
| Same input | Same output | Different output each time |
| Right answer | One | Many wordings are fine |
| Result | Pass or fail | A rate, such as 87 % |
| A failure means | A bug | Maybe a bug, maybe bad luck |

You still need unit tests, with a fake model, for all the code around it: parsing, retries, permissions. An eval tests the part that only the real model can show.

## Collect the examples {#cases}

An example is an input, plus what you need to check the answer. Good sources, best first:

1. **Real failures.** Every complaint and every bad answer becomes an example. So the same mistake cannot come back unnoticed.
2. **Real questions** from the logs, with personal data removed.
3. **Cases that experts write**, for rare and expensive situations.
4. **Cases that a model writes.** Useful to fill gaps. But they are often too clean and too similar, so read them first.

Rules for the set:

- **Look at 50 real answers yourself before you write any check.** You will find kinds of mistakes that you did not expect. This is the most useful hour in the whole process.
- **Put in cases where the right answer is "no".** Questions that the assistant must refuse, or cannot know. Otherwise you reward a model that always answers.
- **Give each case a group**, such as "complaint" or "fees".
- **Keep a part locked away.** If you improve the prompt against the same 100 examples for weeks, it fits these examples and not the real world. Test the final candidate with cases that you never looked at.

Start with 20 to 50 cases. A small set today is better than a perfect one next quarter.

## Check the answers {#graders}

```demo
name: write-the-check
```

| Check | Good for | Weak at |
|---|---|---|
| **Code** | Numbers, JSON, length, forbidden words, "was the right tool called?" | Meaning |
| **Model as judge** | Tone, completeness, "is this supported by the source?" | Its own habits. Must be tested too |
| **People** | The final truth, and new kinds of mistakes | Slow and expensive. They also disagree |

Use code wherever it works, because it is fast, free and always the same. Often you can make the answer easier to check: ask for the price in its own JSON field, and compare a number.

Check **one thing at a time**. "Is the price right?", "Does it invent something?" and "Is it polite?" are three checks. A single mark from 1 to 10 hides which one failed.

## A model as judge {#judge}

A judge gets the question, the answer, clear rules and often a reference answer. Then:

- **Ask for yes or no** for each rule, and not for points. Nobody knows what 7 means and why it is not 6.
- **Let it explain first, then decide.** You can read the reason, and the decision gets better.
- **Give examples** of a pass and a fail, above all the close ones.
- **Allow "cannot tell".**

Judges have known habits. They tend to prefer long answers, the first of two answers, and text in the style of their own model. When you compare two answers, ask twice with the order swapped.

Never trust a judge that you have not compared with people:

```demo
name: trust-the-judge
```

Let an expert mark about 100 answers, with enough bad ones among them. Look at the bad answers that the judge missed and at the good ones that it rejected, and improve its rules. Agreement alone says little when most answers are good. Repeat the comparison when you change the judge's model or prompt.

## Compare two versions {#compare}

- **Run both on the same examples.** Then look at the cases that *changed*. "12 repaired, 3 broken" says much more than "81 % and 84 %". Read the three.
- **Run each case several times** if the answers vary. A case that passes 3 times out of 5 is a finding.
- **Give the range, not only the number.** 80 % of 50 examples means "somewhere between about 67 % and 89 %". For 1,000 examples, it is about 77 % to 82 %.
- **Look at groups:**

```demo
name: behind-the-average
```

There is a second kind of score for agents: the chance to be right **every** time. If one run succeeds with 90 %, then five runs in a row succeed with only 59 % (0.9⁵). For a task that customers repeat every day, this second number is the one they feel.

## Evals for RAG and agents {#systems}

Test the parts and the whole:

| System | Test the parts | Test the whole |
|---|---|---|
| [RAG](lesson:rag#measure) | Is the right piece among the results? | Is the answer right, and does it follow from the pieces? |
| Tool use | Right tool, right input? | Is the customer's question answered? |
| [Agent](lesson:agents) | Cost, number of turns, forbidden actions | Is the **final state** right? |

For agents, check the result and not the path. "The card is blocked in the database, and nothing else has changed" is a good check. "It called these four tools in this order" fails when the agent finds a shorter way. Each run needs a fresh test environment, so that one run cannot help or disturb the next.

## Before and after the release {#online}

- **On every change** to a prompt, model, tool or document: a small, fast set in the CI pipeline.
- **Before a release:** the full set, several runs, the locked cases, and people who read a sample.
- **After the release:** a judge on a small part of the real traffic, and signals from users: asked again, corrected the answer, wanted a person. A thumbs-down button is useful, but few people press it.
- **New failures go into the set.** This circle is what makes a product better over time.

A test set gets old. If every version reaches 99 %, it no longer shows differences. Add harder cases.

## The code {#code}

The heart of an eval runner. It runs each case several times, counts by group, and decides:

```java
record Case(String id, String group, String input, Predicate<String> check) {}
record Score(int passed, int total) {
    double rate() { return (double) passed / total; }

    /** Lower and upper end of the 95 % range (Wilson). Honest also for small numbers. */
    double[] range() {
        double z = 1.96, n = total, p = rate();
        double middle = (p + z * z / (2 * n)) / (1 + z * z / n);
        double half = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n);
        return new double[] { middle - half, middle + half };
    }
}

static Map<String, Score> run(List<Case> cases, Function<String, String> app, int times) {
    Map<String, Score> byGroup = new TreeMap<>();
    for (Case c : cases) {
        int passed = 0;
        for (int i = 0; i < times; i++) {
            try {
                if (c.check().test(app.apply(c.input()))) passed++;
            } catch (RuntimeException e) {              // a crash is a failed answer, not a skipped one
                System.err.println(c.id() + ": " + e.getMessage());
            }
        }
        byGroup.merge(c.group(), new Score(passed, times),
                (a, b) -> new Score(a.passed() + b.passed(), a.total() + b.total()));
    }
    return byGroup;
}

/** Empty list: may be released. Otherwise the reasons why not. */
static List<String> gate(Map<String, Score> before, Map<String, Score> after, double allowedFall) {
    List<String> reasons = new ArrayList<>();
    before.forEach((group, old) -> {
        Score now = after.get(group);
        if (now == null) reasons.add(group + ": not tested");
        else if (old.rate() - now.rate() > allowedFall)
            reasons.add("%s: %.0f %% -> %.0f %%".formatted(group, old.rate() * 100, now.rate() * 100));
    });
    return reasons;
}
```

- **A crash counts as a failure.** Runners that skip errors report scores that are too good.
- **A missing group stops the release.** Otherwise somebody deletes the hard cases, and all is green.
- **Several runs of one case are not new cases.** Five runs of 20 cases are not as good as 100 cases, so the range is too optimistic if you mix them. Use `range()` with one run for each case.
- In production, run the calls in parallel, and save every answer. You want to read them.

Ready-made tools exist, and they help with storing and showing results. The cases and the checks remain your work.

## An example for a bank {#bank}

The assistant answers questions about cards and fees. The team wants to move to a newer model.

| Part | Choice |
|---|---|
| Cases | 400 real questions without personal data, 60 old complaints, 40 that must be refused |
| Checks in code | Every amount appears in the price list. No account number in the answer. Valid JSON |
| Judge | "Is every claim supported by the source?" Compared with two experts on 120 answers |
| Must never happen | Advice on investments, data of another customer. **One** failure stops the release |
| Gate | No group may fall by more than 3 points, and the cost for each answer may not rise by more than 20 % |
| After the release | First 5 % of the traffic. A judge reads 2 % of the answers every day |

Separate the two kinds of goals. Quality may be 92 %. Safety rules have no percentage: every failure is examined by a person.

## Common mistakes {#mistakes}

- "I tried five questions, and it looks better."
- Celebrating three points on 50 examples.
- One mark from 1 to 10 for everything.
- A judge that nobody has compared with people.
- Only easy cases, and none where "no" is right.
- Looking only at the average.
- Improving against the same examples until they are all green.
- Checking an agent's path instead of its result.

## Related pieces {#related}

- [How LLMs work](lesson:llm-basics#variation): why answers vary.
- [Observability for LLM apps](lesson:llm-observability): watching quality after the release.
- [RAG](lesson:rag): measuring search and answer separately.
- [Prompt and release management](lesson:prompt-releases): evals as a gate before a release.
- [Agents and the agent loop](lesson:agents): what a finished task means.
- [Prompting and structured output](lesson:prompting-structured-output): answers that code can check.

## Cheat sheet {#cheatsheet}

| Idea | In one line |
|---|---|
| Eval | Examples, a check and a score |
| Best examples | Real failures |
| Code check | Fast, free, always the same |
| Model as judge | For meaning, with yes or no rules, compared with people |
| Kappa | Agreement without the part that is luck |
| Range | 50 examples cannot prove 3 points |
| Changed cases | Read what was repaired and what broke |
| Groups | An average can hide a disaster |
| Locked cases | Never used for improving |
| Gate | Written rules that stop a release |

## Interview questions {#questions}

### [basic] What is an eval? {#what-q}

A test for the quality of an AI feature. It has a set of examples, a check for each answer and a score. I run it when a prompt, a model, a tool or a document changes, to see if the results got better or worse.

### [basic] Why are unit tests not enough? {#unit-q}

A model can answer the same question in different ways, and many of them are right. So I cannot compare with one expected text, and one pass proves little. I use unit tests with a fake model for the code around it, and evals for what the model does.

### [basic] Where do you get the examples? {#cases-q}

First from real failures, then from real questions in the logs without personal data, then from experts for rare cases. Generated examples fill gaps, after somebody has read them. I also add cases where the right answer is to refuse.

### [intermediate] Can a model grade another model? {#judge-q}

Yes, for things that code cannot check, such as tone or whether a claim follows from the source. It gets clear yes or no rules and examples. But I first compare it with experts on about 100 answers, and look at missed failures and false alarms. Judges also prefer longer answers and the first of two, so I swap the order.

### [intermediate] The new prompt scores 84 % and the old one 81 %, on 100 examples. Do you release? {#gap-q}

Not for that reason. With 100 examples, the uncertainty is about 8 points in each direction, so this can be luck. Both ran on the same cases, so I look at the ones that changed: how many were repaired, how many broke, and in which groups. If it is still unclear, I add examples.

### [intermediate] A judge agrees with your experts in 90 % of the cases. Is it good? {#kappa-q}

I cannot tell from this number. If 90 % of the answers are good, a judge that always says "good" reaches the same. I look at how many of the bad answers it finds, how many good ones it rejects, and at kappa, which removes the agreement by luck.

### [deep] How would you set up evals for an agent? {#agent-q}

Each case is a task with a fresh test environment and a check of the final state, for example "the invoice is corrected, and nothing else changed". I do not check the exact path, but I do check forbidden actions, cost and number of turns. Each case runs several times, and I report the rate and also how often all runs succeed. Failed runs are read from the trace, to find out if the agent, a tool or the test itself was wrong. A task that never passes often has a broken test.

### [deep] How do you decide if a model upgrade may go live? {#gate-q}

With rules that were written before the test. The same cases run on both models, with prompts adjusted for the new one. No group may fall by more than a fixed amount, no safety case may fail, and cost and response time stay within limits. People read the cases that changed. Then a small part of the traffic gets the new model, with a judge and user signals, and with a quick way back.

### [coding] Write a small eval runner {#coding-runner}

Explain these points:

- A case has an ID, a group, an input and its own check.
- Each case runs several times, because answers vary.
- A crash is a failure and not a gap.
- Scores by group, with a range for the uncertainty.
- The gate returns reasons, so people know what to look at.
