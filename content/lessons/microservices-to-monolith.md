---
title: Microservices back to a monolith — when to consolidate and how to do it safely
nav: Microservices to monolith
slug: microservices-to-monolith
summary: Why teams merge services back into a larger unit and how to do it without an outage, the signs and the evidence that a split went too far (change coupling, long call chains, cost and on-call load), what to merge and what to keep apart, the target shapes (modular monolith, larger service, pulling a tiny service into its caller), a step-by-step playbook with a parallel run and gateway re-routing, merging databases and replacing sagas with local transactions, what you lose and how to limit it, the people side, and what a bank adds, with Spring Modulith and gateway examples and interview questions.
tags: [Microservices, Monolith, Consolidation, Migration, Modular monolith, Architecture, Spring Modulith, Gateway]
order: 36
topic: Microservices / Fundamentals
updated: 2026-12-01
subnav: true
---

Most lessons about architecture move in one direction: from a monolith to microservices. Real systems also move the other way. A team splits a system into too many small services, then finds that the split costs more than it gives. This lesson explains when that happens, how to know, and how to merge services back safely. Expect questions like these:

- Is moving from microservices back to a monolith a real thing?
- How do you know a split went too far?
- Which services do you merge, and which do you keep apart?
- How do you merge without downtime?
- What happens to the databases and the sagas?
- What do you lose when you merge?

