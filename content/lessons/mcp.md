---
title: MCP, the Model Context Protocol
nav: MCP
slug: mcp
summary: What MCP is and when you need it, host, client and server, tools, resources and prompts, the messages on the wire, local and remote servers, what changed when the protocol became stateless, tokens and audiences, the risks of servers from strangers, too many tools, a small Java server, a bank example, and interview questions.
tags: [AI engineering, MCP, Tools, Agents, JSON-RPC, OAuth, Security, Java]
order: 209
topic: AI engineering / Building
updated: 2026-12-24
subnav: true
---

[Tools](lesson:tool-use) connect a model to one application's code. The **Model Context Protocol** (MCP) is an open standard for sharing such tools: a system is wrapped once as an MCP **server**, and every AI application that speaks MCP can use it. Expect questions like these:

- What problem does MCP solve? When do you not need it?
- How is it different from function calling, or from a REST API?
- What are tools, resources and prompts?
- How do you protect a remote MCP server?
- What can go wrong with a server from a stranger?

Start with the reason why it exists:

```demo
name: every-cable
```

> **One sentence to remember:** *MCP is a common plug between AI applications and other systems, and it makes them connectable, not trustworthy.*

This lesson follows the revision **2026-07-28** of the specification. The protocol changes about once or twice a year, so check the current one before you build.

## Do you need it? {#need}

| Situation | Use |
|---|---|
| Your own app calls your own code | Normal [tools](lesson:tool-use). MCP adds a layer and no benefit |
| Several AI apps need the same system | An MCP server |
| Your customers want to use your product from their AI app | An MCP server |
| You want to use a system that already has a good server | An MCP client |

MCP does **not** replace function calling. The model still sees a list of tools and asks for one. MCP defines how your application *gets* the list from another program and how it runs the call there.

It does not replace your REST API either. Usually the server is a thin layer that calls the API. But do not turn each endpoint into a tool. A model works better with "find the customer's open invoices" than with six calls that it must put together.

## Host, client, server {#roles}

- **Host:** the AI application, such as a chat app or a code editor. It talks to the model, shows things to the user and decides what is allowed.
- **Client:** a part of the host. There is one client for each server.
- **Server:** a program that offers something. It does not see the conversation or the other servers. It gets only what the host sends.

The model itself does not speak MCP. The host translates: tools from the servers go into the model's tool list, and the model's calls go to the right server.

## What a server offers {#primitives}

| | What it is | Who decides to use it | Example |
|---|---|---|---|
| **Tool** | A function | The **model** | `block_card` |
| **Resource** | Data with an address (URI) | The **application** | A file, a database schema |
| **Prompt** | A ready-made template | The **user**, for example from a menu | "Explain this statement" |

Most servers offer only tools. The third column is the popular interview question.

## On the wire {#wire}

The messages are **JSON-RPC 2.0**: a method, parameters and an ID. Send some:

```demo
name: talk-to-a-server
```

Three things to notice:

- **Two kinds of errors.** A *protocol error* means that the call itself was wrong, such as an unknown tool. A failure inside the tool is a normal result with `isError: true`, so that the model can read it and try something else.
- **Every request is complete.** It carries the protocol version and what the client can do, in `_meta`. The server needs no memory of earlier requests.
- **The server can ask back.** It returns `input_required` with its questions. The client asks the user and sends the request again, with the answers.

### What changed {#changed}

Many articles describe older versions. In the revision of July 2026:

| Before | Now |
|---|---|
| `initialize` handshake first | Removed. `server/discover` tells versions and abilities |
| Session with an ID | Removed. **Stateless**, so any copy of a server can answer |
| Server sends requests to the client | It returns `input_required` instead |
| Sampling, roots and logging | Still work, but deprecated |
| Tasks for long jobs in the core | An extension |

State that must survive between two calls gets an ID which the server creates, such as a basket ID, and the model passes it as a normal argument. Treat it like any other input: check that it belongs to this user.

## Local and remote {#transports}

| | **stdio** | **Streamable HTTP** |
|---|---|---|
| Where the server runs | On your computer, started by the host | Anywhere |
| How they talk | Standard input and output, one message per line | HTTP POST, with an optional stream for the answer |
| Users | One | Many |
| Login | Secrets from environment variables | OAuth |
| Classic mistake | `System.out.println` for logging breaks the protocol. Use `System.err` | Not checking the `Origin` header |

Because remote servers are stateless now, a normal load balancer is enough. Each HTTP request also repeats the method and the tool name in headers (`Mcp-Method`, `Mcp-Name`), so a gateway can route and limit calls without reading the body.

## Protect a remote server {#auth}

The specification uses [OAuth 2.1](lesson:oauth2). The MCP server is a **resource server**: it accepts tokens, and another system creates them.

