---
title: minikube — a local Kubernetes cluster with drivers, addons and tunnels
nav: minikube
slug: minikube
summary: What minikube is and how it runs a local Kubernetes cluster: drivers, profiles and multi-node, reaching services (NodePort, tunnel, ingress), getting images in, addons, mounting files, resource tuning, troubleshooting, and how it compares with kind and Docker Desktop, with commands, YAML and interview questions.
tags: [minikube, Kubernetes, Local development, Addons, Ingress, Drivers]
order: 46
topic: Containers / Kubernetes
updated: 2026-11-24
subnav: true
---

To learn Kubernetes, or to build a service that runs on it, you want a cluster on your own laptop. You can break it and create it again in a minute. **minikube** is the oldest tool for this. One command creates a local cluster. A list of **addons** (extra parts you switch on with one command) adds ingress, a dashboard, metrics and an image registry.

Interviews ask questions like these:

- What is minikube, and what is a driver?
- How do you reach a service when there is no cloud load balancer?
- How do you use an image you built on your laptop?
- How is minikube different from kind?

This lesson builds on [Kubernetes](lesson:kubernetes) and [Docker](lesson:docker). Its companion lesson is [kind](lesson:kind). The animation has three scenes: starting a cluster, reaching your applications, and images and addons.

```demo
name: minikube-walk
```

> **One sentence to remember:** *minikube runs a real Kubernetes cluster on your laptop and adds one-command extras for learning and development.*

## What minikube is {#what}

minikube is a project of the Kubernetes community (a SIG, a special interest group). It creates a local cluster that passes the official Kubernetes tests, so it behaves like real Kubernetes.

By default it creates **one node that runs both the control plane and your workloads**. That is enough for development. It can also create several nodes.

| Part | What it does |
| --- | --- |
| **Driver** | The driver provides the machine the node runs on. It can be a container (`docker`, `podman`) or a virtual machine (`hyperv`, `kvm2`, `qemu`, `virtualbox`, `vmware`). |
| **Runtime** | This is the container runtime inside the node. It is containerd by default, or CRI-O, or Docker. |
| **Profile** | A profile is one named cluster. You can have many, such as `-p dev` and `-p test`. |
| **Addons** | Addons are optional parts that come with minikube. You install each one with one command. |
| **kubeconfig context** | minikube sets the kubectl context to `minikube` (or to the profile name) for you. |

The **driver** choice matters:

- The **Docker driver** is the quickest and the most common. The node is a container, as in kind.
- A **VM driver** gives stronger isolation and a real kernel. It needs more memory and a hypervisor (the software that runs virtual machines).
- On Linux there is also a `none` driver. It runs Kubernetes directly on the host, for CI machines or dedicated servers. It changes the host system, so use it with care.

## Basic commands {#commands}

```bash
minikube start                                     # create or resume the default cluster
minikube start -p dev --driver=docker --cpus=4 --memory=8g --kubernetes-version=v1.31.0
minikube start --nodes=3 -p multi                  # a three-node cluster
minikube status
minikube profile list
minikube kubectl -- get pods -A                    # bundled kubectl of the matching version
minikube stop                                      # stop, keep the cluster state
minikube delete -p dev                             # remove the cluster
minikube delete --all
```

Give the cluster enough resources. Kubernetes plus a Java application and a database needs several GB of memory.

Set `--kubernetes-version` to the version you run in production. Then your manifests are tested against the same API.

`minikube config set driver docker` makes a driver the default.

## Reaching your applications {#access}

There is no cloud load balancer, and the node sits behind the driver. So minikube gives you helpers to reach your services:

| Need | How |
| --- | --- |
| **NodePort service** | `minikube service payments --url` prints a URL that works. With the Docker driver on macOS and Windows it opens a tunnel, and the terminal must stay open. `minikube ip` gives the node address when you can reach it directly. |
| **LoadBalancer service** | Run `minikube tunnel` in a separate terminal. It gives the service an `EXTERNAL-IP` and forwards traffic to it. It needs administrator rights for low ports and network routes. |
| **Ingress** | `minikube addons enable ingress` installs ingress-nginx. Write `Ingress` rules, then map the host name to the cluster address in your hosts file, or use the `ingress-dns` addon. |
| **Quick test** | Run `kubectl port-forward svc/payments 8080:80`. |
| **Web UI** | `minikube dashboard` opens the Kubernetes Dashboard (the `dashboard` addon). |

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: payments
spec:
  rules:
    - host: payments.local
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: payments
                port:
                  number: 80