This lesson builds on [Monolith vs microservices](lesson:monolith-vs-microservices#reverse) and [Decomposition and migration](lesson:monolith-to-microservices#modular). The examples use a bank. Play the four scenes: the signs, the merge steps, the data, and what to keep apart.

```demo
name: microservices-to-monolith-walk
```

> **One sentence to remember:** *If services always change together, merge them behind the same contract, in small steps with a way back.*

In more detail: merging is a correction, not a failure. Use evidence to choose what to merge, keep the outside contract the same, and run old and new side by side before you switch.

## Is it a real thing? {#real}

Yes. A number of companies have publicly described moving some or all of a system from many small services to a larger one. I am recalling these from memory, so check the original articles before you quote them:

- **Segment** wrote about merging many small destination services into one service, because the operating cost and the effort of changing shared code had grown too large.
- **Amazon Prime Video** described moving a video quality monitoring tool from a distributed design (Step Functions and Lambda) to a single process, and reported a large cost saving.
- **Istio** merged several control-plane services into one program, `istiod`, to make it simpler to install and run.
- **Shopify** is a well-known example of the other choice: a large modular monolith that was never split into many services.

The details differ, but the reasons repeat:

- The services were split by technical layers or by tiny entities, not by business capability.
- They always changed together, so a small change needed several releases.
- Long chains of synchronous calls made the system slow and fragile.
- The platform, the pipelines and the on-call rota cost more than the independence was worth.
- The team was too small to own so many services.

None of this means microservices are bad. It means the split was too fine for the team and the problem. Keeping the architecture honest means being willing to move in either direction.

## How to know: signs and evidence {#signals}

A feeling that "we have too many services" is not enough. Collect evidence, and decide with numbers.

| Sign | How to measure it |
| --- | --- |
| **Services change together.** One feature needs releases in several services. | **Change coupling:** look at the git history and count how often commits or pull requests touch two services in the same change. Pairs that change together most of the time are merge candidates. |
| **Long call chains.** A request crosses five or more services. | Read distributed traces: depth of the call tree, and the share of latency that is network time ([tracing](lesson:distributed-tracing#reading)). |
| **Chatty services.** Two services call each other many times for one request. | Count calls between each pair for each request. A high ratio means they are really one component. |
| **Shared data.** Services read the same tables, or copy the same data. | Look for shared schemas and duplicated models. |
| **Release pain.** Deployments must be coordinated and ordered. | Count releases that needed another team, and the time they waited. |
| **Cost.** Each service has fixed costs: pipeline, containers, monitoring, licences, on-call. | Add up the cost for each service, and compare it with its traffic. A service that costs a lot and does little is a candidate. |
| **Incidents.** Failures spread along the chains. | Review incidents: how many were caused by a call between services, a timeout or a retry storm ([cascading failures](lesson:microservice-resilience#cascade)). |
| **People.** Few engineers, many services. | Count services per engineer, and pages per week. Many services for few people leads to neglected services. |

Look for a **pattern across several signs**, not one. For example: two services that change together 80 percent of the time, call each other ten times for a request, and share a data model, are very probably one component that was split.

## What to merge and what to keep apart {#decide}

Merge services that behave like one. Keep apart services that have a real reason to be separate.

| Merge when | Keep apart when |
| --- | --- |
| They change together most of the time. | They change at different speeds and for different reasons. |
| They belong to the same business capability and the same team. | They have different owners and different teams who need to move independently. |
| They share a data model, or one reads the other's data all the time. | They own different data with different rules. |
| They call each other in a chain, and one cannot work without the other. | One part has very different load and needs its own scaling. |
| Each is tiny, and the overhead is bigger than the code. | One part has a different security or compliance boundary, such as card data. |
| They are deployed together anyway. | One part needs a different technology, or a different release rhythm. |

A useful test is the same one that finds a distributed monolith: **can this service be changed and released alone?** If not, it may not deserve to be separate ([the trap](lesson:monolith-to-microservices#traps)).

Do not merge everything because a few services are too fine. Often the right result is fewer, larger services, not one big program.

## The target shapes {#forms}

There are three common results:

| Shape | What it is | Good for |
| --- | --- | --- |
| **A modular monolith** | One deployable unit, with a module for each old service and clear boundaries. | Many small services owned by one or two teams. |
| **A larger service** | Two to four related services merged into one service, still deployed apart from the rest. | A group of services that change together, in a system that has other parts that should stay separate. |
| **A library or module in the caller** | A tiny service is pulled into the one service that calls it. | A service with one caller and no reason to exist alone. |

The most useful rule: **keep the old boundaries as modules inside the new unit**. The merge removes the network and the separate deployment. It does not remove the structure. If you throw the structure away, you create the tangled monolith that you may later need to split again. The module boundaries and the tests that guard them are the safety net ([modular monolith](lesson:monolith-to-microservices#modular)).

## The playbook {#steps}

Use small steps, and keep a way back at each one. This is the same idea as the [migration in the other direction](lesson:monolith-vs-microservices#playbook), run in reverse.

1. **Agree the goal and the numbers.** For example: cut cloud cost by a third, remove two release dependencies, and cut the p95 latency of the payment flow. Write down how you will measure each, and what result would make you stop.
2. **Map the services.** Draw the call graph from traces and the change coupling from git. Choose one group to merge first. Pick the most obvious one, with a clear benefit and low risk, not the most important one.
3. **Choose the target shape** for that group (see above).
4. **Build the target with the old boundaries as modules.** Copy each service into a module with a public interface. Do not rewrite the logic. Keep its tests. Add tests that fail if a module uses another module's internals.
5. **Replace the network calls with in-process calls,** behind the same interface the clients used. Callers should not notice. Keep the old HTTP client as an option for a while, selected by a flag ([the in-process adapter](#coding-adapter)).
6. **Merge the data** in small steps, with a way back ([next section](#data)).
7. **Pin the behaviour** with recorded requests and compare the old services and the new unit on the same input, as in a [golden master test](lesson:monolith-vs-microservices#coding-golden). Then run them in parallel and compare real results.
8. **Re-route the traffic** at the gateway in steps: a test header, 1 percent, 5, 25, 100 percent. The old services stay running and ready ([gateway routing](#coding-gateway)).
9. **Retire the old services** after a soak period: remove their routes, pipelines, dashboards, alerts, databases, secrets and infrastructure. Update the documentation and the on-call runbooks.

Because the outside contract (the URLs, the messages and the data formats) stays the same, the services that call yours do not change. This is a strangler fig in reverse: the facade stays, and what is behind it gets simpler.

## Merging the data {#data}

The data is the hardest part, as it is when you split. Follow the same safe pattern as in [SQL and NoSQL migration](lesson:sql-nosql-migration#phases): copy, sync, verify, shift reads, shift writes, and keep a way back.

1. **Keep each module's data separate at first.** Put the tables of each old service in its own **schema** inside one database. The module owns its schema, and no other module reads it directly. This is a safe middle step.
2. **Do not merge tables unless you must.** Merging schemas of different services can mix ids, rules and meaning. Merge tables only when two services really hold one concept.
3. **Use the same engine if you can.** Moving between different database types adds a second migration. Do one change at a time.
4. **Replace events inside the unit with direct calls.** Messages between modules in the same process can become method calls or in-process events. Keep messages for the outside world, and keep the **outbox** if other systems depend on those events.
5. **Simplify sagas.** A saga existed because one transaction could not cover two services. If both steps now live in one process and one database, a **local ACID transaction** is simpler and safer. Replace the saga with a transaction, but only for steps that now share a database, and keep compensation for steps that still cross a boundary ([saga](lesson:saga)).
6. **Watch for id collisions,** duplicate reference data and different formats for money and time.
7. **Check the result.** Counts, business totals, checksums and shadow reads, as in the data migration lesson ([verify](lesson:sql-nosql-migration#verify)).

## Contracts and re-routing {#contracts}

The rule is: **the outside contract does not change.**

- Keep the same URLs, the same message formats and the same error codes. The callers should not need a release.
- Keep each old API version until the callers have moved. The merged unit can serve several old paths.
- Use the **gateway** to point the old paths at the new unit. Because the gateway already routes by path, the re-route is a small configuration change that you can undo in seconds.
- Keep the old services deployed and in sync until the soak period ends, so you can switch back.
- Internal calls between the merged modules are no longer an API. You may simplify them later, once the migration is done and stable.

## What you lose, and how to limit it {#risks}

Be honest about the cost of merging. You give up some of what microservices gave you.

| What you lose | How to limit the damage |
| --- | --- |
| **Independent scaling.** The whole unit scales together. | Scale on the busiest module, or keep a genuinely different part as its own service. |
| **Fault isolation.** A bug or a memory leak can take down all modules. | Use **bulkheads** such as separate thread pools and timeouts for each module, limit memory use, and keep a strong test and canary process ([bulkheads](lesson:microservice-resilience#bulkhead)). |
| **Independent releases.** A change in one module ships with the whole unit. | Use small, frequent releases, feature flags and fast pipelines. Test only what changed where you can. |
| **Technology choice.** One language and runtime. | Accept it. Keep a separate service for a part that really needs another technology. |
| **Team autonomy.** More people in one codebase. | Use module ownership files, clear boundaries, and review rules for each module. |
| **Blast radius of a release.** A bad release hits everything. | Canary and gradual rollout, with fast rollback ([deployment strategies](lesson:deployment-strategies#canary)). |

If you merge a group of services that really belong together, these costs are usually small, because the services were already deployed together and failed together.

## The people side {#people}

Technical work is half the job. Merging can feel like an admission that the earlier design was wrong.

- **Present it with data.** Show the change coupling, the cost and the incidents. Avoid blame. The design may have been right at the time and the system changed.
- **Describe it as evolution.** The goal is a simpler system that serves the business. It is not a reversal of a decision.
- **Involve the owners** of the services. They know the hidden coupling, and they will run the result.
- **Align teams and modules.** Each module needs an owner. Do not create a shared codebase that nobody owns.
- **Keep the good parts.** The boundaries, the contracts, the tests and the observability you built are an asset. Keep them.
- **Write a decision record** that explains why, with the numbers and the review date.

## Measuring success {#measure}

Use the numbers you chose at the start, and measure before and after:

- **Cost:** cloud, licences and tools for the merged group.
- **Delivery:** deployment frequency, lead time, change failure rate and time to restore (the DORA metrics).
- **Coordination:** the number of releases that needed another team.
- **Latency and errors** of the flows that crossed several services.
- **Incidents** caused by calls between the merged services.
- **Cognitive load:** the number of repositories and pipelines a developer must understand, and pages per week.

If the numbers do not improve, find out why, and do not merge the next group yet.

## In Java and Spring {#java}

- **Modules with Spring Modulith.** Each old service becomes a top-level package that is an application module. Spring Modulith verifies that modules use only each other's public API, and can generate documentation ([the coding example](#coding-modulith)).
- **In-process events.** Instead of a message broker between merged modules, use Spring application events. Modulith adds transactional event publication, so a listener runs after the transaction commits, and unprocessed events can be retried.
- **In-process adapter.** Keep the old client interface. Provide an implementation that calls the module directly, and select it with a property ([coding example](#coding-adapter)).
- **ArchUnit** tests protect the layers and the boundaries inside each module.
- **Gateway routing.** Spring Cloud Gateway sends the old paths to the merged unit, by weight ([coding example](#coding-gateway)).
- **Resilience inside the unit.** Use separate executors and Resilience4j bulkheads for modules that call slow external systems ([Resilience4j](lesson:microservice-resilience#resilience4j)).
- **Observability.** Keep module names in logs, metrics and trace spans, so you can still see which module is slow ([tracing in Spring Boot](lesson:distributed-tracing#spring)).

## An example for a bank {#bank}

- **The situation.** A payments platform has separate services for limits, fees, FX rates and payment validation. They share a team of eight, change together on most tickets, and a payment request crosses all four.
- **The decision.** Evidence from git and traces shows 85 percent change coupling and a latency of 120 ms spent on network hops. The business agrees to merge the four services into one payments service, with four modules.
- **Safety.** The outside API is unchanged. Recorded payment requests are replayed against old and new code. Fees and limits run in parallel for two weeks, and a daily report of differences is signed off by the owners.
- **Data.** Each module keeps its own schema in one database. The fee and limit saga becomes one local transaction.
- **Change control.** Each re-route is a change request with kill criteria and an approver, outside payment peaks and month-end.
- **Controls kept.** Audit logging, access control and retention rules move with the code. Card data stays in its own, separately controlled service, which is not merged.
- **Retirement.** After a soak period, the four old services, their pipelines, their databases and their alerts are removed.

## Common mistakes {#mistakes}

- **Merging on a feeling.** Use change coupling, traces and cost.
- **Merging everything.** Keep apart the parts with a real reason to be separate.
- **Throwing away the boundaries.** The merged unit becomes a tangled monolith. Keep the modules and test them.
- **Changing the contract during the merge.** Callers must not need a release.
- **Merging tables without need.** Ids and meanings collide. Use separate schemas first.
- **No parallel run.** A small difference in a fee or a limit reaches customers.
- **Switching off the old services too early.** There is no way back.
- **Leaving the old services running.** You pay for two systems, and nobody knows which one is used.
- **Treating it as a failure.** Blame hides the useful facts.
- **No owner for the modules.** The merged code decays.

## Related pieces {#related}

- [Monolith vs microservices](lesson:monolith-vs-microservices#compare): the comparison, the decision guide and the migration strategies in the split direction.
- [Decomposition and migration](lesson:monolith-to-microservices#boundaries): boundaries, the modular monolith and splitting the database.
- [SQL and NoSQL migration](lesson:sql-nosql-migration#phases): the safe data migration pattern that the data merge follows.
- [Microservice resilience](lesson:microservice-resilience#cascade): why failures spread, and the bulkheads that limit it inside a merged unit.
- [Saga](lesson:saga): what a local transaction replaces after a merge.
- [Deployment strategies](lesson:deployment-strategies#canary): canary releases and rollback for the merged unit.

## Cheat sheet {#cheatsheet}

| Topic | Remember |
| --- | --- |
| is it real | Yes. Several companies have merged services back, to cut cost and complexity. |
| the signs | Change coupling, long call chains, chatty pairs, shared data, release pain, cost, on-call load. |
| evidence | Git history, distributed traces, cost per service, incident reviews. |
| merge | Services that change together, share a model, call in a chain, or are tiny. |
| keep apart | Different scale, owner, risk, security boundary or technology. |
| shapes | Modular monolith, a larger service, or a tiny service pulled into its caller. |
| rule | Keep the old boundaries as modules, and test them. |
| contract | The outside contract does not change. |
| steps | Goal, map, target, modules, in-process calls, data, parallel run, re-route, retire. |
| data | Separate schemas first. Merge tables only if you must. Sagas become local transactions where possible. |
| losses | Independent scaling, fault isolation, separate releases. Limit with bulkheads, canary and ownership. |
| people | Use data, not blame. Involve owners. Write a decision record. |
| success | Cost, delivery metrics, coordination, latency, incidents. |

## Interview questions {#questions}

### [basic] Is moving from microservices back to a monolith a real thing? {#real-q}

Yes. Several companies have publicly described merging services into a larger unit, to cut operating cost and the effort of changing code that was spread over many services.

It happens when the services were split too fine, always change together, or call each other in long chains. It is a correction to the architecture, not a failure of microservices as an idea.

### [basic] Why do teams merge services back? {#why-q}

The usual reasons are:

1. Services that always change together, so one feature needs several releases.
2. Long synchronous call chains, which are slow and fragile.
3. The cost of running many services: pipelines, containers, monitoring and on-call.
4. Too few engineers for the number of services.
5. Shared data and duplicated models between services.

### [basic] How do you know a split went too far? {#too-far-q}

Look for evidence, not a feeling:

- Change coupling in git: pairs of services that change together most of the time.
- Traces that show deep call chains and a large share of network time.
- Chatty pairs of services, and shared data.
- Releases that need coordination.
- A high cost for each service compared with its traffic, and a heavy on-call load.

A pattern across several of these signs is a strong case to merge.

### [basic] Which services should you merge, and which keep apart? {#what-q}

Merge services that behave like one: they change together, share a data model, call each other in a chain, are owned by the same team, or are tiny.

Keep apart services with a real reason: very different scaling, a different security or compliance boundary, a different owner who needs to move independently, or a different technology. Do not merge everything because some services are too fine.

### [basic] What does the merged result look like? {#shape-q}

There are three common shapes:

- A modular monolith, with one module for each old service.
- A larger service, made of two to four related services, kept apart from the rest.
- A tiny service pulled into the one service that calls it.

In all three, keep the old boundaries as modules, so the code stays structured.

### [intermediate] How do you merge services without downtime? {#safe-q}

Keep the outside contract the same, and move in small steps:

1. Build the merged unit with one module for each old service, with the same interfaces.
2. Replace network calls inside the unit with in-process calls.
3. Pin the behaviour with recorded requests, and run old and new in parallel.
4. Re-route traffic at the gateway in steps, with kill criteria.
5. Keep the old services ready until a soak period ends, then retire them.

Because callers see the same contract, they do not change.

### [intermediate] What happens to the databases when you merge? {#data-q}

First put each module's tables in its own schema in one database. A module owns its schema, and no module reads another's tables directly.

Merge tables only when two services really hold one concept, because ids and meanings can collide. Use the same database engine if you can, so you do not run two migrations at once. Move the data with backfill, sync, verification and a staged switch, with a way back.

### [intermediate] What happens to a saga when its services are merged? {#saga-q}

If both steps now live in one process and one database, a local ACID transaction is simpler and safer than a saga with compensation. Replace the saga with a transaction for those steps.

Keep compensation for steps that still cross a boundary, such as a call to another system. Keep the outbox if other systems depend on the events.

### [intermediate] What do you lose when you merge, and how do you limit it? {#loss-q}

You lose independent scaling, fault isolation, separate releases and some team autonomy.

Limit the damage with bulkheads (separate thread pools and timeouts for each module), canary releases and fast rollback, feature flags, module ownership and review rules, and by keeping a genuinely different part as its own service. If the merged services were already deployed and failing together, the loss is small.

### [intermediate] How do you re-route traffic to the merged unit? {#route-q}

Use the gateway. Point the old paths at the new unit, in steps: a test header, 1 percent, 5, 25, then 100 percent. Watch errors, latency and mismatches from a parallel run, and write kill criteria in advance.

The old services stay running and in sync, so you can flip the weight back in seconds. Remove them only after a soak period.

### [intermediate] How do you present a merge to a team that is proud of its microservices? {#people-q}

Use data and avoid blame. Show the change coupling, the cost and the incidents. Say that the design may have been right when it was made, and the system changed.

Involve the owners, because they know the hidden coupling. Keep the good parts: the boundaries, contracts, tests and observability. Write a decision record with the numbers and a review date.

### [deep] Design the consolidation of four payment services into one for a bank. {#design-q}

1. **Evidence.** Show the change coupling, the call chains and the cost, and agree goals and a stop rule with the business.
2. **Target.** One payments service with four modules, each with a public API and its own schema. Card data stays in its own controlled service.
3. **Build.** Copy each service into a module without rewriting the logic. Add Modulith tests for the boundaries.
4. **Calls and data.** Replace HTTP calls with in-process calls behind the old interfaces. Replace the fee and limit saga with a local transaction. Keep the outbox for external events.
5. **Verify.** Replay recorded requests, then run a parallel run on fees and limits for two weeks, with signed-off reports.
6. **Cut over.** Gateway weights in steps, with kill criteria, outside peak times, as change requests.
7. **Retire.** After a soak period, remove the old services, pipelines, databases and alerts.

### [deep] When is merging the wrong answer? {#wrong-q}

When the problem is not the number of services. Examples:

- The services are fine, but the platform and the pipelines are weak. Fix the platform.
- One service really needs its own scaling, security boundary or technology.
- The pain is a few bad contracts, not the split itself. Fix the contracts.
- The team is about to grow, and the independence will soon pay off.
- The merge would join services with different owners who need to move independently.

In these cases, merge only the part that is clearly coupled, or change nothing and measure again later.

### [deep] How do you stop a merge turning into a big ball of mud? {#mud-q}

Keep the structure that the services gave you:

- One module for each old service, with a public API.
- Tests that fail on a forbidden dependency, such as Spring Modulith's `verify` and ArchUnit.
- Each module owns its schema, and no module reads another's tables.
- A named owner for each module, and review rules in the repository.
- Events or interfaces between modules, not shared internals.
- Documentation of the modules that is generated from the code.

Then the unit stays modular, and if a module later needs to be a service again, it can be extracted.

### [deep] How would you decide, with data, whether to merge two services? {#data-decision-q}

Collect evidence over a few months:

1. **Change coupling:** the share of changes that touch both services.
2. **Call ratio:** how many calls cross for each request, and the latency they add.
3. **Shared data:** common tables, duplicated models and copied fields.
4. **Release dependency:** releases that needed both teams.
5. **Cost:** the fixed cost of keeping two services against their traffic.
6. **Incidents:** failures caused by calls between them.

If most signs point the same way, and no real reason for separation exists, merge. Agree the goals and a stop rule first, and measure again afterwards.

### [coding] Re-route three old payment services to one merged service with Spring Cloud Gateway, by weight, with an easy way back. {#coding-gateway}

```java
@Configuration
public class ConsolidationRoutes {

    // each old path: [path, old service]
    private static final Map<String, String> OLD = Map.of(
            "/payments/**", "lb://payments-service",
            "/limits/**", "lb://limits-service",
            "/fees/**", "lb://fees-service");

    @Bean
    RouteLocator paymentsRoutes(RouteLocatorBuilder builder, @Value("${merge.percent:10}") int percent) {
        RouteLocatorBuilder.Builder routes = builder.routes();

        // testers can force the merged service with a header, on every old path
        routes.route("merged-forced", r -> r
                .path("/payments/**", "/limits/**", "/fees/**")
                .and().header("X-Use-Merged", "true")
                .uri("lb://payments-app"));

        OLD.forEach((path, oldUri) -> {
            String group = "merge-" + path.replaceAll("[^a-z]", "");   // one weight group for each path

            // a share of this path goes to the merged service, with the same path
            routes.route(group + "-new", r -> r
                    .weight(group, percent)
                    .and().path(path)
                    .filters(f -> f.circuitBreaker(c -> c
                            .setName("paymentsMerged")
                            .setFallbackUri("forward:/fallback/payments")))
                    .uri("lb://payments-app"));

            // the rest of this path still goes to the old service
            routes.route(group + "-old", r -> r
                    .weight(group, 100 - percent)
                    .and().path(path)
                    .uri(oldUri));
        });
        return routes.build();
    }
}
```

Explain these points:

- The paths are the **same**, so callers do not change.
- Each path has its **own weight group**, with one merged route and one old route. Weights are shared only inside a group, so a group must never mix different paths. A request for `/limits` could otherwise pick the route for `/fees`, match nothing, and fail.
- `merge.percent` is the share for the merged service. Raise it in steps, and set it to 100 at the end. Read it from refreshable configuration, so a change needs no release.
- The header route lets testers reach the merged service without changing the split.
- The circuit breaker and fallback protect users while the new unit proves itself.
- The way back is `merge.percent=0`. The old services are still running, and in sync.
- Test the weights in a non-production gateway first.

### [coding] Keep the old client interface and provide an in-process implementation, selected by a property. {#coding-adapter}

```java
// the interface that the payment code already uses
public interface LimitsClient {
    LimitDecision check(String accountId, BigDecimal amount);
}

// the old way: an HTTP call to the limits service
@Component
@ConditionalOnProperty(name = "limits.mode", havingValue = "remote", matchIfMissing = true)
class RemoteLimitsClient implements LimitsClient {
    private final RestClient client;

    RemoteLimitsClient(RestClient.Builder builder, @Value("${limits.url}") String url) {
        this.client = builder.baseUrl(url).build();
    }

    @Override
    public LimitDecision check(String accountId, BigDecimal amount) {
        return client.post().uri("/limits/check")
                     .body(new CheckRequest(accountId, amount))
                     .retrieve()
                     .body(LimitDecision.class);
    }
}

// the new way: a direct call into the limits module of the same application
@Component
@ConditionalOnProperty(name = "limits.mode", havingValue = "in-process")
class InProcessLimitsClient implements LimitsClient {
    private final LimitsApi limits;                       // the public API of the limits module

    InProcessLimitsClient(LimitsApi limits) {
        this.limits = limits;
    }

    @Override
    public LimitDecision check(String accountId, BigDecimal amount) {
        return limits.check(accountId, amount);           // no network, same result type
    }
}
```

```yaml
# application.yml
limits:
  mode: in-process        # set to "remote" to go back to the old service at once
```

Explain these points:

- The payment code depends only on `LimitsClient`, so **nothing else changes** when you swap the implementation.
- The property selects the implementation at start-up. Setting it back to `remote` restores the old behaviour, so the rollback is one configuration change and a restart.
- The in-process client returns the **same** `LimitDecision` type, so recorded tests give the same answers.
- Calls now pass through `LimitsApi`, the public interface of the module, and not its internals. A Modulith test enforces that.
- Remove the remote client, the property and the HTTP configuration only after the soak period.
- For a gradual switch inside one running instance, use a flag-based router instead of a start-up property, as in branch by abstraction.

### [coding] Structure the merged application as Spring Modulith modules, verify the boundaries, and replace a broker message between two modules with an in-process event. {#coding-modulith}

```java
// package layout: one top-level package for each old service
// com.bank.payments            (the application class)
// com.bank.payments.limits     (module, public API in this package)
// com.bank.payments.limits.internal   (hidden)
// com.bank.payments.fees       (module)
// com.bank.payments.fees.internal     (hidden)

@SpringBootApplication
public class PaymentsApplication {
    public static void main(String[] args) {
        SpringApplication.run(PaymentsApplication.class, args);
    }
}
```

```java
// the event is part of the public API of the payments module
public record PaymentSettled(String paymentId, String accountId, BigDecimal amount) {}

// the payments module publishes it, in the same transaction as the update
@Service
class SettlementService {
    private final ApplicationEventPublisher events;
    private final PaymentRepository payments;

    SettlementService(ApplicationEventPublisher events, PaymentRepository payments) {
        this.events = events;
        this.payments = payments;
    }

    @Transactional
    public void settle(String paymentId) {
        Payment p = payments.markSettled(paymentId);
        events.publishEvent(new PaymentSettled(p.id(), p.accountId(), p.amount()));
    }
}

// the limits module reacts, after the transaction commits, with no broker
@Component
class LimitsUsageUpdater {
    private final UsageRepository usage;

    LimitsUsageUpdater(UsageRepository usage) {
        this.usage = usage;
    }

    @ApplicationModuleListener
    void on(PaymentSettled event) {
        usage.add(event.accountId(), event.amount());      // must be idempotent: events can be retried
    }
}
```

```java
class ModularityTests {

    private final ApplicationModules modules = ApplicationModules.of(PaymentsApplication.class);

    @Test
    void modulesOnlyUseEachOthersPublicApi() {
        modules.verify();                                  // fails on a forbidden dependency or a cycle
    }

    @Test
    void writeDocumentation() {
        new Documenter(modules).writeModulesAsPlantUml();  // a generated picture of the modules
    }
}
```

Explain these points:

- Each old service is a **top-level package**, which is an application module. Only classes in its base package are public. Classes in `internal` are hidden from other modules.
- `modules.verify()` **fails the build** if a module uses another's internals or if modules depend on each other in a cycle. This keeps the unit from turning into a ball of mud.
- Between the merged modules, the broker message is replaced by a Spring **application event**. `@ApplicationModuleListener` runs the listener after the publisher's transaction commits, in its own transaction.
- With Modulith's event publication registry, events that were not processed can be retried, so the listener must be **idempotent**.
- Keep a broker and the outbox for events that **other systems** consume. Only the internal messages become in-process events.
- The saga between the two modules is no longer needed for steps that now share a database. Use one local transaction where the business allows it.
- The generated documentation shows the modules, so new developers can see the structure.
