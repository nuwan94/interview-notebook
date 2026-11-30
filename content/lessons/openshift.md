---
title: OpenShift — Kubernetes for the enterprise: routes, builds, security constraints and operators
nav: OpenShift
slug: openshift
summary: What OpenShift adds to Kubernetes (projects, routes, Source-to-Image builds, ImageStreams, Security Context Constraints, Operators, pipelines and GitOps), how it differs from plain Kubernetes, and how to run a Spring Boot service on it, with diagrams, YAML examples and interview questions.
tags: [OpenShift, Kubernetes, Containers, Routes, SCC, Operators, S2I, GitOps]
order: 48
topic: Containers / Kubernetes
updated: 2026-11-24
subnav: true
---

Banks and other regulated companies often run **Red Hat OpenShift** instead of plain Kubernetes. So interviews ask questions like these:

- What is OpenShift, and how is it different from Kubernetes?
- What is a Route?
- Why does my image fail with a permission error?
- What is an Operator?

This lesson assumes you know the basics from [Docker](lesson:docker) and [Kubernetes](lesson:kubernetes). Everything you learned there still applies. The animation has five scenes: the platform layers, a build and deploy, routes and the router, security constraints, and operators with delivery.

```demo
name: openshift-walk
```

> **One sentence to remember:** *OpenShift is Kubernetes with security on by default and the extra parts a company needs already built in.*

## From servers to containers to a platform {#why}

![Traditional, virtualised and container deployment compared](images/deployment-evolution.png "Applications moved from bare servers to virtual machines to containers sharing one operating system. | Red Hat, OpenShift documentation (Apache-2.0) | https://github.com/openshift/openshift-docs")

Containers made applications portable. Kubernetes made it possible to run many of them.

But plain Kubernetes is a toolbox. You still have to choose and connect many parts yourself: networking, ingress, an image registry, logging, monitoring, security rules, CI/CD and upgrades.

A **platform** such as OpenShift makes those choices for you. It tests the parts together, supports them and upgrades them as one product.

## Kubernetes vs OpenShift {#vs-kubernetes}

| Topic | Kubernetes | OpenShift |
| --- | --- | --- |
| What it is | The open source engine that runs containers. | A product built on Kubernetes by Red Hat. Its open source version is called **OKD**. |
| Installation | You put the parts together, or use a managed service. | An installer and Operators manage the cluster and its upgrades. |
| Nodes | Any Linux. | Red Hat CoreOS, an operating system that the cluster manages and that cannot be changed by hand. |
| Security defaults | Loose. Containers can often run as root. | Strict. **Security Context Constraints**, a random user ID and no privileged containers. |
| Namespace | `Namespace`. | **Project**, a namespace with extra settings and a request process. |
| External access | `Ingress`, which needs a controller you install. | A **Route**, served by the built-in router. Ingress objects also work. |
| Image building | Outside the cluster, in CI. | Built in: **BuildConfig**, **Source-to-Image**, **ImageStream** and an integrated registry. |
| Authentication | You connect an identity provider yourself. | A built-in **OAuth server** connects to LDAP, OIDC and others. |
| CLI | `kubectl`. | `oc`. It does everything `kubectl` does, plus `oc login`, `oc new-app` and `oc new-project`. |
| Web UI | An optional dashboard. | A full console with an Administrator view and a Developer view. |
| Add-on software | Helm charts and manifests. | **Operators** from OperatorHub, managed by the Operator Lifecycle Manager. |

OpenShift is Kubernetes, so a standard `Deployment` runs unchanged. When something breaks, the cause is usually one of two things:

- The image assumes something about security, such as running as root.
- A platform feature is missing, such as an Ingress class.

The product comes in several forms:

- **OpenShift Container Platform** is self-managed, on your own servers or in the cloud.
- Managed services: **ROSA** on AWS, **ARO** on Azure, and OpenShift Dedicated.
- **OpenShift Local** and the free **Developer Sandbox** are for learning.

## Architecture {#architecture}