```

## Getting your image into the cluster {#images}

The node has its own container runtime. So an image you build on your laptop is not visible inside the cluster. There are four ways to get it there:

1. **`minikube image load bank/payments:dev`** copies an image from your local Docker into the cluster.
2. **`eval $(minikube docker-env)`** points your `docker` command at the Docker daemon inside the node. Then `docker build` creates the image directly in the cluster. This works only when the node's runtime is Docker. In PowerShell, write `& minikube -p minikube docker-env --shell powershell | Invoke-Expression`.
3. **`minikube image build -t bank/payments:dev .`** builds inside the cluster and does not touch your laptop's Docker.
4. The **registry addon** (`minikube addons enable registry`) runs an image registry in the cluster. You push to it at `localhost:5000`.

As with [kind](lesson:kind#images), use a **fixed tag** and `imagePullPolicy: IfNotPresent` (or `Never`). Otherwise Kubernetes tries to pull the image from a remote registry, and the Pod ends in `ErrImagePull`.

## Addons {#addons}

```bash
minikube addons list
minikube addons enable metrics-server     # kubectl top, HorizontalPodAutoscaler
minikube addons enable ingress            # ingress-nginx
minikube addons enable dashboard
minikube addons enable registry
```

| Addon | Gives you |
| --- | --- |
| `metrics-server` | It collects CPU and memory numbers for `kubectl top` and the [HPA](lesson:kubernetes#resources). |
| `ingress`, `ingress-dns` | They give you an ingress controller and local DNS for ingress host names. |
| `dashboard` | It gives you the Kubernetes web UI. |
| `registry` | It runs an image registry inside the cluster. |
| `storage-provisioner`, `default-storageclass` | They create volumes on demand. They are on by default. |
| `csi-hostpath-driver`, `volumesnapshots` | They give you CSI storage and snapshots for testing. |

This list is the main reason people pick minikube for learning. In a bare cluster you would install each of these by hand. In minikube each one is a single command.

## Storage, files and profiles {#storage}

- The default `standard` StorageClass creates volumes in a folder on the node (a hostPath). So a `PersistentVolumeClaim` works, but the data lives only as long as the cluster.
- `minikube mount ./config:/mnt/config` shares a folder from your laptop into the node. A Pod can then mount it through a `hostPath` volume. This is handy for source code or test data.
- `minikube ssh` opens a shell inside the node, so you can look around with `crictl ps` and read logs.
- **Profiles** let you keep a "stable" cluster and a "next version" cluster. Switch between them with `kubectl config use-context` or `minikube profile`.

## Multi-node and advanced options {#advanced}

- `--nodes=3` creates one control-plane node and two workers (with the Docker or VM drivers). That is enough to try scheduling, anti-affinity and node drains.
- `--cni=calico` (or `cilium`, `flannel`) chooses the network plugin. You need Calico or Cilium to test **NetworkPolicy** rules, because the default plugin does not enforce them.
- `--container-runtime=containerd|cri-o|docker` chooses the container runtime.
- `--extra-config` passes flags to the kubelet, the API server and other parts. `--feature-gates` turns on Kubernetes features.
- Set CPU and memory (`--cpus`, `--memory`) and disk (`--disk-size`) for each profile.

## Troubleshooting {#troubleshooting}

| Symptom | Likely cause and fix |
| --- | --- |
| `start` fails with a driver or virtualisation error | Docker is not running, virtualisation is off in the firmware, or another hypervisor gets in the way. Read the output of `minikube start --alsologtostderr` and try another driver. |
| Pods stay `Pending` | There is not enough CPU or memory. Raise `--cpus` and `--memory`, or read `kubectl describe pod`. |
| `ErrImagePull` for your own image | The image was not loaded into the cluster, or the pull policy forces a pull. |
| LoadBalancer `EXTERNAL-IP` stays pending | `minikube tunnel` is not running. |
| The URL from `minikube service` stops working | The tunnel terminal was closed (Docker driver on macOS and Windows). |
| The ingress host name does not resolve | Add the host name and the address to your hosts file, or use `ingress-dns`. |
| The cluster acts strangely after an upgrade | Run `minikube delete` and start again. Local clusters are meant to be thrown away. |
| The cluster is slow | It has too few resources, or an antivirus is scanning the VM or Docker disk. |

`minikube logs` collects the cluster logs. `minikube status` shows the state of each component. `kubectl get events -A` shows what Kubernetes itself reports.

## minikube vs kind vs Docker Desktop {#compare}

| Aspect | minikube | [kind](lesson:kind) | Docker Desktop Kubernetes |
| --- | --- | --- | --- |
| Runs as | A VM or a container, chosen by the driver | Docker containers | Part of Docker Desktop |
| Startup | Tens of seconds to a few minutes | About a minute, and very light | Starts with Docker Desktop |
| Multi-node | Yes | Yes, and easy | No, one node only |
| Addons | A large built-in list | None, you install them | None |
| LoadBalancer | `minikube tunnel` | MetalLB or cloud-provider-kind | Built in, mapped to localhost |
| Best for | Learning, a developer cluster and demos | CI and testing how the cluster behaves | A quick start with no extra tool |
| Like production? | No | No | No |

All three run real Kubernetes, and none of them is for production. Choose by the job. Use minikube for a comfortable cluster to learn and develop on. Use kind for CI and throw-away test clusters.

## minikube in a Spring Boot workflow {#spring}

1. Run `minikube start -p dev --cpus=4 --memory=8g --kubernetes-version=<prod version>`.
2. Run `minikube addons enable ingress metrics-server`.
3. Build the image inside the cluster with `minikube image build -t bank/payments:dev .`. Or run a normal `docker build` and then `image load`.
4. Apply the Deployment, Service, ConfigMap and Ingress. Point the probes at the Actuator health groups ([Kubernetes](lesson:kubernetes#yaml), [observability](lesson:spring-observability)).
5. Reach the service with `minikube service payments --url` or the ingress host name. Watch `kubectl top pods` and try a `HorizontalPodAutoscaler`.
6. For dependencies such as PostgreSQL, Kafka and Redis, install Helm charts or operators in the same cluster. Or run them in [Docker Compose](lesson:docker-compose) outside the cluster, and point the Service at `host.minikube.internal`. That name always leads from inside the cluster to your laptop.

Try it in the lab: [minikube: driver, add-ons and reaching a service](lab:minikube-addons-tunnel).

## Cheat sheet {#cheatsheet}

| Need | Do |
| --- | --- |
| Create or resume a cluster | `minikube start` |
| Set size and version | `--cpus --memory --kubernetes-version` |
| Keep several clusters | `-p <profile>` |
| Run several nodes | `--nodes=3` |
| Reach a NodePort service | `minikube service <name> --url` |
| Reach a LoadBalancer service | `minikube tunnel` |
| Use ingress | `minikube addons enable ingress` |
| Use a local image | `minikube image load`, `minikube image build` or `docker-env` |
| Get metrics and autoscaling | `minikube addons enable metrics-server` |
| Open the web UI | `minikube dashboard` |
| Open a shell in the node | `minikube ssh` |
| Reach your laptop from a Pod | `host.minikube.internal` |
| Start over | `minikube delete` |

## Interview questions {#questions}

### [basic] What is minikube? {#what-q}

A tool that runs a local Kubernetes cluster for learning and development.

- One command, `minikube start`, creates a cluster on your machine.
- By default the cluster has one node that is both the control plane and the worker.
- The node runs through a driver, such as Docker or a virtual machine.
- minikube sets up kubectl for you and offers addons such as ingress, a dashboard and metrics.

It is not for production.

### [basic] What is a minikube driver? {#driver-q}

The driver provides the machine that hosts the Kubernetes node. There are three kinds:

1. A container: `docker` or `podman`.
2. A virtual machine: `hyperv`, `kvm2`, `qemu`, `virtualbox` or `vmware`.
3. The host itself: `none`, on Linux only.

The driver decides start-up time, resource use, isolation and which network features work. Docker is the usual default, because it is fast and needs no hypervisor.

### [basic] What is a minikube profile? {#profile-q}

A named cluster. `minikube start -p dev` creates a cluster called `dev`, separate from the default one.

Each profile has its own driver, size and Kubernetes version, and its own kubectl context. Use profiles to test an upgrade against an older version, or to keep one cluster per project.

### [basic] What are minikube addons? {#addons-q}

Optional parts that come with minikube. You switch each one on with `minikube addons enable <name>`.

Examples are ingress (ingress-nginx), metrics-server, dashboard, registry, ingress-dns and storage provisioners. They save you the manual installation you would do in a bare cluster. That is why minikube is popular for learning.

### [intermediate] How do you access a service from your machine in minikube? {#access-q}

It depends on the service type:

- **NodePort:** run `minikube service <name> --url`. It prints a working URL, and with some drivers it opens a tunnel.
- **LoadBalancer:** run `minikube tunnel`, so the service gets an external IP.
- **Routing by host name:** enable the ingress addon and map the host name to the cluster address.
- **A quick look:** run `kubectl port-forward`.

### [intermediate] Why is my LoadBalancer Service stuck in Pending on minikube and how do you fix it? {#lb-q}

Because there is no cloud provider to create a load balancer, so `EXTERNAL-IP` stays `<pending>`.

The fix is to run `minikube tunnel` in a separate terminal, with the rights it asks for. It gives the service an address on your machine and routes traffic to it, like a cloud load balancer would. When you stop the tunnel, the address stops working.

### [intermediate] How do you use a locally built image in minikube? {#image-q}

You copy it into the cluster, or build it there, because the cluster has its own container runtime. Three ways:

1. `minikube image load name:tag` copies it from your Docker.
2. `minikube image build` builds it inside the cluster.
3. `eval $(minikube docker-env)` points your docker command at the node's daemon, so builds land there.

Use a fixed tag and `imagePullPolicy: IfNotPresent` or `Never`. With the tag `latest`, Kubernetes tries to pull the image and fails.

### [intermediate] How does minikube compare with kind? {#vs-kind-q}

Both create real local clusters. They suit different jobs.

- **kind** runs each node as a Docker container. It is faster and lighter, and multi-node and high-availability clusters are easy. It is built for CI, but it is a bare cluster.
- **minikube** uses drivers (a VM or a container). It comes with addons, a dashboard and tunnels, so it suits learning and daily development. It uses more resources.

Choose kind for pipelines and for testing how the cluster behaves. Choose minikube for an all-in-one developer cluster.

### [intermediate] Can you run a multi-node cluster in minikube? {#multinode-q}

**Yes.** `minikube start --nodes=3` creates a control-plane node and worker nodes.

This lets you try scheduling, affinity, taints and node drains. Each node uses resources from your machine, so raise `--cpus` and `--memory` to match. For many nodes, or for CI, kind is usually lighter.

### [intermediate] How do you test a HorizontalPodAutoscaler in minikube? {#hpa-q}

Four steps:

1. Enable metrics-server: `minikube addons enable metrics-server`.
2. Set CPU requests on the Deployment. The HPA measures CPU use as a share of the request.
3. Create the HPA.
4. Generate load with a `busybox` or `hey` pod, and watch `kubectl get hpa -w` and `kubectl top pods`.

If metrics-server or the CPU requests are missing, the HPA shows `<unknown>`.

### [deep] How can a Pod in minikube reach a service running on your laptop? {#host-q}

Use the name `host.minikube.internal`. minikube adds it inside the node, and it resolves to your laptop's address.

For example, a Spring Boot Pod can use `jdbc:postgresql://host.minikube.internal:5432/bank` to reach a database that runs on your machine or in [Docker Compose](lesson:docker-compose).

