---
title: Workflows and multi-agent systems
nav: Workflows and teams
slug: ai-workflows
summary: The five workflow patterns (chain, router, parallel calls, lead and workers, writer and checker), when several agents are better than one, what a team costs, how to give a sub-agent a good order, joining results and handling failures, voting, a Java example with virtual threads, a bank example, and interview questions.
tags: [AI engineering, LLM, Workflow, Multi-agent, Orchestration, Routing, Virtual threads, Java]
order: 208
topic: AI engineering / Building
updated: 2026-12-24
subnav: true
---

One model call is often not enough. You can connect several calls with normal code, which is a **workflow**. Or you can let one agent give work to others, which is a **multi-agent system**. Expect questions like these:

- Which patterns do you know for combining model calls?
- When is a team of agents better than one agent?
- How do you route requests between a cheap and an expensive model?
- What does a sub-agent need to know?
- One of five parallel calls fails. What now?

A team sounds faster. Look at this one:

```demo
name: one-or-many
```

> **One sentence to remember:** *Split the work only where the parts do not need each other, and let normal code connect them whenever you can.*

## Start simple {#simple}

Use the first line that solves the problem:

1. **One good call**, with the right context and examples.
2. **A workflow**: several calls, connected by your code.
3. **One agent** with tools ([when?](lesson:agents#when)).
4. **Several agents.**

Each line costs more, takes longer to test and fails in more ways than the line before.

## Five workflow patterns {#patterns}

| Pattern | How it works | Example |
|---|---|---|
| **Chain** | The result of one call goes into the next | Outline, then text, then translation |
| **Router** | The first call chooses the path | Complaint, question or fraud report |
| **Parallel** | Several calls at the same time, and code joins them | Check a contract for price, dates and risks |
| **Lead and workers** | A model splits the job, and others do the parts | Research with an unknown number of topics |
| **Writer and checker** | One call writes, another one reviews, and it repeats | A translation that must keep all legal terms |

In the first three, your code knows every step in advance. In "lead and workers" the model decides how many parts there are. That is why it stands on the border to agents.

### Chain {#chain}

Each call has one small job, so each prompt is short, and you can look at what comes out in between. Put a **check in code** between two steps: is it valid JSON, are all amounts present, is it short enough? It stops a mistake before three more calls build on it.

The price is time. Four calls in a row take four times as long.

### Router {#router}

A router sorts requests, so that each path gets its own prompt, its own tools or its own model. The usual reason is money:

```demo
name: sort-the-mail
```

- A router can be a small model, a classic classifier or a few `if` statements. Use the simplest one that works.
- Always have a path for **"I am not sure"**. It leads to the larger model or to a person.
- The number that a model gives for its own sureness is only a rough hint. Choose the limit with real examples, and look at the cases that were sure and wrong.

### Parallel {#parallel}

There are two kinds:

- **Sections.** Each call looks at something different. Three calls, one for prices, one for dates and one for risks, are often better than one call that must watch all three. It takes only as long as the slowest call.
- **Votes.** Several calls answer the same question, and code counts:

```demo
name: ask-three
```

Votes help when mistakes are random. They do not help when every call is wrong in the same way, because the prompt is unclear or a document is missing.

### Writer and checker {#checker}

The checker gets the text and a list of clear rules, and returns what is wrong. The writer repairs it. Two conditions make this pattern useful: you can **say what "good" means**, and feedback really makes the text better.

Set a limit, such as three rounds. And if the rule can be checked by code, such as the length or a missing number, let code check it. That is cheaper and never wrong.

## Several agents {#agents}

In a multi-agent system, a **lead agent** gives jobs to **sub-agents**. Each one has its own context, its own tools and its own loop, and returns a short result. There are three good reasons:

- **Separate contexts.** A sub-agent reads 60 files and returns ten lines. The lead's context stays [small](lesson:context-memory).
- **Time.** Independent parts run side by side.
- **Separate rights.** The agent that reads web pages has no access to customer data.

"Each role in our company becomes an agent" is not a good reason. A manager agent, a developer agent and a tester agent that send messages to each other mostly spend tokens on meetings.

**The price.** In a report on its research system, Anthropic wrote that agents used about 4 times as many tokens as a chat, and a multi-agent system about 15 times as many. So the result must be worth it.

**Reading is easy to share, and writing is not.** Five agents can read five reports. Five agents that change the same program make decisions that do not fit together. A common solution is that many agents read, and one writes.

## The order for a sub-agent {#order}

A sub-agent does not see your conversation. It knows only what the order says:

```demo
name: write-the-order
```

A good order has five parts: the **goal and the reason**, the **limits** of the job, what is **already known**, the **form of the result**, and when to **stop**. The lead agent writes these orders itself, so tell it this in its prompt, with an example.

The result should be short and checkable: the finding, the evidence (an ID, a file, a link) and what was not found. For large results, the sub-agent saves a file and returns its path.

## Joining and failing {#failures}

With five calls at once, one of them will fail some day. Decide in advance:

| Situation | Choice |
|---|---|
| Every part is needed, such as all pages of a contract | Repeat the failed part, otherwise fail as a whole |
| Some parts are enough, such as four of five sources | Continue, and **say in the answer what is missing** |
| Two results contradict each other | Show both with their sources, or ask a further call. Do not let the last one win |

More rules for parallel calls:

- **Limit how many run at once.** 200 calls in the same second hit the provider's [rate limit](lesson:calling-models-reliably#limits).
- **One deadline for everything**, and cancel what is still running when it passes.
- **One budget for everything.** Sub-agents that start sub-agents can grow fast. Allow one level.
- **One trace ID** through all calls. Without it, nobody can find out which of 40 calls went wrong.

## The code {#code}

A router and a parallel check, with plain Java 21. Virtual threads fit well, because the threads only wait for the network. `Model` is your own client:

```java
enum Path { SIMPLE, HARD, PERSON }
record Finding(String topic, Optional<String> text) {}          // empty means: this check failed
interface Model { String ask(String prompt) throws Exception; }

/** Reads the answer of the routing call. Anything unexpected goes to a person. */
static Path route(String answer, int sureness) {
    if (sureness < 40) return Path.PERSON;
    return switch (answer.strip().toUpperCase(Locale.ROOT)) {
        case "SIMPLE" -> sureness >= 85 ? Path.SIMPLE : Path.HARD;
        case "HARD" -> Path.HARD;
        default -> Path.PERSON;
    };
}

/** One call per topic, at most `atOnce` at the same time, one deadline for all. */
static List<Finding> checkAll(Model model, String contract, List<String> topics, int atOnce, Duration limit)
        throws InterruptedException {
    Semaphore slots = new Semaphore(atOnce);
    try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
        List<Callable<String>> calls = topics.stream().<Callable<String>>map(topic -> () -> {
            slots.acquire();
            try {
                return model.ask("Check only this topic: " + topic + "\n<contract>\n" + contract + "\n</contract>");
            } finally {
                slots.release();
            }
        }).toList();

        List<Future<String>> done = pool.invokeAll(calls, limit.toMillis(), TimeUnit.MILLISECONDS);
        List<Finding> findings = new ArrayList<>();
        for (int i = 0; i < topics.size(); i++) {
            Future<String> f = done.get(i);
            findings.add(new Finding(topics.get(i),
                    f.state() == Future.State.SUCCESS ? Optional.of(f.resultNow()) : Optional.empty()));
        }
        return findings;
    }
}
```

- **`invokeAll` with a time limit** cancels what is not finished. A slow call cannot hold up the others.
- **A failed check is a value**, not a lost exception. The answer can say "The dates could not be checked".
- **The router has a default.** A model can return a word that you did not expect.

Java also has structured concurrency for this, which is still a preview feature. Frameworks such as LangChain4j and Spring AI offer ready-made patterns. The questions stay the same: who decides the next step, what does each call know, and what happens when it fails?

## An example for a bank {#bank}

A customer writes a letter with a complaint.

| Step | Pattern | Who |
|---|---|---|
| What is it about? | Router | Small model |
| Collect the facts | Parallel | Three calls: payments, letters, earlier complaints. Each one sees only its own data |
| Write the reply | Chain | Large model, from the facts |
| Check the reply | Checker | Code: all amounts exist in the facts. Model: tone and completeness, two rounds at most |
| Send it | | A person |

No agent is needed, because the steps are always the same. For a rare case, such as possible fraud over several accounts, the router starts an [agent](lesson:agents) with more time, more tools and a person beside it.

## Common mistakes {#mistakes}

- A team of agents for a job that one good prompt can do.
- Splitting work whose parts need each other.
- Several agents that write to the same files.
- A short order such as "look into it".
- Votes from calls that all share the same mistake.
- No path for "not sure" in the router.
- Hiding a failed part, so the answer looks complete.
- Writer and checker that go on forever.

## Related pieces {#related}

- [Agents and the agent loop](lesson:agents): one agent, its goal and its limits.
- [Memory and context management](lesson:context-memory): why separate contexts help.
- [MCP](lesson:mcp): giving agents tools from other programs.
- [Calling a model reliably](lesson:calling-models-reliably): limits, retries and deadlines for each call.
- [Saga](lesson:saga): long processes with steps that can fail, without models.

## Cheat sheet {#cheatsheet}

| Idea | In one line |
|---|---|
| Chain | One small job per call, with checks in between |
| Router | Sort first, then use the right prompt or model |
| Sections | Different questions at the same time |
| Votes | The same question several times, if mistakes are random |
| Lead and workers | A model splits the job |
| Writer and checker | Clear rules, few rounds |
| Multi-agent | Separate contexts, time or rights, for many more tokens |
| Order | Goal, limits, known facts, form, stop |
| Failure | Say what is missing |

## Interview questions {#questions}

### [basic] Which patterns do you know for combining model calls? {#patterns-q}

A chain, where each call uses the last result. A router, which chooses a path. Parallel calls, either for different sections or for votes. A lead that splits a job for workers. And a writer with a checker. In most of them, normal code decides the order, which makes them easy to test.

### [basic] What is a multi-agent system? {#multi-q}

A lead agent gives jobs to other agents. Each has its own context, tools and loop, and returns a short result. It helps when the parts are independent, when the material is too large for one context, or when the parts need different rights.

### [basic] What does a router do? {#router-q}

It looks at a request and chooses where it goes: another prompt, another model, a tool or a person. For example, a small model answers simple questions, and the hard ones go to a larger model. Requests that it is not sure about need a safe path.

### [intermediate] When is one agent better than a team? {#one-q}

When the parts depend on each other, such as changes in one program. The agents would have to share every decision, and each handover loses information. One agent has the whole picture in one context. A team also costs many more tokens and is harder to test.

### [intermediate] One of five parallel calls fails. What do you do? {#fail-q}

It depends on whether the part is needed. If it is, I repeat that call and otherwise fail as a whole. If the others are enough, I continue and say clearly what is missing. In both cases there is one deadline for all calls, and the failure appears as a value in the result and not only in the log.

### [intermediate] Does asking the model three times make the answer better? {#vote-q}

Only when its mistakes are random. Then a majority is right more often than one call. If the prompt is unclear or information is missing, all three make the same mistake, and I pay three times. Different questions or different views of the data help more than the same prompt again. I would measure it on examples.

### [deep] Design a research system with several agents. {#design-q}

A lead agent reads the question, makes a plan and writes orders for a few sub-agents, one for each independent topic. Each order has the goal, the limits, the sources to use, the form of the result and a stop rule. The sub-agents search in their own contexts and return short findings with links. The lead checks for gaps and contradictions, starts a second round if needed, and one agent writes the report, so the text fits together. Around it are a limit on agents and levels, one budget, one deadline, saved progress and one trace ID. I would compare it with a single agent on real questions, because the team must be worth its price.

### [deep] How do you test a workflow with several model calls? {#test-q}

Each step alone, with fixed inputs and examples of good results. The router gets a list of real requests with the right path, and I look at the confident mistakes. The code between the calls has normal unit tests with a fake model: a wrong format, a timeout, a missing part. Then I run the whole workflow on complete examples, because good steps can still give a bad result together. When a full run fails, the trace shows the first step that went wrong.

### [coding] Run several checks in parallel with a limit and a deadline {#coding-parallel}

Explain these points:

- Virtual threads, because the calls only wait.
- A semaphore, so the provider's rate limit is respected.
- One deadline that cancels the rest.
- A failed check stays visible in the result.