![Red Hat OpenShift architecture: control plane nodes and compute nodes](images/openshift-architecture.png "Control plane nodes run the API server, scheduler, controller manager and etcd; compute nodes run workloads, monitoring, networking and the registry. | Red Hat, OpenShift documentation (Apache-2.0) | https://github.com/openshift/openshift-docs")

- **Control plane nodes** run the Kubernetes API server, scheduler, controller manager and **etcd**. Older documents call them "master" nodes. They also run OpenShift's own services and the **Cluster Version Operator**, which updates the platform.
- **Compute (worker) nodes** run your pods. Each one has a **kubelet** and a container runtime (CRI-O).
- **Infrastructure services** run as pods, often on separate infra nodes. They include the router, the integrated registry, monitoring with Prometheus, and logging.
- **Everything is an Operator.** Networking, DNS, ingress, authentication, storage and the console are each managed by a cluster Operator. You can list them with `oc get clusteroperators`.

## Projects, access and the `oc` tool {#projects}

A **project** is a Kubernetes namespace with extra defaults:

- a range of user IDs for its pods,
- default quotas and limits,
- a default network policy, if one is configured,
- and role bindings.

Users do not see other teams' projects unless someone gives them access with **RBAC** (role-based access control).

```bash
oc login https://api.cluster.example:6443 --token=...     # or a username and password
oc new-project payments --display-name="Payments"
oc new-app registry.example.com/bank/payments-service:1.4 # Deployment + Service from an image
oc expose service/payments-service                        # create a Route
oc get pods,svc,route
oc logs -f deploy/payments-service
oc rollout status deploy/payments-service
oc adm policy add-role-to-user edit alice -n payments     # RBAC: alice may edit this project
```

## Building and deploying: Source-to-Image {#builds}

![The OpenShift build process from Git to a running pod](images/openshift-s2i-build.png "Development, build and deployment: a Git change triggers a build that combines a builder image with code, then deploys the result to pods. | Red Hat, OpenShift documentation (Apache-2.0) | https://github.com/openshift/openshift-docs")

OpenShift can build images itself. A **BuildConfig** says where the source is and which strategy to use:

| Strategy | What it does | When to use |
| --- | --- | --- |
| **Source-to-Image (S2I)** | It puts your source into a *builder image* (Java, Node, Python) and produces an application image. You need no Dockerfile. | For a quick start with a standard stack. |
| **Docker** | It runs your `Dockerfile`. | For custom images. |
| **Pipeline (Tekton)** | A pipeline builds, tests, scans and pushes the image. | For production delivery. |
| **Custom** | It uses your own builder image. | For special cases. |

An **ImageStream** is a pointer to images and their tags, stored as a Kubernetes-style object. Each tag points to an exact image digest. It gives you two things:

- The cluster can react when an image changes. An **image trigger** can start a new rollout.
- A deployment does not need to know the registry URL.

The **integrated registry** stores the images you build. Pods inside the cluster can reach it.

In a regulated company, the usual flow is not S2I from a laptop. Instead:

1. A **pipeline** builds the image from a hardened base image.
2. It runs the tests and scans the image for vulnerabilities.
3. It signs the image and pushes it to a company registry such as Quay or Artifactory.
4. **GitOps** deploys it.

See [Docker](lesson:docker) for how to build small images that do not run as root.

`DeploymentConfig` is the older deployment object that only OpenShift has. It is **deprecated**. Use the standard Kubernetes `Deployment`, with an image trigger annotation if you need one.

## Routes and the router {#routes}

![Ingress controllers with route selectors dividing routes between them](images/openshift-route-sharding.png "Route sharding: several Ingress Controllers each serve only routes whose labels match their selector, for example one for internal and one for public applications. | Red Hat, OpenShift documentation (Apache-2.0) | https://github.com/openshift/openshift-docs")

A **Route** makes a Service reachable on a host name. The **router** is the default Ingress Controller, based on HAProxy. It listens on ports 80 and 443 of the infrastructure nodes. It reads the `Host` header of each request and forwards the request to the Service's pods.

