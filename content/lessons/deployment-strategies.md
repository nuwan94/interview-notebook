---
title: Deployment strategies — rolling, blue-green, canary and safe releases
nav: Deployment strategies
slug: deployment-strategies
summary: How to put a new version into production without downtime or with a small blast radius, comparing recreate, rolling update, blue-green, canary, shadow traffic and feature flags, with Kubernetes rolling-update settings, readiness probes and graceful shutdown, automatic analysis and rollback, database changes with expand and contract, and what a bank adds, with examples and interview questions.
tags: [Deployment, Canary, Blue-green, Rolling update, Kubernetes, CI/CD, Release]
order: 52
topic: CI/CD / Releasing
updated: 2026-11-24
subnav: true
---

A pipeline can build a perfect artifact, and the release can still fail. For example:

- The new version has a bug that only real traffic shows.
- The old and new versions disagree about the database.
- The rollout drops requests.

A **deployment strategy** is the plan for replacing the running version with a new one. It says how much traffic moves, how fast, what is checked on the way, and how you get back.

Interviews ask questions such as these:

- How does a rolling update work?
- What are blue-green and canary, and when do you use each?
- How do you avoid downtime, and how do you handle database changes?
- What makes a rollback possible?
- What is the difference between deploying and releasing?

The animation has four scenes: a rolling update, blue-green, a canary, and a database change.

```demo
name: deploy-walk
```

> **One sentence to remember:** *Move traffic to the new version step by step, check real signals, and keep the old version ready.*

## Deploy is not release {#deploy-vs-release}

People often mix up two words:

- **Deploying** puts a version on the servers. It is a technical event.
- **Releasing** shows a feature to users. It is a product decision.

Feature flags and traffic control let you separate the two. You can deploy on Tuesday with the feature off, release it on Thursday to 1 percent of users, and then to everyone.

