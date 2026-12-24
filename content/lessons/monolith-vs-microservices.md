---
title: Monolith vs microservices — comparison, decision guide and migration strategies
nav: Monolith vs microservices
slug: monolith-vs-microservices
summary: A side-by-side comparison of the monolith, the modular monolith and microservices across deployment, scaling, data, transactions, failure, teams, testing and cost, the hidden costs of microservices, a decision guide for when to stay, split or merge back, a catalogue of migration strategies (strangler fig, branch by abstraction, parallel run, modular monolith first, leave and layer, event interception, and why the big-bang rewrite fails), an extraction playbook for one service, the data and cut-over steps, how to measure progress, and what a bank adds, with Spring examples and interview questions.
tags: [Microservices, Monolith, Migration, Strangler fig, Modular monolith, Architecture, Spring, Gateway]
order: 35
topic: Microservices / Fundamentals
updated: 2026-12-24
subnav: true
---

"Monolith or microservices?" is one of the most common architecture questions in an interview. The weak answer is "microservices are modern, so use them". A good answer compares the two on real things, says when each one wins, and explains how to move from one to the other without a disaster. Expect questions like these:

- What is the difference between a monolith and microservices?
- What do you gain, and what do you pay?
- When would you not use microservices?
- How do you migrate a live system, step by step?
- How do you know a migration is working, or that it went too far?