The service on your laptop must listen on an address the node can reach. Listening only on `127.0.0.1` is not enough.

### [deep] When would you use the none driver and what are the risks? {#none-q}

Use it on a Linux machine that you can throw away, such as a CI worker or a dedicated test server.

The `none` driver installs and runs the Kubernetes parts directly on the host, with no VM or container. That gives the best performance, because nothing is nested.

The risks:

- It changes the host: packages, iptables rules and system services.
- It needs root.
- It gives no isolation.
- It is hard to clean up.

### [coding] Start a cluster, enable ingress and deploy a Spring Boot image. {#coding-start}

```bash
minikube start -p dev --cpus=4 --memory=8g --kubernetes-version=v1.31.0
minikube -p dev addons enable ingress
minikube -p dev addons enable metrics-server

minikube -p dev image build -t bank/payments:dev .
kubectl create deployment payments --image=bank/payments:dev --port=8080
kubectl patch deployment payments -p '{"spec":{"template":{"spec":{"containers":[{"name":"payments","imagePullPolicy":"IfNotPresent"}]}}}}'
kubectl expose deployment payments --port=80 --target-port=8080
kubectl apply -f ingress.yaml          # host: payments.local
minikube -p dev tunnel                 # in a separate terminal if you use a LoadBalancer or low ports
```

What to explain:

- The profile `dev` keeps this cluster separate from others.
- The image is built inside the cluster, so no registry is needed.
- `IfNotPresent` stops Kubernetes from trying to pull the image.
- The ingress lets you use a host name.

### [coding] Write a Deployment that runs a local image with probes and a memory limit. {#coding-deployment}

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: payments
spec:
  replicas: 2
  selector:
    matchLabels: { app: payments }
  template:
    metadata:
      labels: { app: payments }
    spec:
      containers:
        - name: payments
          image: bank/payments:dev
          imagePullPolicy: IfNotPresent
          ports: [{ containerPort: 8080 }]
          readinessProbe:
            httpGet: { path: /actuator/health/readiness, port: 8080 }
          livenessProbe:
            httpGet: { path: /actuator/health/liveness, port: 8080 }
          resources:
            requests: { cpu: 250m, memory: 512Mi }
            limits: { memory: 512Mi }
```

What to explain:

- `IfNotPresent` uses the image that is already in the cluster.
- The Actuator probes decide when the Pod gets traffic and when it is restarted.
- The CPU request is what lets a HorizontalPodAutoscaler work.
