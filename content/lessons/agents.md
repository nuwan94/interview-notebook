---
title: Agents and the agent loop
nav: Agents
slug: agents
summary: What an AI agent is and how it differs from a fixed workflow, the agent loop, when not to use an agent, writing goals with a clear finish line, compounding errors and checking real results, stop rules and budgets, what to do for each stop reason, when to ask a person, saving progress, a Java example, a bank example, and interview questions.
tags: [AI engineering, LLM, Agents, Agent loop, Tool use, Human in the loop, Java]
order: 205
topic: AI engineering / Building
updated: 2026-12-24
subnav: true
---

An **agent** is a model that uses tools in a loop and chooses its own next step until the task is done. The idea is small. The hard parts are knowing when to use one, how to check its work and when to stop it. Expect questions like these:

- What is the difference between an agent and a workflow?
- When should you not build an agent?
- Why do agents fail more often on long tasks?
- How do you stop an agent that is stuck?
- Which actions need a person's approval?

Both vans below want to reach the goal. The script makes one plan at the start. The agent looks at the result of every move and thinks again:

```demo
name: closed-roads
```

Now open all the roads and drive again. Both arrive, but the agent makes several times more model calls for the same result. That is the choice in this lesson: agents handle surprises, and you pay for every look.

> **One sentence to remember:** *An agent chooses its next step from the last result, and your code decides when it must stop.*

## The loop {#loop}

1. **Decide.** The model reads the goal and everything so far, and asks for a tool.
2. **Act.** Your code checks the request and runs it.
3. **Look.** The result goes back to the model.
4. **Repeat** until the model says it is finished, or your code stops it.

