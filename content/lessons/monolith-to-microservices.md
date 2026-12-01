---
title: Decomposition and migration — bounded contexts, modular monolith and the strangler fig
nav: Decomposition and migration
slug: monolith-to-microservices
summary: How to decide service boundaries and migrate safely: monolith vs microservices trade-offs, domain-driven design and bounded contexts, decomposing by business capability, the modular monolith, the strangler fig pattern, splitting the shared database, anti-corruption layers, the distributed monolith trap and team topology, with Java examples and interview questions.
tags: [Microservices, DDD, Bounded context, Strangler fig, Modular monolith, Migration, Spring Modulith]
order: 34
topic: Microservices / Fundamentals
updated: 2026-11-24
subnav: true
---

"We have a monolith. How would you move to microservices?" is one of the most common architecture questions. The interviewer wants to hear four things:

1. You do not rewrite everything from scratch.
2. You find the boundaries from the business, not from the technology.
3. You split the database last, and carefully.
4. You know when *not* to split.

This lesson covers how to choose boundaries, the modular monolith, the strangler fig migration and the traps.

It builds on [microservice patterns](lesson:microservice-patterns), which gives the overview. Related lessons:

- [state management](lesson:microservice-state), the [saga pattern](lesson:saga) and [event sourcing](lesson:event-sourcing-cqrs), which replace transactions across tables,
- [Kubernetes](lesson:kubernetes), where the services run,
- [REST API design](lesson:rest-api-design).
- [Monolith vs microservices](lesson:monolith-vs-microservices#compare), a full comparison, a decision guide and a catalogue of migration strategies.
- [Microservices back to a monolith](lesson:microservices-to-monolith#signals), when and how to merge services back.

The animation has four scenes: finding the boundaries, the strangler fig, splitting the database, and the modular monolith.

```demo
name: decomposition-walk
```

> **One sentence to remember:** *Draw boundaries around business capabilities, clean them up inside the monolith, then move one slice at a time and split the database last.*

## Why migrate at all {#why}

A monolith is not a mistake. It is one deployable unit with one database. It is simple to build, test, run and debug, and it has ACID transactions.

Move away from it only for a reason you can name:

| Pain | Microservices may help when |
| --- | --- |
| Many teams block each other on one codebase and one release. | Each team can own and deploy its own service. |
| One part needs much more scale than the rest. | That part can scale on its own. |
| Releases are slow and risky. | Small releases can go out on their own. |
| One failure or memory leak takes everything down. | A failure stays inside one service. |
| One technology limits a part of the system. | A service can use a different stack. |

If you cannot name the pain, do not migrate. Microservices add network calls, partial failure, eventual consistency, distributed tracing and a platform to run. A small team usually does better with a **modular monolith**.

## Finding the boundaries {#boundaries}

**Split by business capability, not by technical layer.** A **capability** is something the business does, such as holding accounts, moving money, issuing cards or notifying customers.

One service per layer (web, logic, data) is the classic mistake. Every feature still needs all three layers, so nothing can change or deploy alone.

**Domain-driven design (DDD)** gives you the tools:

- **Ubiquitous language.** The business and the code use the same words.
- **Bounded context.** The area inside which a word has one precise meaning and one model. "Customer" is a verified identity in Accounts, a cardholder with limits in Cards, and a segment with consent in Marketing. Do not force one shared `Customer` class on all three.
- **Context map.** A picture of how the contexts relate. Examples are a customer-supplier API, a shared event, a conformist (one side simply adopts the other's model), and an **anti-corruption layer**, which translates another model so it does not leak into yours.
- **Aggregate.** The unit of consistency inside a context (see [event sourcing](lesson:event-sourcing-cqrs)). One transaction changes one aggregate.

Practical ways to find the contexts:

- **Event storming.** Run a workshop with domain experts. Put the business events on a wall and group them.
- **Listen for where the language changes.**
- **Look at team ownership.** **Conway's law** says that systems copy the communication structure of the teams that build them.
- **Look at which data changes together.**

A good service has **high cohesion**: things that change together stay together. It also has **low coupling**: it makes few calls to other services.

Signs of a wrong boundary:

- Two services always change and deploy together.
- One service needs a synchronous call to another for almost every request.
- A business operation needs a distributed transaction across three services.

Try it in the lab: [Finding the boundaries of a bank](lab:ms-boundaries).

## The modular monolith {#modular}

Before you split, make the boundaries real **inside** the monolith:

- Each business module has a **public interface**. Everything else is package-private or hidden.
- Modules may call each other only through those interfaces, or through **in-process events** (events sent inside the same program).
- Each module **owns its tables**, and no other module reads them.
- A build or a test **enforces** these rules. Without that, the rules wear away.

In Spring, **Spring Modulith** checks the module boundaries and documents them. ArchUnit does the same for any Java project.

```java
// verifies in a normal unit test that modules only use each other's public API
class ModularityTests {
    @Test
    void verifiesModuleStructure() {
        ApplicationModules.of(BankingApplication.class).verify();
    }
}

// a module publishes an in-process event instead of calling another module's internals
@Service
class PaymentService {
    private final ApplicationEventPublisher events;

    @Transactional
    void complete(Payment payment) {
        payment.markCompleted();
        events.publishEvent(new PaymentCompleted(payment.id(), payment.amount()));
    }
}
```

The payoff: you get most of the design benefit without any network cost. The seams between modules are where you would cut services later.

Sometimes the modular monolith is where you stop, and that is a good outcome.

Try it in the lab: [From a ball of mud to a modular monolith](lab:ms-modular-monolith).

## The strangler fig migration {#strangler}

The **strangler fig** is a vine that grows around a tree until it replaces it. The pattern with this name replaces a system **step by step** instead of with a big-bang rewrite:

1. Put a **facade** in front of the monolith, such as an API gateway or a reverse proxy. At first it forwards everything.
2. Choose a **slice** with clear boundaries and modest risk, such as notifications, a read-only report or a reference-data service. Build it as a new service.
3. **Route** that slice's requests to the new service. Everything else still goes to the monolith. If the new service misbehaves, switch the route back.
4. Repeat, and move the riskier and more tangled slices later. Keep the data in step during the move, with events or **change data capture** (CDC), which reads the database's change log.
5. When nothing is routed to the monolith any more, **switch it off**.

Why it works:

- Every step is small, can be shipped and can be undone.
- The business keeps getting value.
- You learn the platform on a low-risk slice first.

Why big-bang rewrites fail:

- They take longer than planned.
- The old system keeps changing while you rewrite it.
- Nothing ships until everything is done.

Helpful techniques:

- **Branch by abstraction.** Add an interface in the monolith, then swap its implementation for a remote call.
- **Feature flags.** Move traffic over a little at a time.
- **Shadow traffic or a parallel run.** Send real requests to both the old and the new code, and compare the results before you switch.

Try it in the lab: [Strangling a banking monolith, one route at a time](lab:ms-strangler).

## Splitting the database {#database}

The shared database is the strongest link between parts of the system, and the hardest to cut. Do it in steps, so you can release and roll back each one:

1. **Stop reading other modules' tables.** The owner offers an API, or a database view, and everyone else uses it. Now the owner can change its schema freely.
2. **Copy what you need.** Where a service needs some data often, give it a **local copy**. The owner's events or change data capture keep the copy up to date. Accept that the copy is slightly out of date. For exact decisions, still ask the owner.
3. **Separate the schema**, then the database. Remove the foreign keys and joins between services.
4. **Replace transactions that spanned services** with a [saga](lesson:saga) and an outbox. Accept eventual consistency where the business allows it.

Hard cases:

- **Shared reference data.** Copy it, or make it its own small service.
- **Reports that join everything.** Build a read model or a data warehouse. Do not join across services.
- **A table that two contexts both write.** Decide who owns it. The other context asks the owner.

Try it in the lab: [Cutting a shared bank database apart](lab:ms-split-database).

## Traps {#traps}

- **Distributed monolith.** The services share a database, must be deployed together, or call each other in long synchronous chains. You get all the cost of microservices and none of the benefits. A test: can this service be changed and released alone?
- **Too many, too small services (nanoservices).** Every business operation crosses five services. Start with fewer, larger services, and split when a real reason appears.
- **Splitting by layer or by entity.** An example is a "CustomerService" that only does create, read, update and delete for one table. Split by capability instead.
- **Splitting before you understand the domain.** Wrong boundaries are expensive to fix across a network. Use a modular monolith while you learn the domain.
- **No platform.** Without CI/CD, monitoring, tracing and a container platform, every new service is a burden. Build the platform together with the first service you extract.
- **Shared libraries with business logic.** They tie every service to one release. Share contracts (schemas), not behaviour.

## Teams and migration order {#teams}

Conway's law works in both directions. If you design the teams you want, the services follow. This is called the **inverse Conway manoeuvre**.

Give each service a **single team that owns it**. That team builds it, runs it and is on call for it.

A sensible order for extraction:

1. First, **edge and low-risk** capabilities, such as notifications, documents and reference data.
2. Then, capabilities under **clear pressure to scale or to change**.
3. Last, if ever, the **core and most tangled** domain, such as accounts and the ledger.

## Cheat sheet {#cheatsheet}

| Question | Answer |
| --- | --- |
| How do you find boundaries? | Business capabilities, bounded contexts, event storming and team ownership. |
| What should you not split by? | Technical layers, or one service per table. |
| What is the safest way to migrate? | The strangler fig: a facade, then extract a slice, route it, and repeat. |
| What comes first, inside the monolith? | A modular monolith with enforced boundaries. |
| How do you cut the database? | Stop direct reads, copy data with events or CDC, split the schema, then the database. |
| What replaces transactions across tables? | A saga, an outbox and eventual consistency. |
| What are the signs of a distributed monolith? | A shared database, joint deploys and long chains of synchronous calls. |
| When should you not migrate? | With a small team, an unclear domain or no named pain. |

## Interview questions {#questions}

### [basic] Why would you move from a monolith to microservices, and why might you not? {#why-q}

Move only for a reason you can name. Good reasons are:

- many teams blocking each other,
- parts that need different scaling,
- slow and risky releases,
- the need to keep failures apart.

Do not move because it is fashionable. You take on network failures, eventual consistency, tracing and a platform to run. A small team or an unclear domain is usually better served by a modular monolith.

### [basic] What is a bounded context? {#bounded-context-q}

The part of a domain inside which a term has one precise meaning and one model.

For example, "customer" can mean a verified identity in Accounts and a cardholder in Cards. Each context keeps its own model instead of sharing one class.

Bounded contexts are the best starting point for service boundaries.

### [basic] How do you decide the boundaries of a microservice? {#boundaries-q}

By business capability and bounded context.

1. Find them with domain experts, for example in an event storming workshop.
2. Look at where the language and the data change together.
3. Look at which team owns what.

Aim for high cohesion and low coupling. If two services always change together, or one needs a synchronous call to the other for most requests, the boundary is probably wrong.

### [basic] What is the strangler fig pattern? {#strangler-q}

A way to replace a system step by step.

1. Put a facade, such as a gateway or proxy, in front of the monolith.
2. Build one slice as a new service.
3. Route that slice's traffic to the new service.
4. Repeat until the monolith gets no traffic and can be switched off.

Each step is small and can be undone, so there is no risky big-bang rewrite.

### [basic] What is a modular monolith? {#modular-q}

One deployable unit whose business modules are strongly separated. Each module:

- has a public interface and hides its internals,
- owns its tables,
- talks to the others only through interfaces or in-process events.

Tests enforce these rules, for example with Spring Modulith or ArchUnit. It gives most of the design benefit without distribution, and makes later extraction easy.

### [intermediate] Why is splitting by technical layer a mistake? {#layers-q}

Because every feature then needs changes in the web, logic and data services.

- Teams cannot work or deploy on their own.
- Every request crosses all three services.

A service should be a vertical slice of one business capability, with its own logic and its own data.

### [intermediate] What is a distributed monolith? {#distributed-monolith-q}

A system split into services that are still tightly tied together. The services:

- share a database,
- must be deployed together,
- or depend on long chains of synchronous calls.

It has the operating cost of microservices, without independent deployment. A quick test: can a service be changed and released alone without breaking the others?

### [intermediate] What is an anti-corruption layer? {#acl-q}

A translation layer between your context and another model, often a legacy system or another team's service.

- It turns the other model and its quirks into your own concepts, so they do not spread through your code.
- When the other side changes, only the layer changes.

It is useful while a monolith is being strangled.

### [intermediate] How do you migrate the database when splitting a service? {#db-split-q}

In steps that can each be undone:

1. Stop other code from reading the tables directly, and give it an API.
2. Give the consumers a local copy, fed by events or change data capture.
3. Separate the schema, then the database. Remove the joins and foreign keys between services.
4. Replace transactions across several tables with a saga and an outbox.

Never cut the database first.

### [intermediate] How do you handle reports that used to join across what are now separate services? {#reports-q}

Do not join across the databases of different services.

- Build a read model fed by events from each service, or load the data into a reporting store or warehouse. Reports then read one prepared dataset.
- For a screen that needs several services, use API composition in a backend for frontend or a gateway. Watch the delay and handle partial failure.

### [intermediate] How do you migrate with no downtime and an easy rollback? {#rollback-q}

Make every step switchable and compare before you commit.

1. Route traffic through a facade, so you can switch a slice back at any time.
2. Use feature flags and move traffic over gradually.
3. Run the old and new paths side by side and compare the results (shadow traffic) before you switch.
4. Keep the data in sync in both directions during the move.
5. Release each step on its own, so a problem points to one change.

### [deep] When would you advise against microservices? {#against-q}

When the conditions for them are missing:

- the team is small,
- the domain is unclear or changes fast,
- there is no platform for CI/CD, monitoring and containers,
- or nobody can name a problem the split solves.

A modular monolith keeps the boundaries clean, is simple to deploy and can be split later when a real need appears. Microservices solve problems of organisation and scale, and they cost operational complexity.

### [deep] How do you handle data that two contexts both need to write? {#shared-write-q}

Give each piece of data one owner.

- Others change it by asking the owner, with a command or an API call.
- Others read it from their own copy, kept up to date by events.

If both really need to write, the boundary is probably wrong. Or the data is really two different concepts with the same name, and each belongs in its own context.

### [deep] What is Conway's law and how does it affect migration? {#conway-q}

Conway's law says that systems tend to copy the communication structure of the organisation that builds them.

- If three teams share one codebase, you get a tangled system.
- If each team owns a separate capability, the services follow those lines.

So when you migrate, shape the teams too. Give each service one team that builds, runs and supports it. Then the architecture and the organisation point the same way.

### [deep] How do you order the extraction of services? {#order-q}

From the edge to the core.

1. Start with low-risk capabilities at the edge that have clear boundaries, such as notifications, documents and reference data. This builds the platform and teaches you how it works.
2. Then extract parts that are under real pressure to scale or to change.
3. Leave the core and most tangled domain, such as the ledger and accounts, until last. Ask whether it ever needs to move.

Extract where it pays off, not everything.

### [coding] Enforce module boundaries in a modular monolith with a test. {#coding-modulith}

```java
// pom.xml / build.gradle: spring-modulith-starter-core, spring-modulith-starter-test
// Layout: com.bank.accounts (public API in the package root), com.bank.accounts.internal (hidden),
//         com.bank.payments, com.bank.cards

@SpringBootApplication
public class BankingApplication {
    public static void main(String[] args) { SpringApplication.run(BankingApplication.class, args); }
}

class ModularityTests {
    ApplicationModules modules = ApplicationModules.of(BankingApplication.class);

    @Test
    void modulesAreWellFormed() {
        modules.verify();                // fails on cycles and on access to another module's internals
    }

    @Test
    void writeDocumentation() {
        new Documenter(modules).writeModulesAsPlantUml();   // diagram of modules and their dependencies
    }
}
```

What to explain:

- The root package of each module is its public API. Its sub-packages are internal.
- `verify()` fails the build when payments reaches into `accounts.internal`, or when modules depend on each other in a cycle.
- This stops the boundaries from wearing away until a module is extracted.

### [coding] Route a slice to a new service with Spring Cloud Gateway (strangler facade). {#coding-strangler}

```java
@Configuration
class StranglerRoutes {

    @Bean
    RouteLocator routes(RouteLocatorBuilder builder) {
        return builder.routes()
            // the extracted slice goes to the new service
            .route("notifications", r -> r.path("/notifications/**")
                .uri("http://notification-service:8080"))
            // a gradual cut-over: 10 percent of payment traffic to the new service
            .route("payments-new", r -> r.path("/payments/**").and().weight("payments", 10)
                .uri("http://payment-service:8080"))
            .route("payments-old", r -> r.path("/payments/**").and().weight("payments", 90)
                .uri("http://legacy-monolith:8080"))
            // everything else still goes to the monolith
            .route("legacy", r -> r.path("/**")
                .uri("http://legacy-monolith:8080"))
            .build();
    }
}
```

What to explain:

- The gateway is the strangler facade.
- Routes are matched in order, so the specific routes come first and the catch-all route comes last.
- Weighted routes move traffic over gradually. You roll back by changing the weights.
- The new service must be idempotent, and it must keep its data in step with the monolith during the move.

### [coding] Put an anti-corruption layer in front of a legacy account service. {#coding-acl}

```java
// Legacy API returns awkward, legacy-shaped data
record LegacyAcctDto(String acctNo, String stat, String bal) {}

// Our own clean model
record Account(AccountId id, AccountStatus status, Money balance) {}

@Component
class LegacyAccountAdapter implements AccountPort {          // the port our domain depends on
    private final RestClient legacy;

    LegacyAccountAdapter(RestClient.Builder builder) {
        this.legacy = builder.baseUrl("http://legacy-core:8080").build();
    }

    @Override
    public Account find(AccountId id) {
        LegacyAcctDto dto = legacy.get().uri("/acct/{no}", id.value()).retrieve().body(LegacyAcctDto.class);
        return new Account(
            new AccountId(dto.acctNo().trim()),
            "A".equals(dto.stat()) ? AccountStatus.ACTIVE : AccountStatus.CLOSED,   // translate legacy codes
            Money.sgd(new BigDecimal(dto.bal())));
    }
}
```

What to explain:

- The domain depends on the `AccountPort` interface and never sees the legacy DTO.
- All translation of codes and formats happens in this one adapter.
- When the legacy system is replaced, only the adapter changes.