Most strategies below decide *how the new version gets traffic*. A [feature flag](lesson:cicd-fundamentals#branching) decides *which behaviour the user sees*. Use both.

## The strategies at a glance {#overview}

| Strategy | How it works | Downtime | Extra capacity | Rollback | Best for |
| --- | --- | --- | --- | --- | --- |
| **Recreate** | Stop all of v1, then start v2. | **Yes**, there is a gap. | None. | Deploy v1 again, which is slow. | Batch jobs, dev and test, and versions that cannot run together. |
| **Rolling update** | Replace the instances a few at a time. | No. | A little (the surge). | Roll back the rollout. | The default for stateless services. |
| **Blue-green** | Run a second full environment, then switch the router. | No. | **Double**, during the release. | Switch back in seconds. | Big or risky releases that need an instant rollback. |
| **Canary** | Send a small share of traffic to v2, and grow it step by step. | No. | A little. | Set the share to zero. | Busy services, to reduce risk using real data. |
| **Shadow (mirroring)** | Copy real requests to v2, and ignore its answers. | No. | A full copy. | Not needed, because users never saw it. | Safely checking a rewrite or a new algorithm. |
| **A/B test** | Different users get different versions, to compare a **business** result. | No. | A little. | Remove the experiment. | Product experiments, not safety. |

Interview tip: say that you can combine these. A common real setup is a rolling update inside a canary, with a feature flag for the risky part.

## Recreate {#recreate}

Stop every instance of the old version, then start the new one. It is the simplest strategy, and there is **downtime** between the two steps.

Use it when:

- two versions cannot run side by side, for example after a destructive schema change or with an incompatible protocol,
- downtime is acceptable, for example for a nightly batch job,
- the environment is not production.

## Rolling update {#rolling}

Replace instances **a few at a time**. Start a new one, wait until it is ready, stop an old one, and repeat. The first scene shows this. It is the default in [Kubernetes](lesson:kubernetes#rollouts), and it needs no extra environment.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: payments
spec:
  replicas: 4
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1             # at most 1 pod above 4 during the update
      maxUnavailable: 0       # never drop below 4 ready pods
  minReadySeconds: 10         # a new pod must stay ready 10 s before it counts
  template:
    spec:
      containers:
        - name: payments
          image: registry.example.com/payments:1.4.2     # an immutable tag, never latest
          readinessProbe:
            httpGet: { path: /actuator/health/readiness, port: 8080 }
          lifecycle:
            preStop:
              exec: { command: ["sleep", "5"] }          # let the load balancer stop sending traffic first
      terminationGracePeriodSeconds: 40
```

These things make a rolling update **truly** free of downtime:

- **A readiness probe that tells the truth.** A probe is a check that Kubernetes runs against the pod. A pod gets traffic only when its readiness probe passes. So a rollout of a bad version gets stuck and stops by itself ([probes](lesson:kubernetes#probes)).
- **Graceful shutdown.** On `SIGTERM` (the stop signal), the application stops taking new requests and finishes the current ones. In Spring Boot, set `server.shutdown=graceful`. Keep `terminationGracePeriodSeconds` longer than `spring.lifecycle.timeout-per-shutdown-phase`.
- **`maxUnavailable: 0` with a `maxSurge`.** This keeps the full capacity during the update.
- **A PodDisruptionBudget.** It stops node maintenance from removing too many pods at once.

The limits:

- During the update, **both versions serve requests**. So they must be compatible: the API, the messages and the [database](lesson:deployment-strategies#database).
- A rollback is another rolling update, so it is not instant.

## Blue-green {#blue-green}

Keep **two identical environments**. The second scene shows this.

1. *Blue* serves the users with version 1.
2. You deploy version 2 to *green*, and test it there with no user traffic.
3. You switch the router to green in **one step**.

Blue stays untouched. So the rollback is the same switch in reverse, and it takes seconds.

- **Strengths.** Users never see mixed versions. You fully test the real environment before the switch. The rollback is instant.
- **Costs.** You need double the infrastructure during the release. There is also a data problem. Both environments usually share **one database**, so the schema must work with both versions. And data written after the switch does not disappear when you switch back.
- **How the switch is done.** It can be a load balancer rule, or DNS with a low TTL (slower, because DNS answers are cached). It can be a Kubernetes Service selector that changes from `version: blue` to `version: green`. It can also be a router in a service mesh or an API gateway.
- **Warm up** green before the switch. Fill the caches and connection pools, and let the JIT compiler warm up, so the first users do not meet a cold system. Also let blue finish the requests it is serving (drain it).

## Canary {#canary}

The name comes from the canary that miners took into coal mines as an early warning.

Send a **small share** of real traffic to the new version, and watch it. Grow the share only while it looks healthy, for example 1, 5, 25, 50 and then 100 percent. The third scene shows this.

- **Strength.** The **blast radius** is small, which means few people are hurt if it goes wrong. A bad release affects only a few users. The data comes from real traffic, which no test environment can fully copy.
- **What to compare.** Compare the canary with the **stable version at the same time**, not with yesterday. Look at the error rate, the latency percentiles, saturation (how full the resources are), and a business signal such as the payment success rate or the approval rate.
- **Who gets the canary.** It can be a random share of requests. It can also be a chosen group: internal staff first, one region, or a percentage of customers chosen by a stable hash, so a user does not flip between versions.
- **Automation.** Tools such as **Argo Rollouts** and **Flagger**, or a service mesh (Istio) and a gateway, split the traffic by weight. They run the metric analysis and **promote or abort automatically**.
- **Limits.** You need good metrics, and enough traffic for the numbers to mean something. As with rolling updates, two versions run at once. A very slow canary on a quiet service tells you nothing.

## Shadow traffic, dark launch and A/B tests {#others}

- **Shadow (traffic mirroring).** A copy of the real requests goes to the new version, and its answers are **thrown away**. Users never see it. It is good for checking a rewritten service or a new pricing algorithm under real load. Watch out for **side effects**. The shadow must not send emails, charge cards or write to shared data. So use read-only calls, stubs or a separate data store.
- **Dark launch.** The code is in production and runs, but users do not see its result. The result is only compared or logged.
- **A/B test.** This is a product experiment. Some users see version A and others see B, so the team can compare a **business** metric such as conversion. It is not a safety mechanism. It needs enough users to give a statistically meaningful result.

## Feature flags as a strategy {#flags}

A flag gives the **fastest rollback** of all, because turning a feature off needs no deployment. Flags also allow gradual exposure by user, group or percentage, and they give you a kill switch for a risky feature.

Rules that keep flags healthy:

- Give every flag an owner and a removal date.
- Test both states, on and off.
- Check the flag at a **single decision point**, not in many scattered places.
- Store flags where they can change at run time, such as a flag platform or a config server, and **audit** every change.

## Database changes during a release {#database}

This is the hardest part of any strategy. In a rolling update, a canary or a blue-green release, the old and new versions use the **same database** at the same time. So each change must work with both versions. The fourth scene shows this.

The pattern is called **expand and contract** (also parallel change):

1. **Expand.** A migration adds the new column, table or index, and keeps the old structure. The old code still works.
2. **Migrate and dual-write.** Deploy code that writes both and reads the new one. Copy the existing data across in small batches. This copy is called a backfill.
3. **Switch reads.** When the data is complete and checked, the code uses only the new structure.
4. **Contract.** In a **later** release, when no old version can come back, drop the old column.

Rules of thumb:

- Never rename or drop a column in the same release that stops using it.
- Make new columns **nullable, or give them a default**.
- Add indexes on big tables concurrently, so the table is not locked.
- Run migrations as a separate, earlier pipeline step, with [Flyway or Liquibase](lesson:flyway-liquibase).
- Test migrations on data the size of production.

The same rule applies to **APIs and messages**. Add fields, but do not remove or change them, and accept fields you do not know (see [microservice communication](lesson:microservice-communication)).

## Health checks, verification and automatic rollback {#verification}

A strategy is only as good as the signal that tells you it is working.

- **Readiness** decides whether an instance may receive traffic. A smoke test after each step checks one real business path ([pipeline stages](lesson:cicd-fundamentals#stages)).
- **Golden signals** are watched during the rollout: latency, traffic, errors and saturation, plus business metrics ([observability](lesson:spring-observability)). Agree the **thresholds before** the release, so nobody argues about them at 2 a.m.
- **Automatic rollback** happens when a threshold is crossed for a set time. A manual rollback needs a **rehearsed** procedure that is one command.
- **Rollback is a feature to test.** Practise it in a test environment. A rollback that has never been run often does not work, especially after a database change ([rollback and roll forward](lesson:cicd-fundamentals#rollback)).
- Keep the **previous artifact** and its configuration available. Avoid releases that cannot be undone, such as a one-way data migration, unless you have a plan.
- Send a **deployment marker** (a version tag) to the monitoring system, so a graph shows exactly when the release happened.

## Choosing a strategy {#choosing}

| Situation | Reasonable choice |
| --- | --- |
| A normal stateless Spring Boot service. | A rolling update, with good probes and graceful shutdown. |
| A risky change on a busy service. | A canary with automatic analysis. |
| A release that must be reversible in seconds, with budget for two environments. | Blue-green. |
| A new feature that is not ready for everyone. | A feature flag, deployed dark. |
| A rewrite of a critical calculation. | Shadow traffic first, then a canary. |
| A destructive, incompatible change. | Recreate in a maintenance window, or a redesign with expand and contract. |
| A stateful system, such as a database or a broker. | A careful rolling upgrade in the right order, driven by an operator. Never a naive swap. |
| A mobile app or an installed client. | A staged rollout through the store, and a server that supports old clients for a long time. |

## In a bank {#bank}

- **Release windows and approvals.** The strategy lives inside the change process. The approval and the window are part of the pipeline, and the strategy limits the damage inside the window.
- **Prefer gradual releases that can be reversed.** A bank would rather release a payment change to 1 percent of traffic, or to internal users, than to everyone. It also keeps a one-step rollback.
- **Business metrics as gates.** During the canary, the team watches the payment success rate and the rate of declined or duplicate transactions, not only HTTP errors.
- **Idempotency and work in progress.** A transfer that is half done during a restart must finish, or be safely retried. So requests carry idempotency keys, shutdown is graceful, and messages are processed at least once ([resilience](lesson:microservice-resilience)). An idempotent request gives the same result if it is sent twice.
- **Evidence.** Each step, the metrics, and the decision to promote or roll back are recorded for audit.
- **Data first.** Schema and message changes follow expand and contract, because regulated data cannot simply be lost or reshaped.

Try it in the lab: [Blue-green and canary releases](lab:deploy-canary-bluegreen).

## Cheat sheet {#cheatsheet}

| Need | Use |
| --- | --- |
| The simplest way, with downtime accepted. | Recreate. |
| The default, with no downtime and no extra environment. | A rolling update, `maxUnavailable: 0` and a readiness probe. |
| An instant rollback, switching everything at once. | Blue-green. |
| A small blast radius and real data. | A canary, with metric analysis. |
| A test with real load and no user impact. | Shadow traffic. |
| Separate deploy from release, and a kill switch. | A feature flag. |
| A safe schema change. | Expand and contract, in separate releases. |
| No dropped requests when a pod stops. | Graceful shutdown, `preStop` and a grace period. |
| A stuck rollout. | The readiness probe fails, the rollout stops, then `kubectl rollout undo`. |
| Progressive delivery tools. | Argo Rollouts, Flagger or a service mesh. |
| Rollback. | Tested, one step, and automatic on metrics. |

## Interview questions {#questions}

### [basic] What is the difference between deploying and releasing? {#deploy-release-q}

- **Deploying** puts a version on the servers. It is a technical step.
- **Releasing** makes a feature available to users. It is a business decision.

You can separate them. The code is deployed with a feature flag off, and released later, to a few users first and then to all.

This lowers the risk. The deployment is small and boring, and you can undo the release by switching a flag.

### [basic] What is a rolling update? {#rolling-q}

It is a strategy that replaces the running instances gradually. A new instance starts. When it is ready, an old one stops. This repeats until all instances run the new version.

It needs no extra environment and causes no downtime, as long as the readiness probe is correct and shutdown is graceful.

Its limits:

- Two versions run side by side during the update, so they must be compatible.
- A rollback is another rolling update.

### [basic] What is blue-green deployment? {#blue-green-q}

It uses two identical environments.

1. Blue serves production with the current version.
2. The new version is deployed to green and tested there, without user traffic.
3. The router sends all traffic to green in one step.

The old environment stays available, so a rollback means switching back, which takes seconds. The cost is running two environments. The shared database must also work with both versions.

### [basic] What is a canary release? {#canary-q}

It is a strategy that sends a small percentage of real traffic to the new version, while most users stay on the stable one.

- If the canary's error rate, latency and business metrics stay healthy, the percentage grows in steps up to 100.
- If they get worse, the traffic share goes back to zero.

Its main benefit is a small blast radius, using real production data.

### [basic] Which strategy has downtime, and when is that acceptable? {#recreate-q}

**Recreate.** All old instances stop before the new ones start, so there is a gap.

It is acceptable:

- for batch jobs,
- for environments that are not production,
- when two versions cannot run together, for example after an incompatible schema change, and the work can be done in a maintenance window.

### [intermediate] How do you achieve a rolling update with no dropped requests on Kubernetes? {#zero-downtime-q}

Four things:

1. **A correct readiness probe**, so a pod gets traffic only when it can serve it.
2. **`maxUnavailable: 0` with a `maxSurge` of at least one**, so capacity never falls.
3. **Graceful shutdown.** On SIGTERM, the application stops accepting new requests and finishes the current ones. A short `preStop` sleep lets the load balancer and the endpoints update first. The termination grace period is longer than the shutdown timeout.
4. **A PodDisruptionBudget**, against node drains.

Also make sure the two versions are compatible.

### [intermediate] What do maxSurge and maxUnavailable mean? {#surge-q}

They set the pace of a rolling update.

- `maxSurge` is how many pods may exist above the desired count during the update. It is extra capacity.
- `maxUnavailable` is how many pods may be missing.

Example: with 4 replicas, `maxSurge: 1` and `maxUnavailable: 0`, the controller starts one new pod and waits until it is ready. Then it removes one old pod. So there are always at least 4 ready pods.

Higher values make the rollout faster, and riskier.

### [intermediate] What happens if the new version never becomes ready during a rolling update? {#stuck-q}

The rollout stops, and the old version keeps serving. Here is why:

1. The new pods never pass the readiness probe, so they get no traffic.
2. The controller does not remove more old pods, because that would go over the allowed number of missing pods.

You see this in `kubectl rollout status`. After `progressDeadlineSeconds`, the Deployment is marked as failed. Then you run `kubectl rollout undo`, or fix the bug and deploy again.

This only works if the probe checks something meaningful.

### [intermediate] Compare blue-green and canary. {#compare-q}

- **Blue-green** moves **all** traffic at once between two full environments. The switch and the rollback are instant, and users see no mixed versions. But it costs double infrastructure, and everyone meets the new version at the same moment.
- **Canary** moves traffic **gradually**. A bad release affects few users, and you get proof from real use. But it takes longer, needs good metrics and enough traffic, and two versions are live at once.

Choose blue-green when you need an instant, clean switch. Choose canary when you want to limit the risk and learn from real usage.

### [intermediate] How do you decide that a canary is healthy? {#canary-metrics-q}

Compare the canary with the stable version at the same time, on the same traffic.

- Use the golden signals: error rate, latency percentiles and saturation.
- Add a business metric, such as the payment success rate.
- Agree the thresholds and the observation time before the release.
- Let a tool such as Argo Rollouts or Flagger check them automatically, and either promote or abort.

Make sure there is enough traffic for the difference to be statistically meaningful.

### [intermediate] Why is a database migration the hard part of a zero-downtime release? {#db-hard-q}

Because the old and the new versions run at the same time against the same database. You cannot switch the database at the same instant as the application.

- A migration that renames or drops something breaks the old version at once.
- A migration that cannot be reversed blocks the rollback.

The solution is to make each schema change backward compatible, and split it into steps (expand and contract) across several releases.

### [intermediate] Explain the expand and contract pattern with an example. {#expand-contract-q}

Example: rename `name` to `full_name`.

1. **Expand.** Add `full_name` as a nullable column, and keep `name`.
2. Deploy code that writes both columns and reads `full_name`, falling back to `name`. Backfill the existing rows in batches.
3. When the data is complete and the old version cannot return, deploy code that uses only `full_name`.
4. **Contract.** In a later release, drop `name`.

At each step the previous version still works, so you can roll back every step on its own.

### [intermediate] What is shadow traffic and what is the risk? {#shadow-q}

Shadow traffic is a copy of production requests sent to a new version, whose answers are thrown away. The team can compare behaviour and performance under real load, with no impact on users.

The risk is **side effects**. The shadow instance must not charge cards, send emails or write to shared data. Use read-only paths, stubs or a separate data store, and watch the extra load.

### [intermediate] How do feature flags help a deployment strategy, and what problems do they bring? {#flags-q}

How they help:

- They separate deploy from release.
- They allow a gradual rollout, by user or by percentage.
- They are the fastest rollback, because switching a flag needs no deployment.

The problems:

- There are more combinations to test.
- Old flags stay behind as permanent clutter.
- Flag checks get scattered through the code.
- Changing a flag without control is risky.

So give every flag an owner and an expiry date, test both states, keep the decision in one place, and audit changes.

### [deep] Design the release process of a payment service for a bank, with a rollback plan. {#design-q}

1. **Build and test.** The pipeline builds one signed image and deploys it to test. Integration and contract tests run there.
2. **Canary.** After the approval, and inside the release window, the same image goes out as a **canary** to a small share of traffic, or to internal users first. A feature flag keeps the new behaviour off.
3. **Analysis.** An automatic analysis compares the canary with the stable version. It checks the error rate, latency, payment success, and the rates of duplicate or declined payments. It promotes in steps.
4. **Database.** Schema changes are made earlier with expand and contract, so the old version always works.
5. **Payments in progress.** Shutdown is graceful, and requests carry idempotency keys. Payments in progress are completed or safely retried.
6. **Rollback.** If a threshold is crossed, traffic goes back to the stable version automatically, and the flag is switched off. The rollback has been rehearsed.
7. **Audit.** Every step and its metrics are stored as audit evidence.

### [deep] What happens to in-flight requests and messages during a deployment, and how do you protect them? {#in-flight-q}

When an instance stops, requests in progress can be cut off. Messages being processed can be lost, or processed twice.

How to protect them:

- **Graceful shutdown.** Stop accepting new work, and finish the current work. The grace period is longer than the longest normal request.
- **A `preStop` delay**, so the load balancer stops sending traffic first.
- **Client retries with idempotency keys**, so a repeated request does no harm.
- **For messaging**, acknowledge a message only after processing it, and make consumers **idempotent**. At-least-once delivery can deliver a message twice.
- **Long jobs** should be resumable, or run in a separate worker with its own drain procedure.

### [deep] How would you roll out a change that is not backward compatible, such as a new message format? {#incompatible-q}

Make it compatible in stages.

1. Deploy **consumers** that understand both the old and the new format. These are tolerant readers that ignore unknown fields.
2. Deploy the **producers** that start sending the new format, ideally behind a flag, and watch.
3. Only after all old producers and old messages are gone, remove support for the old format.

For a REST API, use versioning, or add fields and endpoints instead of changing them.

If a change truly cannot be staged, use a planned maintenance window, the recreate strategy and a tested fallback.

### [deep] How do progressive delivery tools such as Argo Rollouts work? {#progressive-q}

- A **Rollout** resource replaces the Deployment. It describes the strategy as steps: set the weight to 5 percent, pause or analyse for ten minutes, go to 25 percent, and so on.
- The **controller** creates the new ReplicaSet. It shifts traffic through an ingress, a service mesh or a gateway that supports weights.
- An **AnalysisTemplate** queries metrics, for example from Prometheus, and decides whether the step passed.

If a check fails, the controller aborts and sends the traffic back to the stable version automatically. If it passes, the rollout goes on until the new version is fully promoted.

### [coding] Write the rolling-update settings and probes of a Spring Boot Deployment that never drops capacity and shuts down gracefully. {#coding-rolling}

```yaml
spec:
  replicas: 4
  minReadySeconds: 10
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxSurge: 1, maxUnavailable: 0 }
  template:
    spec:
      terminationGracePeriodSeconds: 45
      containers:
        - name: payments
          image: registry.example.com/payments:1.4.2
          ports: [{ containerPort: 8080 }]
          readinessProbe:
            httpGet: { path: /actuator/health/readiness, port: 8080 }
            periodSeconds: 5
            failureThreshold: 3
          livenessProbe:
            httpGet: { path: /actuator/health/liveness, port: 8080 }
            initialDelaySeconds: 30
          lifecycle:
            preStop:
              exec: { command: ["sleep", "5"] }
```

```properties
# application.properties
server.shutdown=graceful
spring.lifecycle.timeout-per-shutdown-phase=30s
management.endpoint.health.probes.enabled=true
```

How it works:

- `maxUnavailable: 0` with `maxSurge: 1` keeps four ready pods all the time.
- `minReadySeconds` makes a new pod prove itself before an old one is removed.
- Readiness decides who gets traffic. Liveness restarts a stuck process. So they use different endpoints.
- The `preStop` sleep gives the endpoints time to be removed before the process receives SIGTERM.
- The grace period (45 s) is longer than the 5 s sleep plus the 30 s shutdown phase. So Spring can finish the requests in progress.

### [coding] Write an Argo Rollouts canary that goes 10, 30 and 60 percent with analysis between the steps. {#coding-canary}

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: payments
spec:
  replicas: 6
  selector:
    matchLabels: { app: payments }
  strategy:
    canary:
      steps:
        - setWeight: 10
        - pause: { duration: 5m }
        - analysis:
            templates:
              - templateName: success-rate
        - setWeight: 30
        - pause: { duration: 10m }
        - setWeight: 60
        - pause: { duration: 10m }
  template:
    metadata:
      labels: { app: payments }
    spec:
      containers:
        - name: payments
          image: registry.example.com/payments:1.4.2
---
apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata:
  name: success-rate
spec:
  metrics:
    - name: payment-success
      interval: 1m
      count: 5
      successCondition: result[0] >= 0.995
      failureLimit: 1
      provider:
        prometheus:
          address: http://prometheus.monitoring:9090
          query: |
            sum(rate(payments_completed_total{app="payments",version="canary"}[2m]))
            / sum(rate(payments_attempted_total{app="payments",version="canary"}[2m]))
```

How it works:

- The configured traffic router applies the weights.
- After the first pause, an analysis queries the canary's **business** success rate. If it falls below 99.5 percent more than once, the rollout **aborts**, and the traffic goes back to the stable version automatically.
- The pauses give the metrics time to build up.
- When the last step passes, the canary is promoted to be the stable version.

A manual `kubectl argo rollouts abort payments` is always available.

### [coding] Write the two migrations (expand and contract) for renaming `customer.name` to `full_name` with Flyway. {#coding-migration}

```sql
-- V12__expand_customer_full_name.sql   (release N: expand)
ALTER TABLE customer ADD COLUMN full_name VARCHAR(200) NULL;

-- backfill in batches, from a separate job so it does not lock the table for long
-- UPDATE customer SET full_name = name WHERE full_name IS NULL AND id BETWEEN :from AND :to;

-- V13__contract_customer_name.sql      (release N+2, only when no old version can return)
ALTER TABLE customer DROP COLUMN name;
```

The releases around them:

1. **Release N** runs V12. The code writes both `name` and `full_name`, and reads `full_name`, falling back to `name`. A batch job fills in the old rows.
2. **Release N+1** reads and writes only `full_name`, once the backfill is checked.
3. **Release N+2** runs V13 and removes the old column.

Why it is built this way:

- The column is nullable, so the old version, which does not know about it, can still insert rows.
- The drop comes in a later release, so a rollback of N+1 still finds the old column.
- The migration is a separate, earlier pipeline step. If it fails, the release stops before any traffic moves.
