---
title: kind — Kubernetes in Docker for local clusters and CI
nav: kind (Kubernetes in Docker)
slug: kind
summary: What kind is and how it runs Kubernetes nodes as Docker containers: creating single and multi-node clusters, config files, loading images, ingress and port mappings, a local registry, using it in CI, limits, and how it compares with minikube, k3d and Docker Desktop, with YAML examples and interview questions.
tags: [kind, Kubernetes, Docker, Local development, CI, Testing]
order: 47
topic: Containers / Kubernetes
updated: 2026-11-24
subnav: true
---

You should test a Deployment, a Helm chart or a rollout on a real Kubernetes API before it reaches a shared cluster. But nobody wants a cloud cluster for every pull request.

**kind** (*Kubernetes IN Docker*) solves this. It runs each Kubernetes node as a Docker container. So on any machine with Docker, it creates a real Kubernetes cluster in about a minute.

Interviews ask questions like these:

- What is kind, and how is it different from minikube?
- How do you get your own image into it?
- How do you reach a service in it?
- What is it not good for?

This lesson assumes you know [Docker](lesson:docker) and [Kubernetes](lesson:kubernetes). Its sibling lesson is [minikube](lesson:minikube). The animation has three scenes: a cluster made of containers, images and access, and testing in CI.

```demo
name: kind-walk
```

> **One sentence to remember:** *kind runs each Kubernetes node as a Docker container, so you can create and throw away a real cluster in a minute.*

## What kind is {#what}

The Kubernetes project built kind to test Kubernetes itself. It is a tool of SIG Testing (a special interest group of the project).

kind sets up a real cluster with kubeadm, the official setup tool. So the API server, scheduler, etcd and kubelet are the genuine parts, and the official conformance tests pass.

You need only **Docker** and the single `kind` program. Podman also works, but support for it is still experimental.

![kind architecture: a node container running systemd, containerd and the Kubernetes components inside Docker](images/kind-diagram.png "Each kind node is a container running systemd, a container runtime and the Kubernetes components. The diagram is older: the default network plugin today is kindnet rather than Weave. | Kubernetes SIGs, kind documentation, Apache-2.0 | https://github.com/kubernetes-sigs/kind")

| Part | What it does |
| --- | --- |
| **Node image** (`kindest/node:vX.Y.Z`) | It holds systemd, containerd and the Kubernetes programs for one Kubernetes version. |
| **Node container** | There is one Docker container for each Kubernetes node, control plane or worker. |
| **kubeadm** | It sets up the control plane inside the node container. |
| **kindnet** | It is the default CNI, the plugin that gives Pods their network. |
| **local-path provisioner** | It provides the default `standard` StorageClass, which keeps volumes in a folder on the node. |
| **kubeconfig context** | kind writes the context `kind-<cluster-name>` for you. |

The nodes are containers. So creating a cluster means pulling one image and starting a few containers. There is no virtual machine to boot, which is why kind is faster and lighter than tools that use VMs.

## Basic commands {#commands}

```bash
kind create cluster                               # cluster "kind", context kind-kind
kind create cluster --name dev --image kindest/node:v1.31.0
kind get clusters
kubectl cluster-info --context kind-dev
kind load docker-image bank/payments:dev --name dev   # copy a local image into every node
kind export logs ./logs --name dev                # collect logs for debugging
kind delete cluster --name dev
```

Fix the node image to the Kubernetes version you run in production (`kindest/node:v1.31.x`). Then you test against the same API.

## Multi-node and configuration {#config}

A config file describes the nodes, the port mappings and any patches:

```yaml
# kind-config.yaml
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
name: dev
nodes:
  - role: control-plane
    kubeadmConfigPatches:
      - |
        kind: InitConfiguration
        nodeRegistration:
          kubeletExtraArgs:
            node-labels: "ingress-ready=true"
    extraPortMappings:                  # host ports forwarded to the node container
      - containerPort: 80
        hostPort: 80
        protocol: TCP
      - containerPort: 443
        hostPort: 443
        protocol: TCP
  - role: worker
  - role: worker
```

```bash
kind create cluster --config kind-config.yaml
```

- Several `control-plane` nodes give a **high-availability** control plane. kind adds a small load balancer container in front of them.
- Worker nodes let you test scheduling, **topology spread**, **affinity**, taints, `PodDisruptionBudget`s and rolling updates across nodes. See [Kubernetes](lesson:kubernetes).
- `containerdConfigPatches` set up registries. `kubeadmConfigPatches` change cluster settings. `featureGates` turn on alpha features for testing.

