---
title: Cloud basics — models, regions, elasticity and shared responsibility
nav: Cloud basics
slug: cloud-basics
summary: What cloud computing is and why teams use it, IaaS, PaaS, FaaS and SaaS, public, private, hybrid and multi-cloud, regions, availability zones and edge locations, high availability and disaster recovery with RTO and RPO, elasticity and auto scaling, the shared responsibility model, identity and least privilege, cost and FinOps, cloud-native design and lock-in, migration strategies, and what a bank must consider, with AWS first and Azure and Google Cloud equivalents, examples and interview questions.
tags: [Cloud, AWS, Azure, GCP, IaaS, PaaS, High availability, Elasticity, Security]
order: 53
topic: Cloud / Basics
updated: 2026-11-30
subnav: true
---

"The cloud" is somebody else's data centre, rented by the hour and controlled with an API. That one sentence hides the real change. Infrastructure becomes **software you call**. Capacity becomes **elastic**. And you pay for **use**, not for ownership.

Interviewers ask questions like these:

- What are the service models?
- What are a region and an availability zone?
- How do you make a system highly available?
- What does elasticity mean?
- Who is responsible for what?
- How do identities and permissions work?
- How do you control cost?
- Why is the cloud attractive, and what are its risks?

The examples use **AWS** first, with the Azure and Google Cloud names beside it. Play the four scenes: service models, regions and zones, elasticity, and shared responsibility.

```demo
name: cloud-walk
```

> **One sentence to remember:** *Rent capacity on demand through an API, spread it across zones, scale it with the load, give each identity the least privilege it needs, and remember that you secure what you put in the cloud.*

## What makes it "cloud" {#what}

The US standards body NIST lists five essential characteristics:

1. **On-demand self-service.** You create resources yourself with a console, a CLI or an API, with no ticket.
2. **Broad network access.** Everything is available over the network, through standard protocols.
3. **Resource pooling.** The provider serves many customers (multi-tenant) from shared hardware, with isolation between them.
4. **Rapid elasticity.** Capacity grows and shrinks quickly, often automatically.
5. **Measured service.** Use is metered and billed, so **cost follows consumption**.

Teams move to the cloud for these reasons:

- **Speed.** A server takes minutes instead of weeks.
- **Elasticity.** You handle peaks without owning peak capacity.
- **Global reach.**
- **Managed services.** A large catalogue of ready services, such as databases, queues and machine learning.
- **A different kind of cost.** A big up-front **capital expense** becomes an **operating expense**.

The costs are real too. The bills can surprise you. The security model is new. You need new skills. And you depend on the provider to some degree.

## Service models {#models}

The models differ in **how much the provider manages for you**. This is the first scene.

| Model | You manage | The provider manages | AWS example | Azure / GCP |
| --- | --- | --- | --- | --- |
| **IaaS** (infrastructure) | The OS, runtime, application, data and patches. | Hardware, network and virtualisation. | EC2, EBS, VPC | Virtual Machines / Compute Engine |
| **PaaS** (platform) | The application and its settings. | The OS, runtime, scaling and patching. | Elastic Beanstalk, App Runner, RDS (managed database) | App Service / App Engine, Cloud Run |
| **FaaS / serverless** | A function and its triggers. | Servers, scaling (down to zero) and availability. | Lambda, Fargate for containers | Azure Functions / Cloud Functions |
| **SaaS** (software) | Users, data and configuration. | The whole application. | WorkMail, Amazon Connect (examples) | Microsoft 365 / Google Workspace |

The rule of thumb is that **the higher up you go, the less you operate and the less you control**. A managed service, such as RDS instead of a database on EC2, usually costs more per unit. But it saves a lot of operating work, so it is normally the right default for a team that should build features.

**Containers** sit between IaaS and PaaS. You run them on a managed orchestrator such as EKS, AKS or GKE (see [Kubernetes](lesson:kubernetes)), or on a serverless runtime such as Fargate or Cloud Run.

## Deployment models {#deployment-models}

- **Public cloud.** Shared infrastructure from a provider such as AWS, Azure or Google Cloud. It is the usual choice.
- **Private cloud.** Cloud-style infrastructure used by one organisation, in its own data centre or on dedicated hosting. The reason is control or regulation. OpenShift or OpenStack on-premises is a common example.
- **Hybrid cloud.** On-premises systems and the public cloud work together over a private link (AWS Direct Connect, Azure ExpressRoute). Banks often use it, because the core systems stay in their own data centres.
- **Multi-cloud.** More than one public provider. The reasons are regulation, resilience or one best-of-breed service. The costs are more complexity, duplicated skills and a **lowest-common-denominator** design. Using several clouds *to avoid* lock-in often costs more than the lock-in it avoids.