```yaml
apiVersion: route.openshift.io/v1
kind: Route
metadata:
  name: payments
  namespace: payments
spec:
  host: payments.apps.bank.example
  to:
    kind: Service
    name: payments-service
    weight: 100
  port:
    targetPort: http
  tls:
    termination: reencrypt          # TLS to the router and again to the pod
    insecureEdgeTerminationPolicy: Redirect
```

The Route also decides where TLS (the encryption of HTTPS) ends. This is called **termination**:

| Termination | TLS ends at | Notes |
| --- | --- | --- |
| **edge** | The router. The pod gets plain HTTP. | It is the simplest, but traffic inside the cluster is not encrypted. |
| **passthrough** | The pod. | The router cannot read the request, so it cannot route by path. Use it for end-to-end TLS. |
| **re-encrypt** | The router, which then opens new TLS to the pod. | It is common where the rules require encryption on every hop. |

Routes can do more:

- **Weighted backends** send traffic to two Services, for example 90% and 10%, for a canary release.
- Routing by path, and rate limits through annotations.
- Several Ingress Controllers can split the routes between them with **route selectors**, for example one for internal and one for public apps.

Plain Kubernetes `Ingress` objects are accepted and turned into Routes. The cluster has a wildcard DNS name (`*.apps.<cluster-domain>`), so every route gets a name automatically.

## Security Context Constraints {#scc}

A **Security Context Constraint (SCC)** decides what a pod is allowed to do. It covers which user the pod runs as, which volumes it may use, which Linux capabilities it may add, and whether it may run privileged or use the host network.

When a pod is created, the admission controller picks the strictest SCC that the pod's service account is allowed to use. For ordinary workloads that is **`restricted-v2`**. It has these rules:

- The pod must run as **non-root**, with a **random user ID (UID)** from the project's range, for example `1000650000-1000659999`. Its group is always **GID 0 (the root group)**.
- All Linux capabilities are dropped, privilege escalation is not allowed, and a `seccomp` profile is applied.
- Host paths, the host network and privileged mode are not allowed.

That is why "it works on Docker Desktop but fails on OpenShift" is so common. The image assumes it is root, or it writes to `/app`, or it listens on port 80.

**Making an image work on OpenShift:**

```dockerfile
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY target/app.jar app.jar
# files must be readable and writable by GID 0 because the UID is random
RUN chgrp -R 0 /app && chmod -R g=u /app
USER 1001
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
```

The rules:

- Do not fix a UID in the pod spec.
- Do not expect to write anywhere except `/tmp` and mounted volumes.
- Listen on a port above 1024, such as 8080.
- Do not use a `HOME` folder that the app cannot write to.

A cluster administrator can give a wider SCC (`anyuid`, `privileged`) to a service account, with `oc adm policy add-scc-to-user anyuid -z payments-sa`. In a bank that needs a security review. Fix the image instead.

OpenShift has other security features too:

- the built-in **OAuth server** and identity providers,
- **RBAC**, with projects as the boundary,
- **NetworkPolicy**, plus isolation between tenants with the OVN-Kubernetes network,
- a policy for image signatures,
- the **Compliance Operator**, which checks CIS and PCI-DSS profiles,
- **Advanced Cluster Security (StackRox)** for image scanning and runtime rules,
- and encrypted etcd.

## Operators {#operators}

An **Operator** is a controller that knows how to run one application. It knows how to install, scale, back up, upgrade and recover it. You talk to it through a **custom resource**.

You write down the state you want. The Operator then changes the real state until it matches. This is the same control loop that Kubernetes uses for Deployments.

- The **Operator Lifecycle Manager (OLM)** installs Operators from **OperatorHub** catalogues (Red Hat, certified partners, the community) and updates them.
- OpenShift itself is made of **cluster Operators**. The **Cluster Version Operator** upgrades the cluster over the network.
- Examples: Red Hat OpenShift Pipelines, GitOps, Service Mesh, Serverless, AMQ Streams (Kafka, based on Strimzi), a PostgreSQL operator, and the Elasticsearch and logging operators.