## Getting your image into the cluster {#images}

Each node has its **own container runtime**: containerd, running inside the node container. So the images in your laptop's Docker are not visible to the cluster. You have three options:

| Option | How | Notes |
| --- | --- | --- |
| **Load** | `kind load docker-image app:dev` | It copies the image into every node. It is simple, but you repeat it after each build. |
| **Local registry** | Run a `registry:2` container on the `kind` network and push to `localhost:5001/app`. | It works well for many images. It needs a containerd patch. |
| **Public or private registry** | A normal pull. | It needs network access and credentials (image pull secrets). |

Use a clear tag such as `app:dev` or a version number, not `latest`. The reason is the default pull policy:

- With `latest`, Kubernetes uses `imagePullPolicy: Always` and tries to pull from a registry.
- With a fixed tag, the default is `IfNotPresent`, which uses the image you loaded.

So when a Pod for a local image is stuck in `ErrImagePull` or `ImagePullBackOff`, the cause is almost always one of two things. The image was not loaded, or the pull policy forces a pull.

```yaml
containers:
  - name: payments
    image: bank/payments:dev
    imagePullPolicy: IfNotPresent
```

## Reaching your applications {#access}

By default, kind does not open node ports on your machine. Choose one of these ways in:

1. **`kubectl port-forward svc/payments 8080:80`** is the simplest way to reach a single service.
2. **Ingress with `extraPortMappings`.** Create the cluster as above, then install an ingress controller (ingress-nginx has a manifest made for kind). Write `Ingress` rules with host names such as `payments.localtest.me`, a public DNS name that points to 127.0.0.1. Or add the names to your hosts file.
3. **NodePort**, with an `extraPortMappings` entry for that port.
4. **LoadBalancer.** These Services stay `Pending`, because there is no cloud. Install **MetalLB** or the official **cloud-provider-kind**. Either one gives out addresses and forwards traffic.

## Storage and networking {#storage}

- Volumes use the `standard` StorageClass (local-path). A `PersistentVolumeClaim` is bound to a folder on the node that runs the Pod. So the data is lost when you delete the cluster. A Pod that moves to another node does not take its data with it.
- **kindnet** gives Pods addresses from the pod subnet, and Services from the service subnet. To test network policies, create the cluster with the default CNI turned off, and install Calico or Cilium.
- The nodes are containers on a Docker network. So Pods reach the internet through your machine's connection. They can also reach other Docker containers on the `kind` network by IP address.

## kind in CI {#ci}

kind is the standard choice for Kubernetes tests in CI. Its clusters are fast and disposable, and they need only Docker, which hosted CI runners already have.

```yaml
# .github/workflows/e2e.yaml
name: e2e
on: [pull_request]
jobs:
  e2e:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: helm/kind-action@v1
        with:
          version: v0.24.0
          node_image: kindest/node:v1.31.0
      - run: docker build -t bank/payments:ci .
      - run: kind load docker-image bank/payments:ci
      - run: helm install payments ./chart --set image.tag=ci --wait --timeout 3m
      - run: ./scripts/smoke-test.sh
```

A typical pipeline has these steps:

1. Create the cluster.
2. Load the image built earlier in the same job.
3. Install the Helm chart or the manifests.
4. Wait until the Pods are ready.
5. Run the end-to-end tests.
6. Let the runner throw everything away.

Save the output of `kind export logs` when a run fails. This kind of test checks your **Kubernetes manifests and Helm chart**. Unit tests and Testcontainers do not check those.

## What kind is not {#limits}

- **It is not for production.** It runs on one host, has no real high availability, no cloud integration, and only local-path storage.
- **It is limited by your machine.** Every node is a container that uses your CPU and memory. Many nodes on a laptop are slow. Performance numbers from kind mean nothing.
- **It has no cloud features.** There are no cloud load balancers, cloud storage classes or IAM. You replace them with MetalLB, local storage and test doubles.
- **It depends on Docker.** Docker Desktop settings (memory, file sharing) affect it. Rootless Docker and Podman have extra requirements.
- **It is still version `0.x`.** Pin the version in CI.

## kind, minikube and other local options {#compare}