## Regions, zones and the edge {#regions}

Geography decides latency, availability and your legal position. This is the second scene.

- A **region** is a geographic area with several groups of data centres, for example `ap-southeast-1` (Singapore) or `ap-southeast-3` (Jakarta). Services and prices differ by region. **Your data stays in the region** you choose, unless you copy it.
- An **availability zone (AZ)** is one or more separate data centres in a region. Each has its own power, cooling and network, and fast private links join them. Zones fail **independently**, so spreading across them survives the loss of one data centre.
- **Edge locations** belong to a CDN such as CloudFront, Azure Front Door or Cloud CDN. They cache content close to users, and they also absorb attacks.
- **Latency.** Put compute near the users and near the data. A call across regions adds tens to hundreds of milliseconds.
- **Data residency and sovereignty.** Choosing a region is also a legal choice. This matters in a bank (see below).

## High availability and disaster recovery {#availability}

**High availability (HA)** means the system keeps working when a component fails. **Disaster recovery (DR)** means restoring service after a large failure, such as the loss of a whole region. Two numbers define a DR plan:

| Term | What it means | Example |
| --- | --- | --- |
| **RTO** (recovery time objective) | How long the service may be down. | "Back within 1 hour." |
| **RPO** (recovery point objective) | How much data you may lose, measured in time. | "Lose at most 5 minutes of data." |

A lower RTO and RPO cost more. The common patterns, from the cheapest to the fastest, are:

| Pattern | What runs in the second region | RTO | Cost |
| --- | --- | --- | --- |
| **Backup and restore** | Only backups. | Hours. | Lowest. |
| **Pilot light** | The data is copied, and a minimal core of services is switched off. | Tens of minutes. | Low. |
| **Warm standby** | A scaled-down full copy. | Minutes. | Medium. |
| **Active-active** | Full capacity in both regions. | Near zero. | Highest, and the data design is hard. |

Inside one region, the standard HA design has these parts:

- Two or three AZs.
- A load balancer across them.
- Stateless app instances in an auto scaling group.
- A database with a **multi-AZ standby** (RDS Multi-AZ or Aurora).

Remove single points of failure, use **health checks**, and combine this with [resilience patterns](lesson:microservice-resilience). **Test the failover.** A plan that nobody has tried is only a hope.

## Elasticity and scaling {#elasticity}

- **Vertical scaling (scale up)** means a bigger machine. It is simple, but it has a ceiling and needs a restart.
- **Horizontal scaling (scale out)** means more machines behind a load balancer. It needs a **stateless** app, with session state in a shared store such as Redis and files in object storage. It has no practical ceiling.
- **Auto scaling** means a group adds or removes instances by a **policy**. A policy can be target tracking at 70 percent CPU, a schedule (before the salary-day peak), or a queue length. This is the third scene. Set a minimum for availability. Set a maximum, so a bug cannot create a bill without limit.
- **Elasticity** is the *property* that capacity follows load. **Scalability** is the *ability* to handle more load. A system can scale and still not be elastic, for example when it needs a manual change.
- Scale the **whole path**. A database is often the next bottleneck, so use read replicas, caching, or a database that scales (DynamoDB, Aurora).

## Shared responsibility {#responsibility}

The provider and the customer split the security work. This is the fourth scene.

| | Provider ("security **of** the cloud") | Customer ("security **in** the cloud") |
| --- | --- | --- |
| Always | Buildings, hardware, network, hypervisor, and the software of the managed service. | Your identities, your data, your configuration and your access rules. |
| IaaS adds to the customer | | Guest OS patches, firewall rules and application security. |
| PaaS and SaaS | More falls to the provider. | Still always: **data, identities and configuration**. |

The practical lesson is that most real cloud incidents are **customer misconfigurations**. Examples are a public storage bucket, an open security group, a leaked access key and a role with too many permissions. They are not break-ins at the provider.

## Identity and access (IAM) {#iam}

In the cloud, identity controls access, and not only the network position:

- **Principals.** There are users (people), **roles** and groups. A role is an identity that a service or a person *assumes* for a short time. Prefer **roles with temporary credentials** to long-lived access keys. A service on EC2, ECS or EKS gets its role automatically and needs **no key in the code or the configuration**.
- **Policies.** A policy is a JSON document. It says who may do which **actions** on which **resources**, under which **conditions**. The default is **deny**, and an explicit deny always wins.
- **Least privilege.** Grant only what a job needs, on specific resources, and review it. Avoid `"Action": "*"` and `"Resource": "*"`.
- **People.** Use single sign-on through the company identity provider and **multi-factor authentication**. Allow no shared accounts, and no daily use of the root account. See [authentication and authorisation](lesson:authn-authz).
- **Multiple accounts.** Keep separate accounts for production, testing and shared tooling (AWS Organizations, Azure management groups, GCP projects and folders). This limits the **blast radius** and makes permissions easier to reason about.
- **Encryption.** Encrypt data at rest and in transit. Keep the keys in a key management service (KMS) and manage them under a policy. See [cryptography](lesson:cryptography).
- **Audit.** Log every API call (CloudTrail, Azure Activity Log, Cloud Audit Logs), and send the logs to a protected, separate place.

## Networking in one minute {#networking}

A **VPC** (virtual private cloud, a VNet in Azure) is your private network inside a region. It is divided into **subnets**. A public subnet has a route to the internet, and a private subnet has none. **Security groups** are stateful firewalls attached to instances. Network ACLs filter whole subnets.

App servers and databases sit in **private subnets**. The load balancer is the only public entry point. A NAT gateway lets private servers reach out. A private link or a VPN connects to the company data centre. VPC endpoints let services reach managed services such as S3 without crossing the public internet.

## Managed building blocks {#services}

| Need | AWS | Azure | Google Cloud |
| --- | --- | --- | --- |
| virtual machines | EC2 | Virtual Machines | Compute Engine |
| containers on Kubernetes | EKS | AKS | GKE |
| serverless containers | Fargate, App Runner | Container Apps | Cloud Run |
| functions | Lambda | Functions | Cloud Functions |
| object storage | S3 | Blob Storage | Cloud Storage |
| relational database | RDS, Aurora | Azure SQL, Database for PostgreSQL | Cloud SQL, AlloyDB |
| NoSQL | DynamoDB | Cosmos DB | Firestore, Bigtable |
| messaging | SQS, SNS, Kinesis, MSK | Service Bus, Event Hubs | Pub/Sub |
| identity | IAM | Entra ID and Azure RBAC | Cloud IAM |
| monitoring | CloudWatch | Azure Monitor | Cloud Monitoring |

A later lesson walks through the AWS services in more detail.

## Cost and FinOps {#cost}

The cloud makes spending **easy and fast**, so cost needs a habit. The habit is called **FinOps**:

- **Pricing models.** On-demand means you pay by the second or hour. **Reserved instances or savings plans** mean you commit for one or three years and get a large discount. **Spot** means spare capacity at a big discount that the provider may take back. Spot suits batch work and stateless workers.
- **Right-sizing.** Most instances are too big. Look at the real CPU and memory use.
- **Turn off what is idle**, such as development environments at night. Set **lifecycle rules** that move old data to cheaper storage. Delete unattached disks and old snapshots.
- **Hidden costs.** Watch **data transfer** out of a region or to the internet, traffic between AZs, NAT gateway processing, the volume of logs and metrics, and idle load balancers.
- **Tag** every resource with the team, service and environment, so that costs can be assigned. Set **budgets and alerts** for each account.
- **Cost is a property of the architecture.** A design that needs ten cross-region calls for each request has a bill problem as well as a latency problem.

## Cloud-native design and lock-in {#cloud-native}

**Cloud-native** means designing to use the strengths of the cloud:

- Small, stateless services that scale out.
- **Configuration in the environment** (the twelve-factor approach).
- Health checks.
- Automation of everything (see [CI/CD](lesson:cicd-fundamentals)).
- **Infrastructure as code.**
- Observability ([metrics, logs and traces](lesson:spring-observability)).
- Failures treated as normal.

Moving an old app unchanged to a VM ("lift and shift") works, but you get little of the benefit.

**Lock-in** is the cost of leaving a provider. Managed services are convenient and proprietary, so some lock-in is the price of the convenience. Manage it on purpose:

- Keep the business logic portable: standard languages, containers, and standard protocols such as SQL, Kafka or S3-compatible APIs where that is cheap.
- Hide provider-specific code behind an interface.
- **Decide** where lock-in is acceptable, instead of avoiding it at any cost.

## Migration strategies {#migration}

The "6 Rs" describe what to do with each existing application:

| Strategy | What it means |
| --- | --- |
| **Rehost** | Lift and shift to VMs, with little change. |
| **Replatform** | Make small changes to use a managed service, for example move to RDS. |
| **Refactor** | Redesign to be cloud-native. It is the most work and gives the most benefit. |
| **Repurchase** | Replace it with a SaaS product. |
| **Retire** | Switch it off. |
| **Retain** | Leave it where it is, for now. |

Start with a **landing zone**. It is a secure, multi-account base with networking, identity, logging and guardrails. Move low-risk apps first, and learn before you move the critical ones.

## The well-architected view {#well-architected}

AWS, Azure and Google each publish a "well-architected framework". They have similar pillars, and they make a good checklist for reviews: **operational excellence**, **security**, **reliability**, **performance efficiency**, **cost optimisation** and **sustainability**. For each pillar, a review asks what could go wrong and what you have done about it.

## In a bank {#bank}

- **Regulation.** In Singapore, the regulator MAS issues technology risk management and outsourcing guidelines. A financial institution must show that it governs a cloud provider. That means a risk assessment, exit plans, audit rights, incident reporting and control over where data is.
- **Data residency and classification.** Customer data may have to stay in one country or region. So policy restricts the regions, and data is classified (public, internal, confidential) with matching controls.
- **Encryption and keys.** Encrypt everything, with customer-managed keys (KMS or an HSM), key rotation and tight control over who can use a key.
- **Hybrid reality.** Core banking often stays on-premises and connects over private links. So latency, security and the dependency between the two sides are designed in.
- **Guardrails, not tickets.** Preventive controls (service control policies, policy as code) make an insecure setup impossible. Detective controls (continuous compliance checks) find drift. Together they give both speed and evidence.
- **Resilience.** Each service has a documented RTO and RPO, a tested failover and an **exit plan** that says how to leave the provider. Also watch concentration risk, which is depending on one provider for many critical services.
- **Audit.** Central, unchangeable logs of every administrative action. Separation of duties between those who build and those who approve or change production.

Try it in the lab: [Regions, availability zones and failure](lab:cloud-regions-azs).

## Cheat sheet {#cheatsheet}