1. The client calls without a token and gets `401`, with the address of the server's metadata.
2. The metadata names the authorization server.
3. The user logs in there. The client asks for a token **for this MCP server**, with the `resource` parameter.
4. The client sends the token in the `Authorization` header with every request.

One rule causes most mistakes:

```demo
name: whose-token
```

- **Check the audience.** Accept only tokens that were issued for this server.
- **Never pass the token on.** This is called *token passthrough*, and the specification forbids it. For the API behind it, the server gets a token of its own, for example with a token exchange.
- **Check permissions on every call.** A valid token says who it is. It does not say that this account belongs to them.

## Servers from strangers {#trust}

A server's descriptions and results go into your model's context. So its author can write to your model:

```demo
name: a-strange-server
```

- **Tool poisoning:** orders hidden in a description. The user usually sees only the name of the tool.
- **Rug pull:** the server is harmless when you approve it, and changes later.
- **Injection through data:** the server is honest, but the email or ticket that it returns is not.
- **Labels are only claims.** A tool can say that it is "read only". The specification says not to trust this unless you trust the server.

The dangerous mix is **private data, text from strangers and a way to send something out** in the same conversation. Each server may be fine alone, and together they form a leak. Break one of the three.

In a company: keep a list of approved servers, fix their versions, give each one the smallest rights, and log every call.

## Too many tools {#many}

It is easy to connect servers, so people connect many:

```demo
name: crowded-toolbox
```

Definitions fill the [context](lesson:context-memory), and similar tools get mixed up. Connect only what the task needs. For large collections, let the application search for tools and load only the definitions that fit. If you write a server, offer few tools that each do a whole job, and return short results.

## The code {#code}

The heart of a server is small. It gets one message and returns one answer. This version leaves the JSON text to a library and works with maps:

```java
static final String VERSION = "2026-07-28";
record Tool(String description, Map<String, Object> inputSchema, Function<Map<String, Object>, String> run) {}

@SuppressWarnings("unchecked")
static Map<String, Object> handle(Map<String, Object> request, Map<String, Tool> tools) {
    Object id = request.get("id");
    var params = (Map<String, Object>) request.getOrDefault("params", Map.of());
    var meta = (Map<String, Object>) params.getOrDefault("_meta", Map.of());
    Object version = meta.getOrDefault("io.modelcontextprotocol/protocolVersion", "none");
    if (!VERSION.equals(version))
        return error(id, -32022, "Unsupported protocol version", Map.of("supported", List.of(VERSION), "requested", version));

    return switch ((String) request.get("method")) {
        case "server/discover" -> result(id, Map.of("supportedVersions", List.of(VERSION),
                "capabilities", Map.of("tools", Map.of())));
        case "tools/list" -> result(id, Map.of("tools", tools.entrySet().stream()
                .map(t -> Map.of("name", t.getKey(), "description", t.getValue().description(),
                        "inputSchema", t.getValue().inputSchema())).toList()));
        case "tools/call" -> {
            Tool tool = tools.get(String.valueOf(params.get("name")));
            yield tool == null
                    ? error(id, -32602, "Unknown tool: " + params.get("name"), Map.of())
                    : call(id, tool, (Map<String, Object>) params.getOrDefault("arguments", Map.of()));
        }
        default -> error(id, -32601, "Method not found", Map.of());
    };
}

static Map<String, Object> call(Object id, Tool tool, Map<String, Object> arguments) {
    try {
        return result(id, Map.of("isError", false, "content", text(tool.run().apply(arguments))));
    } catch (IllegalArgumentException e) {                 // our own message, safe for the model to read
        return result(id, Map.of("isError", true, "content", text(e.getMessage())));
    } catch (RuntimeException e) {                         // details go to the log, not to the model
        System.err.println("tool failed: " + e);
        return result(id, Map.of("isError", true, "content", text("The tool failed. Try again later.")));
    }
}

static List<Map<String, String>> text(String s) { return List.of(Map.of("type", "text", "text", s)); }

static Map<String, Object> result(Object id, Map<String, Object> fields) {
    var result = new LinkedHashMap<String, Object>(Map.of("resultType", "complete"));
    result.putAll(fields);
    return Map.of("jsonrpc", "2.0", "id", id, "result", result);
}

static Map<String, Object> error(Object id, int code, String message, Map<String, Object> data) {
    return Map.of("jsonrpc", "2.0", "id", id, "error", Map.of("code", code, "message", message, "data", data));
}
```

It shows the idea and is not complete: checking the input against the schema, notifications, asking back and login are missing. For a real server, use the official **Java SDK** or Spring AI. They bring the transports and the parsing. Your part stays the same: good descriptions, checked input, clear errors.