```yaml
apiVersion: kafka.strimzi.io/v1beta2
kind: Kafka
metadata:
  name: payments-events
spec:
  kafka:
    replicas: 3
    listeners:
      - name: tls
        port: 9093
        type: internal
        tls: true
    storage:
      type: persistent-claim
      size: 100Gi
  zookeeper:
    replicas: 3
    storage:
      type: persistent-claim
      size: 10Gi
```

You write that one resource. The Operator creates the brokers, volumes and certificates, and it runs the rolling upgrades. See [messaging](lesson:messaging) for what Kafka is used for.

## CI/CD and GitOps on OpenShift {#cicd}

- **OpenShift Pipelines** is Tekton. Pipelines are Kubernetes resources (`Task`, `Pipeline`, `PipelineRun`), and each step runs in a pod. Many teams use it instead of a separate Jenkins server. Jenkins is still supported.
- **OpenShift GitOps** is Argo CD. A Git repository of manifests (or Helm or Kustomize files) holds the state you want. Argo CD keeps the cluster in sync with it and shows any drift. Git then holds the history of every change, and rolling back is easy.
- A common bank flow:
  1. A developer commits code.
  2. The pipeline builds and tests it, then scans, signs and pushes the image.
  3. The pipeline opens a pull request that changes the image tag in the manifest repository.
  4. Someone approves it.
  5. Argo CD applies it to staging, and then to production.
- **Helm** charts and **Kustomize** overlays handle the differences between environments. **Secrets** should come from a vault (HashiCorp Vault, External Secrets Operator), not from Git.

## Running a Spring Boot service on OpenShift {#spring}

Most of what you learned about [Kubernetes](lesson:kubernetes) and [Spring Boot](lesson:spring-boot) still applies:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: payments-service
spec:
  replicas: 3
  selector:
    matchLabels: { app: payments-service }
  template:
    metadata:
      labels: { app: payments-service }
    spec:
      containers:
        - name: app
          image: image-registry.openshift-image-registry.svc:5000/payments/payments-service:1.4
          ports:
            - name: http
              containerPort: 8080
          envFrom:
            - configMapRef: { name: payments-config }
            - secretRef: { name: payments-secret }
          readinessProbe:
            httpGet: { path: /actuator/health/readiness, port: http }
          livenessProbe:
            httpGet: { path: /actuator/health/liveness, port: http }
          resources:
            requests: { cpu: 250m, memory: 512Mi }
            limits: { memory: 512Mi }
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities: { drop: [ALL] }
          volumeMounts:
            - { name: tmp, mountPath: /tmp }
      volumes:
        - { name: tmp, emptyDir: {} }