| Topic | Remember |
| --- | --- |
| characteristics | self-service, network access, pooling, elasticity, measured use |
| models | IaaS (VM) – PaaS (app) – FaaS (function) – SaaS (software); higher means less you manage |
| deployment | public, private, hybrid (common in banks), multi-cloud (costly) |
| geography | region (country level), AZ (separate data centre), edge (CDN) |
| HA | two or more AZs, load balancer, stateless app, multi-AZ database, tested failover |
| DR | RTO (time) and RPO (data); backup, pilot light, warm standby, active-active |
| scaling | scale out needs stateless; auto scaling policy with min and max |
| responsibility | provider secures the cloud, you secure what is in it; misconfiguration is the main risk |
| IAM | roles with temporary credentials, least privilege, default deny, MFA, separate accounts |
| network | VPC, private subnets for apps and data, one public entry point |
| cost | right-size, reserved or savings plans, spot, tags, budgets, watch data transfer |
| cloud-native | stateless, config in the environment, [IaC](lesson:terraform#what), observability, automation |
| migration | rehost, replatform, refactor, repurchase, retire, retain |
| bank | data residency, customer-managed keys, guardrails, exit plan, audit logs |

## Interview questions {#questions}

### [basic] What is cloud computing and what are its main benefits? {#what-q}

Cloud computing is the on-demand use of computing resources from a provider, over the network. The resources are servers, storage, databases, networking and software. You create them through an API, and you are billed by use.

The benefits are:

- **Speed.** Resources appear in minutes.
- **Elasticity.** Capacity follows demand.
- **Pay as you go.** You avoid up-front capital cost.
- **A global footprint.**
- **Managed services.** They remove operating work.

The costs to remember are a different security model, bills that can grow unnoticed, and some dependency on the provider.

### [basic] What are IaaS, PaaS, FaaS and SaaS? {#models-q}

They describe how much the provider manages.

- **IaaS** gives virtual machines, storage and networks. You manage the OS and everything above it (EC2).
- **PaaS** gives a platform where you deploy code. The provider manages the OS, runtime and scaling (Elastic Beanstalk, App Service).
- **FaaS**, or serverless, runs a function on an event, scales to zero and bills per call (Lambda).
- **SaaS** is a finished application that you only use and configure (Microsoft 365).

The higher the level, the less you operate and the less you control.

### [basic] What is the difference between a region and an availability zone? {#region-az-q}

A region is a geographic area, such as Singapore. An availability zone is one or more separate data centres inside a region. Each zone has its own power, cooling and network, and fast links join the zones.

- Spreading an app across zones protects it from the loss of one data centre.
- Spreading across regions protects it from the loss of a whole region. It is also used for latency and for data residency.

### [basic] What does the shared responsibility model mean? {#shared-q}

The provider secures the cloud itself, and you secure what you put in it.

- The provider is responsible for the security **of** the cloud: facilities, hardware, network and the virtualisation layer.
- The customer is responsible for security **in** the cloud: identities and permissions, data, configuration, and, with IaaS, the guest OS and the app.
- The more managed the service, the more the provider covers. But data, identities and configuration always stay with the customer.
- Most incidents come from misconfiguration on the customer side.

### [basic] What is elasticity and how is it different from scalability? {#elasticity-q}

Scalability is the ability to handle a larger load by adding resources. Elasticity is the ability to add and remove resources **automatically** as the load changes, so you do not pay for idle capacity.

A system can be scalable, because you can add servers by hand, without being elastic. Elasticity needs auto scaling, a stateless design and a load balancer.

### [basic] What is the difference between public, private, hybrid and multi-cloud? {#deployment-q}

They differ in who owns the infrastructure and how many providers you use.

- **Public cloud** is shared infrastructure from a provider.
- **Private cloud** is dedicated to one organisation.
- **Hybrid** combines on-premises or private systems with the public cloud over a private connection. It is common where core systems cannot move.
- **Multi-cloud** uses more than one public provider, for regulation, resilience or specific services. The price is more complexity, and you may end up using only the features that all providers share.

### [intermediate] How would you make an application highly available on AWS? {#ha-q}

Use at least two availability zones. Then work through the layers:

1. Put the stateless app instances in an auto scaling group, behind an Application Load Balancer that spans the zones and checks health.
2. Keep state out of the instances: sessions in a shared store, files in S3.
3. Use a database with a synchronous multi-AZ standby, and a managed service that is already regional where possible.
4. Remove single points of failure, such as NAT gateways or a single queue consumer.
5. Set sensible timeouts and retries.
6. Rehearse a zone failure.

For protection against the loss of a region, add a DR design with an RTO and RPO that the business has chosen.

### [intermediate] What are RTO and RPO and how do they drive a DR design? {#rto-rpo-q}

RTO is the longest time the service may be down. RPO is the most data you may lose, measured as time. They come from the business impact. The shorter they are, the more the design costs.

- Backup and restore gives hours of RTO, and an RPO of the last backup.
- Pilot light and warm standby keep replicated data and part of the system in a second region. They give minutes of RTO.
- Active-active gives almost no downtime. It needs careful data replication and conflict handling.

The plan is valid only if the restore or failover is tested.

### [intermediate] Why must an application be stateless to scale horizontally, and where does the state go? {#stateless-q}

When any instance can take any request, a load balancer can add or remove instances freely, and a failed instance loses nothing. State held in the memory or on the disk of one instance ties users to it, and it disappears with the instance.

Move the state out:

- Sessions or tokens go into a shared store such as Redis, or into a signed token.
- Files go into object storage.
- Data goes into a database.
- Work goes into a queue.

See the twelve-factor rule about processes.

### [intermediate] How do you give an application running on AWS access to S3 securely? {#role-q}

Give the workload an **IAM role**. Use an EC2 instance profile, an ECS task role or an EKS service-account role. The role has a policy that allows only the needed actions on the specific bucket or prefix.

- The default credentials provider chain of the SDK gets short-lived credentials from the environment. So no access key is stored in code, configuration or images.
- Add a bucket policy that blocks public access.
- Encrypt the bucket with KMS.
- Use a VPC endpoint, so the traffic does not leave the AWS network.
- Log the access.

### [intermediate] What is the principle of least privilege in the cloud, and how do you apply it? {#least-privilege-q}

Every identity gets only the permissions it needs, on only the resources it needs, for only as long as it needs them.

In practice:

- No wildcards in actions and resources.
- A role for each workload.
- Temporary credentials.
- Separate accounts for each environment.
- Permission boundaries and service control policies as guardrails.
- An access analyser, or last-used data, to find and remove unused permissions.
- Regular reviews.

Start with no access and add permissions. Do not start broad and try to remove them.

### [intermediate] A cloud bill doubled this month. How do you find the cause and prevent it? {#cost-q}

Open the cost explorer and group the cost by service, account, region and tag, to find what changed. The usual causes are:

- Data transfer or NAT gateway traffic.
- A runaway auto scaling group.
- A large volume of logs or metrics.
- Forgotten test environments.
- Unattached storage.

Fix the cause. Then add controls:

- Mandatory tags.
- Budgets with alerts.
- Anomaly detection.
- A maximum size on scaling groups.
- Lifecycle rules.
- Right-sizing.
- Reserved or savings plans for the steady part of the load.

### [intermediate] What is vendor lock-in and how do you handle it? {#lockin-q}

Lock-in is the cost and effort of leaving a provider, because of its proprietary services and APIs. You cannot avoid it completely, because managed services are the main benefit. So handle it on purpose:

- Keep the business logic portable, and separate from provider SDK calls.
- Use containers and open standards (SQL, Kafka, OpenTelemetry) where portability is cheap.
- Decide which services are worth the lock-in.
- Write down an exit plan.
- Do not use multi-cloud only as insurance, because it adds cost and complexity of its own.

### [intermediate] Explain the 6 Rs of cloud migration. {#migration-q}

The six strategies are:

1. Rehost (lift and shift).
2. Replatform (small changes to use managed services).
3. Refactor (redesign for cloud-native).
4. Repurchase (replace with SaaS).
5. Retire (switch off).
6. Retain (leave on-premises).

A portfolio assessment gives each application one of them, by value, risk and effort. The typical practice is to build a landing zone first and migrate low-risk apps to learn. Refactor only the apps where the benefit is worth the cost.

### [deep] Design a highly available, secure, three-tier web application on AWS for a bank. {#design-q}

Start with a multi-account setup, a landing zone and guardrails. Inside a VPC, build three private tiers across at least two AZs:

1. **Web tier.** A public Application Load Balancer with WAF is the only internet entry.
2. **App tier.** Containers on ECS, Fargate or EKS run in private subnets, in an auto scaling group.
3. **Data tier.** A multi-AZ Aurora or RDS database sits in isolated subnets.

Then add the controls:

- Workloads use IAM roles. Secrets come from Secrets Manager. Data is encrypted with customer-managed KMS keys.
- Managed services are reached through VPC endpoints. The company data centre is reached through Direct Connect or a VPN.
- Logs, metrics and traces go to a central, protected account. CloudTrail is on everywhere. Compliance rules are checked continuously.
- DR uses a second region, with the RTO and RPO that the business sets, and a tested failover.
- The infrastructure is code, deployed by a pipeline with approvals. The region choice follows the data residency rules.

### [deep] How do you secure a cloud environment against the most common breaches? {#secure-q}

The common causes are on the customer side: public storage, roles with too many permissions, leaked keys, unpatched VMs and open ports. Answer with three kinds of control.

1. **Preventive controls.** Block public access at the account level. Use service control policies. Use no long-lived keys. Use MFA and SSO for people. Make security groups closed by default.
2. **Detective controls.** Use a configuration compliance service, GuardDuty or an equivalent for threats, central audit logs, vulnerability scanning and alerts on root use.
3. **Process.** Keep the infrastructure in code, so a review and a pipeline check every change. Encrypt data and manage keys carefully. Segment accounts and networks. Practise incident response, including how to revoke an exposed credential.

### [deep] When would you choose serverless over containers or VMs, and what are the trade-offs? {#serverless-q}

Choose serverless for event-driven, spiky or low-volume work, glue code, and APIs without steady traffic. There are no servers to manage, it scales to zero, and you pay by use.

The trade-offs are:

- Cold starts. They matter for JVM functions, and SnapStart or native images can reduce them.
- Limits on execution time and memory.
- Harder local testing.
- Many small functions to observe and deploy.
- Coupling to the provider.

Steady, high-volume or long-running work is often cheaper and simpler on containers or VMs. A team that already runs Kubernetes may prefer to stay there.

### [deep] How would you design for failure of a single AZ or a whole region? {#failure-q}

For a zone:

- Spread every tier over at least two zones, with health checks.
- Make sure the remaining zones can carry the full load (capacity for N+1).
- Use a multi-AZ database with automatic failover.
- Avoid anything zonal that is a single point of failure.

For a region:

- Choose an RTO and an RPO.
- Replicate the data, with cross-region replicas, backups or global tables.
- Keep the infrastructure as code, so the second region can be created or scaled up fast.
- Route users with health-checked DNS.
- **Test** the failover regularly.
- Check shared dependencies, such as the identity provider or a global control plane, which can fail across regions.

### [coding] Write an IAM policy that lets a service read objects under one prefix of one bucket and nothing else. {#coding-iam}

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadStatementsOnly",
      "Effect": "Allow",
      "Action": ["s3:GetObject"],
      "Resource": "arn:aws:s3:::example-bank-statements/customer-statements/*"
    },
    {
      "Sid": "ListOnlyThatPrefix",
      "Effect": "Allow",
      "Action": ["s3:ListBucket"],
      "Resource": "arn:aws:s3:::example-bank-statements",
      "Condition": { "StringLike": { "s3:prefix": ["customer-statements/*"] } }
    }
  ]
}
```

Explain these points:

- The first statement allows reading objects only below the `customer-statements/` prefix of one named bucket.
- The second statement lets the service list only that prefix. Listing is a bucket-level action, so it needs its own resource and a condition.
- Nothing grants write, delete or other buckets, so the default deny covers the rest.
- The policy is attached to the **role** of the service, not to a user, so the credentials are temporary.
- Add a KMS permission (`kms:Decrypt` on the one key) if the bucket uses a customer-managed key. Add a bucket policy that blocks public access.

### [coding] Write Java code that uploads a statement to S3 with the AWS SDK v2, without any keys in the code. {#coding-s3}

```java
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.ServerSideEncryption;

