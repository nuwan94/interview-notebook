---
title: Kubernetes — pods, deployments, services, probes and scaling
nav: Kubernetes
slug: kubernetes
summary: The Kubernetes architecture and core objects (Pod, Deployment, Service, Ingress, ConfigMap, Secret), rolling updates, probes and graceful shutdown, resource requests and limits, autoscaling, RBAC and troubleshooting, for Spring Boot services, with animations and interview questions.
tags: [Kubernetes, Containers, DevOps]
order: 45
topic: Containers / Kubernetes
updated: 2026-11-30
subnav: true
---

After "what is a container?" ([Docker](lesson:docker)), the next question is "how do you run, scale and update fifty of them without downtime?". The answer is Kubernetes. For a Java or Spring Boot role, interviewers rarely expect you to run a cluster. They expect you to:

- explain the objects,
- write a Deployment,
- set probes and resources correctly,
- debug a `CrashLoopBackOff`.

The service side is in [Spring Boot](lesson:spring-boot), [observability](lesson:spring-observability) (probes and metrics) and [Spring Cloud](lesson:spring-cloud), which Kubernetes partly replaces. Play the five scenes: objects, rolling update, probes and shutdown, resources and scaling, and configuration.

```demo
name: kubernetes-walk
```

> **One sentence to remember:** *You describe the state you want in YAML, and Kubernetes keeps comparing it with reality and fixing the difference, so give every app probes, resource limits and a graceful shutdown.*

## Architecture {#architecture}

![Kubernetes cluster architecture](images/k8s-cluster-architecture.svg "A control plane (API server, scheduler, controller manager, etcd) manages worker nodes running kubelet and pods. | Kubernetes documentation, CC BY 4.0 | https://github.com/kubernetes/website")

![Components of a Kubernetes cluster](images/k8s-components.svg "The same components in detail, including the cloud controller manager and kube-proxy. | Kubernetes documentation, CC BY 4.0 | https://github.com/kubernetes/website")

| Component | Where it runs | What it does |
| --- | --- | --- |
| **API server** | Control plane. | It is the front door. Every `kubectl` call and every other component talks to it. |
| **etcd** | Control plane. | It is the key-value database of the cluster. It stores all desired and current state. |
| **scheduler** | Control plane. | It picks a node for each new pod, using requests, affinity and taints. |
| **controller manager** | Control plane. | It runs the controllers (Deployment, ReplicaSet, Node and others) that fix differences between desired and real state. |
| **kubelet** | Each node. | It starts and watches the containers of the pods on its node, and it runs the probes. |
| **kube-proxy** | Each node. | It sets up the network rules for Services. |
| **container runtime** | Each node. | It runs the containers, for example containerd or CRI-O. |

Everything works as a **reconciliation loop**. Look at the current state, compare it with the desired state, act to close the gap, and repeat.

## Core objects {#objects}

| Object | What it is |
| --- | --- |
| **Pod** | One or more containers that share a network (one IP) and volumes. It is the smallest unit you deploy, and it is disposable. |
| **ReplicaSet** | Keeps N identical pods running. |
| **Deployment** | Manages ReplicaSets to give rolling updates and rollbacks for stateless apps. |
| **StatefulSet** | Pods with stable names, stable storage and an ordered start. It is used for databases and Kafka. |
| **DaemonSet** | One pod on every node, for log shippers and agents. |
| **Job / CronJob** | A task that runs to the end, or on a schedule. |
| **Service** | A stable virtual IP and DNS name that load-balances to the matching pods that are ready. |
| **Ingress** | HTTP(S) routing and TLS from outside to Services. It needs an ingress controller. |
| **ConfigMap / Secret** | Settings and credentials that Kubernetes injects into pods. |
| **Namespace** | A logical part of a cluster, for teams, environments, quotas and RBAC. |
| **PersistentVolumeClaim** | A pod's request for storage. It is bound to a PersistentVolume that a StorageClass provides. |

**Labels** and **selectors** connect the objects. A Service selects the pods with `app: payments`. A Deployment manages the pods that match its selector.

Try it in the lab: [From a bare pod to a Deployment, Service and Ingress](lab:k8s-objects).

## A Spring Boot Deployment and Service {#yaml}

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: payments
  labels: { app: payments }