```

- **Port 8080 and no fixed user.** Spring Boot's default port and the SCC agree.
- **Probes** use the Actuator health groups (see [observability](lesson:spring-observability)).
- **The memory limit equals the request.** Use JVM flags that follow the container size (`-XX:MaxRAMPercentage=75`). If the limit is smaller than the heap, the pod is `OOMKilled`. See the [memory model](lesson:java-memory-model).
- **Configuration** comes from ConfigMaps and Secrets, or from Spring Cloud Kubernetes. It is not built into the image. See [Spring Cloud](lesson:spring-cloud).
- **Writable paths.** With `readOnlyRootFilesystem`, you need an `emptyDir` for `/tmp`, because Tomcat writes temporary files there.
- **Graceful shutdown.** Set `server.shutdown=graceful`, and make `terminationGracePeriodSeconds` longer than the longest request.
- **Metrics.** Use Micrometer with a Prometheus endpoint. The platform's monitoring collects them through a `ServiceMonitor`.

Try it in the lab: [OpenShift: from source to a running route](lab:openshift-s2i-route).

## Cheat sheet {#cheatsheet}

| Need | Command or object |
| --- | --- |
| Log in, switch project | `oc login`, `oc project payments` |
| Create a project | `oc new-project` |
| Deploy an image | `oc new-app <image>`, or a `Deployment` |
| Build from Git | `oc new-app <builder>~<git-url>` (S2I) |
| Expose a Service | `oc expose svc/<name>` creates a Route. |
| See why a pod did not start | `oc describe pod`, `oc get events`. Look for SCC errors. |
| See which SCC a pod got | The annotation `openshift.io/scc` on the pod. |
| Debug a failing container | `oc debug deploy/<name>` |
| See who can do what | `oc adm policy who-can`, `oc auth can-i` |
| Install an Operator | OperatorHub in the console, or a `Subscription` |
| Check the platform | `oc get clusteroperators`, `oc get clusterversion` |
| Port-forward | `oc port-forward pod/<name> 8080` |

## Interview questions {#questions}

### [basic] What is OpenShift and how does it differ from Kubernetes? {#what-is-openshift}

OpenShift is Red Hat's enterprise version of Kubernetes. It contains standard Kubernetes and adds a supported platform around it:

- secure defaults (Security Context Constraints),
- an integrated image registry,
- build tools (Source-to-Image, ImageStreams),
- Routes and the router,
- a web console and a built-in OAuth server,
- Operators and the Operator Lifecycle Manager,
- and managed upgrades.

Kubernetes is the engine. OpenShift is the engine plus the parts a company would otherwise put together itself.

### [basic] What is a Project in OpenShift? {#project-q}

A Kubernetes namespace with extra OpenShift features.

It is the unit of access control and isolation. It carries default quotas and limits, a range of user IDs for its pods, and role bindings. Users see only the projects they have access to. In practice you can treat it as a namespace.

### [basic] What is the difference between a Route and an Ingress? {#route-vs-ingress}

Both make a Service reachable from outside the cluster.

- **`Ingress`** is the Kubernetes standard. It needs an Ingress controller.
- **`Route`** is OpenShift's own, older object, served by the built-in router. It has extra features: weighted backends, passthrough and re-encrypt TLS, and route selectors.

OpenShift accepts Ingress objects and creates Routes from them, so either one works. Routes give you more features.

### [basic] What is `oc` and how does it relate to `kubectl`? {#oc-q}

`oc` is OpenShift's command-line tool. It supports every `kubectl` command.

It adds OpenShift commands such as `oc login`, `oc new-project`, `oc new-app`, `oc start-build`, `oc adm policy` and `oc debug`. Everything you know from `kubectl` works the same way.

### [basic] What is Source-to-Image (S2I)? {#s2i-q}

A build strategy that turns your source code into a runnable image without a Dockerfile.

It combines your code with a **builder image**. The builder image knows how to build the app (for example, by running Maven) and how to start it.

S2I makes builds uniform and keeps the base image under control. Production pipelines often prefer clear Dockerfiles or Buildpacks, with scanning and signing.

### [basic] What is an ImageStream? {#imagestream-q}

An OpenShift resource that tracks a set of image tags and their digests. It is like a pointer to images, which can live in the integrated registry or in an outside one.

It lets the platform notice when an image changes and then start a build or a rollout. It also means deployments do not need to know where the registry is.

### [basic] What is an Operator? {#operator-q}

A Kubernetes controller that manages one specific application through a custom resource.

It turns operational tasks (install, configure, back up, scale, upgrade) into code. So when you declare a `PostgresCluster` or `Kafka` resource, the Operator turns it into running software and keeps it healthy.

On OpenShift, the Operator Lifecycle Manager installs and updates Operators. The platform itself is run by cluster Operators.

### [intermediate] What is a Security Context Constraint and why do containers fail because of it? {#scc-q}

An SCC is a policy that decides which security settings a pod may use: the user ID, capabilities, privileged mode, access to the host, and volume types.

The default `restricted-v2` SCC forces a random non-root user ID, drops capabilities and blocks privileged containers. So some images fail with permission errors:

- images that run as root,
- images that listen on port 80,
- images that write to folders owned by one fixed user.

Fix the image (a non-root user, port 8080, folders the group can write to). Do not give it a wider SCC.

### [intermediate] Why does OpenShift run containers with a random user ID? {#random-uid-q}

To limit the damage if someone breaks into a container. Each project gets its own range of user IDs. So a process in one project cannot read another project's files, even when volumes are shared.

The user ID is random, but the group is always 0. So files the app must write have to be writable by the group (`chgrp -R 0` and `chmod -R g=u`). That is also why a fixed `runAsUser` in a pod spec is usually rejected.

### [intermediate] What are the three TLS termination types of a Route? {#tls-q}

1. **Edge:** the router ends TLS and talks plain HTTP to the pod.
2. **Passthrough:** the router forwards the encrypted traffic, and the pod ends TLS. The router cannot route by path or read headers.
3. **Re-encrypt:** the router ends the client's TLS and opens a new TLS connection to the pod. Traffic is encrypted on both legs, and the router can still read it.

Regulated companies usually use re-encrypt, or mTLS from a service mesh.

### [intermediate] How would you do a canary release with Routes? {#canary-q}

Give one Route two backends with weights.

1. Deploy the new version as a second Deployment and Service.
2. Give the Route both Services as backends, for example `payments-v1` at weight 90 and `payments-v2` at weight 10.
3. Watch error rates and latency in monitoring.
4. Change the weights step by step until the new version gets 100 percent.

A service mesh or Argo Rollouts gives finer control, such as routing by header and automatic analysis.

### [intermediate] What is the difference between DeploymentConfig and Deployment? {#dc-vs-deployment}

`DeploymentConfig` was OpenShift's original deployment object. It had its own controller, lifecycle hooks and image triggers.

It is deprecated. Use the standard Kubernetes `Deployment` instead. It works on any Kubernetes, and it now supports image triggers through annotations. New applications should use `Deployment`.

### [intermediate] How does OpenShift handle authentication and authorisation? {#authn-q}

- **Authentication** (who you are): a built-in OAuth server checks users against an identity provider such as LDAP, OpenID Connect, GitHub or htpasswd, and gives out tokens.
- **Authorisation** (what you may do): Kubernetes **RBAC**, with roles and role bindings, usually per project. SCCs control what pods may do.
- **Service accounts** represent applications.

See [OAuth 2.0](lesson:oauth2), [OIDC](lesson:oidc) and [authn vs authz](lesson:authn-authz).

### [intermediate] How do you deploy to OpenShift from CI/CD? {#cicd-q}

A common pattern has two parts:

1. A Tekton pipeline (OpenShift Pipelines) builds, tests, scans and pushes the image. Then it commits the new image tag to a manifest repository.
2. Argo CD (OpenShift GitOps) syncs that repository to the cluster. Every deployment can then be audited and reversed.

Jenkins can run the same stages. For simpler flows, teams use `oc rollout` or Helm. Secrets come from a vault, not from Git.

### [intermediate] A pod is stuck in CrashLoopBackOff on OpenShift but the same image works locally. What do you check? {#crashloop-q}

First read `oc logs --previous` and `oc describe pod`. On OpenShift the usual causes are:

- **The SCC.** The image expects root or a fixed user ID, so you see "permission denied".
- **A port below 1024.**
- **A read-only file system**, or a folder the app cannot write to.
- **A probe that fails**, readiness or liveness.
- **Missing values** in a ConfigMap or Secret.
- **A memory limit** that is too small, so the pod is `OOMKilled`.

`oc debug` starts a shell in a copy of the pod. The pod annotation `openshift.io/scc` shows which constraint was applied.

### [intermediate] How do you size a Java application's memory in a pod? {#jvm-memory-q}

Set a memory request and limit, and let the JVM size its heap from the limit.

1. Make the request and the limit equal, so the behaviour is predictable.
2. Set `-XX:MaxRAMPercentage` to about 70 to 75. This leaves room for metaspace, thread stacks and native memory.
3. Measure with Actuator and Micrometer, and adjust.

If heap plus non-heap memory goes over the limit, the kernel kills the container (`OOMKilled`).

### [deep] What happens when you run `oc new-app` with a Git URL? {#new-app-q}

OpenShift builds and deploys the code in these steps:

1. It looks at the repository to find the language, and picks a matching builder image.
2. It creates a BuildConfig, an ImageStream for the output, a Deployment and a Service.
3. A build pod runs S2I. It clones the code, runs the build in the builder image, and pushes the application image to the integrated registry.
4. The ImageStream tag changes, so the trigger rolls out new pods.

Then you run `oc expose` on the Service to create a Route.

### [deep] How do Operators and the Operator Lifecycle Manager fit together? {#olm-q}

An Operator is the controller plus its custom resource definitions. OLM is the system that installs, updates and manages Operators.

1. You create a `Subscription` to a channel in a catalogue (OperatorHub).
2. OLM resolves the dependencies and installs the Operator's ClusterServiceVersion.
3. OLM handles upgrades, either automatically or after manual approval.
4. The Operator watches its custom resources and keeps the application in the declared state.

OpenShift's own cluster Operators work in a similar way, under the Cluster Version Operator.

### [deep] How do you secure a banking workload on OpenShift? {#secure-q}

Use several layers, each giving the least access needed:

- **Access:** projects and RBAC, with least privilege.
- **Pods:** keep the default restricted SCC, and fix images instead of granting wider SCCs.
- **Network:** NetworkPolicy that denies by default and allows only what is needed.
- **Encryption in the cluster:** re-encrypt TLS, or mTLS from a service mesh.
- **Images:** signed and scanned images from a trusted registry, enforced by an admission policy.
- **Secrets:** keep them in a vault, and encrypt etcd.
- **Compliance:** the Compliance Operator for CIS and PCI profiles, and audit logs forwarded to a SIEM (a security event system).
- **Limits:** resource quotas, so one problem cannot take down everything.

Combine this with GitOps, so every change is reviewed and can be traced.

### [coding] Write a Route that exposes a Service with re-encrypt TLS and a canary backend. {#coding-route}

```yaml
apiVersion: route.openshift.io/v1
kind: Route
metadata:
  name: payments
