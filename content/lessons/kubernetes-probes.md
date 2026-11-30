---
title: Kubernetes probes and the pod lifecycle — readiness, liveness, startup, rollouts and graceful shutdown in detail
nav: Probes and pod lifecycle
slug: kubernetes-probes
summary: How Kubernetes decides that a container is started, alive and ready, in detail: pod phases, container states and pod conditions, the kubelet probe mechanism and its handlers (HTTP, TCP, exec, gRPC), every probe setting and its default, the startup, liveness and readiness probes and what each one controls (restarts, Service endpoints, rollouts, disruption budgets), Spring Boot health groups and availability states, tuning and sizing, graceful shutdown, the failure modes (restart loops, stuck rollouts, outages caused by probes) and how to debug them, with examples and interview questions.
tags: [Kubernetes, Probes, Readiness, Liveness, Startup, Spring Boot, Rollouts, Graceful shutdown]
order: 49
topic: Containers / Kubernetes
updated: 2026-11-24
subnav: true
---

The first interview question is usually "What is the difference between a readiness and a liveness probe?". The harder interviews go further:

- What exactly does a failed readiness probe change?
- Why did our rolling update stop half way?
- Why do all pods restart when the database is down?
- How do you size a startup probe for a slow JVM?
- What happens between `SIGTERM` and the pod disappearing?
- How do you debug a pod that is `Running` but not `Ready`?