This lesson goes wide on the **comparison** and the **migration strategies**. For how to find service boundaries, the modular monolith in detail and splitting the shared database, see [Decomposition and migration](lesson:monolith-to-microservices#boundaries). For moving the data itself, see [SQL and NoSQL migration](lesson:sql-nosql-migration#phases). The examples use a bank.

Inside a monolith, a call between two modules cannot get lost. See what changes when the network sits between them:

```demo
name: longer-chain
```

> **One sentence to remember:** *Start simple, split only for a reason you can name, and move one small slice at a time with a way back.*

In more detail: a monolith is not a mistake, microservices are not a goal, and the safe path between them is small steps, each one checked and reversible.

## Three styles, not two {#styles}

The question is often asked as "one or the other", but there are three common styles, and the middle one matters most.

| Style | What it is | Deploys as | Data |
| --- | --- | --- | --- |
| **Monolith** | One codebase, in which everything can call everything. | One unit. | One shared database. |
| **Modular monolith** | One deployable unit, but split inside into modules with clear boundaries and public interfaces. | One unit. | One database, with each module owning its own tables. |
| **Microservices** | Many small services, each owned by a team and deployed on its own. | Many units. | One database for each service. |

A **distributed monolith** is the trap beside them: many services that share a database, must be released together, or call each other in long chains. It has the cost of microservices and none of the benefits ([the trap](lesson:monolith-to-microservices#traps)).

The three styles are points on a line, not a ladder you must climb. Many successful systems stay a modular monolith for their whole life.

## The comparison {#compare}

This table compares the monolith and microservices on the things that matter in practice. Read each row as "what you get" and "what you pay".

| Area | Monolith (and modular monolith) | Microservices |
| --- | --- | --- |
| **Deployment** | One build, one release. Simple, but every change ships everything. | Each service ships alone. Small releases, but many pipelines to run. |
| **Scaling** | Scale the whole application, even if one part is busy. | Scale only the busy service. Cheaper at large scale. |
| **Data** | One database. Joins and reports are easy. | One database for each service. No joins across services. |
| **Transactions** | ACID transactions across the whole domain. | A transaction stays inside one service. Across services you need sagas and eventual consistency ([saga](lesson:saga)). |
| **Calls between parts** | A method call: fast and reliable. | A network call: slower, and it can fail, time out or arrive twice. |
| **Failure** | One crash or memory leak can take everything down. | A failure can stay inside one service, if you build for it ([resilience](lesson:microservice-resilience#cascade)). |
| **Technology** | One stack, one language version. | Each service can choose its own, at the cost of more skills to maintain. |
| **Team work** | Many teams share one codebase and one release train, and they block each other as the team grows. | Teams own services and move at their own speed, if the boundaries are right. |
| **Testing** | Start the application and test it. End-to-end tests are simple. | Unit tests are easy. Integration needs contracts and test environments ([contract tests](lesson:microservice-communication#contracts)). |
| **Debugging** | One process, one stack trace, one log. | A request crosses services. You need tracing and central logs ([tracing](lesson:distributed-tracing#signals)). |
| **Operations** | One thing to run and monitor. | A platform: containers, discovery, gateway, monitoring, secrets, CI/CD. |
| **Security** | One entry point to protect. | Many entry points, and every call between services must be authenticated. |
| **Cost** | Low to start. Rises with size and team count. | High to start. Pays off only at a scale and team size that need it. |
| **Onboarding** | Read one codebase. | Learn the map of services and their contracts. |
| **Change across areas** | One pull request changes everything at once. | A change across several services needs coordinated releases and compatible contracts. |

The key idea: microservices **move complexity** from inside the code to the space between services. You get independence, and you pay with network, data and operations problems.

## The hidden costs of microservices {#cost}

Teams often count the benefits and forget these costs:

- **The network is not reliable.** Every call can be slow, fail or time out. You need timeouts, retries, circuit breakers and idempotent operations.
- **Data is split.** There are no joins and no cross-service transactions. Reports need a read model or a warehouse.
- **Eventual consistency.** After a change, other services see it a little later. The business must accept that, and the screens must handle it.
- **Observability.** You need distributed tracing, central logs and metrics for each service, or you cannot find a problem.
- **A platform.** You need CI/CD for every service, a container platform, a gateway, service discovery, configuration and secret management.
- **Versioning.** Services change at different times, so every contract must stay compatible while old and new versions run together.
- **Duplicate effort.** Each service repeats the same setup: logging, security, health checks. Templates and a platform team reduce this.
- **People.** Teams need the skills to run what they build, including being on call.

If the team is small, and the pain is not clear, these costs usually exceed the benefits.

## Which one: a decision guide {#decide}

Answer these questions before you choose. If you cannot name the pain, stay with the simpler style.

1. **What is the problem today?** Name it: slow releases, teams blocking each other, one part that needs more scale, or one failure that stops everything.
2. **How big is the team?** A single team of about ten people rarely needs services. Many teams on one codebase often do.
3. **How well do we know the domain?** If the boundaries are unclear, wrong splits are costly. Learn the domain inside a modular monolith first.
4. **Do we have the platform and the skills?** CI/CD, monitoring, tracing and on-call must exist before the first service goes live.
5. **Can the business accept eventual consistency?** If a flow needs strict consistency across areas, keep it in one service.
6. **Is the parts' scaling very different?** A heavy report or a spiky service is a good candidate for its own deployment.

A rough guide:

| Situation | Suggested style |
| --- | --- |
| A new product, a small team, an unclear domain | A **modular monolith**. Split later if needed. |
| A working monolith that is slow to release because of many teams | **Extract** the parts with clear boundaries, one at a time. |
| One component with very different scale, load or release rhythm | **Extract only that component.** Leave the rest. |
| A system already split into too many tiny services that are hard to run | **Merge** some services back (see below). |
| A regulated core, such as the ledger, with strict consistency | Keep it **together**, and surround it with services at the edge. |

**Signs it is time to split.** Teams wait on each other for releases. A change in one area breaks another. One part needs ten times the capacity. Builds and tests take too long.

**Signs you went too far.** Most features touch five or more services. A small change needs coordinated releases. Nobody understands the whole flow. The platform costs more than the product delivers. Services are so small that they only call each other. In these cases, **consolidate**: merge services that always change together into one.

## Migration strategies {#strategies}

There is no single way to migrate. These are the main strategies. You will often combine them.

| Strategy | Idea | Good for | Main risk |
| --- | --- | --- | --- |
| **Strangler fig** | Put a facade in front, and move one slice at a time to a new service. | Most migrations of live systems. | A long middle period with two systems. |
| **Branch by abstraction** | Put an interface in the monolith, then swap its implementation for a call to the new service. | Parts deep inside the code that no request routing can reach. | Requires clean seams in the code. |
| **Parallel run** | Run old and new code on the same input and compare the results. | High-risk logic, such as interest or fee calculations. | Double the load and the comparison work. |
| **Modular monolith first** | Clean up the boundaries inside the monolith, and extract later. | An unclear domain, or a tangled codebase. | Takes discipline, and some teams never go on to extract. |
| **Leave and layer** | Do not touch the old code. Build new features as new services around it. | Old code that nobody dares to change. | The monolith stays, and the two worlds must talk. |
| **Event interception** | Use change data capture or events to feed the new service from the monolith's data. | When the monolith cannot be changed, but its data can be read. | Eventual consistency and mapping effort. |
| **Big-bang rewrite** | Rebuild everything, then switch. | Almost never. | It takes longer than planned, the old system keeps changing, and nothing ships until the end. |

### Strangler fig {#strangler-strategy}

Put a facade, such as an API gateway or a reverse proxy, in front of the monolith. Choose one slice, build it as a service, and route its requests to the service. Everything else still goes to the monolith. If the service misbehaves, route back. When nothing is left in the monolith, switch it off. The details and a lab are in [the strangler fig](lesson:monolith-to-microservices#strangler).

### Branch by abstraction {#abstraction}

Some code is not reached by a request you can route. For example, a notification sender is called from deep inside a payment flow. Use **branch by abstraction**:

1. Create an interface for the capability inside the monolith.
2. Make the existing code the first implementation, and call it through the interface.
3. Build the second implementation, which calls the new service.
4. Choose between them with a feature flag, and move traffic over in steps.
5. When the new one is stable, delete the old one and the flag.

You never have a broken build in the middle, because both implementations exist and one is always selected.

### Parallel run {#parallel}

For logic where a wrong answer is expensive, run both versions on the same real input. The user gets the **old** result. The system compares the new result in the background and records any difference. When the mismatches reach zero, or are explained, switch. This is the same idea as shadow reads in [the data migration](lesson:sql-nosql-migration#reads).

### Modular monolith first {#modular-first}

If the code is tangled, you cannot extract a clean service, because there is no clean seam. First enforce boundaries inside the monolith: modules with public interfaces, no access to another module's tables, and tests that fail on a forbidden dependency ([modular monolith](lesson:monolith-to-microservices#modular)). After that, extracting a module is mostly a matter of putting a network between two sides that already behave like separate parts. Often you find you never need to extract it at all.

### Leave and layer {#layer}

If the old core is risky and works, leave it. Build new capabilities as services around it, and use an **anti-corruption layer** to translate between the old model and the new one ([ACL](lesson:monolith-to-microservices#acl-q)). The monolith shrinks in importance, as new features live elsewhere.

### Why the big-bang rewrite fails {#big-bang}

- It takes longer than planned, because the old system hides many rules that nobody wrote down.
- The old system keeps changing during the rewrite, so the target keeps moving.
- Nothing is delivered until the very end, so the business gets no value and loses patience.
- The switch is one large risk with no way back.

If someone proposes a rewrite, ask: what ships first, how do we compare it with the old one, and how do we go back?

## The extraction playbook {#playbook}

Use the same routine for every service. This keeps each step small.

**Before the first service.** Make sure the basics are ready: a CI/CD pipeline that can build and release a service, a gateway, central logs, metrics and tracing, secret management and an on-call rota. Tests around the monolith are also needed, so you can tell when behaviour changes. If these are missing, build them first, together with the first service.

**Choose the first slice.** Score each candidate on value and risk:

| Question | A good first slice |
| --- | --- |
| How clear are its boundaries? | Few links to other parts. |
| How risky is a mistake? | Low: notifications, documents, reference data. |
| Is there a real benefit? | A team, a scale need or a release pain that it removes. |
| Is the data separable? | It owns its own data, or can copy it. |

Avoid the core ledger as the first step. Learn the platform on something safe.

**Extract one service in steps:**

1. **Find the seam.** Identify the code, the data and the callers of the capability. Draw the boundary.
2. **Write tests** that pin down the current behaviour, called **characterisation tests** or a **golden master**: record real inputs and outputs from the monolith.
3. **Create the interface** inside the monolith, and route the callers through it (branch by abstraction).
4. **Build the service** behind the same contract. Pass the recorded tests against it.
5. **Give it its data.** Start by copying the data and keeping it in sync, then move ownership ([data steps](#data)).
6. **Run in parallel or in shadow.** Compare results on real traffic. Fix the differences.
7. **Route a small share** of traffic with a flag or a gateway weight. Grow it in steps, with a way back.
8. **Delete the old code** and the flag once the service has run safely for a set time.

**Define "done" for each slice.** A slice is done when the old code and the old tables are removed, the service has its own pipeline, dashboards and on-call, and no caller bypasses its contract. A slice that is only half removed leaves you with two systems to maintain.

## Moving the data {#data}

The data is the hardest part, as explained in [splitting the database](lesson:monolith-to-microservices#database). The usual sequence for one service:

1. **Shared database, owned tables.** The new service reads and writes its own tables in the shared database. Nobody else touches them directly.
2. **Own schema.** Move the tables to a separate schema, and then to a separate database. Remove joins to the other tables.
3. **Copy what is needed.** The service keeps a local copy of data it reads often, kept current by events or change data capture. Accept that the copy may be slightly stale.
4. **Replace cross-table transactions** with sagas and an outbox, where the business allows eventual consistency ([outbox](lesson:spring-messaging#outbox)).
5. **Move the data** safely: backfill, sync, verify, shift reads, shift writes, with a way back ([the phases](lesson:sql-nosql-migration#phases)).

Never let two services write the same table for long. Decide on one owner, and let the other ask it.

## Cutting over traffic and rolling back {#cutover}

- **Contracts first.** The new service must keep the same contract as the monolith, so callers do not change. Add fields, do not remove or rename them, until the old version is gone.
- **Move traffic in steps:** an internal tenant, 1 percent, 5, 25, 100 percent. A gateway weight, a feature flag or a header can do it.
- **Watch the numbers at every step:** errors, latency (p95 and p99), mismatches in a parallel run, and business totals.
- **Write kill criteria in advance:** the limits that make you flip back. A written rule is easier to follow during an incident.
- **Keep the way back.** The old code stays until the soak period ends. A change to the data schema follows expand and contract, so both versions work ([expand and contract](lesson:deployment-strategies#database)).
- **Practise the rollback** in a test environment before you need it.

## Measuring progress {#measure}

You need evidence that the migration is helping, and a sign when to stop.

- **Delivery speed:** deployment frequency, lead time for changes, change failure rate and time to restore, called the DORA metrics.
- **Team independence:** how often a team can release without waiting for another. Count releases that needed coordination.
- **Reliability:** error rate and availability for each service, and the blast radius of an incident.
- **Cost:** the platform and cloud cost against the value delivered. Include people.
- **Progress:** the share of traffic and of data that has moved, and the amount of code deleted from the monolith.
- **Stop rule:** if the numbers do not improve after a few slices, pause and ask why. It is better to stop at a modular monolith with two or three services than to continue for the sake of the plan.

## Teams and ownership {#teams}

Architecture and teams influence each other (Conway's law). Plan both:

- **One team owns each service.** It builds it, runs it and is on call for it.
- **A platform team** provides the pipelines, templates, gateway and observability, so other teams do not each rebuild them.
- **Shared standards:** API style, error format, security, logging and versioning, written down and checked in the pipeline.
- **Change the teams first.** Shape the teams you want, and the services tend to follow (the inverse Conway manoeuvre).
- **Plan the on-call load.** Many services with a small team means constant alerts. Keep the number of services in line with the number of teams.

## Going back: consolidation {#reverse}

Sometimes the right move is the opposite. If services always change together, call each other in long chains, or cost more to run than they are worth, merge them. Several well-known companies have publicly moved parts of their systems back from many small services to a larger one, to cut cost and complexity.

Consolidate with the same safe habits: put the merged code behind the same contract, run old and new in parallel, move traffic in steps, and remove the old service after a soak period. Merging is not a failure. It is a correction when the evidence says the split was too fine.

## In Java and Spring {#java}

- **Modules:** Spring Modulith and ArchUnit tests keep the boundaries inside a monolith and fail the build on a forbidden dependency ([modular monolith](lesson:monolith-to-microservices#modular)).
- **Gateway routing:** Spring Cloud Gateway can send a share of traffic to the new service by weight, or by a header for testing ([the coding example](#coding-gateway)).
- **Branch by abstraction:** a Java interface with two implementations and a flag-based router ([coding example](#coding-abstraction)).
- **Golden master tests:** replay recorded requests against the old and the new code and compare ([coding example](#coding-golden)).
- **Contracts:** consumer-driven contract tests keep the new service compatible with its callers ([contracts](lesson:microservice-communication#contracts)).
- **Resilience:** timeouts, retries and circuit breakers on every new remote call ([Resilience4j](lesson:microservice-resilience#resilience4j)).
- **Observability:** Micrometer metrics and distributed tracing from the first service ([tracing in Spring Boot](lesson:distributed-tracing#spring)).
- **Test with real components:** Testcontainers for the database and the broker ([Testcontainers](lesson:spring-testing#testcontainers)).

## An example for a bank {#bank}

- **Start at the edge.** Extract notifications, document generation and reference data first. Keep accounts and the ledger together, with strong consistency, for as long as the business needs it.
- **Parallel run for money.** Interest, fees and limits run in old and new code side by side, and a daily report of differences is signed off by the owners before traffic moves.
- **Change control.** Each cut-over is a change request with a rollback plan, kill criteria and an approver. Cut-overs avoid payment peaks and month-end.
- **Audit and compliance.** The audit trail, the access control and the retention rules must move with the data. Regulators may need notice for a change of a core system.
- **Security.** Every call between services is authenticated and encrypted, and secrets are managed centrally ([service security](lesson:authn-authz)).
- **Platform first.** No service goes live before pipelines, tracing, alerts and on-call exist.
- **Exit and resilience.** Test failover and restore for every new service, and document who owns each one.

## Common mistakes {#mistakes}

- **Migrating without a named pain.** Fashion is not a reason.
- **Splitting before understanding the domain.** The boundaries are wrong, and fixing them across a network is costly.
- **Starting with the core.** The first slice should teach you the platform, not risk the ledger.
- **A shared database for good.** The services are coupled through the data, and it becomes a distributed monolith.
- **No platform.** Each new service becomes a burden.
- **Too many tiny services.** Most changes cross five of them.
- **A big-bang rewrite.** Nothing ships, and there is no way back.
- **No comparison with the old behaviour.** A silent difference in a fee or a rounding rule reaches customers.
- **Leaving the old code behind.** Two systems to maintain, and nobody sure which one is used.
- **Ignoring teams and on-call.** Services without owners decay.
- **No stop rule.** The migration continues even when it is not helping.

## Related pieces {#related}

- [Decomposition and migration](lesson:monolith-to-microservices#why): boundaries, the modular monolith, the strangler fig and splitting the database in detail.
- [Microservice patterns](lesson:microservice-patterns#monolith): the main patterns in one lesson.
- [Microservice communication](lesson:microservice-communication#gateway): the gateway, contracts and versioning.
- [Resilience](lesson:microservice-resilience#cascade): why failures cascade, and how to stop it.
- [SQL and NoSQL migration](lesson:sql-nosql-migration#phases): moving the data safely.
- [Deployment strategies](lesson:deployment-strategies#canary): canary releases, feature flags and the database in a release.
- [Saga](lesson:saga) and [distributed tracing](lesson:distributed-tracing#signals): the tools you need once the system is split.
- [Microservices back to a monolith](lesson:microservices-to-monolith#real): the reverse move, with evidence, steps and data.

## Cheat sheet {#cheatsheet}

| Topic | Remember |
| --- | --- |
| three styles | Monolith, modular monolith, microservices. The middle one is often enough. |
| microservices trade | Independence in exchange for network, data and operations problems. |
| first question | What is the pain? If you cannot name it, do not split. |
| default | Start with a modular monolith. Extract for a reason. |
| signs to split | Teams block each other, uneven scale, slow risky releases. |
| signs of too far | Changes cross many services, the platform costs more than it gives, tiny services. |
| strategies | Strangler fig, branch by abstraction, parallel run, modular first, leave and layer. |
| avoid | The big-bang rewrite. |
| first slice | Low risk, clear boundary, real benefit. Not the ledger. |
| one service | Seam, golden master, abstraction, build, data, parallel run, route, delete. |
| data | Own tables, own schema, local copies, sagas, then move with backfill and sync. |
| cut over | Same contract, small steps, kill criteria, a way back, a soak period. |
| measure | DORA metrics, team independence, reliability, cost, share moved. |
| reverse | Merge services that change together or cost too much. |
| bank | Edge first, parallel run for money, change control, platform first. |

## Interview questions {#questions}

### [basic] What is the difference between a monolith and microservices? {#difference-q}

A monolith is one deployable unit with one codebase and usually one database. Microservices are many small services, each owned by a team, deployed on its own and with its own data.

The monolith is simpler to build, test and run, and has ACID transactions. Microservices give independent deployment and scaling, and cost more in network calls, data consistency and operations.

### [basic] What is a modular monolith? {#modular-q}

It is one deployable unit that is split inside into modules with clear boundaries and public interfaces. Each module owns its own tables, and no module reads another's tables directly.

It keeps the simplicity of a monolith and the clean structure of services. It is a good starting point, and often a good final state. It also makes a later extraction easier.

### [basic] What are the main benefits of microservices? {#benefits-q}

1. **Independent deployment:** a team releases its service without waiting for others.
2. **Independent scaling:** only the busy service gets more capacity.
3. **Fault isolation:** a failure can stay inside one service, if you design for it.
4. **Team ownership:** a team builds, runs and owns its service.
5. **Technology choice:** a service may use a different stack.

These benefits appear only when the boundaries are right and the platform exists.

### [basic] What are the main costs of microservices? {#costs-q}

They move the complexity into the space between services:

- Network calls that can be slow, fail or repeat.
- Data split across services, with no joins and no cross-service transactions.
- Eventual consistency.
- Observability: tracing, central logs and metrics.
- A platform to run: CI/CD, containers, gateway, secrets.
- Compatible versions of contracts while old and new run together.

### [basic] When should you not use microservices? {#not-q}

When you cannot name the pain they solve. For example: a small team, a new product with an unclear domain, a system that needs strict consistency across areas, or no platform and no on-call skills.

In these cases a modular monolith is usually better. You can still extract a service later, when a real reason appears.

### [basic] Why is a big-bang rewrite a bad migration strategy? {#big-bang-q}

It takes longer than planned, because the old system hides rules that nobody wrote down. The old system keeps changing meanwhile, so the target keeps moving. Nothing ships until the end, and the final switch is one large risk with no way back.

Migrate in small steps instead, so each step ships, is checked and can be undone.

### [intermediate] What is the strangler fig pattern? {#strangler-q}

It replaces a system step by step. You put a facade, such as a gateway, in front of the monolith. You build one slice as a new service, and route its requests to it. Everything else still goes to the monolith. If the new service misbehaves, you route back.

You repeat for the next slice, and when nothing is left in the monolith, you switch it off.

### [intermediate] What is branch by abstraction and when do you use it? {#abstraction-q}

It is a way to replace code that no request routing can reach. You put an interface in front of the capability inside the monolith, and the old code becomes the first implementation. You build a second implementation that calls the new service, and choose between them with a feature flag.

You move traffic in steps. When the new one is stable, you delete the old implementation and the flag. The build is never broken in the middle.

### [intermediate] What is a parallel run and why use it? {#parallel-q}

Both the old and the new code run on the same real input. The user gets the old result, and the system compares the new result in the background and records any difference.

Use it for logic where a mistake is expensive, such as interest, fees and limits. You switch when the mismatches are zero or explained.

### [intermediate] How do you choose the first service to extract? {#first-q}

Choose a slice with clear boundaries, low risk and a real benefit. Notifications, document generation and reference data are typical.

Check that it has few links to other parts, owns or can copy its data, and that a team or a scaling need gains from it. Avoid the core ledger first. The first service teaches you the platform, so it should not be the riskiest.

### [intermediate] How do you migrate the data of one service? {#data-q}

In steps:

1. The service owns its tables in the shared database.
2. Move them to a separate schema, then a separate database, and remove joins.
3. Keep a local copy of data from others, updated by events or change data capture.
4. Replace cross-table transactions with sagas and an outbox.
5. Move the data with backfill, sync, verification and a staged cut-over, with a way back.

Never let two services write the same table for long.

### [intermediate] How do you know the migration is helping? {#measure-q}

Measure outcomes, not activity:

- DORA metrics: deployment frequency, lead time, change failure rate and time to restore.
- How often a team can release without waiting for another.
- Reliability and blast radius of incidents.
- Cost of the platform and the cloud, against value delivered.
- The share of traffic and data moved, and the code removed.

Set a stop rule. If the numbers do not improve after a few slices, pause and find out why.

### [intermediate] How do you cut over traffic with a safe rollback? {#cutover-q}

Keep the contract the same, so callers do not change. Move traffic in steps with a gateway weight or a feature flag: an internal tenant, 1 percent, then more. Watch errors, latency and mismatches, and write kill criteria in advance.

Keep the old code until a soak period ends. Make database changes backward compatible, so both versions work. Practise the rollback before you need it.

### [deep] How would you decide between a monolith and microservices for a new bank product? {#decide-q}

Start from the pain and the constraints, not the technology.

1. Name the goals: speed of change, scale, regulatory control.
2. Check the team size, the domain knowledge and whether a platform and on-call exist.
3. For a new product with an unclear domain and a single team, choose a **modular monolith** with enforced module boundaries.
4. Keep the strongly consistent core, such as the ledger, together.
5. Extract an edge capability later if a real need appears: a scale or release difference, or a separate team.

Write down the reasons and the review points, so the decision can change when the facts change.

### [deep] A system has fifty small services, and releases are slower than before. What do you do? {#too-far-q}

Find out why, with evidence: map which services change together, which call each other in long chains, and where releases wait.

1. Merge services that always change together, or that only call each other, into larger ones.
2. Remove synchronous chains with fewer, better-placed boundaries.
3. Strengthen the platform: templates, pipelines and observability, so each service is cheaper to run.
4. Align services to teams, so each has one owner.
5. Move in small, reversible steps, using the same parallel run and traffic shifting as in a split.

Measure again after each merge. This is a correction, not a failure.

### [deep] Plan the migration of a bank's monolith with accounts, payments, notifications and reporting. {#design-q}

1. **Readiness.** Build the pipeline, gateway, tracing, alerts and on-call first, with tests around the monolith.
2. **First slice.** Notifications: low risk, clear boundary. Use branch by abstraction, then route by a flag.
3. **Next slices.** Document generation and reference data. Reporting gets a read model, fed by change data capture, instead of cross-service joins.
4. **Payments** later, with a parallel run for fees and limits, signed off by the owners.
5. **Keep accounts and the ledger together** for as long as the business needs strong consistency.
6. **Data.** Own tables, own schema, local copies, sagas, and staged moves with backfill and verification.
7. **Control.** Each cut-over is a change request with kill criteria, and happens outside peak times.
8. **Measure** with DORA metrics and team independence, and stop if the benefit is not there.

### [deep] How does Conway's law affect the choice and the migration? {#conway-q}

Systems tend to copy the communication structure of the organisation that builds them. If three teams share one codebase, they block each other. If you split the code but leave the teams as they are, the services stay coupled through meetings and shared releases.

So plan the teams together with the services. Give each service one owning team, and form the teams around business capabilities. This is the inverse Conway manoeuvre. Keep the number of services in line with the number of teams, or the on-call load grows too large.

### [coding] Route a share of traffic to a new service with Spring Cloud Gateway, with a header override for testing. {#coding-gateway}

```java
@Configuration
public class StranglerRoutes {

    @Bean
    RouteLocator accountsRoutes(RouteLocatorBuilder builder) {
        return builder.routes()

            // testers can force the new service with a header
            .route("accounts-new-forced", r -> r
                .path("/accounts/**")
                .and().header("X-Use-New", "true")
                .uri("lb://accounts-service"))

            // 10 percent of normal traffic goes to the new service
            .route("accounts-new", r -> r
                .weight("accounts", 10)
                .and().path("/accounts/**")
                .filters(f -> f.circuitBreaker(c -> c
                        .setName("accountsNew")
                        .setFallbackUri("forward:/fallback/accounts")))
                .uri("lb://accounts-service"))

            // the other 90 percent still goes to the monolith
            .route("accounts-legacy", r -> r
                .weight("accounts", 90)
                .and().path("/accounts/**")
                .uri("lb://bank-monolith"))

            // everything else stays on the monolith
            .route("everything-else", r -> r
                .path("/**")
                .uri("lb://bank-monolith"))
            .build();
    }
}
```

Explain these points:

- The two weighted routes share the group `accounts`, so 10 and 90 become the traffic split. Change the numbers to move more traffic, and set the new route to 100 and the old to 0 at the end.
- The header route comes first, so testers can reach the new service on demand without touching the split.
- The circuit breaker and fallback protect users if the new service fails. You can also flip the weight back at once.
- Everything else still reaches the monolith, so the migration is invisible to the callers.
- Take the weights from configuration that can be refreshed, so you can change them without a release.
- Watch error rate, latency and mismatches at each step before you raise the share.

### [coding] Use branch by abstraction to move a notification sender from the monolith to a new service, with a flag and a parallel run. {#coding-abstraction}

```java
public interface NotificationSender {
    void send(Notification notification);
}

@Component("legacySender")
class LegacyNotificationSender implements NotificationSender {
    private final MailGateway mail;                       // the code that already exists in the monolith

    LegacyNotificationSender(MailGateway mail) { this.mail = mail; }

    @Override
    public void send(Notification n) {
        mail.deliver(n.recipient(), n.subject(), n.body());
    }
}

@Component("remoteSender")
class RemoteNotificationSender implements NotificationSender {
    private final RestClient client;

    RemoteNotificationSender(RestClient.Builder builder, @Value("${notifications.url}") String url) {
        this.client = builder.baseUrl(url).build();
    }

    @Override
    @CircuitBreaker(name = "notifications")
    public void send(Notification n) {
        client.post().uri("/notifications")
              .header("Idempotency-Key", n.id())          // a retry must not send twice
              .body(n)
              .retrieve()
              .toBodilessEntity();
    }
}

@Component
@Primary
class RoutingNotificationSender implements NotificationSender {
    private final NotificationSender legacy;
    private final NotificationSender remote;
    private final MigrationFlags flags;

    RoutingNotificationSender(@Qualifier("legacySender") NotificationSender legacy,
                              @Qualifier("remoteSender") NotificationSender remote,
                              MigrationFlags flags) {
        this.legacy = legacy;
        this.remote = remote;
        this.flags = flags;
    }

    @Override
    public void send(Notification n) {
        if (flags.useRemote(n.recipient())) {              // a stable hash picks a share of recipients
            try {
                remote.send(n);
                return;
            } catch (RuntimeException e) {
                // fall back to the old path, so no notification is lost
            }
        }
        legacy.send(n);
    }
}
```

Explain these points:

- All callers use the `NotificationSender` interface, so they never change, and the build is never broken: both implementations exist, and one is chosen.
- The routing class is the single place where the migration lives. When the new service is stable, you delete the legacy class, the router and the flag.
- The flag chooses by a **stable hash** of the recipient, so one recipient does not flip between paths.
- The remote call sends an **idempotency key**, so a retry or a fallback cannot cause two messages for the same notification. In a real design, the fallback must also check that the remote call did not succeed before it sends again.
- A circuit breaker protects the monolith from a slow service.
- For a parallel run, call both and compare, but send the real message from only one of them.

### [coding] Write a golden master test that replays recorded requests against the monolith and the new service and compares the answers. {#coding-golden}

```java
@Tag("parity")
class AccountsParityTest {

    private final RestClient legacy = RestClient.create(System.getProperty("legacy.url"));
    private final RestClient extracted = RestClient.create(System.getProperty("extracted.url"));
    private final ObjectMapper json = new ObjectMapper();

    // fields that may differ legitimately, such as generated ids and timestamps
    private static final Set<String> IGNORED = Set.of("requestId", "generatedAt");

    static Stream<RecordedCall> calls() throws IOException {
        // one recorded request per line, captured from the monolith in production-like traffic
        try (var lines = Files.lines(Path.of("src/test/resources/accounts-recorded.jsonl"))) {
            return lines.map(RecordedCall::parse).toList().stream();
        }
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("calls")
    void newServiceGivesTheSameAnswer(RecordedCall call) throws Exception {
        JsonNode expected = json.readTree(call(legacy, call));
        JsonNode actual = json.readTree(call(extracted, call));

        assertThat(strip(actual)).isEqualTo(strip(expected));
    }

    private String call(RestClient client, RecordedCall c) {
        return client.method(c.method()).uri(c.path())
                     .headers(h -> c.headers().forEach(h::add))
                     .body(c.body() == null ? "" : c.body())
                     .retrieve().body(String.class);
    }

    private JsonNode strip(JsonNode node) {
        if (node.isObject()) {
            ObjectNode copy = json.createObjectNode();
            node.fields().forEachRemaining(e -> {
                if (!IGNORED.contains(e.getKey())) copy.set(e.getKey(), strip(e.getValue()));
            });
            return copy;
        }
        return node;
    }

    record RecordedCall(String method, String path, Map<String, String> headers, String body) {
        static RecordedCall parse(String line) {
            try {
                return new ObjectMapper().readValue(line, RecordedCall.class);
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }
    }
}
```

Explain these points:

- A **golden master** (characterisation) test records what the monolith really does, and checks that the new service gives the same answer for the same input. It protects the behaviour that nobody wrote down.
- The recorded requests come from real traffic, so they cover odd cases. Mask personal data in the file.
- Fields that legitimately differ, such as generated ids and timestamps, are ignored on purpose, and the list is short and reviewed.
- Only read-style calls, or calls against test data, are replayed. Do not replay payments against a live system.
- The test runs against two running instances, and is tagged `parity`, so it runs in the pipeline for the extraction and not on every build.
- Each difference is a bug to explain: fix the service, or record why the old behaviour was wrong, and get the owner to accept the change.
- After the cut-over, the same recorded cases become a regression suite for the new service.