public class StatementStore {

    private final S3Client s3 = S3Client.builder()
            .region(Region.AP_SOUTHEAST_1)        // Singapore; credentials come from the default chain
            .build();

    private final String bucket = "example-bank-statements";

    public void save(String customerId, String month, byte[] pdf) {
        String key = "customer-statements/" + customerId + "/" + month + ".pdf";
        PutObjectRequest request = PutObjectRequest.builder()
                .bucket(bucket)
                .key(key)
                .contentType("application/pdf")
                .serverSideEncryption(ServerSideEncryption.AWS_KMS)   // encrypt with a KMS key
                .build();
        s3.putObject(request, RequestBody.fromBytes(pdf));
    }
}
```

Explain these points:

- The client uses the **default credentials provider chain**. In production it picks up the temporary credentials of the task or pod role. On a laptop it uses the SSO profile of the developer. No access key is in the code, the properties or the image.
- The region is explicit, to respect data residency.
- The object is encrypted with KMS.
- The key contains the customer and the month, so a policy can restrict access by prefix.
- The SDK retries transient failures by default.
- In Spring Boot, the client would be a singleton bean, closed on shutdown, with a timeout configuration. S3 would be reached through a VPC endpoint.

### [coding] Write an auto scaling policy that keeps average CPU at 60 percent, between 2 and 8 instances. {#coding-scaling}

```bash
aws autoscaling update-auto-scaling-group \
  --auto-scaling-group-name payments-asg \
  --min-size 2 --max-size 8 \
  --vpc-zone-identifier "subnet-aaa111,subnet-bbb222"       # two subnets in two zones

aws autoscaling put-scaling-policy \
  --auto-scaling-group-name payments-asg \
  --policy-name cpu-target-60 \
  --policy-type TargetTrackingScaling \
  --target-tracking-configuration '{
    "PredefinedMetricSpecification": { "PredefinedMetricType": "ASGAverageCPUUtilization" },
    "TargetValue": 60.0,
    "DisableScaleIn": false
  }'
```

Explain these points:

- The minimum of two, in two subnets and so two zones, keeps the service available if a zone fails.
- The maximum of eight caps the cost and limits the damage of a runaway loop.
- A **target tracking** policy works like a thermostat. It adds instances when the average CPU is above 60 percent, and removes them when it is well below, with built-in cooldowns.
- For a queue worker, the metric would be the queue length for each instance. For a known peak, a **scheduled action** can raise the minimum before it starts.
- The instances must be stateless, and they must register with the target group of the load balancer.