spec:
  replicas: 3
  selector:
    matchLabels: { app: payments }
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxSurge: 1, maxUnavailable: 0 }
  template:
    metadata:
      labels: { app: payments }
    spec:
      terminationGracePeriodSeconds: 40
      containers:
        - name: payments
          image: registry.example/bank/payments:1.4
          ports: [{ containerPort: 8080 }]
          envFrom:
            - configMapRef: { name: payments-config }
            - secretRef:    { name: payments-secret }
          resources:
            requests: { cpu: 500m, memory: 768Mi }
            limits:   { memory: 1Gi }
          startupProbe:
            httpGet: { path: /actuator/health/liveness, port: 8080 }
            failureThreshold: 30
            periodSeconds: 2
          livenessProbe:
            httpGet: { path: /actuator/health/liveness, port: 8080 }
            periodSeconds: 10
          readinessProbe:
            httpGet: { path: /actuator/health/readiness, port: 8080 }
            periodSeconds: 5
          lifecycle:
            preStop:
              exec: { command: ["sleep", "5"] }
---
apiVersion: v1
kind: Service
metadata:
  name: payments
spec:
  selector: { app: payments }
  ports: [{ port: 80, targetPort: 8080 }]
```

## Services and networking {#services}

![Ingress sending all traffic to one Service](images/k8s-ingress.svg "An Ingress routes external HTTP traffic to Services inside the cluster. | Kubernetes documentation, CC BY 4.0 | https://github.com/kubernetes/website")

| Service type | Reachable from | Use it for |
| --- | --- | --- |
| `ClusterIP` (default) | Inside the cluster. | Calls between services. |
| `NodePort` | `<node-ip>:<30000-32767>` | Simple exposure and demos. |
| `LoadBalancer` | An external cloud load balancer. | Exposing one service to the internet. |
| headless (`clusterIP: None`) | DNS returns the pod IPs. | StatefulSets and client-side discovery. |
| `ExternalName` | A DNS alias to a host outside the cluster. | Pointing at an external system. |

Every Service gets a DNS name. It is `payments` inside its namespace, `payments.bank` from another namespace, and `payments.bank.svc.cluster.local` in full. This replaces much of what a Eureka-style registry did ([Spring Cloud](lesson:spring-cloud)).

An **Ingress** routes outside HTTP(S) traffic by host and path, ends TLS and talks to Services. A **NetworkPolicy** limits which pods may talk to which. By default, all pods may talk to all pods.

## Configuration and secrets {#config}

Keep one image for every environment and inject the configuration. Use a **ConfigMap** for ordinary settings and a **Secret** for credentials. Give them to the pod as environment variables (`envFrom`) or as mounted files. Spring Boot maps `SPRING_DATASOURCE_URL` to `spring.datasource.url`.

A Secret is only **base64-encoded**. It is not encrypted. So:

- restrict it with RBAC,
- turn on etcd encryption at rest,
- prefer an external manager such as Vault, a cloud KMS or External Secrets.

Environment variables are fixed when the container starts. So after you change a ConfigMap, run `kubectl rollout restart`. Mounted files update in place.

Try it in the lab: [Configuration and secrets outside the image](lab:k8s-config-secrets).

## Probes and graceful shutdown {#probes}

| Probe | The question | What happens on failure |
| --- | --- | --- |
| **startup** | Has the app finished starting? | The other probes wait. If it never succeeds, Kubernetes kills the container. |
| **liveness** | Is the process stuck for good? | Kubernetes **restarts** the container. |
| **readiness** | Can it handle requests now? | Kubernetes **removes the pod from the Service**. It does not restart it. |

In Spring Boot, `management.endpoint.health.probes.enabled=true` exposes `/actuator/health/liveness` and `/readiness`. Keep **liveness free of outside dependencies**, so a database outage does not restart every pod. Put the dependencies in **readiness**. A slow JVM start needs a **startup probe**. Without it, liveness kills the pod again and again.

Shutdown goes like this. Kubernetes removes the pod from the endpoints and sends `SIGTERM`. If the app still runs after `terminationGracePeriodSeconds` (30 by default), Kubernetes sends `SIGKILL`. So:

- use `server.shutdown=graceful`,
- keep `spring.lifecycle.timeout-per-shutdown-phase` below the grace period,
- add a short `preStop` sleep, so load balancers stop sending new requests first.

Try it in the lab: [Probes: restart, remove from traffic, or wait](lab:k8s-probes). The [probes and pod lifecycle lesson](lesson:kubernetes-probes) goes through every setting, rollouts, tuning and failure modes in detail.

## Resources and scaling {#resources}

- **Requests** are what the scheduler reserves. **Limits** are the ceiling. A container above its **CPU** limit is **throttled**. A container above its **memory** limit is **OOMKilled** (exit 137).
- The QoS classes are **Guaranteed** (requests equal limits), **Burstable**, and **BestEffort** (no requests or limits). BestEffort pods are evicted first when the node is short of resources.
- A common JVM setup is a memory request equal to the memory limit, `-XX:MaxRAMPercentage=75`, a CPU request, and often no CPU limit, to avoid throttling.
- The **HPA** (Horizontal Pod Autoscaler) changes the number of replicas by CPU, memory or custom metrics. The **VPA** adjusts the requests. The **cluster autoscaler** adds nodes when pods cannot be scheduled.
- A **PodDisruptionBudget** keeps a minimum number of pods available during node drains and upgrades. Run several replicas and spread them over nodes and zones, with anti-affinity or topology spread constraints.

Try it in the lab: [Requests, limits, autoscaling and disruption budgets](lab:k8s-resources).

## Rolling updates and releases {#rollouts}

A Deployment update creates a new ReplicaSet and moves the pods over a few at a time.

- `maxSurge` is how many extra pods may exist.
- `maxUnavailable` is how many pods may be missing.
- With `maxUnavailable: 0`, capacity never drops, as long as the readiness probes are right.

You manage a rollout with `kubectl rollout status`, `kubectl rollout undo deployment/payments` and `kubectl rollout history`.

There are two other release styles. **Blue-green** runs two full environments and switches the Service selector or the ingress. **Canary** sends a small share of traffic to the new version, using ingress weights or a service mesh.

Database changes must work with both versions, so old and new pods can run together ([Saga](lesson:saga), and expand-and-contract migrations).

Try it in the lab: [A rolling update from 1.4 to 1.5 with no downtime](lab:k8s-rolling-update).

## Storage {#storage}

Pods are ephemeral. To keep data, use a **PersistentVolumeClaim**, which is a request for storage. A **PersistentVolume**, which is the disk, answers it. A **StorageClass** usually creates the disk on demand. Stateful systems use a **StatefulSet** with `volumeClaimTemplates`. For production databases, most banks prefer a managed service or an operator over a hand-written StatefulSet.

## Security {#security}

- **RBAC.** Roles and ClusterRoles grant verbs on resources. RoleBindings attach them to users, groups and **ServiceAccounts**. Give each workload its own ServiceAccount with the least privilege it needs.
- **Pod `securityContext`.** Use `runAsNonRoot`, `readOnlyRootFilesystem`, dropped capabilities and no privilege escalation. Pod Security Standards enforce this for each namespace.
- **Network and supply chain.** Use **NetworkPolicy** for traffic between pods. Use TLS or mutual TLS (with a service mesh) between services. Scan images, sign them, and keep secrets out of Git.

## Troubleshooting {#troubleshooting}

| Status | What it means | First checks |
| --- | --- | --- |
| `Pending` | The pod is not scheduled. | `kubectl describe pod` events: not enough CPU or memory, an unbound PVC, taints, a node selector. |
| `ImagePullBackOff` / `ErrImagePull` | The image cannot be pulled. | A wrong tag or name, or missing registry credentials (`imagePullSecrets`). |
| `CrashLoopBackOff` | The container keeps crashing and restarting. | `kubectl logs <pod> --previous`, the exit code, the config, a failing liveness probe. |
| `OOMKilled` (exit 137) | The container went over its memory limit. | Raise the limit, fix the heap settings or fix a leak. |
| `Running` but not `Ready` | The readiness probe is failing. | The probe path and port, the dependencies, the start time. |
| `Terminating` for a long time | The app does not exit on `SIGTERM`. | The shutdown handling, and finalizers. |

```bash
kubectl get pods -n bank -o wide
kubectl describe pod payments-7d9f-abcde -n bank      # events at the bottom
kubectl logs payments-7d9f-abcde -n bank --previous   # logs of the crashed container
kubectl exec -it payments-7d9f-abcde -n bank -- sh
kubectl rollout restart deployment/payments -n bank
kubectl top pods -n bank
kubectl port-forward svc/payments 8080:80 -n bank
```

## Cheat sheet {#cheatsheet}

| Need | Object or setting |
| --- | --- |
| run N copies, update without downtime | Deployment |
| stable name and disk per replica | StatefulSet |
| stable address for pods | Service (ClusterIP) |
| HTTP routing and TLS | Ingress |
| settings / credentials | ConfigMap / Secret |
| restart a stuck container | liveness probe |
| keep a pod out of traffic | readiness probe |
| slow start | startup probe |
| capacity and ceiling | requests and limits |
| scale on load | HPA |
| keep availability during drains | PodDisruptionBudget |

## Interview questions {#questions}

### [basic] What is Kubernetes and why use it? {#what-is-k8s}

Kubernetes is an open-source container orchestrator. It puts containers on a cluster of machines and keeps the state you asked for.

- It keeps the number of replicas running.
- It restarts what fails.
- It does rolling updates and rollbacks.
- It gives service discovery and load balancing.
- It scales and manages configuration and secrets.

So you run many services reliably without looking after single servers.

### [basic] What is a Pod? {#pod}

A Pod is the smallest unit you deploy. It is one or more tightly linked containers that run together on one node.

- The containers share a network: one IP, and `localhost` between them.
- They share volumes.
- Pods are ephemeral. When one dies, a new pod with a new IP replaces it.

### [basic] What is the difference between a Pod, a ReplicaSet and a Deployment? {#pod-rs-deployment}

Each one builds on the one before.

- A Pod runs containers.
- A ReplicaSet keeps a set number of identical pods alive.
- A Deployment manages ReplicaSets and adds rolling updates, rollbacks and history.

You normally create Deployments, not ReplicaSets or bare Pods.

### [basic] What is a Service and which types are there? {#service-types}

A Service is a stable virtual IP and DNS name in front of a changing set of pods. Labels select the pods, and the Service load-balances across those that are ready.

The types are:

- `ClusterIP`, for inside the cluster.
- `NodePort`.
- `LoadBalancer`, an external cloud load balancer.
- Headless, which has no virtual IP, and DNS returns the pod IPs.
- `ExternalName`.

### [basic] What is an Ingress? {#ingress-q}

An Ingress is an API object, plus a controller such as NGINX, Traefik or a cloud load balancer. It routes outside HTTP and HTTPS traffic to Services by host and path rules, and it ends TLS. So you do not need one load balancer for each service.

### [basic] What is the difference between a ConfigMap and a Secret? {#configmap-vs-secret}

Both inject configuration. The difference is what they hold.

- A ConfigMap holds settings that are not sensitive.
- A Secret holds sensitive data, and gets special handling: it is not shown in logs, it can be encrypted at rest, and it has tighter RBAC.
- A Secret is base64-encoded, but **not encrypted by default**. Protect it with RBAC and encryption at rest, or use an external secret manager.

### [basic] What are namespaces for? {#namespaces}

A namespace is a logical part of a cluster. It separates teams, environments or applications, each with its own resource quotas, RBAC rules and network policies.

- A name must be unique inside a namespace, not across the whole cluster.
- A namespace alone is not a strong security boundary.

### [basic] What are liveness, readiness and startup probes? {#probes-q}

They are health checks that the kubelet runs.

- A failed liveness probe restarts the container.
- A failed readiness probe removes the pod from the Service endpoints. It does not restart it.
- A startup probe protects a slow app. The other probes wait until it succeeds.

In Spring Boot they map to `/actuator/health/liveness` and `/readiness`.

### [basic] What are resource requests and limits? {#requests-limits}

A request is what the scheduler reserves when it picks a node. A limit is the most the container may use.

- Going over the CPU limit throttles the container.
- Going over the memory limit gets it OOMKilled.
- A pod with no requests is placed blindly, and it is the first to be evicted.

### [basic] How do you scale an application on Kubernetes? {#scaling}

There are three ways:

1. By hand: `kubectl scale deployment payments --replicas=5`.
2. Automatically with a Horizontal Pod Autoscaler on CPU, memory or custom metrics. It needs resource requests and the metrics server.
3. By adding nodes with the cluster autoscaler.

The app must be stateless, or keep its state outside.

### [intermediate] Explain how a rolling update works and how to avoid downtime. {#rolling-q}

The Deployment creates a new ReplicaSet and slowly scales it up, while it scales the old one down. `maxSurge` and `maxUnavailable` control the pace. New pods get traffic only after their readiness probe passes. Old pods get `SIGTERM` and a grace period.

To avoid downtime:

- Write correct readiness probes.
- Set `maxUnavailable: 0`.
- Shut down gracefully.
- Run several replicas.
- Add a PodDisruptionBudget.
- Make database changes work with both versions.

### [intermediate] What is the difference between liveness and readiness, and what goes wrong if you mix them up? {#liveness-vs-readiness}

Liveness asks "should this container be restarted?". Readiness asks "should it get traffic?".

- If liveness checks a database or another service, an outage restarts every pod at once and makes things worse.
- If readiness is missing, pods get traffic before they are ready. That causes errors at start-up and during deploys.

Put the dependency checks in readiness, and keep liveness simple.

### [intermediate] A pod is in CrashLoopBackOff. How do you debug it? {#crashloop}

Start with two commands:

1. `kubectl describe pod` shows the events, the last state and the exit code.
2. `kubectl logs <pod> --previous` shows the output of the crashed instance.

Then check the usual causes:

- An error in the app.
- Missing or wrong config and secrets.
- A failing liveness probe, or a start-up time that is too short.
- OOMKilled (exit 137).
- A wrong command or image.

Try to reproduce it locally with the same image and environment. The back-off delay between restarts grows up to five minutes.

### [intermediate] What is the difference between CPU and memory limits when exceeded? {#cpu-vs-memory-limit}

CPU can be squeezed, and memory cannot.

- A container above its CPU limit is **throttled**. It runs slower and latency spikes, but it keeps running.
- A container above its memory limit is **OOMKilled** and restarted.
- Many teams set the memory limit equal to the request and set no CPU limit, to avoid throttling. They still set a CPU request.

### [intermediate] How do you configure a Spring Boot app on Kubernetes? {#spring-config}

Build one image and inject the settings.

- Use ConfigMaps and Secrets as environment variables. Relaxed binding maps `SPRING_DATASOURCE_URL` to `spring.datasource.url`. Or mount an `application.yaml`.
- Use profiles for the environments.
- Optionally use Spring Cloud Kubernetes to reload the config.
- Credentials come from Secrets or an external vault, never from the image.

### [intermediate] What is the difference between a Deployment and a StatefulSet? {#deployment-vs-statefulset}

Deployment pods are interchangeable. StatefulSet pods each have an identity.

- Deployment pods have random names, so they suit stateless services.
- StatefulSet pods have stable, ordered names (`db-0`, `db-1`), stable DNS names and their own persistent volume. They start and stop in order. That suits databases and brokers.
- StatefulSets are harder to run, so use managed services or operators where you can.

### [intermediate] How does service discovery work in Kubernetes? {#discovery}

Each Service gets a cluster DNS name, which CoreDNS resolves, such as `payments.bank.svc.cluster.local`.

- The endpoints of the Service are the ready pods that match its selector. The control plane keeps them current.
- kube-proxy routes the traffic to them.
- Clients just call the DNS name, so an outside registry such as Eureka is usually not needed.

### [intermediate] What is a PodDisruptionBudget? {#pdb}

A PodDisruptionBudget is a rule that limits how many pods of an app may be taken down on purpose at the same time, for example during a node drain or a cluster upgrade. An example is `minAvailable: 2`. It does not protect against failures you did not plan, such as a node crash.

### [intermediate] How do you handle graceful shutdown of a Spring Boot pod? {#graceful-shutdown}

Kubernetes removes the pod from the endpoints and sends `SIGTERM` at the same time. So you need three settings:

1. `server.shutdown=graceful`, so Spring stops taking new requests and finishes the running ones within `spring.lifecycle.timeout-per-shutdown-phase`.
2. A `preStop` sleep of a few seconds, so traffic stops arriving first.
3. A `terminationGracePeriodSeconds` larger than both.

Also make sure the JVM is PID 1, which means an exec-form entrypoint.

### [deep] Describe what happens when you run kubectl apply -f deployment.yaml. {#apply-flow}

Many components work in turn:

1. `kubectl` sends the manifest to the API server. The server authenticates it, authorises it (RBAC), validates it and stores it in etcd.
2. The Deployment controller sees the new object and creates a ReplicaSet.
3. The ReplicaSet controller creates the Pod objects.
4. The scheduler assigns each Pod to a node.
5. The kubelet on that node tells the container runtime to pull the image and start the containers. It also runs the probes.
6. The endpoints are updated once the pods are Ready.

All components watch the API server and reconcile.

### [deep] What is a controller and the reconciliation loop? {#reconciliation}

A controller watches objects through the API server. It compares the desired state in `spec` with the observed state in `status`, and acts to make them match, again and again.

- This is how self-healing works. The ReplicaSet controller notices a deleted pod and creates it again.
- Operators extend the idea with custom resources for specific software.

### [deep] How does the scheduler decide where a pod runs? {#scheduler}

It works in two steps, and then it binds the pod to the best node.

1. It filters out the nodes that cannot host the pod: not enough requested resources, node selectors and affinity, taints without tolerations, and volume zone limits.
2. It scores the rest: spreading, balance of resources and affinity preferences.

Taints and tolerations repel pods from nodes. Affinity attracts them. Topology spread constraints spread them across zones.

### [deep] How do you secure a Kubernetes cluster and workloads? {#k8s-security}

Combine several controls:

- Least-privilege RBAC, and a ServiceAccount for each workload.
- No `cluster-admin` for apps.
- Pod Security Standards: non-root, a read-only file system and dropped capabilities.
- NetworkPolicies.
- Secrets in an external manager, with etcd encryption.
- Image scanning and signing, with images from trusted registries.
- A private API endpoint.
- Audit logging.
- Regular patching.

### [deep] What are the trade-offs of Kubernetes versus simpler options? {#k8s-tradeoffs}

Kubernetes gives you self-healing, scaling, a standard way to deploy and a huge ecosystem. The cost is high effort to run and learn it, many moving parts and a lot of YAML.

- For a few services, a managed container platform, ECS or a PaaS may be simpler.
- In a bank, a platform team usually runs the cluster, and application teams own the manifests and Helm charts.

### [coding] Write the probes and resources for a Spring Boot Deployment. {#coding-probes}

```yaml
resources:
  requests: { cpu: 500m, memory: 768Mi }
  limits:   { memory: 768Mi }