spec:
  host: payments.apps.bank.example
  to:
    kind: Service
    name: payments-v1
    weight: 90
  alternateBackends:
    - kind: Service
      name: payments-v2
      weight: 10
  port:
    targetPort: https
  tls:
    termination: reencrypt
    insecureEdgeTerminationPolicy: Redirect
```

What to explain:

- The router sends 90 percent of requests to `payments-v1` and 10 percent to `payments-v2`.
- It re-encrypts to the pod, so traffic is encrypted on both legs.
- It redirects plain HTTP to HTTPS.

### [coding] Make a Dockerfile run under the restricted SCC. {#coding-dockerfile}

```dockerfile
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY target/payments.jar payments.jar
RUN chgrp -R 0 /app && chmod -R g=u /app
USER 1001
EXPOSE 8080
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"
ENTRYPOINT ["java", "-jar", "payments.jar"]
```

What to explain:

- `USER` is a number and not root.
- The app listens on port 8080.
- The files belong to group 0, because OpenShift gives a random user ID in group 0.
- The heap size follows the container's memory limit.

### [coding] Give a pod a hardened security context and a writable /tmp. {#coding-security-context}

```yaml
securityContext:
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  runAsNonRoot: true
  capabilities:
    drop: [ALL]
  seccompProfile:
    type: RuntimeDefault
volumeMounts:
  - name: tmp
    mountPath: /tmp
volumes:
  - name: tmp
    emptyDir: {}
```

What to explain:

- These settings pass the restricted SCC without any special grant.
- The root file system is read-only, so nobody can change the application while it runs.
- The `emptyDir` gives Tomcat and Spring the temporary folder they need.