| Tool | How it runs | Strengths | Weaknesses |
| --- | --- | --- | --- |
| **kind** | Nodes are Docker containers. | It is fast, does multi-node, suits CI and tests Kubernetes itself. | It has no addons. You set up ingress and LoadBalancer yourself. |
| **[minikube](lesson:minikube)** | A VM or a container, through drivers. | It has many addons, a dashboard, a tunnel and many drivers. It is good for learning. | It is slower and heavier. Multi-node works, but it is less aimed at CI. |
| **k3d** | k3s (a lightweight Kubernetes) in Docker. | It is very fast and small, with built-in registry support. | Some parts of k3s differ from standard Kubernetes. |
| **Docker Desktop Kubernetes** | A one-node cluster inside Docker Desktop. | It needs no setup. | It has one node and a fixed version, and it is tied to the desktop app. |
| **MicroK8s, k3s** | Packaged lightweight distributions. | They also run on edge devices and servers. | They are not mainly test-cluster tools. |

Rule of thumb: use **kind for CI and for testing how the cluster behaves** (several nodes, rollouts, operators). Use **minikube for a friendly learning and development cluster with addons**.

## kind in a Spring Boot workflow {#spring}

1. Build the image with `./mvnw spring-boot:build-image` or a Dockerfile (see [Docker](lesson:docker)).
2. Run `kind load docker-image bank/payments:dev`.
3. Apply the Deployment, Service and ConfigMap (see the YAML in the [Kubernetes lesson](lesson:kubernetes#yaml)). Point the readiness and liveness probes at the Actuator health groups ([observability](lesson:spring-observability)).
4. Call the service through `kubectl port-forward` or an Ingress. Run `kubectl rollout restart` after each new image.
5. Add more nodes and run `kubectl drain`. You see how your service survives losing a node, and how a `PodDisruptionBudget` behaves.

Try it in the lab: [kind: a Kubernetes cluster inside Docker](lab:kind-cluster-lifecycle).

## Cheat sheet {#cheatsheet}

| Need | Do |
| --- | --- |
| Create a cluster | `kind create cluster --name dev` |
| Match the production version | `--image kindest/node:v1.31.x` |
| Several nodes or port mappings | `--config kind-config.yaml` |
| Use a locally built image | `kind load docker-image app:dev`, with a fixed tag and `IfNotPresent` |
| Reach a service | `kubectl port-forward`, or Ingress with `extraPortMappings` |
| `LoadBalancer` stays pending | Install MetalLB or cloud-provider-kind. |
| Debug a broken cluster | `kind export logs`, `docker ps`, `docker logs <node>` |
| Clean up | `kind delete cluster --name dev` |
| Run in CI | `helm/kind-action`, then load the image, deploy and test |

## Interview questions {#questions}

### [basic] What is kind and how does it work? {#what-q}

kind (Kubernetes IN Docker) creates a real Kubernetes cluster by running each node as a Docker container.

- The node image holds systemd, containerd and the Kubernetes programs.
- kubeadm sets up the control plane inside that container.

It needs only Docker and starts in under a minute. It was designed for testing Kubernetes and for CI.

### [basic] What are the typical uses of kind? {#uses-q}

Four main uses:

1. Testing manifests, Helm charts, operators and controllers against a real Kubernetes API.
2. Running end-to-end tests in CI, with a fresh cluster for each run.
3. Trying Kubernetes features locally, such as multi-node scheduling, rollouts and disruption budgets.
4. Reproducing a problem on one exact Kubernetes version.

### [basic] How do you create a multi-node kind cluster? {#multinode-q}

With a config file. List the node roles in it: one `control-plane` entry and several `worker` entries. For high availability, add several control planes.

Then run `kind create cluster --config kind-config.yaml`. Each node becomes a container named `<cluster>-control-plane`, `<cluster>-worker`, and so on.

### [basic] How do you use a locally built image in kind? {#load-q}

Run `kind load docker-image name:tag`. It copies the image into every node, because the nodes do not share your laptop's Docker images. Another way is to push it to a local registry connected to the kind network.

Use a fixed tag and `imagePullPolicy: IfNotPresent`. With `latest`, Kubernetes tries to pull from a registry and the Pod fails with `ErrImagePull`.

### [intermediate] How do you access a service running in kind from your browser? {#access-q}

It depends on what you need:

- **A quick check:** use `kubectl port-forward`.
- **Ingress:** create the cluster with `extraPortMappings` for ports 80 and 443 on a node labelled `ingress-ready=true`. Install ingress-nginx and write Ingress rules with local host names.
- **NodePort:** add a port mapping for that port.
- **LoadBalancer:** install MetalLB or cloud-provider-kind.

### [intermediate] Why does a LoadBalancer Service stay in Pending on kind? {#lb-q}

Because kind has no cloud controller. In the cloud, a cloud controller sees a LoadBalancer Service and creates an external load balancer for it.

The fix is one of two tools:

- **MetalLB.** Give it a range of addresses from the Docker network.
- **cloud-provider-kind.** It gives out external IPs and forwards traffic from your machine.

### [intermediate] What is the difference between kind and minikube? {#vs-minikube-q}

Both run real Kubernetes. They are built for different jobs.

- **kind** runs nodes as containers (Docker only). It is very fast, and multi-node and high-availability clusters are easy. It is built for tests and CI, but it gives you a bare cluster.
- **minikube** runs the cluster in a VM or a container through drivers. It comes with addons such as ingress, dashboard, metrics-server, registry and tunnel. It is friendlier for developers, but it uses more resources.

### [intermediate] How would you use kind in a CI pipeline? {#ci-q}

Create a fresh cluster for each run, deploy into it, test, and throw it away. The steps:

1. Start a cluster with a CI action such as `helm/kind-action`, pinned to the production Kubernetes version.
2. Build the image in the job and `kind load` it.
3. Install the Helm chart or manifests, and wait until the Pods are ready.
4. Run smoke tests and end-to-end tests.
5. Export the logs if a step fails.
6. Let the runner throw the cluster away.

This checks the manifests, probes, configuration and rollouts, which unit tests cannot.

### [intermediate] How does persistent storage behave in kind? {#storage-q}

It is a folder on one node. The default StorageClass uses a local-path provisioner, which creates a folder on the node where the Pod runs.

- The data survives Pod restarts on that node.
- The data is lost when you delete the cluster.
- If the Pod moves to another node, it does not find its data.

This is enough to test PVCs and StatefulSets. It is not enough to test storage failover.

### [intermediate] What are the limitations of kind? {#limits-q}

It is not a production platform. The main limits:

- It runs on one host.
- It has no cloud load balancers or cloud storage.
- Its results depend on your machine's resources.
- The project is still version 0.x.
- Network policies need a CNI that enforces them.

To test performance or multi-region behaviour, you need a real cluster.

### [deep] How would you test a node failure and a PodDisruptionBudget with kind? {#drain-q}

Create a cluster with several workers, then drain one node and stop another.

1. Create a Deployment whose replicas are spread across nodes with `topologySpreadConstraints`.
2. Add a `PodDisruptionBudget` with `minAvailable: 2`.
3. Run `kubectl drain kind-worker --ignore-daemonsets --delete-emptydir-data`. Watch the evictions respect the budget, and watch the Pods move to other nodes.
4. Run `docker stop kind-worker` to simulate a sudden node loss. You see how long Kubernetes takes to mark the node `NotReady` and replace its Pods.

### [deep] Why does the kind node image version matter? {#node-image-q}

Because the node image fixes the Kubernetes version (and the containerd version) of the cluster.

If you test on a different minor version than production, you may miss APIs that were removed or defaults that changed. So pin `kindest/node:vX.Y.Z` to the production version. To test an upgrade, run two clusters with different versions.

### [coding] Write a kind config with one control plane, two workers and ports 80 and 443 published. {#coding-config}

```yaml
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
    kubeadmConfigPatches:
      - |
        kind: InitConfiguration
        nodeRegistration:
          kubeletExtraArgs:
            node-labels: "ingress-ready=true"
    extraPortMappings:
      - { containerPort: 80, hostPort: 80, protocol: TCP }
      - { containerPort: 443, hostPort: 443, protocol: TCP }
  - role: worker
  - role: worker
```

What to explain:

- The control plane has the label `ingress-ready=true`, so an ingress controller can run there.
- The port mappings forward ports 80 and 443 on your machine to that node.
- The two workers let you try scheduling and drains.

### [coding] Deploy a locally built Spring Boot image to kind and call it. {#coding-deploy}

```bash
docker build -t bank/payments:dev .
kind load docker-image bank/payments:dev --name dev
kubectl create deployment payments --image=bank/payments:dev --port=8080
kubectl set image deployment/payments payments=bank/payments:dev    # (re)use the loaded image
kubectl patch deployment payments -p '{"spec":{"template":{"spec":{"containers":[{"name":"payments","imagePullPolicy":"IfNotPresent"}]}}}}'
kubectl expose deployment payments --port=80 --target-port=8080
kubectl port-forward svc/payments 8080:80 &
curl http://localhost:8080/actuator/health
```

What to explain:

- `kind load` makes the image available to the nodes.
- The fixed tag plus `IfNotPresent` stops a registry pull.
- `port-forward` gives access without an ingress.
