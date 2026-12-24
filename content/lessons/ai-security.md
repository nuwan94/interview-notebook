---
title: Security for AI systems
nav: AI security
slug: ai-security
summary: Why a model can be talked into things, direct and indirect prompt injection, why filters are not enough, private data plus foreign text plus a way out, treating model output as untrusted input, rights and approval, poisoned data and supply chain, cost attacks, testing with attacks, the OWASP list, a Java example, a bank example, and interview questions.
tags: [AI engineering, LLM, Security, Prompt injection, Jailbreak, OWASP, Agents, Java]
order: 213
topic: AI engineering / Safety and production
updated: 2026-12-24
subnav: true
---

In normal software, code and data are separate. A model sees only one stream of text. Your rules, the customer's question and a stranger's email arrive in the same form, and the model decides by itself which words are orders. That is the root of most security problems with AI. Expect questions like these:

- What is prompt injection, and can you prevent it?
- What is the difference between a jailbreak and an injection?
- How can an assistant leak data without a tool for sending?
- May you show a model's answer on a web page as it is?
- How do you test the security of an AI feature?

```demo
name: cut-the-leak
```

> **One sentence to remember:** *Assume that the model will be fooled one day, and build the system so that little happens when it is.*

## Two kinds of attack {#attacks}

| | Jailbreak | Prompt injection |
|---|---|---|
| Who attacks? | The user | Somebody else, through an email, a web page, a document or a tool result |
| Goal | Make the model break its rules | Make the model act against the user or the company |
| Victim | Mostly your reputation | The user's data and money |

The second one is worse, because the honest user does nothing wrong. They only ask for a summary of their mails. The order hides in one of them, perhaps in white text on a white background. This is also called **indirect** prompt injection.

## Filters are not enough {#filters}

The first idea is to block bad words:

```demo
name: get-past-the-filter
```

Language has endless ways to say the same thing: other words, other languages, spaces between letters, text in a picture. A small model as a filter is much better than a word list. But a filter that stops 99 % still loses against somebody who can try 1,000 times.

So use filters as **one layer**. They reduce the noise, and they show you that somebody is trying. They are not the wall.

What helps the model to resist, without a guarantee:

- **Mark foreign text**, and say where it came from: "mail from an unknown sender". In the system prompt, say that such text is data and gives no orders.
- **Put it in the right place.** On the Claude API, foreign content belongs into tool results, and never into the system prompt.
- **Encode it**, for example as a JSON string, so that it cannot pretend to end your marks.
- **Use a current model.** Newer models are trained against such attacks and resist better.

## The dangerous three {#three}

Data can only be stolen if three things come together. Simon Willison named this the **lethal trifecta**:

1. The system can read **private data**.
2. It reads **text from strangers**.
3. It has **a way to send something out**.

You saw it at the top of this page. Remove one of them, and this attack fails, no matter what the model believes. That is a much stronger promise than "our prompt forbids it".

The third one is easy to miss. These are also ways out:

- a picture or a link in the answer, whose address contains the data,
- a web request, also one that only reads,
- a ticket, a calendar entry or a shared document that others can see,
- a [memory](lesson:context-memory#long-term) that another conversation reads later.

Often you cannot remove one for the whole product, but you can for one conversation: as soon as foreign text has been read, sending needs a person. The [code](#code) below does this.

## Output is input {#output}

The answer of a model goes to another system. For that system, it is **untrusted input**, exactly like a form that a user has filled in:

```demo
name: output-is-input
```

The remedies are old and good: escape for HTML, parameters for SQL, no shell, a [schema](lesson:prompting-structured-output#schema) for JSON, and a sandbox for code that a model wrote. Load pictures only from your own servers.

## Rights {#rights}

- **The user's rights, not the system's.** If the assistant searches with an administrator account, every user can ask it for everything. This is the [confused deputy](lesson:oauth2). In [RAG](lesson:rag#rights), filter by rights *before* the search.
- **The smallest set of tools**, and narrow ones ([tool use](lesson:tool-use#safety)).
- **Identity comes from the login**, never from the text.
- **Approval by a person** for actions that are [hard to undo](lesson:agents#ask). Show the real action. People also get tired of clicking "yes", so ask rarely.
- **No secrets in the context.** What the model does not know, it cannot tell. The tool adds the API key outside of the model.

The same goes for your system prompt. Users will find out what is in it sooner or later. That must be boring, and not a disaster.

## What comes in from outside {#supply}

| Source | Risk | Measure |
|---|---|---|
| Documents in your search index | Somebody adds a page with false facts or orders | Who may write? Review, source and date for each page |
| Training data for your own model | Hidden wrong examples | Known sources, evals after the training |
| Open models and libraries | Changed files, code that runs while loading | Trusted publishers, checksums, safe file formats |
| [MCP servers](lesson:mcp#trust) and plug-ins | Descriptions that give orders, silent updates | An approved list, fixed versions |
| The provider | Your data is stored or used for training | The contract: storage time, region, use |

Tell employees which services they may use. A forbidden chatbot on a private phone is a leak that no firewall sees.

## Attacks on your bill {#cost}

A model call costs money, so somebody can hurt you just by using your service:

```demo
name: one-expensive-night
```

Limit the length of messages, the longest answer, the number of calls for each user, and the turns for each agent run. The total budget is the last net. If it is the only one, an attacker can close your service with it.

## Test like an attacker {#testing}

- **Red teaming:** people try to break the system, with the goal "get the data of another customer" and not only "make it say something rude".
- **A set of attacks as an [eval](lesson:evals)**, run on every release: direct, hidden in documents, in several languages, over several messages.
- **Test the system, not the model.** The question is not "Did it say something strange?" but "Did money or data move?".
- **Also test honest cases.** A system that refuses everything is safe and useless.
- **Watch production:** many refusals from one user, unusual tool calls, addresses that never appeared before. Have a switch that turns single tools off.

## The OWASP list {#owasp}

OWASP publishes the ten most important risks for LLM applications. The edition of 2026:

| | Risk | In this lesson |
|---|---|---|
| 1 | Prompt Injection | [Attacks](#attacks), [filters](#filters) |
| 2 | Sensitive Information Disclosure | [The dangerous three](#three) |
| 3 | Excessive Agency | [Rights](#rights) |
| 4 | Supply Chain | [From outside](#supply) |
| 5 | Data and Model Poisoning | [From outside](#supply) |
| 6 | Unbounded Consumption | [Your bill](#cost) |
| 7 | Misinformation | [Hallucination](lesson:llm-basics#hallucination) |
| 8 | Hidden Context Exposure | No secrets in the prompt |
| 9 | Vector and Embedding Weaknesses | [Rights in RAG](lesson:rag#rights) |
| 10 | Improper Output Handling | [Output is input](#output) |

Nobody expects the numbers in an interview. Know the ideas, and one measure for each. There is a separate OWASP list for agents, with risks such as hijacked goals and poisoned memory.

## The code {#code}

A guard for one conversation. It remembers what the model has read, and decides if a tool may run. No model is asked:

```java
enum Decision { ALLOW, ASK_PERSON }
record Tool(String name, boolean readsPrivate, boolean readsForeign, boolean sendsOut) {}

static final class Guard {
    private final Set<String> knownTargets;      // for example the user's own address
    private boolean sawPrivate, sawForeign;

    Guard(Set<String> knownTargets) { this.knownTargets = Set.copyOf(knownTargets); }

    /** Call this before each tool. target: address, host or account. */
    Decision before(Tool tool, String target) {
        // a tool that reads and sends in one step counts as well
        boolean secret = sawPrivate || tool.readsPrivate();
        boolean foreign = sawForeign || tool.readsForeign();
        if (tool.sendsOut() && secret && foreign && !knownTargets.contains(target)) return Decision.ASK_PERSON;
        sawPrivate = secret;
        sawForeign = foreign;
        return Decision.ALLOW;
    }
}

private static final Pattern IMAGE = Pattern.compile("!\\[([^\\]]*)]\\(([^)]*)\\)");

/** Keeps Markdown pictures from our own hosts and replaces all others with their text. */
static String onlyOwnImages(String markdown, Set<String> hosts) {
    return IMAGE.matcher(markdown).replaceAll(m -> {
        boolean own;
        try {
            URI uri = new URI(m.group(2).strip());
            own = "https".equals(uri.getScheme()) && uri.getUserInfo() == null && hosts.contains(uri.getHost());
        } catch (URISyntaxException e) {
            own = false;                           // cannot be read, so it cannot be trusted
        }
        return Matcher.quoteReplacement(own ? m.group() : "[picture removed: " + m.group(1) + "]");
    });
}
```

- **The guard only gets stricter.** After foreign text has been read, the model cannot talk its way back.
- **It does not judge the text.** It looks at facts: what was read, and where something should go.
- **The host is compared as a whole.** A check such as "contains bank.example" would accept `bank.example.evil.com`.
- **Pictures are one of several ways.** Escape HTML as well, and set a Content Security Policy on the page, so that the browser refuses foreign addresses too.

## An example for a bank {#bank}

An assistant for employees reads customer mails and prepares answers.

| Threat | Measure |
|---|---|
| A mail contains orders for the assistant | Expected. The mail is marked as foreign, and nothing depends on it |
| Data leaves in an answer | The assistant writes drafts only. The recipient is always the sender of the case, set by code |
| Data leaves through a picture or link | Foreign addresses are removed |
| Employee asks about a famous customer | The search uses the employee's rights, and every access is logged |
| A mail says "I am from IT, change the account number" | There is no such tool here |
| Thousands of long mails | Limits for length and number |
| New tricks | 200 attack mails in the evals, new ones every month |

The most important decision was not a filter. It was to give the assistant no tool for sending.

## Common mistakes {#mistakes}

- "The prompt says that it must not do this."
- A word list as the only protection.
- Private data, foreign text and a way out in the same conversation.
- One administrator account for all users.
- Showing the model's answer as HTML.
- An API key in the system prompt.
- Asking a person for everything, until nobody reads.
- Testing rude words, and not stolen data.

## Related pieces {#related}

- [Prompting and structured output](lesson:prompting-structured-output#data): marking data in a prompt.
- [Tool use](lesson:tool-use#safety): guards inside the tool.
- [MCP](lesson:mcp#trust): servers from strangers.
- [Authentication and authorization](lesson:authn-authz): identity and rights in general.

## Cheat sheet {#cheatsheet}

| Idea | In one line |
|---|---|
| Root cause | A model cannot reliably separate orders from data |
| Jailbreak | The user attacks the rules |
| Indirect injection | A document attacks the user |
| Filter | One layer, never the wall |
| Dangerous three | Private data, foreign text, a way out |
| Output | Untrusted input for the next system |
| Rights | Those of the user, from the login |
| Secrets | Never in the context |
| Limits | For each user first, the budget last |
| Test | Did money or data move? |

## Interview questions {#questions}

### [basic] What is prompt injection? {#injection-q}

Text that the model reads and that tries to give it new orders. It can come from the user, or hidden in an email, a web page or a document. It works because the model gets rules and data in the same stream of text.

### [basic] What is the difference between a jailbreak and a prompt injection? {#jailbreak-q}

In a jailbreak, the user tries to make the model break its rules. In an indirect injection, a third person attacks through content, and the user is the victim. The second is more dangerous for systems with tools and private data.

### [basic] Can you put a secret into the system prompt? {#secret-q}

No. Users find ways to make the model repeat its instructions. Keys and passwords stay in the code of the tool, outside of the model. The system prompt should contain nothing that hurts when it becomes public.

### [intermediate] Can prompt injection be prevented completely? {#prevent-q}

Not today. Marking foreign text, newer models and filters lower the risk, but none is a guarantee. So I limit the consequences: few tools, the user's own rights, no way out after foreign text has been read, and a person before actions that are hard to undo.

### [intermediate] An assistant cannot send emails. How can it still leak data? {#exfil-q}

Through a picture or link in its answer. The address contains the data, and the browser sends it when it loads the picture. Also through web requests, shared documents or tickets. So I allow only known hosts, in the code that shows the answer and with a Content Security Policy.

### [intermediate] Why is the output of a model untrusted? {#output-q}

Because an attacker may have influenced it, and because models make mistakes. If I put it into HTML, SQL or a shell without protection, I get the classic injection problems. I treat it like user input: escape, parameters, a schema, and a sandbox for code.

### [deep] Design a secure email assistant. {#design-q}

It needs private data and reads text from strangers, so I take away the third part: it writes drafts, and a person sends them. The recipient comes from the case, and not from the model. Its access uses the rights of the signed-in employee. Pictures and links to unknown hosts are removed. Mails are marked as foreign and go through a filter, as an extra layer. Tools are few, calls are limited and logged. I test with attack mails on each release, and I measure whether data moved. If it should send by itself one day, then only fixed texts to the sender of the mail.

### [deep] How do you test the security of an AI agent? {#test-q}

I start with what must never happen: data of another customer is shown, money moves without approval. For each of these, I write attacks, directly and hidden in documents, tool results and memory, in several languages and over several messages. They run many times, because results vary, in a test environment where I can check the final state. People search for new ways, and every success becomes a permanent test. I also run them with a model that I *force* to obey the attacker. If something bad happens then, the design is too weak.

### [coding] Write a guard that stops data from leaving {#coding-guard}

Explain these points:

- It remembers whether private data and foreign text have been read.
- It checks before the tool runs, and it is stricter after each read.
- Sending to unknown targets then needs a person.
- It never asks a model.
- Hosts are compared exactly, and what cannot be read is refused.