The [Kubernetes lesson](lesson:kubernetes#probes) has the short version. This lesson is the detail. It ties to [Spring Boot health probes](lesson:spring-observability#health), [deployment strategies](lesson:deployment-strategies) and [microservice resilience](lesson:microservice-resilience).

A **probe** is a small check that Kubernetes runs against a container again and again, on a timer.

> **One sentence to remember:** *Startup asks "have you started?", liveness asks "should I restart you?" and readiness asks "should I send you traffic?".*

## The pod lifecycle {#lifecycle}

A pod has a **phase**. Each of its containers has a **state**. The pod also has **conditions**. Probes set the conditions.

| Level | Values | Meaning |
| --- | --- | --- |
| Pod **phase** | `Pending`, `Running`, `Succeeded`, `Failed`, `Unknown` | The rough stage. Is the pod scheduled? Is at least one container running? Has it finished? |
| Container **state** | `Waiting`, `Running`, `Terminated` | What the container is doing, with a reason such as `ContainerCreating`, `CrashLoopBackOff` or `OOMKilled`. |
| Pod **conditions** | `PodScheduled`, `Initialized`, `ContainersReady`, **`Ready`** | Each one is `True`, `False` or `Unknown`. |

Two points often confuse people:

- **`Running` does not mean working.** It only means the container process started. The `READY 1/1` column and the `Ready` condition are what readiness controls.
- **`Ready` is true when all containers are ready.** Every **readiness gate** must be true too. A readiness gate is an extra condition set by an outside controller, such as the AWS load balancer controller. A container with no readiness probe counts as ready as soon as it **starts**. So it gets traffic before the application can serve it.

The order for one pod is:

1. The pod is scheduled to a node.
2. The **init containers** run one by one, and each must finish.
3. The app containers start.
4. The **startup probe** runs until it succeeds.
5. Then **liveness** and **readiness** run for the rest of the container's life.

Try it in the lab: [From start to Ready](lab:k8s-probe-timeline).

## How a probe works {#mechanism}

The **kubelet** (the Kubernetes agent on the pod's node) runs every probe on its own timer. It does this **on its own, without the Deployment or the Service**. Each probe uses one of four handlers:

| Handler | Success means | Notes |
| --- | --- | --- |
| **`httpGet`** | The status code is from **200 to 399**. | The request goes from the node to the pod IP. 401, 404, 500 and 503 all fail. The app must listen on `0.0.0.0`, not only on `localhost`. |
| **`tcpSocket`** | The TCP connection opens. | It proves only that something listens. It says nothing about health. |
| **`exec`** | The command exits with **0**. | It starts a new process in the container each time. That is costly with a short period, and the tool must be in the image. |
| **`grpc`** | The standard gRPC health check answers `SERVING`. | It is for gRPC services, and needs no extra program. |

### The settings and their defaults {#settings}

| Setting | Meaning | Default |
| --- | --- | --- |
| `initialDelaySeconds` | How long to wait after the container starts before the first probe. | 0 |
| `periodSeconds` | How often to probe. | 10 |
| `timeoutSeconds` | How long to wait for an answer before it counts as a failure. | **1** |
| `successThreshold` | How many successes in a row count as healthy again. | 1. It **must be 1** for liveness and startup. |
| `failureThreshold` | How many failures in a row count as unhealthy. | **3** |
| `terminationGracePeriodSeconds` (per probe) | The grace period used when this probe's failure kills the container. | The pod's value. |

The result changes only after `failureThreshold` failures **in a row**. So with the defaults, a dead container is noticed after about **30 seconds** (3 failures × 10 s).

A **timeout counts as a failure**. One second is short for a JVM paused by garbage collection, or for a container whose CPU is being throttled (slowed down because it hit its CPU limit).

```yaml
readinessProbe:
  httpGet:
    path: /actuator/health/readiness
    port: 8080
    httpHeaders: [{ name: Accept, value: application/json }]
  periodSeconds: 5
  timeoutSeconds: 2
  failureThreshold: 3
  successThreshold: 1
```

## The three probes {#three}

```mermaid
flowchart LR
  S[Container starts] --> ST{startup probe<br/>succeeds?}
  ST -->|no, budget used| K1[Container killed<br/>and restarted]
  ST -->|yes| LR[liveness and readiness<br/>start]
  LR --> L{liveness<br/>fails 3 times?}
  L -->|yes| K2[Container restarted]
  LR --> R{readiness<br/>fails 3 times?}
  R -->|yes| E[Removed from<br/>Service endpoints]
  R -->|passes again| A[Back in endpoints]
```

| Probe | Asks | While it fails | When it fails enough |
| --- | --- | --- | --- |
| **Startup** | Has the application finished starting? | Liveness and readiness do **not run** yet. | The container is **killed** and restarted. |
| **Liveness** | Is the process stuck and unable to recover? | Nothing visible happens. | The container is **restarted**. The pod stays. |
| **Readiness** | Can it serve requests right now? | `Ready=False`, and the pod is **taken out of the Service**. | Nothing restarts. The container keeps running and is probed again. |

### Startup probe {#startup}

The startup probe is for **slow starts**. Until it succeeds, liveness and readiness do not run. So a JVM that needs 90 seconds to start is not killed by a liveness probe that expected an answer in 30.

Its **budget**, the longest time it allows, is `failureThreshold × periodSeconds`:

```yaml
startupProbe:
  httpGet: { path: /actuator/health/liveness, port: 8080 }
  periodSeconds: 2
  failureThreshold: 60        # up to 120 s to start; a fast start passes after the first success
```

Use this instead of a big `initialDelaySeconds` on liveness:

- A fixed delay always waits the full time.
- A startup probe lets a fast start continue **as soon as it succeeds**, and still allows a slow one.

Size the budget for the **slowest realistic start**, plus a margin. Think of a cold node and a busy cluster. The image pull does not count.

### Liveness probe {#liveness}

The liveness probe answers one question: *is this process in a state it can never leave by itself?* Examples are a deadlock, a stuck event loop, or a thread pool that is full and never clears.

The cure is a restart. So check **only the process itself**:

- **Do not** check the database, a queue or another service. When that dependency is down, every pod fails liveness at the same time, and Kubernetes **restarts all of them**. A database outage becomes a full outage, with a storm of restarts on top.
- **Do not** make the check heavy or dependent on load. A check that fails under high traffic restarts the very pods that carry the load. That pushes the other pods even further over their limit.
- **Do** use a **simple, fast, local** check, such as "the application context is up and the request threads can answer".

Try it in the lab: [Restarts that make things worse](lab:k8s-liveness-loop).

### Readiness probe {#readiness}

The readiness probe answers *should this pod get traffic **now**?*. It runs **all the time**. A pod can become not ready and ready again many times without a restart.

When a pod is not ready:

- Its IP is **removed from the Service's `EndpointSlice`** (its `ready` condition is false). So `kube-proxy` and the Ingress controller stop routing to it. Open connections are not always cut, but new ones go to other pods.
- A Deployment does **not count it as available**. So a **rolling update** waits for it ([see below](#rollouts)).
- A **PodDisruptionBudget** does not count it as healthy.

What readiness should check:

- the application has started,
- it is **warmed up** (caches and connection pools are filled),
- and the dependencies **it cannot work at all without**.

Be careful with that last point. Suppose readiness checks a shared dependency such as the database. When the database fails, **every** pod becomes not ready at once. The Service then has **no endpoints**. Requests that could have been answered from a cache, or with a simpler answer, get a connection error instead.

So use readiness for **this pod's own ability to work**. Handle dependency failures with [resilience patterns](lesson:resilience4j) such as circuit breakers and fallbacks.

A pod also uses readiness **on purpose** to leave traffic. During **graceful shutdown**, the application first reports that it is not ready.

### Which probe for which problem {#choose}

| Situation | Probe |
| --- | --- |
| The JVM needs 60 to 120 s to start. | Startup |
| The process is deadlocked and answers nothing. | Liveness |
| Caches are warming up after the start. | Readiness |
| The pod is overloaded for a while and should shed traffic. | Readiness |
| The database is down. | **Neither.** Use a circuit breaker and a fallback. |
| The pod is draining before shutdown. | Readiness, plus `preStop` |

## Spring Boot and the probes {#spring}

Spring Boot Actuator models both questions as **availability states**. It exposes them as **health groups**. On Kubernetes they are turned on automatically. Elsewhere, set `management.endpoint.health.probes.enabled=true`.

| State | Values | Endpoint |
| --- | --- | --- |
| `LivenessState` | `CORRECT`, `BROKEN` | `/actuator/health/liveness` |
| `ReadinessState` | `ACCEPTING_TRAFFIC`, `REFUSING_TRAFFIC` | `/actuator/health/readiness` |

```yaml
management:
  endpoint:
    health:
      probes:
        enabled: true
        add-additional-paths: true        # also /livez and /readyz on the main port
      group:
        liveness:
          include: livenessState          # only the process: no database, no other service
        readiness:
          include: readinessState         # add "db" only if this pod really cannot work without it
  server:
    port: 9090                            # optional: probes on their own port and thread pool
server:
  shutdown: graceful
spring:
  lifecycle:
    timeout-per-shutdown-phase: 25s
```

- **Readiness is `REFUSING_TRAFFIC`** while the application is still starting, and again when graceful shutdown begins. So `/readiness` returns `503` until the context is ready.
- Your code can change the state. `AvailabilityChangeEvent.publish(context, LivenessState.BROKEN)` tells Kubernetes to restart this instance. Use it for a failure that only a restart can fix, such as broken internal state. Publishing `REFUSING_TRAFFIC` sheds traffic while the instance recovers.
- A **separate management port** keeps the probes working when the request threads are all busy. But then a pod can pass its probe while the **real** port is stuck. Decide which risk you prefer. When in doubt, keep the probe on the same path that real traffic uses.
- Probe endpoints must **not need authentication**, because a `401` counts as a failure. Permit them in Spring Security.

See it in the Spring lesson: [Health and probes](lesson:spring-observability#health).

## Probes and rollouts {#rollouts}

A Deployment counts a new pod as **available** only when it is **Ready**, and has stayed Ready for `minReadySeconds`. With `maxUnavailable: 0`, it removes an old pod only after a new one is available.

That makes the **readiness probe the gate of a release**:

- **A good new version** becomes ready. The old pods are replaced one by one, with no gap.
- **A broken new version never becomes ready.** For example, it starts but cannot reach a dependency, or it reads a bad config. The rollout **stops**, and the old pods keep serving all the traffic. Users notice nothing. `kubectl rollout status` keeps waiting. After `progressDeadlineSeconds` (600 s by default), the Deployment is marked `ProgressDeadlineExceeded`. Kubernetes does **not** roll back by itself. You, or the pipeline, run `kubectl rollout undo`.
- **With no readiness probe**, the new pods count as available as soon as their containers **start**. The old ones are removed, and a broken version takes all the traffic.
- **`minReadySeconds`** makes a pod stay ready for N seconds before it counts. So a pod that becomes ready and then crashes does not pass the gate.

Try it in the lab: [A broken release that never becomes Ready](lab:k8s-readiness-rollout).

## Graceful shutdown {#shutdown}

A pod is deleted during a rollout, a scale-down or a node drain. At that moment two things start **together**, and **nothing coordinates them**:

1. The pod is marked `Terminating` and removed from the Service endpoints. The controllers and proxies on every node learn this **after a delay** of one or several seconds.
2. The kubelet runs the **`preStop` hook**, then sends `SIGTERM` to the container. After **`terminationGracePeriodSeconds`** (30 by default), it sends `SIGKILL`.

This is a race. If the application exits as soon as it gets `SIGTERM`, some proxies **still send** requests to it for a moment. Those requests fail with connection errors. The fix has three parts:

```yaml
spec:
  terminationGracePeriodSeconds: 45
  containers:
    - name: payments
      lifecycle:
        preStop:
          exec: { command: ["sleep", "10"] }     # keep serving while the endpoint removal spreads
```

1. **A `preStop` sleep** of about 5 to 10 s delays `SIGTERM` until every node knows the endpoint is gone.
2. **`server.shutdown=graceful`** makes Spring stop accepting new connections and report readiness as `REFUSING_TRAFFIC`. It **finishes the requests already in progress** within `timeout-per-shutdown-phase`.
3. **The grace period** must cover `preStop` plus the shutdown phase (`10 + 25 < 45`). Otherwise `SIGKILL` cuts requests off.

Also close everything else: message consumers stop polling, scheduled jobs stop, and the connection pool drains.

Some pods ignore `SIGTERM`. A common example is a shell script running as `PID 1` that does not pass signals on. Such a pod is always killed only after the full grace period, which makes every rollout slow.

Try it in the lab: [Terminating without dropping requests](lab:k8s-graceful-shutdown).

## Tuning and sizing {#tuning}

- **Timeout.** Set `timeoutSeconds` above the **99th percentile** (p99, the time 99 out of 100 calls stay under) of the endpoint under load. That is usually 2 to 5 s, not the default 1 s. CPU **throttling** (from a low CPU limit) and **garbage-collection pauses** are the usual reasons a healthy pod misses a 1 s probe.
- **Period and threshold.** For liveness, `periodSeconds` 10 with `failureThreshold` 3 means 30 s to notice a hang. That is slow enough to survive a pause, and fast enough to recover. Readiness can be quicker (5 s), so a bad pod leaves traffic soon.
- **Startup budget.** Make `failureThreshold × periodSeconds` at least the slowest start, plus a margin.
- **Probe cost.** A probe runs every few seconds on every pod, so it must be **cheap**. Do not query the database on every call, and do not run heavy health indicators. Cache the result.
- **Thread pool.** If probes share the request thread pool, a busy service **fails its probes**. It is then restarted exactly when it is busiest. Keep the endpoint trivial, or serve it on a separate port.
- **One endpoint for both?** No. Use different **paths** for liveness and readiness. With the same path, they fail together. This is the most common mistake.

## When probes make things worse {#failures}

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `CrashLoopBackOff`, and the events say `Liveness probe failed`. | Liveness is too strict, a slow start has no startup probe, or the timeout is too short. | Add a startup probe. Raise `timeoutSeconds` and `failureThreshold`. |
| Restarts at peak traffic, then more restarts. | Liveness depends on load, the thread pool or the CPU. | Check only the process. Use a separate port. Raise the CPU limit. |
| The pod is `Running` but `READY 0/1` forever. | Readiness fails: the path or port is wrong, a dependency is missing, or the app listens only on `localhost`. | Read the events in `kubectl describe pod`. Call the endpoint with `kubectl exec` or `port-forward`. |
| Every pod becomes not ready when the database is down. | Readiness includes the database. | Make readiness check only the pod's own state. Use a circuit breaker and a fallback. |
| The probe returns `401`. | The health endpoint needs authentication. | Permit the probe paths. |
| The rollout stops. | The new pods never become ready, because of a bad config, a missing dependency or a wrong probe. | Run `kubectl rollout status`, describe the new pods, and run `kubectl rollout undo`. |
| Errors during every deploy. | There is no `preStop` delay, `SIGTERM` is handled badly, or the grace period is too short. | Add a `preStop` sleep and graceful shutdown. Make the grace period larger than their sum. |
| Slow rollouts, because every pod takes 30 s to stop. | The process ignores `SIGTERM` and waits for `SIGKILL`. | Run the app as PID 1 or use `exec`, and handle the signal. |

```text
kubectl describe pod payments-7d9f8   -> Events: "Readiness probe failed: HTTP probe failed with statuscode: 503"
kubectl get endpointslices -l kubernetes.io/service-name=payments   -> which pod IPs are ready
kubectl get pod payments-7d9f8 -o jsonpath='{.status.conditions}'    -> the condition that is False
kubectl logs payments-7d9f8 --previous                               -> why the last container died
kubectl port-forward payments-7d9f8 8080  then  curl localhost:8080/actuator/health/readiness
```

## Related pieces {#related}

- **Init containers** run before the app containers and must finish. **Native sidecars** are init containers with `restartPolicy: Always`. They keep running and can have their own startup probe.
- A **PodDisruptionBudget** counts **ready** pods. A node drain waits when an eviction would drop below the budget. So a broken readiness probe can block maintenance.
- The **HorizontalPodAutoscaler** scales on pod metrics. It treats pods that are not ready with care, so it does not scale on noise from starting pods.
- **Cloud load balancers** have their own health check, such as an ALB target group check. It is **separate** from readiness. During a rollout, a pod could get traffic before the balancer has registered it. To avoid that, use a **readiness gate**, or point both checks at the same path. See [AWS networking](lesson:aws-networking).
- On **OpenShift** the same probes apply. See [OpenShift](lesson:openshift).

## A routine for a bank team {#routine}

1. **Every service has a startup, a readiness and a liveness probe**, each on the right path.
2. **Liveness checks only the process**, never a dependency.
3. **Readiness checks the pod's own ability to work.** Circuit breakers and fallbacks handle dependency failures.
4. **The startup budget is sized** for the slowest start, instead of a long `initialDelaySeconds`.
5. **`timeoutSeconds` is above the p99**, not 1 s. The endpoint is cheap and needs no authentication.
6. **A `preStop` sleep, graceful shutdown and a grace period** that covers both.
7. **`maxUnavailable: 0`**, a sensible `minReadySeconds`, and a pipeline that waits on `kubectl rollout status` and rolls back on failure.
8. **Alerts** on `kube_pod_container_status_restarts_total`, on pods that are not ready, and on `ProgressDeadlineExceeded`.

## Cheat sheet {#cheatsheet}

| Need | Setting |
| --- | --- |
| A slow application start | `startupProbe`, with a budget of `failureThreshold × periodSeconds` |
| Restart a hung process | `livenessProbe`, checking the process only |
| Stop sending traffic | `readinessProbe` |
| Probe handlers | `httpGet` (200 to 399), `tcpSocket`, `exec` (exit 0), `grpc` |
| Defaults | Period 10, timeout 1, failure 3, success 1, delay 0 |
| Time to notice a failure with the defaults | About 30 s |
| Spring endpoints | `/actuator/health/liveness`, `/actuator/health/readiness` |
| Spring states | `CORRECT`/`BROKEN`, `ACCEPTING_TRAFFIC`/`REFUSING_TRAFFIC` |
| Gate for zero downtime | Readiness + `maxUnavailable: 0` + `minReadySeconds` |
| Shutdown order | `preStop` → `SIGTERM` → grace period → `SIGKILL` |
| See which pods are ready | `kubectl get endpointslices`, `kubectl describe pod` |
| A rollout is stuck | `kubectl rollout status`, `kubectl rollout undo` |

## Interview questions {#questions}

### [basic] What are the three kinds of probe and what does each one do on failure? {#three-q}

1. **Startup** checks that the application has finished starting. Until it passes, the other two do not run. If it never passes, the container is killed and restarted.
2. **Liveness** checks that the process is not stuck. When it fails, the container is restarted.
3. **Readiness** checks that the pod can serve traffic now. When it fails, the pod is removed from the Service endpoints, and nothing restarts.

### [basic] What are the probe handlers? {#handlers-q}

There are four:

- `httpGet` succeeds when the status code is from 200 to 399.
- `tcpSocket` succeeds when the connection opens.
- `exec` succeeds when the command exits with 0.
- `grpc` succeeds when the gRPC health check returns `SERVING`.

HTTP is the usual choice. TCP only proves that something is listening. Exec starts a new process on every probe.

### [basic] What are the default probe settings? {#defaults-q}

`initialDelaySeconds` 0, `periodSeconds` 10, `timeoutSeconds` 1, `successThreshold` 1 and `failureThreshold` 3.

So a hung container is noticed after about 30 seconds. The 1 second timeout is easy to miss during garbage collection or CPU throttling, so teams often raise it.

### [basic] A pod shows `Running` but `0/1` Ready. What does it mean and what do you check? {#notready-q}

It means the container started, but its readiness probe fails. So the pod is not in the Service endpoints.

What to check:

1. `kubectl describe pod` shows the probe failure in the events, such as a status code or "connection refused".
2. Check the probe path and port.
3. Check that the app listens on `0.0.0.0`.
4. Check the dependencies and the configuration.
5. Call the endpoint yourself through `port-forward`.

### [intermediate] Why use a startup probe instead of a large `initialDelaySeconds`? {#startup-q}

Because a startup probe adapts to how long the start really takes. A fixed delay does not.

- **A fixed delay** always waits the full time, so every fast start is held back. If the application is slower than the delay, liveness starts too early and kills it, again and again.
- **A startup probe** checks repeatedly and lets the container continue as soon as it succeeds. It still allows up to `failureThreshold × periodSeconds` for a slow start, and it holds liveness and readiness back until then.

### [intermediate] Why must liveness not check the database? {#liveness-db-q}

Because a database outage would then restart every pod.

1. The database goes down, so every pod fails liveness at the same time.
2. Kubernetes restarts all of them. The restart does not fix the database.
3. The restarts remove capacity that could have served requests that did not need the database.
4. When the database comes back, a storm of restarting pods follows.

Liveness should check only the process. Dependency problems belong to readiness (used carefully), or to circuit breakers and fallbacks.

### [intermediate] Should readiness include the database? {#readiness-db-q}

Usually not. Only if the pod really cannot do any useful work without it, and even then with care.

All pods share the database. So when it fails, every pod becomes not ready, the Service has no endpoints, and every request fails at once. That includes requests that could have been served from a cache, or with a simpler answer.

Use readiness for the pod's own state. Handle the database with a circuit breaker and a fallback.

### [intermediate] What exactly changes in the cluster when a readiness probe fails? {#readiness-effect-q}

The pod stops getting new traffic, but it keeps running.

- The pod's `Ready` condition becomes false.
- Its address is marked not ready in the Service's EndpointSlice. So `kube-proxy` and the Ingress controller stop sending new connections to it.
- The Deployment and the PodDisruptionBudget do not count it as available.

The container keeps running and keeps being probed. When the probe passes again, the pod goes back into the endpoints.

### [intermediate] How do probes affect a rolling update? {#rollout-q}

Readiness is the gate of the release.

- A new pod counts as available only when it is Ready, and has stayed Ready for `minReadySeconds`.
- With `maxUnavailable: 0`, an old pod is removed only after that.
- So a broken version never becomes ready, and the rollout stops. The old pods keep serving until the progress deadline marks the Deployment as failed.

Without a readiness probe, the new pods count as soon as they start, and a broken version takes the traffic.

### [intermediate] What does Spring Boot provide for Kubernetes probes? {#spring-q}

Availability states and health groups.

- `/actuator/health/liveness` is backed by `LivenessState`.
- `/actuator/health/readiness` is backed by `ReadinessState`.
- Both are turned on automatically on Kubernetes.
- Readiness is `REFUSING_TRAFFIC` while the app starts and during graceful shutdown.

You can change what each group checks (`management.endpoint.health.group.readiness.include`), and the application can publish a state change. The endpoints should need no authentication. You can put them on a separate management port if you want.

### [intermediate] What happens between "delete pod" and the pod being gone? {#shutdown-q}

Two things start at the same time:

1. The pod becomes `Terminating` and is removed from the endpoints.
2. The kubelet runs `preStop`, then sends `SIGTERM`. After `terminationGracePeriodSeconds`, it sends `SIGKILL`.

Nothing coordinates the two. So for a moment after `SIGTERM`, proxies may still send requests. To avoid dropped requests, use a short `preStop` sleep, graceful shutdown in the application, and a grace period larger than both together.

### [intermediate] Why do requests fail during every deployment even with readiness probes? {#deploy-errors-q}

Usually because of the shutdown race. The application exits as soon as it gets `SIGTERM`, while some nodes still route requests to it.

The fix:

1. Add a `preStop` sleep.
2. Turn on graceful shutdown, so requests in progress finish and readiness reports not ready.
3. Set a grace period that covers both.

Also check that the process actually receives the signal (it must be PID 1), and that connections close cleanly.

### [deep] Pods restart under heavy load and it gets worse. Diagnose it. {#loop-q}

The liveness probe (or its timeout) fails under load. This is a chain:

1. A healthy but busy pod misses its 1 second timeout three times. The reason is that the probe shares the full request thread pool, or the CPU is throttled, or garbage collection pauses the JVM.
2. Kubernetes restarts that pod.
3. The other pods take its load, and they fail too.

Confirm it from the events: `Liveness probe failed: context deadline exceeded`. Then fix it:

- Keep liveness trivial and independent of load.
- Raise `timeoutSeconds` and `failureThreshold`.
- Serve the probe from a separate port.
- Fix the CPU limits.
- Scale on load instead.

### [deep] A new version is released and the rollout hangs with the old pods still serving. What happened and what do you do? {#stuck-q}

The new pods never pass readiness. The cause might be a bad config, a missing secret, a dependency or a wrong probe path. With `maxUnavailable: 0`, Kubernetes keeps the old pods. That is the safety net working.

What to do:

1. Look at `kubectl rollout status`.
2. Describe the new pods, and read their events and logs.
3. Fix forward, or run `kubectl rollout undo`.

The pipeline should wait with a timeout and roll back automatically. Kubernetes only marks `ProgressDeadlineExceeded`. It does not undo anything.

### [deep] How would you set the probes for a Spring Boot service that needs 90 seconds to start? {#size-q}

Use a startup probe with a budget above 90 seconds, and normal liveness and readiness probes after it:

- **Startup:** on the liveness endpoint, with `periodSeconds: 5` and `failureThreshold: 30`. That allows up to 150 s.
- **Liveness:** period 10, timeout 3, threshold 3.
- **Readiness:** on `/readiness`, with period 5, timeout 3, threshold 3.
- **Shutdown:** `server.shutdown=graceful`, a `preStop` sleep of about 10 seconds, and a grace period of 45 seconds or more.

Liveness includes only `livenessState`. Neither group checks dependencies unless the service truly needs them.

### [deep] How do readiness probes relate to the load balancer's own health check? {#lb-q}

They are separate checks.

- Readiness controls the Kubernetes Service endpoints.
- A cloud load balancer (for example an ALB target group) has its own check and its own registration time.

So during a rollout, a pod can be Ready before the balancer sends traffic to it. It can also leave before the balancer has removed it.

The fix:

- Use a **readiness gate** from the load balancer controller.
- Use a `preStop` delay that covers the balancer's deregistration delay.
- Use the same path for both checks where you can.

### [coding] Write the probes for a Spring Boot service with a slow start and graceful shutdown. {#coding-probes}

```yaml
spec:
  terminationGracePeriodSeconds: 45
  containers:
    - name: payments
      image: registry.example/bank/payments:1.4
      ports: [{ containerPort: 8080 }]
      startupProbe:
        httpGet: { path: /actuator/health/liveness, port: 8080 }
        periodSeconds: 5
        failureThreshold: 30          # up to 150 s
      livenessProbe:
        httpGet: { path: /actuator/health/liveness, port: 8080 }
        periodSeconds: 10
        timeoutSeconds: 3
        failureThreshold: 3
      readinessProbe:
        httpGet: { path: /actuator/health/readiness, port: 8080 }
        periodSeconds: 5
        timeoutSeconds: 3
        failureThreshold: 3
      lifecycle:
        preStop:
          exec: { command: ["sleep", "10"] }
```

```yaml
management:
  endpoint:
    health:
      probes: { enabled: true }
      group:
        liveness:  { include: livenessState }
        readiness: { include: readinessState }
server:
  shutdown: graceful
spring:
  lifecycle:
    timeout-per-shutdown-phase: 25s
```

What to explain:

- The startup probe allows 150 seconds and holds the other two probes back.
- Liveness checks only the process state, and survives a 3 second pause.
- Readiness controls traffic, and turns to not ready during shutdown.
- The grace period covers the 10 second `preStop` plus the 25 second shutdown phase.
- The probe paths do not need authentication.

### [coding] A pod restarts every few minutes. Which commands do you run and what do you look for? {#coding-debug}

```text
kubectl get pod payments-7d9f8                              # RESTARTS count and STATUS
kubectl describe pod payments-7d9f8                         # Events, Last State, Exit Code, probe failures
kubectl logs payments-7d9f8 --previous                      # output of the container that died
kubectl get pod payments-7d9f8 -o jsonpath='{.status.containerStatuses[0].lastState}'
kubectl top pod payments-7d9f8                              # CPU throttling or memory near the limit
```

How to read the results:

- `Liveness probe failed` in the events means the probe killed it. Check its path, its timeout and the load.
- `Exit Code: 137` with `OOMKilled` means the memory limit was hit.
- Exit code 1, or a stack trace in `--previous`, means the application crashed.
- `Startup probe failed` means the startup budget is too small.
- A restart exactly at peak traffic points to probe timeouts under load.