This is the [tool use cycle](lesson:tool-use#cycle), run many times. There is no special agent API behind it. The model still remembers nothing between calls, so every turn sends the whole history again. A 20-turn run is not 20 times the cost of one turn. It is more, because each turn is longer than the last.

## Agent, workflow or one call? {#when}

In a **workflow**, your code fixes the steps, and a model does some of them. In an **agent**, the model chooses the steps.

| | One call | Workflow | Agent |
|---|---|---|---|
| Who chooses the steps? | There is one | Your code | The model |
| Cost and time | Lowest | Known in advance | Changes from run to run |
| Testing | Easy | Test each step | Test the result, over many runs |
| Good for | Sort an email | Read a form, check it, save it | Find out why a payment failed |

Start from the left and move right only when you must. An agent is a good choice when all of these are true:

- You **cannot write the steps down** in advance.
- The result is **worth** the extra cost and waiting time.
- You can **check** the result.
- A mistake can be **found and undone**.

If you can draw the flowchart, write the flowchart.

## Give it a goal, not a wish {#goal}

An agent needs to know what "finished" means. Without that, it stops too early or never stops.

| Wish | Goal |
|---|---|
| Look into this failed payment | Find why payment P-19 failed. Give the reason and the log line that proves it. If you cannot find it, say what you checked |
| Fix the tests | Make `mvn test` pass. Do not change or delete any test |

A good goal has four parts:

- the **result** you want,
- the **evidence** that shows it is done,
- the **limits**, such as what it must not touch,
- a **way out**, so it can say "I could not do this". Without one, a model may invent a success.

## Small mistakes add up {#errors}

A step that works 95% of the time sounds good. Look at what happens over 20 steps:

```demo
name: long-runs
```

For a run of `n` steps that each work with chance `p`, the chance of no mistake is `p` to the power `n`. So 0.95 over 20 steps is about 36%.

Real agents can do better than this, because they can notice a mistake and correct it. But they notice only if something **shows** them the mistake. That something should be a fact from outside the model:

- a test that runs, or code that compiles,
- a database read after a write,
- an error message from a tool,
- a rule in your code, such as "the total must match".

Asking the model "are you sure?" is a weak check. It can be wrong twice in the same way.

There are two ways to raise the number: make each step more reliable, or use **fewer steps**. One tool that does a whole job often beats five small ones.

## When to stop {#stop}

An agent that is stuck does not know it is stuck. It keeps going, and each turn costs more than the last one:

```demo
name: stop-rules
```

A turn limit alone is a hard choice: too low cuts off good work, and too high pays for hopeless work. Use several rules together:

| Rule | What it catches |
|---|---|
| Turn limit | Everything, in the end |
| Token or money limit | A few very large turns |
| Time limit | Slow tools |
| Same call repeated | A stuck agent, early |
| Cancel button | What the user can see and you cannot |

Choose the turn limit from real runs. If nearly all good runs finish within 9 turns, a limit of 12 is better than 50.

When a rule stops the run, do not throw the work away. Return what was found and say clearly that it is not finished.

Some APIs also let you tell the model its budget, so it can finish neatly. On the Claude API this is called a **task budget**, and it is in beta. It is a hint and not a hard limit, so keep the limits in your code.

## Why did the model stop? {#stop-reasons}

A reply can end for several reasons, and only one of them means "finished". On the Claude API:

| Stop reason | What the loop should do |
|---|---|
| `tool_use` | Run the tools, send the results, continue |
| `end_turn` | The model thinks it is finished. Check the result |
| `max_tokens` | The reply was cut off. Do not run a half-written call |
| `pause_turn` | The provider's own tool loop paused. Send the reply back to continue |
| `refusal` | The model declined. Do not repeat the same request in a loop |
| `model_context_window_exceeded` | The history is full. Shorten it or stop |

A loop that treats every other reason as success will report cut-off work as done.

## The code {#code}

`Model`, `Tools` and `Check` are your own small types. The model says it is finished, and `Check` decides whether that is true.

```java
record Call(String id, String name, String input) {}
record Reply(String stopReason, String text, List<Call> calls, int tokens) {}
record Outcome(String status, String text, int turns, int tokens) {}

interface Model { Reply next(List<Object> history); }
interface Tools { Object run(Call call); }                       // returns a result or an error result, never throws
interface Check { Optional<String> problem(String answer); }     // empty means the work is really done

static Outcome run(Model model, Tools tools, Check check, String goal, int maxTurns, int maxTokens) {
    List<Object> history = new ArrayList<>(List.of(goal));
    Map<String, Integer> seen = new HashMap<>();
    int tokens = 0;
    for (int turn = 1; turn <= maxTurns; turn++) {
        Reply reply = model.next(history);
        history.add(reply);
        tokens += reply.tokens();

        switch (reply.stopReason()) {
            case "end_turn" -> {
                Optional<String> problem = check.problem(reply.text());
                if (problem.isEmpty()) return new Outcome("done", reply.text(), turn, tokens);
                history.add("Not finished: " + problem.get());   // a fact, not "are you sure?"
            }
            case "tool_use" -> {
                for (Call call : reply.calls()) {
                    if (seen.merge(call.name() + call.input(), 1, Integer::sum) == 3)
                        return new Outcome("stuck", "repeated " + call.name(), turn, tokens);
                }
                history.add(reply.calls().stream().map(tools::run).toList());
            }
            default -> { return new Outcome("stopped: " + reply.stopReason(), reply.text(), turn, tokens); }
        }
        if (tokens >= maxTokens) return new Outcome("over budget", reply.text(), turn, tokens);
    }
    return new Outcome("out of turns", "", maxTurns, tokens);
}
```

Three things to notice:

- **Every way out has a name.** The caller can tell "done" from "stuck" and "over budget".
- **The model does not mark its own work.** `Check` does.
- **The repeat rule is simple.** It counts the same tool with the same input. If your agent must poll something, such as a job that is still running, let the tool do the waiting.

Agent frameworks and SDK helpers run this loop for you. You still choose the tools, the check and the limits.

## When to ask a person {#ask}

Here the agent asks before every step. That looks safe. See how many questions it is:

```demo
name: ask-first
```

People who are asked too often stop reading. So ask by **how hard the action is to undo**, not by how clever it looks:

- **Reading** runs alone, within the user's own permissions.
- **Changes that are easy to undo**, such as a draft, run alone and are logged.
- **Actions that are hard to undo** wait for a person: sending, paying, deleting, publishing.

Your code must enforce this, not the prompt ([why](lesson:tool-use#safety)). Show the real action, the amount and the target. A "no" goes back to the agent as a result, with the reason, so it can try another way.

## Runs that take a long time {#long}

- **Save after every turn.** If the server restarts, load the history and continue. An action may have run just before the crash, so give each action an [idempotency key](lesson:rest-api-design#idempotency).
- **Do not hold a web request open.** Start the run as a job, and let the page show its progress.
- **Show the steps.** The user sees a wrong turn early and can stop it.
- **Run it in a closed space.** An agent that runs code or commands needs a sandbox: no secrets, few network addresses, its own files.
- **Keep the history small.** Long tool results make every later turn slower and more expensive.

## An example for a bank {#bank}

A support agent answers "Why did my payment to the garage fail?" The reason can be a limit, a blocked card, a closed account or a fault, so nobody can write the steps in advance.

| Part | Choice |
|---|---|
| Goal | One reason, with the record that proves it, or "not found" and what was checked |
| Tools | Read the payment, the limits, the card status and the system status. All read-only |
| Check | The record it names must exist and belong to this customer |
| Limits | 10 turns, a token budget, stop on repeats |
| Way out | Passes the case to a colleague, with everything it found |
| Not allowed | Raising the limit or retrying the payment. The customer does that with a button |

Paying the bill each month, on the other hand, has fixed steps. That is a scheduled job, and needs no model at all.

## Common mistakes {#mistakes}

- Building an agent for steps you could write down.
- A goal without a finish line or a way out.
- Believing the model when it says "done".
- Only a turn limit, set to a high number "to be safe".
- Treating a cut-off reply as a finished one.
- Asking for approval so often that nobody reads the question.
- Losing the whole run when the server restarts.
- Judging the agent on one good demo instead of many runs.

## Related pieces {#related}

- [Tool use](lesson:tool-use): one turn of the loop, in detail.
- [Workflows and multi-agent systems](lesson:ai-workflows): fixed steps, and teams of agents.
- [Memory and context management](lesson:context-memory): keeping the history small on long runs.
- [RAG](lesson:rag): search as one of the agent's tools.
- [Calling a model reliably](lesson:calling-models-reliably): each turn can time out or fail.
- [Evals](lesson:evals): finding out if an agent really does its job.
- [How LLMs work](lesson:llm-basics): why the whole history is sent every time.

## Cheat sheet {#cheatsheet}

| Idea | In one line |
|---|---|
| Agent | A model using tools in a loop, choosing its own steps |
| Workflow | Your code chooses the steps |
| When to use | Unknown steps, checkable result, mistakes you can undo |
| Goal | Result, evidence, limits, way out |
| Long runs | 95% per step is 36% over 20 steps |
| Check | A fact from outside the model |
| Stop rules | Turns, tokens, time, repeats, cancel |
| Approval | Ask by how hard it is to undo |

## Interview questions {#questions}

### [basic] What is an AI agent? {#what-q}

A model that uses tools in a loop. It chooses a step, your code runs it, and the result helps it choose the next step. It continues until the task is done or your code stops it.

### [basic] How is an agent different from a workflow? {#workflow-q}

In a workflow, the code fixes the steps, and a model does some of them. In an agent, the model chooses the steps. A workflow is cheaper, easier to test and easier to predict. An agent handles tasks where you cannot know the steps in advance.

### [basic] How do you keep an agent from running forever? {#forever-q}

With limits in code: turns, tokens or money, and time. Also stop when it repeats the same call. The prompt can ask it to finish, but only code can make it.

### [intermediate] When would you not use an agent? {#not-q}

When one call or fixed steps are enough, when a fast or predictable answer matters most, when nobody can check the result, or when a mistake cannot be undone. In those cases use a workflow, or let the agent prepare the action and let a person do it.

### [intermediate] Your agent works in demos but fails on long tasks. Why? {#long-q}

Small mistakes add up. At 95% per step, only about 36% of 20-step runs have no mistake. The history also gets long, and the important facts get lost in it. I would look at failed runs to find the weak step, use fewer and bigger tools, check results after each step, and split the task into parts.

### [intermediate] The agent says the task is done, but it is not. What do you do? {#done-q}

Do not let the model mark its own work. Define what proves the task is done, and check that in code: run the test, read the record. If the check fails, send the reason back as a new message, and count it as a turn. Also give the agent an honest way to say it could not finish.

### [deep] How do you choose which actions need approval? {#approval-q}

By how hard they are to undo and how much harm they can do. Reading runs alone. Drafts run alone and are logged. Payments, messages, deletes and publishing wait for a person. I also count the questions, because people stop reading when there are too many. The tool layer enforces the rule, and the screen shows the real action, not the model's words.

### [deep] The server restarts in the middle of a run. How do you recover? {#resume-q}

Save the history after each model reply and after each result. On restart, load it and continue. The difficult case is an action that was asked for but has no saved result: it may or may not have run. So each action has an idempotency key, made from the run and the call ID, and running it again has no second effect. If that is not possible, check the real state first.

### [coding] Write an agent loop with safe limits {#coding-agent}

Explain these points:

- Add each reply to the history, and return a result for every call.
- Check the work when the model says it is finished.
- Limit turns and tokens, and stop on repeated calls.
- Handle other stop reasons, such as a cut-off reply.
- Return a named outcome, so that "stuck" never looks like "done".