startupProbe:
  httpGet: { path: /actuator/health/liveness, port: 8080 }
  periodSeconds: 2
  failureThreshold: 30            # up to 60 s to start
livenessProbe:
  httpGet: { path: /actuator/health/liveness, port: 8080 }
  periodSeconds: 10
  failureThreshold: 3
readinessProbe:
  httpGet: { path: /actuator/health/readiness, port: 8080 }
  periodSeconds: 5
```

Explain these points:

- It uses `management.endpoint.health.probes.enabled=true`, `server.shutdown=graceful` and `-XX:MaxRAMPercentage=75`.
- The memory request equals the limit, so the pod is Guaranteed for memory.
- Liveness has no dependency checks.

### [coding] Write an HPA that scales payments between 3 and 10 replicas at 70% CPU. {#coding-hpa}

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: payments
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: payments
  minReplicas: 3
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: { type: Utilization, averageUtilization: 70 }
```

Explain this point: utilisation is measured against the CPU **request**, so the Deployment must set one.

### [coding] Expose the payments service outside the cluster over HTTPS. {#coding-ingress}

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: payments
spec:
  tls:
    - hosts: [api.bank.example]
      secretName: api-tls
  rules:
    - host: api.bank.example
      http:
        paths:
          - path: /payments
            pathType: Prefix
            backend:
              service: { name: payments, port: { number: 80 } }
```

Explain these points:

- An ingress controller must be installed.
- The TLS certificate comes from the `api-tls` Secret, which is often managed by cert-manager.
