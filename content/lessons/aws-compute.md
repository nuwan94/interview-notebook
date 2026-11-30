---
title: AWS compute — EC2, Auto Scaling, Lambda, ECS, EKS and Fargate
nav: AWS compute
slug: aws-compute
summary: How to choose and run compute on AWS for Java and Spring Boot, EC2 instance types, AMIs, purchasing options and Auto Scaling groups with rolling instance refresh, Lambda with events, concurrency, cold starts and SnapStart for Java, ECS tasks and services on Fargate or EC2, EKS with managed nodes and pod IAM roles, App Runner, Beanstalk and Batch, containers and JVM settings, cost levers such as Graviton and Spot, and what a bank adds, with examples and interview questions.
tags: [AWS, EC2, Lambda, ECS, EKS, Fargate, Auto Scaling, Compute, Java]
order: 55
topic: Cloud / AWS
updated: 2026-11-30
subnav: true
---

Compute is where your code runs. AWS offers it at several levels of control. Interviews ask how you choose between EC2, containers and Lambda, and how an Auto Scaling group works. They ask how you release to a fleet, what a cold start is and what to do about it in Java, how ECS differs from EKS, what Fargate does, how a container gets AWS permissions, and how you cut the cost.

This lesson follows the [service map](lesson:aws-service-map#compute). Play the three scenes: an EC2 fleet, a Lambda call, and ECS against EKS.

```demo
name: aws-compute-walk
```

*The AWS service icons in the diagrams are the official AWS Architecture Icons, shown unmodified. This site is not affiliated with, endorsed by or sponsored by Amazon Web Services.*

> **One sentence to remember:** *Pick the most managed compute that fits, and give every kind a role, a health check, a way to scale and a way to roll back.*

```demo
name: aws-map-compute
```

## Choosing compute {#choosing}

The choice trades **control** for **operations**. The more you control, the more you patch, scale and secure yourself.

| Option | You manage | Scales | Good for | Watch out for |
| --- | --- | --- | --- | --- |
| **EC2** | The OS, the runtime, patching and scaling. | Auto Scaling groups. | Special hardware, licences, full control and lift and shift. | The operations load, and servers that nobody dares to rebuild. |
| **ECS on EC2** | The nodes and the tasks. | Service and cluster scaling. | Containers where you need control of the node, GPUs or a large steady load. | Node patching and capacity. |
| **ECS on Fargate** | Only the tasks. | Per task. | Web services and workers with the least operations. | No privileged containers or host access. A little pricier per vCPU. |
| **EKS** | Kubernetes objects, and the nodes unless you use Fargate. | HPA and Karpenter. | Teams that standardised on Kubernetes and its tools. | Kubernetes complexity and upgrades. |
| **Lambda** | The function. | Per event, down to zero. | Event handlers, glue code, and spiky or low traffic. | Cold starts, the 15-minute limit and payload limits. |
| **App Runner** | Almost nothing: source or image in, service out. | Automatic. | Simple web apps and APIs. | Less control and fewer options. |
| **Elastic Beanstalk** | The application. AWS manages the environment. | Auto Scaling. | Quick web apps and older projects. | Opinionated, and ageing. |
| **Batch** | The job definitions. | Driven by a queue, and can use Spot. | Large batch and compute jobs. | Not for interactive requests. |

A good default for a new Spring Boot service is **a container on ECS Fargate or EKS**, with **Lambda** for the event-driven pieces around it ([Cloud basics](lesson:cloud-basics#models)).

## EC2 {#ec2}

EC2 gives you virtual machines. These are the parts to know (the first scene):

- **AMI.** The machine image with the OS and the software. Use **golden AMIs** that a pipeline builds (Packer or EC2 Image Builder). They already have the patches, the agents and your Java runtime, so every instance starts the same.
- **Instance types.** A name such as `m7g.large` has four parts. The *family* is `m`. The *generation* is `7`. Extra letters show features: `g` is AWS Graviton (ARM), `i` is Intel and `a` is AMD. The *size* is `large`.
  - The families are **general purpose** (`m`, and the burstable `t`), **compute optimised** (`c`), **memory optimised** (`r`, `x`), **storage optimised** (`i`, `d`) and **accelerated** (`g`, `p`, for GPUs).
  - Java services run well on **Graviton**, at a better price and performance, if your dependencies have ARM builds.
- **Burstable `t` types.** They earn CPU credits when idle and spend them in bursts. A steady high load drains the credits and the instance is throttled. So they suit dev and light services only.
- **Storage.** An **EBS** volume is a network disk. It survives a stop, and you can snapshot and encrypt it. An **instance store** is a fast local disk that disappears with the instance.
- **Networking and access.** The instance sits in a subnet behind a **security group**, a stateful firewall. Reach it with **Systems Manager Session Manager**. Do not open SSH and manage key pairs.
- **IAM role (instance profile).** The application gets temporary credentials from the instance metadata service. Require **IMDSv2** (`HttpTokens: required`). That blocks the SSRF attacks that steal those credentials.
- **User data.** A script that runs at first boot, for last-minute configuration. Keep it small. Put the heavy work in the AMI.
- **Placement and tenancy.** Placement groups keep instances close together or spread apart. Dedicated hosts or instances give you single-tenant hardware, for example for licences.

### Purchasing options {#purchasing}

| Option | Price | Commitment | Use for |
| --- | --- | --- | --- |
| **On-Demand** | Full price, per second. | None. | Unpredictable or short workloads. |
| **Savings Plans / Reserved** | Up to about 70 percent off. | 1 or 3 years of steady spend. | The steady baseline. |
| **Spot** | Up to about 90 percent off. | None, but AWS can take the capacity back with a 2-minute warning. | Stateless workers, batch, CI agents and fault-tolerant fleets. |
| **Capacity Reservations** | The on-demand price. | Reserved capacity in one zone. | Guaranteed capacity for a known event. |

A common mix is **Savings Plans for the baseline, On-Demand for the peak and Spot for work that can be interrupted**. Spread the Spot work over several instance types. Then one Spot pool running dry does not stop the fleet.

## Auto Scaling groups {#auto-scaling}

An **Auto Scaling group (ASG)** keeps a fleet of identical instances (the second and third scenes):

- **Launch template.** It defines what to launch: the AMI, the instance type (or several, with an allocation strategy), the IAM role, security groups, metadata options, user data and storage. Templates are **versioned**.
- **Capacity.** You set `min`, `desired` and `max`. Put the group in subnets in **at least two AZs**. It balances across them and replaces an instance that fails.
- **Health checks.** EC2 status checks only find a dead machine. Add the **ELB health check**, so an instance whose application is unhealthy is replaced too. Give it a **grace period** long enough for a JVM service to start.
- **Scaling policies.**
  - **Target tracking** is the usual choice. It works like a thermostat: "keep average CPU at 60 percent", or `ALBRequestCountPerTarget`.
  - **Step scaling** reacts in bands.
  - **Scheduled scaling** raises capacity before a known peak, such as salary day.
  - **Predictive scaling** learns the daily pattern.
  - For workers, scale on the **queue backlog per instance**.
- **Instance refresh.** To release a new AMI, update the launch template and start a refresh. The ASG replaces instances in batches, keeps a minimum healthy percentage, and can roll back by itself on an alarm. This is a rolling deployment ([deployment strategies](lesson:deployment-strategies#rolling)).
- **Lifecycle hooks** pause an instance while it starts or stops, so you can finish a setup step or drain work. **Warm pools** keep pre-initialised instances ready, to cut the start time.
- **Java details.** A JVM needs time to warm up. Set a **slow start** on the target group. Use a **deregistration delay**, so requests in flight can finish. Shut down gracefully ([graceful shutdown](lesson:deployment-strategies#rolling)).
- **Scale-in.** The load balancer's **connection draining** and the ASG's **termination policy** decide which instances go first. So make the application **stateless** ([elasticity](lesson:cloud-basics#elasticity)).

## Lambda {#lambda}

Lambda runs a function in response to an **event**. You manage no servers, and you pay for **requests and GB-seconds** (the second scene).

- **Triggers.**
  - *Synchronous*: API Gateway, an ALB, or an SDK invoke.
  - *Asynchronous*: S3, SNS or EventBridge. Lambda retries for you, and you can set a destination or a dead-letter queue.
  - *Poll-based*: SQS, Kinesis, DynamoDB Streams or MSK. Lambda polls and batches for you.
- **Execution environment.** Lambda creates a micro-VM and loads your code. It runs the **init** code once (static initialisers, the Spring context). Then it runs the **handler** for each call. A *warm* environment is reused for later calls. So keep clients and connections in static fields, not in the handler.
- **Limits.**
  - Up to **15 minutes** per call.
  - **128 MB to 10 GB** of memory. CPU grows with memory.
  - A 6 MB payload for synchronous calls.
  - Up to 10 GB of ephemeral storage.
  - An account **concurrency** limit. It is a soft limit that you can raise.
- **Concurrency.** Each simultaneous call needs its own environment.
  - **Reserved concurrency** caps a function and guarantees it capacity. It also **protects a downstream database**.
  - **Provisioned concurrency** keeps environments initialised and ready.
- **Cold starts and Java.** A cold start downloads the package, starts the runtime and runs init. A Java function with a large framework can take several seconds. Ways to cut it:
  - **SnapStart** takes a snapshot of the initialised environment and restores it. This often cuts the start time by a large factor. Take care with state that the snapshot captures, such as random seeds, connections and unique ids. Use the runtime hooks to refresh them.
  - **Provisioned concurrency** removes cold starts for the amount you keep warm, at a cost.
  - **Load less.** Use a smaller JAR and fewer dependencies. Avoid classpath scanning. Initialise lazily. Use the AWS CRT or URLConnection HTTP clients instead of heavy ones. Tune the tiered compilation settings.
  - **A native image (GraalVM)** starts in milliseconds, but it makes the build more complex.
  - **Choose the framework on purpose.** A full Spring Boot context is heavy for Lambda. **Spring Cloud Function**, Micronaut, Quarkus or plain handlers are lighter.
- **Errors and retries.**
  - A *synchronous* failure goes back to the caller.
  - An *asynchronous* event is retried twice, and then goes to a destination or DLQ.
  - With *SQS*, a failed batch returns to the queue and ends in the queue's DLQ. Use **partial batch responses** to retry only the failed messages. Make handlers **idempotent**.
- **Versions and aliases.** Publish an immutable **version** and point an **alias** (`live`) at it. An alias can split traffic by weight, which gives a canary. CodeDeploy can shift traffic step by step, with alarms and automatic rollback.
- **Networking.** A function can run in your VPC, to reach a private database. Use **RDS Proxy** to pool connections. Hundreds of environments that each open a connection can exhaust a database.
- **Permissions.** The **execution role** is the identity of the function. Give it only the actions it needs. The *resource policy* controls who may invoke it.
- **Packaging.** A ZIP, or a container image of up to 10 GB. Layers share libraries.

A Java handler for an SQS trigger is in the coding questions below.

## ECS and Fargate {#ecs}

**Amazon ECS** is the container orchestrator of AWS itself (the third scene):

- **Task definition.** The blueprint of a task. It lists the container images, CPU and memory, ports, environment variables, **secrets** from Secrets Manager or Parameter Store, log settings, a health check, and **two roles**.
  - The **task execution role** lets ECS pull the image, read the secrets and write the logs.
  - The **task role** is what your application uses to call AWS services.
- **Task and service.** A **task** is a running copy of a definition. A **service** keeps the wanted number of tasks running and replaces failed ones. It registers them with a load balancer target group and handles deployments.
- **Cluster and capacity.** The cluster groups the capacity.
  - **Fargate** runs each task on AWS-managed compute. You choose vCPU and memory. There are no nodes to patch.
  - The **EC2 launch type** uses your own instances (with a capacity provider and an ASG). Use it for GPUs, special sizes, or a large steady load where it is cheaper.
- **Networking.** The `awsvpc` mode gives each task its own network interface and security group. So a task is a full citizen of the VPC, and the load balancer reaches it by IP.
- **Scaling.** **Service Auto Scaling** uses target tracking on CPU, memory or ALB requests per target, plus scheduled actions.
- **Deployments.** The default is a **rolling update** (minimum healthy and maximum percent). A **circuit breaker** rolls back a deployment that cannot become healthy. **CodeDeploy** adds **blue-green and canary** releases, with traffic shifting and alarms ([deployment strategies](lesson:deployment-strategies#blue-green)).
- **Service Connect** and **Cloud Map** give service discovery and simple service-to-service networking inside the cluster.
- **Fargate trade-offs.** There is nothing to patch, and billing is per second. But there are no privileged containers or host access, no DaemonSets, and a fixed set of CPU and memory sizes. The price per vCPU is higher than for well-used EC2.

## EKS {#eks}

**Amazon EKS** runs Kubernetes. AWS operates the **control plane** (the API server and etcd) across several AZs ([Kubernetes](lesson:kubernetes)):

- **Data plane options.**
  - **Managed node groups**: EC2 nodes whose lifecycle AWS handles.
  - **Karpenter**: adds the right nodes just in time and consolidates them. It often cuts the cost.
  - **Fargate profiles**: one micro-VM for each pod, with limits.
- **AWS integration.** The **AWS Load Balancer Controller** turns Ingress and Service objects into ALBs and NLBs. The **EBS and EFS CSI drivers** provide storage. **CoreDNS, kube-proxy and the VPC CNI** are managed add-ons.
- **Pod permissions.** **IRSA** (IAM roles for service accounts) or the newer **EKS Pod Identity** let one pod assume one specific IAM role. There is no node-wide permission and there are no keys ([IAM](lesson:aws-service-map#security)).
- **Upgrades.** Each Kubernetes version is supported for a limited time. Plan regular upgrades of the control plane, the nodes and the add-ons.
- **When to choose EKS.** The team already runs Kubernetes, needs its ecosystem (Helm, operators, GitOps with Argo CD), runs on several clouds, or needs its flexibility.
- **When to choose ECS.** You want the simplest AWS-native way to run containers, and you do not need Kubernetes.

| | **ECS** | **EKS** |
| --- | --- | --- |
| Model | AWS-specific tasks and services. | The standard Kubernetes API. |
| Learning curve | Gentle. | Steep. |
| Control plane cost | None. | An hourly fee for each cluster. |
| Portability | AWS only. | The same objects work elsewhere. |
| Ecosystem | AWS tools. | Helm, operators, Argo CD and service meshes. |
| Operations | Less. | More (add-ons, upgrades, nodes). |

## Running Spring Boot on these {#spring-boot}

- **Containers.** Build a small image (a layered JAR or Jib, on a slim JRE base) and tag it by commit ([Docker](lesson:docker)). Push it to **ECR** with image scanning on.
- **JVM in a container.** Use `-XX:MaxRAMPercentage=75`, so the heap follows the container memory limit. Size CPU and memory so garbage collection and the JIT have room. An `-Xmx` larger than the limit gets the process killed.
- **Health and shutdown.** Expose Actuator `/actuator/health/readiness` and `liveness` for the ALB, ECS or Kubernetes probes. Set `server.shutdown=graceful`. Keep the stop timeout longer than the shutdown phase ([observability](lesson:spring-observability)).
- **Configuration.** Take it from environment variables, or from **Parameter Store or Secrets Manager** (ECS injects it, or Spring Cloud AWS reads it). Never bake it into the image.
- **AWS access.** The SDK uses the task or pod role automatically ([SDK credentials](lesson:aws-service-map#java)).
- **Logging.** Write JSON to standard output and let the platform ship it to CloudWatch Logs. Add a correlation id and the trace context.
- **Lambda.** Use Spring Cloud Function or a plain handler with SnapStart, and keep init small.

## Cost levers {#cost}

- **Graviton** instances and Fargate ARM tasks. They are typically about 20 percent cheaper for similar performance.
- **Right-size** with Compute Optimizer and real CPU and memory data. Most services are oversized.
- **Savings Plans** (compute) for the steady baseline. They also cover Fargate and Lambda. **Spot** for stateless workers, CI runners and batch.
- **Scale in at night** for non-production, with scheduled scaling. Use Karpenter consolidation on EKS.
- **Lambda.** Tune the memory, because a higher setting can be both faster and cheaper. Avoid idle polling. Compare with a container for steady high volume.
- Watch the **non-compute** costs that come with compute: NAT gateway traffic, cross-AZ data transfer and load balancer hours ([cost and FinOps](lesson:cloud-basics#cost)).

## In a bank {#bank}

- **Hardened images.** Golden AMIs and approved base images sit in a private ECR. A pipeline builds them, and they are scanned (Inspector, image scanning) and signed. Nobody pulls directly from public registries.
- **No SSH, no hand-built servers.** Access goes through Session Manager, with logging. Instances are immutable: you replace them, you do not patch them by hand. Patching means rebuilding the image.
- **IMDSv2 required.** EBS volumes are **encrypted** with customer-managed KMS keys. Security groups are closed by default. Workloads run only in private subnets.
- **Least-privilege roles** for each task, pod or function, with permission boundaries and service control policies as guardrails ([accounts](lesson:aws-service-map#accounts)).
- **Controlled release.** A pipeline does a rolling or canary deployment, with approvals and automatic rollback ([CI/CD](lesson:cicd-fundamentals)). There is a record of which image runs where.
- **Resilience.** At least two AZs, a tested failover, capacity for N+1, and a plan for the loss of a region ([availability](lesson:cloud-basics#availability)).
- **Compliance and tenancy.** Dedicated tenancy or hosts where licensing or policy demand it. An approved list of instance and runtime options. Tags for ownership and cost.

Try it in the lab: [Auto Scaling behind a load balancer](lab:aws-autoscaling-alb).

## Cheat sheet {#cheatsheet}

| Need | Choice |
| --- | --- |
| Full control, special hardware | EC2 |
| A new containerised service with the least operations | ECS on Fargate |
| Kubernetes skills and ecosystem | EKS (Karpenter for nodes) |
| Event-driven, spiky, glue | Lambda |
| A simple web app from source or image | App Runner |
| Large queued batch | AWS Batch on Spot |
| Fleet release | A new AMI, a launch template, an instance refresh |
| Scaling | Target tracking, and scheduled for known peaks |
| Java cold start | SnapStart, provisioned concurrency, lean init |
| AWS access from a container | Task role (ECS), IRSA or Pod Identity (EKS), execution role (Lambda) |
| Cost | Graviton, right-size, Savings Plans, Spot, scale in |
| Security | IMDSv2, encrypted EBS, Session Manager, private subnets, signed images |

## Interview questions {#questions}

### [basic] How do you choose between EC2, containers and Lambda? {#choose-q}

Choose by how much control you want and how much operating work you accept.

- **Lambda** for event-driven, spiky or low-volume work, with no servers, within its limits.
- **Containers on ECS Fargate** (or EKS, if the team uses Kubernetes) for long-running services with the least operations.
- **EC2** when you need control of the machine: special hardware, licences, a custom kernel or software, or a large steady load where it is cheaper.

The default for a new service is a container on Fargate, with Lambda around it for events.

### [basic] What is an AMI and a launch template? {#ami-q}

An AMI is the machine image an instance starts from: the operating system and the software baked into it.

A launch template records everything needed to launch an instance: the AMI, the instance type, the IAM role, security groups, user data and metadata options. It is versioned.

An Auto Scaling group uses a launch template to create identical instances. So a release means a new AMI and a new template version.

### [basic] What is an Auto Scaling group? {#asg-q}

It is a managed fleet of instances made from a launch template. It has a minimum, desired and maximum size, and it spreads across availability zones.

It replaces unhealthy instances and registers them with a load balancer. It scales in and out by policies such as target tracking on CPU or request count. It is how EC2 gets elasticity and self-healing.

### [basic] What is the difference between On-Demand, Savings Plans and Spot? {#purchasing-q}

- **On-Demand** is full price with no commitment.
- **Savings Plans** (and Reserved Instances) give a large discount if you commit to steady usage for one or three years.
- **Spot** is spare capacity at a deep discount. AWS can take it back with two minutes' notice, so it suits stateless, fault-tolerant work.

A typical fleet uses Savings Plans for the baseline, On-Demand for peaks and Spot for work that can be interrupted.

### [basic] What is AWS Lambda and what are its main limits? {#lambda-q}

Lambda runs a function in response to events. It scales automatically, down to zero when idle. You pay per request and per GB-second, and you manage no servers.

The main limits are:

- A 15-minute maximum run time.
- 128 MB to 10 GB of memory, with CPU in proportion.
- A 6 MB synchronous payload.
- An account concurrency limit.
- Cold starts.

It is a poor fit for long-running or steady high-volume processing.

### [basic] What is the difference between ECS and EKS? {#ecs-eks-q}

ECS is the simpler container orchestrator of AWS, with tasks and services and no control plane charge.

EKS is managed Kubernetes. It gives the standard API, a large ecosystem and portability, but it is more complex and has an hourly cluster fee.

Choose ECS for the simplest AWS-native route. Choose EKS when the team already uses Kubernetes, or needs its ecosystem or multi-cloud portability. Both can run on Fargate or on EC2.

### [intermediate] What is a cold start and how do you reduce it for a Java Lambda? {#cold-start-q}

A cold start happens when no warm environment is free. Lambda creates one, downloads the code, starts the JVM and runs the initialisation. For a Java framework that can take seconds.

Ways to reduce it:

- **SnapStart**, which restores a snapshot of the initialised function.
- **Provisioned concurrency**, which keeps environments ready.
- A smaller package and fewer dependencies.
- Lazy initialisation, and no classpath scanning.
- A lighter framework: Spring Cloud Function, Micronaut or Quarkus.
- A GraalVM native image.

Keep clients in static fields, so warm calls are fast.

### [intermediate] How does Lambda scale and how do you protect a database behind it? {#lambda-scale-q}

Lambda adds environments as concurrent requests arrive. With SQS it scales with the queue length. Hundreds of concurrent functions can exhaust the connections of a database.

Protect the database with:

- Reserved concurrency, to cap the function.
- A small SQS batch size and the maximum concurrency setting on the event source.
- RDS Proxy, for connection pooling.
- Idempotent handlers, so retries are safe.

### [intermediate] What is the difference between the ECS task role and the task execution role? {#task-role-q}

The **task execution role** is used by ECS itself to set the task up. It pulls the image from ECR, fetches the secrets that are injected into the container, and writes logs to CloudWatch.

The **task role** is the identity of your application code inside the container. It is used when the code calls AWS services such as S3 or DynamoDB.

They have separate policies. The task role should have only what the application needs.

### [intermediate] How does a pod on EKS get AWS permissions? {#irsa-q}

Through IAM roles for service accounts (IRSA) or EKS Pod Identity. A Kubernetes service account is linked to an IAM role. The pod gets temporary credentials for that role through the credential chain of the SDK.

Each workload gets its own role, so there is no node-wide permission and no stored key. The alternative is the instance role of the node. That would give every pod on the node the same access.

### [intermediate] How do you deploy a new version to an EC2 Auto Scaling fleet without downtime? {#asg-deploy-q}

Build a new AMI in the pipeline. Create a new launch template version. Start an instance refresh with:

- A minimum healthy percentage.
- An instance warm-up that fits the JVM.
- Automatic rollback on an alarm.

The group replaces instances in batches. Each new instance must pass the load balancer health check before the next batch starts. A deregistration delay lets in-flight requests finish. For blue-green, use a second group or CodeDeploy.

### [intermediate] A rolling update of an ECS service keeps failing. What do you check? {#ecs-deploy-q}

Look at the service events and the reason the task stopped. Typical causes:

- A health check that fails: a wrong path, or a start-up time longer than the grace period.
- The container is killed for using too much memory. Check the JVM heap settings against the limit.
- The execution role is not allowed to pull the image or read a secret.
- A security group or subnet blocks the load balancer or a dependency.
- Not enough capacity.

The deployment circuit breaker can roll the service back. The logs in CloudWatch show the application error.

### [intermediate] Why use Fargate, and when would you choose ECS on EC2 instead? {#fargate-q}

Fargate removes the nodes. There is nothing to patch, scale or secure at the host level. Billing is per task, and each task is isolated. It fits most web services and workers.

Choose EC2 capacity for:

- GPUs, special instance types or special storage.
- Privileged containers or host-level tools.
- A large, steady, well-packed load, where the lower unit price pays for the extra work.

### [intermediate] How do you size a JVM in a container? {#jvm-q}

Set the container memory limit. Make the heap a fraction of it with `-XX:MaxRAMPercentage`, about 70 to 75 percent. That leaves room for metaspace, thread stacks, direct buffers and the OS.

A heap larger than the limit gets the container killed by the out-of-memory killer. Give enough CPU for garbage collection and JIT compilation. With very low CPU, start-up and pause times suffer. Load-test with the real limits, and watch container memory, not only the heap.

### [deep] Design the compute layer for a payment platform with a steady API, a spiky batch and event handlers. {#design-q}

Use a different compute type for each of the three workloads:

1. **The API** runs as containers on ECS Fargate (or EKS, if the organisation runs Kubernetes). It spans three AZs behind an ALB.
   - Service auto scaling works on requests per target, with a minimum of three tasks for availability.
   - Each service has its own task role. Health checks use the readiness endpoint.
   - A canary deployment through CodeDeploy has alarms and automatic rollback.
2. **The nightly batch** runs on AWS Batch or as scheduled ECS tasks on Spot, with checkpoints. An interruption only delays it.
3. **The event handlers** are Lambda functions on SQS. They use partial batch responses, reserved concurrency to protect the database, and idempotent processing.

Around all three: images come from a private ECR with scanning and signing. Instances use Graviton. Savings Plans cover the steady part. A pipeline deploys everything, with the approvals and audit evidence that a bank needs.

### [deep] How would you migrate a fleet of long-running Java applications from VMs to containers on AWS? {#migration-q}

1. **Assess** each application: how stateless it is, its configuration, start-up time, storage and dependencies.
2. **Containerise the simplest first.** Externalise configuration. Add health endpoints, graceful shutdown and logging to standard output. Build the image in a pipeline and push it to ECR.
3. **Start in non-production** on ECS Fargate or EKS. Run both versions side by side with weighted routing. Move traffic gradually with a canary. Keep the old environment for a fast rollback.
4. **Replace local state** with shared services: sessions in Redis, files in S3. Size the JVM for the container limits. Update monitoring and runbooks.

Applications that cannot be containerised yet can be rehosted on EC2 with an Auto Scaling group as a first step.

### [deep] Compare Karpenter with the Cluster Autoscaler on EKS. {#karpenter-q}

The **Cluster Autoscaler** scales pre-defined node groups up and down according to pending pods. Each group has a fixed instance type, so your choices are limited by how you set the groups up.

**Karpenter** looks at what the pending pods really need (CPU, memory, zone, architecture). It launches the best-fitting instance directly, from a wide range of types and purchase options, including Spot. It also consolidates and removes underused nodes.

So it starts nodes faster, packs workloads more tightly and usually reduces cost, with less node-group management.

### [coding] Write an ECS Fargate task definition for a Spring Boot service with a secret, logging and a health check. {#coding-ecs}

```json
{
  "family": "payments",
  "requiresCompatibilities": ["FARGATE"],
  "networkMode": "awsvpc",
  "cpu": "512",
  "memory": "1024",
  "runtimePlatform": { "cpuArchitecture": "ARM64", "operatingSystemFamily": "LINUX" },
  "executionRoleArn": "arn:aws:iam::111122223333:role/payments-execution",
  "taskRoleArn": "arn:aws:iam::111122223333:role/payments-task",
  "containerDefinitions": [
    {
      "name": "payments",
      "image": "111122223333.dkr.ecr.ap-southeast-1.amazonaws.com/payments:4f2a9c1",
      "essential": true,
      "portMappings": [{ "containerPort": 8080 }],
      "environment": [
        { "name": "JAVA_TOOL_OPTIONS", "value": "-XX:MaxRAMPercentage=75" },
        { "name": "SPRING_PROFILES_ACTIVE", "value": "prod" }
      ],
      "secrets": [
        { "name": "DB_PASSWORD", "valueFrom": "arn:aws:secretsmanager:ap-southeast-1:111122223333:secret:payments/db-AbC123:password::" }
      ],
      "healthCheck": {
        "command": ["CMD-SHELL", "curl -f http://localhost:8080/actuator/health/liveness || exit 1"],
        "interval": 15, "timeout": 5, "retries": 3, "startPeriod": 60
      },
      "stopTimeout": 40,
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/payments",
          "awslogs-region": "ap-southeast-1",
          "awslogs-stream-prefix": "app"
        }
      }
    }
  ]
}
```

Explain these points:

- The **image tag is a commit hash**, not `latest`. So you always know what runs.
- The **execution role** lets ECS pull the image and read the secret. The **task role** is what the application uses to call AWS.
- The password is injected from Secrets Manager. It never appears in the definition.
- `MaxRAMPercentage` sizes the heap from the 1 GiB limit.
- The health check has a `startPeriod` long enough for the JVM to start.
- `stopTimeout` gives the application time to shut down gracefully, together with `server.shutdown=graceful`.
- ARM64 selects Graviton, for a lower price.
- Logs go to CloudWatch through the `awslogs` driver.

### [coding] Write a Lambda handler in Java for an SQS trigger that returns partial batch failures. {#coding-lambda}

```java
import com.amazonaws.services.lambda.runtime.Context;
import com.amazonaws.services.lambda.runtime.RequestHandler;
import com.amazonaws.services.lambda.runtime.events.SQSBatchResponse;
import com.amazonaws.services.lambda.runtime.events.SQSEvent;

import java.util.ArrayList;
import java.util.List;

public class PaymentHandler implements RequestHandler<SQSEvent, SQSBatchResponse> {

    // created once per execution environment, reused by warm invocations
    private static final PaymentProcessor PROCESSOR = PaymentProcessor.create();

    @Override
    public SQSBatchResponse handleRequest(SQSEvent event, Context context) {
        List<SQSBatchResponse.BatchItemFailure> failures = new ArrayList<>();

        for (SQSEvent.SQSMessage message : event.getRecords()) {
            try {
                PROCESSOR.process(message.getMessageId(), message.getBody());   // idempotent by message id
            } catch (Exception e) {
                context.getLogger().log("failed " + message.getMessageId() + ": " + e);
                failures.add(new SQSBatchResponse.BatchItemFailure(message.getMessageId()));
            }
        }
        return new SQSBatchResponse(failures);        // only these messages return to the queue
    }
}
```

Explain these points:

- The event source mapping must have `ReportBatchItemFailures` enabled. Then Lambda deletes the messages that succeeded and returns **only the failed ones** to the queue. Without it, the whole batch is retried.
- After the queue's `maxReceiveCount`, failed messages move to the dead-letter queue.
- The processor is in a **static field**. So the initialisation (clients, connection pool) happens once for each environment, not on every call.
- The processing is **idempotent** by message id, because SQS delivers at least once.
- The SQS visibility timeout must be longer than the function timeout.
- SnapStart and a small set of dependencies keep the cold start low.

### [coding] Write a CloudFormation launch template and Auto Scaling group with target tracking and a rolling instance refresh. {#coding-asg}

```yaml
Resources:
  PaymentsTemplate:
    Type: AWS::EC2::LaunchTemplate
    Properties:
      LaunchTemplateName: payments
      LaunchTemplateData:
        ImageId: '{{resolve:ssm:/golden-ami/payments/latest}}'      # the approved, patched AMI
        InstanceType: m7g.large                                     # Graviton
        IamInstanceProfile: { Arn: !GetAtt PaymentsInstanceProfile.Arn }
        SecurityGroupIds: [!Ref PaymentsSecurityGroup]
        MetadataOptions: { HttpTokens: required, HttpEndpoint: enabled }   # IMDSv2 only
        BlockDeviceMappings:
          - DeviceName: /dev/xvda
            Ebs: { VolumeSize: 30, Encrypted: true, KmsKeyId: !Ref DataKey }

  PaymentsGroup:
    Type: AWS::AutoScaling::AutoScalingGroup
    Properties:
      MinSize: '2'
      MaxSize: '8'
      DesiredCapacity: '2'
      VPCZoneIdentifier: [!Ref PrivateSubnetA, !Ref PrivateSubnetB]
      LaunchTemplate:
        LaunchTemplateId: !Ref PaymentsTemplate
        Version: !GetAtt PaymentsTemplate.LatestVersionNumber
      TargetGroupARNs: [!Ref PaymentsTargetGroup]
      HealthCheckType: ELB
      HealthCheckGracePeriod: 120                                   # time for the JVM to start
    UpdatePolicy:
      AutoScalingRollingUpdate:
        MinInstancesInService: '2'
        MaxBatchSize: '1'
        PauseTime: PT5M
        WaitOnResourceSignals: false

  CpuPolicy:
    Type: AWS::AutoScaling::ScalingPolicy
    Properties:
      AutoScalingGroupName: !Ref PaymentsGroup
      PolicyType: TargetTrackingScaling
      TargetTrackingConfiguration:
        PredefinedMetricSpecification: { PredefinedMetricType: ASGAverageCPUUtilization }
        TargetValue: 60
```

Explain these points:

- The AMI id comes from a Parameter Store entry that the image pipeline updates. So a new approved image reaches the fleet through the template.
- **IMDSv2 is required**, and the root volume is encrypted with a customer-managed key.
- The group spans two private subnets in two AZs. Min 2 gives availability and max 8 caps the cost.
- `HealthCheckType: ELB` replaces instances whose application is unhealthy. The grace period matches the start-up time.
- The rolling update replaces one instance at a time and keeps at least two in service.
- The target tracking policy holds average CPU near 60 percent.