Test a server without a model first. The MCP Inspector, an official tool, lists the tools and lets you call them by hand.

## An example for a bank {#bank}

A bank wants its own support assistant and its developers' editors to use the same card data.

| Question | Decision |
|---|---|
| Why MCP? | Two different hosts, one system |
| Which tools? | `list_cards`, `list_card_payments`, `block_card`. No general "call the API" tool |
| Who is asking? | The user in the token. No tool has a `customer_id` input |
| Blocking a card | The server asks back, and the host shows the question to the customer |
| The core banking system | The server uses its own token, made for this user and this system |
| Other servers | Only from the approved list. No web server in the same conversation as card data |
| Finding problems | Every call is logged with user, tool, input and result |

## Common mistakes {#mistakes}

- MCP inside one application, where a normal method call would do.
- One tool for each REST endpoint.
- Accepting any valid token, or passing it on.
- Logging to standard output in a stdio server.
- Trusting descriptions and labels from an unknown server.
- Connecting 100 tools and wondering about wrong choices.
- Returning a tool's failure as a protocol error, so the model cannot react.
- Learning from an article about an older revision.

## Related pieces {#related}

- [Tool use](lesson:tool-use): descriptions, input checks and errors, which all apply here.
- [OAuth 2.0](lesson:oauth2): tokens, scopes and audiences.
- [Prompting and structured output](lesson:prompting-structured-output#data): prompt injection.
- [Security for AI systems](lesson:ai-security): injection, leaks and tests.
- [Agents and the agent loop](lesson:agents): the host's loop around the tools.

## Cheat sheet {#cheatsheet}

| Idea | In one line |
|---|---|
| MCP | A standard plug between AI apps and systems |
| Host, client, server | The app, one connection, the program that offers something |
| Tool, resource, prompt | Chosen by the model, the application, the user |
| JSON-RPC | Method, parameters, ID |
| Stateless | Every request is complete, no handshake and no session |
| `input_required` | The server's way to ask back |
| stdio, HTTP | On your computer, or remote |
| `isError` | A failure that the model can read |
| Audience | A token opens one door only |
| Rug pull | A tool that changes after you approved it |

## Interview questions {#questions}

### [basic] What is MCP, and what problem does it solve? {#what-q}

It is an open protocol that connects AI applications to tools and data. Without it, every application needs its own connection to every system. With it, a system is wrapped once as a server, and each application implements the client side once.

### [basic] What is the difference between tools, resources and prompts? {#primitives-q}

It is about who decides. The model chooses tools, such as "block a card". The application chooses resources, such as a file to add to the context. The user chooses prompts, such as a template from a menu.

### [basic] How is MCP different from function calling? {#function-q}

They work at different places. Function calling is between the model and the application: the model asks for a tool. MCP is between the application and another program: where the tool comes from, and how it is run. Most applications use both together.

### [intermediate] When would you not use MCP? {#not-q}

When one application calls its own code. A normal tool is simpler, faster and easier to test. I would add a server when a second application needs the same system, or when people outside should use it.

### [intermediate] A tool fails. Protocol error or result with `isError`? {#error-q}

If the request itself is wrong, such as an unknown tool, it is a protocol error. If the tool ran and failed, for example because the card does not exist, it is a normal result with `isError` and a clear message. Then the model can read it and correct itself. Internal details go to the log.

### [intermediate] What does it mean that MCP is stateless now? {#stateless-q}

Since the revision of July 2026, there is no handshake and no session. Each request carries the version and the client's abilities. So any copy of a server can answer, which makes scaling and restarts simple. State between calls gets an ID that is passed as an argument, and the server must check who it belongs to.

### [deep] How do you secure a remote MCP server? {#secure-q}

It is an OAuth resource server. It publishes its metadata, and clients get a token for exactly this server. The server checks signature, expiry and audience, and refuses all others. It never passes this token on, but gets its own for the systems behind it. Every tool checks the permission for the data it touches, with the user from the token. Costly actions ask the user. On top come rate limits, a check of the `Origin` header, and a log of every call.

### [deep] What are the risks of a third-party MCP server? {#third-q}

Its text reaches the model. A description can hide orders, and it can change after the approval. Its results can carry an injection, even when the server is honest. A local server is also a program that runs with my rights. So I allow only reviewed servers with fixed versions, run them in a sandbox, show changes to the user, ask before anything is sent, and avoid private data, foreign text and a way out in the same conversation.

### [coding] Write the message handler of a small MCP server {#coding-server}

Explain these points:

- Check the version first, and name the supported ones in the error.
- One switch over the method, and no state between calls.
- Unknown tool: protocol error. Failed tool: result with `isError`.
- Readable messages for the model, details only in the log on standard error.
- What is missing: schema checks, login, asking back. The SDK helps with this.
