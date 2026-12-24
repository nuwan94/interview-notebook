---
title: AWS service map — the services that matter and how they fit together
nav: AWS service map
slug: aws-service-map
summary: A guided map of AWS for a Java and Spring Boot developer, the global infrastructure, how to read the catalogue, the 25 or so services that matter grouped into compute, storage, databases, networking, security and identity, integration and messaging, developer and operations tools, analytics and governance, with Azure and Google Cloud equivalents, how they combine in a web application and an event-driven flow, accounts and Organizations, how to choose between look-alike services, pricing basics, and a bank view, with examples and interview questions.
tags: [AWS, Cloud, EC2, S3, Lambda, RDS, DynamoDB, IAM, VPC, SQS]
order: 54
topic: Cloud / AWS
updated: 2026-12-24
subnav: true
---

AWS has more than two hundred services, and nobody knows all of them. Interviews test a **map**. You need to know about twenty-five services. For each one, know its category, the problem it solves, when to pick it over a look-alike, and how it combines with the others in a real system.

This lesson is that map. Each category has a lesson of its own to follow: compute, storage, databases, networking, security, messaging and operations. Before the services comes one decision: how many accounts?

```demo
name: blast-radius
```

*The AWS service icons in the diagrams are the official AWS Architecture Icons, shown unmodified. This site is not affiliated with, endorsed by or sponsored by Amazon Web Services.*

> **One sentence to remember:** *Learn AWS by the problem each service solves, and pick the most managed service that meets the need.*

## The global infrastructure {#infrastructure}

- **Regions** are separate geographic areas. `ap-southeast-1` is Singapore. Services, prices and features differ by region, and data stays in its region unless you copy it. Choose the region by latency, **data residency rules**, service availability and price.
- **Availability zones (AZs)** are separate data centres in a region. A multi-AZ design survives the loss of one.
- **Edge locations** and **regional edge caches** serve CloudFront (the CDN), Route 53 and Global Accelerator close to users.
- **Local Zones, Wavelength and Outposts** bring AWS closer to a city, to a mobile network or to your own data centre. They are for low latency, or for data that must stay on-premises.
- **Global services** do not belong to one region: IAM, Route 53, CloudFront and Organizations. Most other services are regional.

For the concepts behind these terms, see [Cloud basics](lesson:cloud-basics#regions).

## How to read the catalogue {#reading}

Every service falls into a **category**. Inside a category, the services differ by **how much AWS manages for you**:

- **Building blocks** (EC2, EBS, VPC) give you raw infrastructure. You get the most control and the most work.
- **Managed services** (RDS, ElastiCache, MSK) run a known technology for you. AWS handles the patching, backups and failover.
- **Serverless services** (Lambda, DynamoDB, SQS, S3, Fargate) have no servers for you to size. They scale by use, and you are billed by use.

A useful default for a product team is to **choose the most managed service that meets the requirement**. Drop down a level only when you need control that it does not give.

## The service map {#map}

The picture shows the services in this lesson, by category. Pick a category to see only its card.

```demo
name: aws-map
```

The tables below add what each service is for, and its Azure and Google Cloud equivalents, so that you can talk across clouds.

### Compute {#compute}

| Service | What it is | Use it for | Azure / GCP |
| --- | --- | --- | --- |
| **EC2** | Virtual machines. | Full control, lift and shift, and special hardware. | Virtual Machines / Compute Engine |
| **Auto Scaling** | Adds and removes EC2 instances by a policy. | Elastic fleets behind a load balancer. | VM Scale Sets / Managed Instance Groups |
| **Lambda** | Functions that run on events and are billed per call. | Event handlers, glue code and light APIs. | Functions / Cloud Functions |
| **ECS** | The container orchestrator of AWS itself. | Containers with the least overhead. | Container Apps / Cloud Run |
| **EKS** | Managed Kubernetes. | Teams that standardised on Kubernetes. | AKS / GKE |
| **Fargate** | Serverless compute for ECS and EKS containers. | Containers with no nodes to manage. | Container Apps / Cloud Run |
| **Elastic Beanstalk, App Runner** | You deploy a web app or a container, and AWS runs it. | Simple web apps and a fast start. | App Service / App Engine |
| **Batch** | Scheduled and queued batch jobs on managed compute. | Large batch and HPC workloads. | Batch / Cloud Batch |

### Storage {#storage}

| Service | What it is | Use it for | Azure / GCP |
| --- | --- | --- | --- |
| **S3** | Object storage with very high durability. | Files, statements, backups, data lakes and static sites. | Blob Storage / Cloud Storage |
| **S3 Glacier** | The archive classes of S3. | Data that you keep for a long time and rarely read, for retention rules. | Archive tier / Archive class |
| **EBS** | Block volumes for one EC2 instance. | The disk of a VM, or a database on EC2. | Managed Disks / Persistent Disk |
| **EFS** | A shared NFS file system. | Files that many instances share. | Azure Files / Filestore |
| **FSx** | Managed Windows, Lustre and NetApp file systems. | Windows shares and HPC. | Azure NetApp Files |
| **Backup** | Central backup policies. | One backup rule across many services. | Backup / Backup and DR |

### Databases {#databases}

| Service | What it is | Use it for | Azure / GCP |
| --- | --- | --- | --- |
| **RDS** | Managed MySQL, PostgreSQL, Oracle, SQL Server and MariaDB. | A relational database without the operating work. | Azure SQL, Database for PostgreSQL / Cloud SQL |
| **Aurora** | A MySQL and PostgreSQL compatible database that AWS built for the cloud. | A relational database with high throughput and fast failover. | Hyperscale / AlloyDB |
| **DynamoDB** | A serverless key-value and document store. | Huge scale, low and predictable latency, and simple access patterns. | Cosmos DB / Firestore, Bigtable |
| **ElastiCache** | Managed Redis and Memcached. | Caching, sessions and rate limits. | Azure Cache for Redis / Memorystore |
| **DocumentDB, Neptune, Keyspaces** | MongoDB-compatible, graph and Cassandra-compatible databases. | Those specific data models. | Cosmos DB APIs |
| **Redshift** | A data warehouse. | Analytics over large structured data. | Synapse / BigQuery |
| **OpenSearch Service** | Managed search and log analytics. | Full-text search and log search. | Azure AI Search / Elastic on GCP |

### Networking and content delivery {#networking}

| Service | What it is | Use it for | Azure / GCP |
| --- | --- | --- | --- |
| **VPC** | Your private network. | Subnets, routing and security groups. | Virtual Network / VPC |
| **Elastic Load Balancing** | ALB (HTTP), NLB (TCP) and GWLB. | Spreading traffic, health checks and TLS. | Application Gateway, Load Balancer / Cloud Load Balancing |
| **Route 53** | DNS and health-checked routing. | Domain names, failover and latency routing. | Azure DNS, Traffic Manager / Cloud DNS |
| **CloudFront** | A content delivery network. | Caching, TLS at the edge and shielding the origin. | Front Door, CDN / Cloud CDN |
| **API Gateway** | A managed front door for APIs. | Throttling, authentication and routing for APIs. | API Management / API Gateway, Apigee |
| **Direct Connect, Site-to-Site VPN** | Private links to a data centre. | Hybrid connectivity. | ExpressRoute, VPN Gateway / Interconnect |
| **Transit Gateway, PrivateLink** | A hub for many VPCs, and private access to services. | Networks with many VPCs and accounts. | Virtual WAN / Private Service Connect |

### Security, identity and compliance {#security}

| Service | What it is | Use it for | Azure / GCP |
| --- | --- | --- | --- |
| **IAM** | Users, roles and policies. | Who may do what, on which resource. | Entra ID and RBAC / Cloud IAM |
| **IAM Identity Center** | Single sign-on to many accounts. | People who sign in with the company identity. | Entra ID / Cloud Identity |
| **KMS, CloudHSM** | Key management, and dedicated HSMs. | Encryption keys and customer-managed keys. | Key Vault / Cloud KMS |
| **Secrets Manager, Parameter Store** | Secrets and configuration, with rotation. | Database passwords, API keys and settings. | Key Vault / Secret Manager |
| **Cognito** | Sign-up and sign-in for the users of your app. | Customer identity, OAuth and OIDC. | Entra External ID / Identity Platform |
| **WAF, Shield** | A web application firewall, and DDoS protection. | Blocking attacks at the edge. | WAF, DDoS Protection / Cloud Armor |
| **GuardDuty, Security Hub, Inspector, Macie** | Threat detection, a findings hub, and scans for vulnerabilities and sensitive data. | Detecting problems. | Defender / Security Command Center |
| **ACM** | Certificates. | Free public TLS certificates for AWS endpoints. | App Service Certificates / Certificate Manager |

### Integration and messaging {#integration}

| Service | What it is | Use it for | Azure / GCP |
| --- | --- | --- | --- |
| **SQS** | A message queue. | Buffering, decoupling and work queues. | Service Bus queues / Cloud Tasks, Pub/Sub |
| **SNS** | Publish and subscribe topics. | Fan-out and notifications. | Event Grid / Pub/Sub |
| **EventBridge** | An event bus with rules and schedules. | Routing events between services and SaaS. | Event Grid / Eventarc |
| **Kinesis, MSK** | Streaming data, and managed Kafka. | Ordered streams and event streaming. | Event Hubs / Pub/Sub, Managed Kafka |
| **Step Functions** | Managed workflows and state machines. | Orchestrating steps and sagas. | Logic Apps, Durable Functions / Workflows |
| **Amazon MQ** | Managed ActiveMQ and RabbitMQ. | Moving existing JMS or AMQP systems. | Service Bus / none direct |

### Developer and operations tools {#operations}

| Service | What it is | Use it for | Azure / GCP |
| --- | --- | --- | --- |
| **[CloudFormation](lesson:cloudformation#what), CDK** | Infrastructure as code. | Environments that you can repeat. | ARM and Bicep / Deployment Manager |
| **ECR** | A container image registry. | Storing and scanning images. | Container Registry / Artifact Registry |
| **CodeBuild, CodePipeline, CodeDeploy** | Build, pipeline and deployment services. | CI/CD with AWS-native tools. | Azure DevOps / Cloud Build |
| **CloudWatch** | Metrics, logs, alarms and dashboards. | Monitoring and alerting. | Azure Monitor / Cloud Monitoring |
| **X-Ray, OpenTelemetry (ADOT)** | Distributed tracing. | Following a request across services. | Application Insights / Cloud Trace |
| **CloudTrail** | A record of API calls. | Audit and forensics. | Activity Log / Cloud Audit Logs |
| **Systems Manager** | Patching, run commands and parameters. | Managing fleets without SSH. | Update Management / OS Config |

### Analytics, AI and governance {#analytics}

- **Analytics:** Athena (SQL over S3), Glue (ETL and a data catalogue), EMR (Spark and Hadoop), QuickSight (dashboards) and Lake Formation (permissions for a data lake).
- **AI and ML:** SageMaker (build and host models), Bedrock (foundation models behind an API), and the ready-made services Textract, Rekognition, Comprehend and Transcribe.
- **Governance and cost:** Organizations (many accounts), Control Tower (a governed landing zone), Config (resource configuration and compliance), Trusted Advisor, Cost Explorer, Budgets and the Cost and Usage Report.

## Putting it together: a web application {#webapp}

Break this application, and see what each layer does:

```demo
name: switch-one-off
```

This is the standard layered design for a Spring Boot service:

1. **Edge.** Route 53 resolves the name. CloudFront caches static content and sits in front of the API. **WAF** filters the requests.
2. **Entry.** An **Application Load Balancer** in public subnets is the only public entry. It ends TLS with an **ACM** certificate and health-checks the targets.
3. **Compute.** **Stateless** containers run on **ECS Fargate**, or EKS, or EC2 in an Auto Scaling group. They sit in **private subnets** across at least two AZs and scale on CPU or on request count ([elasticity](lesson:cloud-basics#elasticity)).
4. **Data.** **Aurora** or RDS, with a multi-AZ standby, holds the transactions. **ElastiCache** serves hot reads. **S3** holds documents. DynamoDB holds data that you read by key at a very large scale.
5. **Identity and secrets.** Each service runs under an **IAM role**, with no keys. It reads secrets from **Secrets Manager** and encrypts data with **KMS**.
6. **Observability and audit.** Logs and metrics go to **CloudWatch**. Traces use OpenTelemetry. **CloudTrail** records every API call ([observability](lesson:spring-observability)).
7. **Delivery.** Images are in **ECR**. The infrastructure is in **CloudFormation or Terraform**. A pipeline deploys it ([CI/CD](lesson:cicd-fundamentals)), using a rolling or canary strategy ([deployment strategies](lesson:deployment-strategies)).

## Putting it together: an event-driven flow {#events}

Messaging decouples services. The pattern fits payments and notifications.

- A producer publishes an event to **SNS**, which **fans out** to one **SQS** queue for each consumer. A new consumer subscribes without any change to the producer.
- A queue **buffers** a spike, so a slow consumer does not lose messages or slow down the producer. The consumer reads in batches and scales with the queue length. It can be a Spring Boot service with `@SqsListener`, or **Lambda**.
- Delivery is **at-least-once**, so a consumer must be **idempotent**. A conditional write in DynamoDB, or a unique key in the database, makes a repeated message harmless.
- After a number of failed receives, a message moves to a **dead-letter queue**. A CloudWatch alarm watches that queue, so the team can inspect the messages and redrive them ([messaging](lesson:messaging)).
- Use **EventBridge** when you route events by content between many services or SaaS sources. Use **Kinesis or MSK** when you need ordered streams that you can replay. Use **Step Functions** when a process has several steps with retries and compensation ([saga](lesson:saga)).

## Accounts and Organizations {#accounts}

One account is not enough, as the first demo shows:

- An **AWS account** is the basic boundary for **permissions, billing and limits**. Separate accounts for production, non-production, logging and security tools limit the **blast radius** and make audits simpler.
- **AWS Organizations** groups the accounts in **organisational units (OUs)**. It gives consolidated billing and **service control policies (SCPs)**. An SCP is a guardrail that sets the maximum permissions in an account, for example "only these regions" and "CloudTrail cannot be turned off". An SCP never grants anything. It only limits.
- **Control Tower** builds a governed **landing zone** with that structure, a logging account, an audit account and baseline controls.
- **People** sign in once through **IAM Identity Center**, and they get **permission sets** for each account. **Machines** use **roles**. For example, a pipeline account assumes a narrow cross-account role to deploy into production, with temporary credentials.
- **Central logging.** Every account sends CloudTrail and Config data to a protected log archive account that most people cannot change.

## Choosing between look-alike services {#choosing}

| Question | Choice and reason |
| --- | --- |
| **ECS, EKS or Lambda?** | **Lambda** for short, event-driven work with spiky or low traffic. **ECS on Fargate** for containers, when you want the least operations. **EKS** when the team and its tools are already on Kubernetes. EC2 only when you need the host. |
| **RDS, Aurora or DynamoDB?** | **RDS** for a standard relational database. **Aurora** for more throughput, faster failover and read scaling. **DynamoDB** for key-based access at a large scale with predictable latency, when you can design for the access patterns. It has no joins. |
| **SQS, SNS, EventBridge or Kinesis?** | **SQS** when one group of consumers pulls work. **SNS** to push the same message to many. **EventBridge** to route events by rules and schedules. **Kinesis or MSK** for ordered streams that you can replay, and for high volume. |
| **S3, EBS or EFS?** | **S3** for objects that you access by API. **EBS** for the block disk of one instance. **EFS** for a shared file system. |
| **ALB or NLB?** | **ALB** for HTTP with path and host routing. **NLB** for TCP and TLS passthrough, static IPs and very high throughput. |
| **Secrets Manager or Parameter Store?** | **Secrets Manager** for secrets with automatic rotation. **Parameter Store** for plain configuration and cheap secrets. |
| **API Gateway or ALB?** | **API Gateway** for managed throttling, API keys, authorisers and usage plans. **ALB** for plain routing to containers at a lower cost. |
| **CloudFormation, CDK or Terraform?** | CloudFormation is the AWS-native engine. CDK writes it in Java or TypeScript. Terraform works across clouds and has a large community ([Terraform lesson](lesson:terraform#what)). |

## Pricing basics {#pricing}

Most services bill along some of these dimensions: **compute time** (per second), **storage** per GB-month, **requests**, **data transferred out** and **provisioned capacity**.

You save money with these tools:

- Right-sizing.
- **Savings Plans or Reserved Instances** for steady load.
- **Spot** for work that can be interrupted.
- **S3 lifecycle rules.**
- Turning things off.

Watch **data transfer** out of a region, between AZs and through NAT gateways. It is often the surprise ([cost and FinOps](lesson:cloud-basics#cost)). A free tier exists for learning. Use **tags**, **Budgets** and cost anomaly alerts from the first day.

## Using AWS from a Java application {#java}

- The **AWS SDK for Java v2** gives you one client for each service (`S3Client`, `SqsClient`, `DynamoDbClient`), with built-in retries and a **default credentials provider chain**. The chain looks at the environment, then at an SSO profile on a laptop, and then at the **role** of the task or pod in production. So there are **no access keys in code**.
- **Spring Cloud AWS** adds Spring-style integration: `@SqsListener`, `SqsTemplate`, loading S3 as a `Resource`, Secrets Manager and Parameter Store as property sources, and auto-configured clients.
- Reuse **one client for each service**, close it on shutdown, set explicit timeouts, and choose the region on purpose.
- For local development, **LocalStack** or Testcontainers can imitate S3, SQS and DynamoDB in tests ([testing](lesson:spring-testing)).
- Spring Boot's actuator health, graceful shutdown and externalised configuration fit ECS and EKS directly ([Kubernetes probes](lesson:kubernetes#probes)).

## In a bank {#bank}

- **Landing zone first.** A multi-account Organization with SCP guardrails, central logging and security accounts, single sign-on and no long-lived users is the base for every workload.
- **Region and residency.** An SCP enforces the allowed regions. The data class decides which services and keys may hold the data.
- **Encryption.** Use KMS customer-managed keys for each data class, with rotation and tight key policies. Use TLS everywhere. Use S3 with block public access and default encryption. Use private connectivity through VPC endpoints and PrivateLink.
- **Network.** Workloads sit in private subnets, with a controlled path out. Direct Connect links to the data centre. A hub-and-spoke design uses Transit Gateway.
- **Detection and evidence.** An organisation CloudTrail trail, Config rules and conformance packs, GuardDuty and Security Hub in all accounts, and log storage that cannot be changed.
- **Resilience.** Multi-AZ by default, a tested failover, a documented region-level DR plan with RTO and RPO, and backups in a separate account.
- **Concentration and exit.** Regulators expect a view of the dependency on one provider, an exit strategy, and a clear split of responsibility ([shared responsibility](lesson:cloud-basics#responsibility)).

Try it in the lab: [A request through a typical AWS three-tier app](lab:aws-three-tier-map).

## Cheat sheet {#cheatsheet}

| Need | Service |
| --- | --- |
| a virtual machine | EC2 (Auto Scaling for fleets) |
| run a function on an event | Lambda |
| run containers | ECS or EKS, on Fargate when you want no nodes |
| objects and files | S3 (Glacier to archive) |
| a disk, a shared file system | EBS, EFS |
| relational database | RDS, Aurora |
| key-value at scale | DynamoDB |
| cache | ElastiCache (Redis) |
| private network | VPC with private subnets |
| spread traffic | ALB (HTTP), NLB (TCP) |
| DNS, CDN, API front door | Route 53, CloudFront, API Gateway |
| who may do what | IAM roles, Identity Center, SCPs |
| keys and secrets | KMS, Secrets Manager |
| decouple services | SQS, SNS, EventBridge, Kinesis or MSK |
| workflows | Step Functions |
| monitor, trace, audit | CloudWatch, X-Ray or OpenTelemetry, CloudTrail |
| infrastructure as code | CloudFormation, CDK, [Terraform](lesson:terraform#what) |
| many accounts | Organizations, Control Tower |

## Interview questions {#questions}

### [basic] How would you describe the main categories of AWS services? {#categories-q}

Group them by the problem they solve:

- **Compute** (EC2, Lambda, ECS, EKS, Fargate) runs code.
- **Storage** (S3, EBS, EFS) and **databases** (RDS, Aurora, DynamoDB, ElastiCache) keep data.
- **Networking** (VPC, ELB, Route 53, CloudFront, API Gateway) connects and exposes services.
- **Security and identity** (IAM, KMS, Secrets Manager, WAF, GuardDuty) control access and protect data.
- **Integration** (SQS, SNS, EventBridge, Kinesis, Step Functions) decouples services.
- **Developer and operations tools** (CloudFormation, CloudWatch, CloudTrail, ECR) build, deploy, monitor and audit.
- **Governance** (Organizations, Config, Control Tower) manages accounts and compliance.

### [basic] What is the difference between EC2, ECS, EKS, Fargate and Lambda? {#compute-q}

They run code at different levels of management.

- EC2 gives virtual machines that you manage.
- ECS is the container orchestrator of AWS. EKS is managed Kubernetes.
- Fargate runs ECS or EKS containers without nodes for you to manage.
- Lambda runs functions in response to events, scales to zero and bills per invocation.

The more serverless the choice, the less you operate and the less control you have.

### [basic] What is S3 and what are its main uses? {#s3-q}

S3, the Simple Storage Service, is object storage that you reach over an API. It has very high durability and almost unlimited capacity. Objects live in buckets under keys. It is not a file system.

It is used for:

- Documents, statements and images.
- Backups and archives.
- Static websites.
- The data lake.

It offers storage classes (Standard, Infrequent Access, Glacier), lifecycle rules for cost, versioning, encryption, and block public access, which should always be on.

### [basic] What is the difference between SQS and SNS? {#sqs-sns-q}

SQS is a queue and SNS is a topic.

- In SQS, producers send messages that wait until a consumer pulls and deletes them. This buffers work and decouples the producer from the consumer.
- In SNS, a message sent to a topic is pushed to all subscribers: queues, Lambda, HTTP endpoints and email.
- They are combined as fan-out: SNS sends to several SQS queues, and each queue is consumed on its own. Dead-letter queues catch the failures.

### [basic] What is IAM and how is a role different from a user? {#iam-q}

IAM controls who can do what in AWS. It uses identities and JSON policies, and the default is deny.

- A user has long-lived credentials and is meant for a person. Today people should use single sign-on instead.
- A role has no credentials of its own. An application, a service or a person assumes it and gets temporary credentials, so there are no keys to leak.
- Workloads on EC2, ECS, EKS and Lambda should always use roles.

### [basic] What is a VPC and what are public and private subnets? {#vpc-q}

A VPC is your private, isolated network inside a region. It is divided into subnets in availability zones.

- A public subnet has a route to an internet gateway. It holds what must be reachable, such as a load balancer.
- A private subnet has no direct route from the internet. It holds applications and databases, and they reach out through a NAT gateway or VPC endpoints.
- Security groups act as stateful firewalls around instances.

### [intermediate] RDS, Aurora or DynamoDB: how do you choose? {#database-q}

Choose by the shape of your data and your queries.

- **RDS** suits a standard relational workload, with managed operations on a familiar engine.
- **Aurora** is relational too. It has higher throughput, quick failover, storage that grows by itself and up to 15 read replicas.
- **DynamoDB** is a serverless key-value and document store. It gives single-digit millisecond latency at any scale. But you must design for known access patterns, and there are no joins.

Pick relational for complex queries and for transactions across entities. Pick DynamoDB for simple, massive, key-based access, such as sessions, idempotency records or event stores.

### [intermediate] When would you use SQS, SNS, EventBridge or Kinesis? {#messaging-q}

Each one fits a different delivery pattern.

- **SQS** when a group of consumers needs to pull work from a buffer.
- **SNS** to push one event to many subscribers.
- **EventBridge** to route events by content or schedule between AWS services, your own services and SaaS partners, with rules and schema support.
- **Kinesis or MSK** when you need ordered streams that you can replay, several readers at their own pace, and very high volume.

They are often combined, for example EventBridge or SNS in front of SQS queues.

### [intermediate] Explain how you would build a highly available web application on AWS. {#ha-q}

Build it in layers:

1. Route 53 and CloudFront at the edge, with WAF.
2. An Application Load Balancer across at least two AZs.
3. Stateless containers on ECS or EKS, in private subnets and in an auto scaling group.
4. A multi-AZ database (Aurora or RDS) with an ElastiCache layer, and S3 for files.
5. IAM roles for the services, secrets from Secrets Manager, data encrypted with KMS, and logs and metrics in CloudWatch.
6. Infrastructure as code, deployed by a pipeline.

For protection against the loss of a region, add cross-region replication and a DR plan with a chosen RTO and RPO.

### [intermediate] What are service control policies and how do they differ from IAM policies? {#scp-q}

An SCP limits and an IAM policy grants.

- An SCP is attached to an Organization, an OU or an account. It defines the **maximum** permissions of every identity in it, including administrators. It never grants permission.
- An IAM policy grants permissions to an identity.
- An action works only if an SCP (and any permission boundary) and an IAM policy both allow it.
- Typical SCPs restrict regions, prevent turning off CloudTrail or GuardDuty, and deny leaving the organisation.

### [intermediate] How does a Spring Boot application authenticate to AWS services without keys? {#sdk-q}

It uses the default credentials provider chain of the SDK. The chain looks in the environment, then at the shared profile or SSO session, and then at the container or instance metadata.

- In production, the ECS task role, the EKS service account (IRSA or Pod Identity) or the Lambda execution role supplies temporary credentials automatically. Nothing is stored in code, configuration or images.
- On a laptop, the SSO profile of the developer is used.
- The policy of the role allows only the actions and resources that the service needs.

### [intermediate] How do you handle duplicate messages with SQS? {#idempotent-q}

Make the consumer idempotent. Standard SQS queues deliver at least once, so a message can arrive twice.

- Record each processed message id or business key with a conditional write. Use a DynamoDB `attribute_not_exists` condition, or a unique constraint in the database. Skip the message if the record already exists.
- Or design the operation so that repeating it is harmless. For example, set a status instead of adding an amount.
- FIFO queues add deduplication for a time window, and ordering by message group, at a lower throughput.

### [intermediate] How do you reduce latency and cost for static and cacheable content? {#cdn-q}

Put CloudFront in front of S3 or the application.

- Set cache behaviours and TTLs for each path, and turn on compression.
- Use an origin access control, so the bucket is not public.
- Users are served from the nearest edge, the load on the origin drops, and data transfer from CloudFront is usually cheaper than from the origin directly.
- Include in the cache key only what varies. Use invalidation or versioned file names to handle changes.

### [deep] Design the AWS architecture of a payment service for a bank. {#design-q}

Build it from the account down:

1. **Accounts.** A multi-account landing zone with SCP guardrails, an organisation CloudTrail and central security accounts.
2. **Network.** The workload account has a VPC across three AZs. Isolated subnets hold the data. Private subnets hold the service. Public subnets hold only the load balancer, behind CloudFront and WAF.
3. **Compute.** Stateless containers on ECS Fargate or EKS take payment requests. A request key stored in Aurora makes them idempotent. They publish events to SNS and SQS for downstream services, with dead-letter queues and alarms.
4. **Data.** Aurora multi-AZ stores the transactions. ElastiCache stores short-lived data. S3 stores the statements.
5. **Security.** Roles give temporary credentials. Secrets are in Secrets Manager. Data is encrypted with customer-managed KMS keys. Private connectivity uses VPC endpoints and Direct Connect to the data centre.
6. **Delivery and resilience.** The pipeline deploys by canary with automatic rollback. Observability uses CloudWatch and tracing. A second region holds replicated data for DR at the agreed RTO and RPO, with a tested failover.

### [deep] How would you structure AWS accounts for a bank with many teams? {#accounts-q}

Use Organizations, with a clear structure of OUs and accounts.

- OUs such as security, infrastructure, workloads (production and non-production), sandbox and suspended.
- Each application or environment gets its own account. This gives a clean boundary of permissions, limits and cost.
- A log archive account and an audit account receive CloudTrail, Config and security findings. The people who build cannot change them.
- SCPs enforce regions, encryption and the protection of logging. Control Tower, or your own automation, creates new accounts with a baseline.
- People use Identity Center with permission sets. Pipelines assume narrow cross-account roles.
- Networking uses Transit Gateway and shared VPCs, or a hub-and-spoke model.
- Budgets and tags make cost visible for each team.

### [deep] A Lambda behind SQS is processing messages twice and some never finish. What do you check? {#lambda-sqs-q}

Check these things in order:

1. The **visibility timeout** of the queue. It must be longer than the timeout of the function. AWS recommends at least six times longer. Otherwise the message becomes visible again while it is still being processed, and it is handled twice.
2. Batch handling. If one message in a batch fails, the whole batch returns, unless you use partial batch response (`ReportBatchItemFailures`).
3. The **dead-letter queue** and `maxReceiveCount`.
4. The concurrency and throttling of the function, and cold starts or timeouts under load.

Make the handler idempotent, because duplicates are always possible. Put an alarm on the age of the oldest message and on the depth of the DLQ.

### [deep] How would you control cost on AWS across an organisation? {#cost-q}

Start with visibility, then reduce, then prevent.

- **Visibility.** Consolidated billing, mandatory tags and cost allocation by team and service, Cost Explorer and the Cost and Usage Report, budgets and anomaly detection.
- **Reduce.** Right-size instances and databases. Use Savings Plans or reservations for the steady baseline. Use Spot for batch work and stateless workers. Stop non-production at night. Use S3 lifecycle rules and intelligent tiering. Remove idle load balancers, snapshots and volumes.
- **Watch** data transfer, NAT gateway traffic and log volume.
- **Prevent.** Use SCPs and service quotas to stop expensive mistakes.
- Make cost a regular engineering review with owners, not a finance report.

### [coding] Write a Spring Boot SQS listener that processes a payment event idempotently using DynamoDB. {#coding-sqs}

```java
// pom.xml: io.awspring.cloud:spring-cloud-aws-starter-sqs and software.amazon.awssdk:dynamodb-enhanced
// application.properties: spring.cloud.aws.region.static=ap-southeast-1

@Component
public class PaymentEventListener {

    private final DynamoDbTable<ProcessedEvent> processed;
    private final PaymentService payments;

    public PaymentEventListener(DynamoDbEnhancedClient dynamo, PaymentService payments) {
        this.processed = dynamo.table("processed-events", TableSchema.fromBean(ProcessedEvent.class));
        this.payments = payments;
    }

    @SqsListener("payments-queue")
    public void handle(PaymentRequested event) {
        try {
            // claim the event first: fails if this id was already seen
            processed.putItem(PutItemEnhancedRequest.builder(ProcessedEvent.class)
                    .item(new ProcessedEvent(event.eventId()))
                    .conditionExpression(Expression.builder()
                            .expression("attribute_not_exists(eventId)").build())
                    .build());
        } catch (ConditionalCheckFailedException duplicate) {
            return;                          // already handled: acknowledge and ignore
        }
        payments.process(event);             // an exception here returns the message to the queue
    }
}
```

Explain these points:

- The listener acknowledges the message when the method returns normally. SQS redelivers it if the method throws. So delivery is at least once.
- The **conditional put** makes duplicates harmless, because only the first delivery of an `eventId` can claim it.
- A failure inside `process` leaves the claim in place. So in a real design, the claim and the work share one transaction, or the claim is released on failure.
- The queue has a dead-letter queue with `maxReceiveCount`, so a poison message does not loop forever.
- The service uses its task role, with no keys in the code.

### [coding] Write AWS CLI commands that create a private, encrypted, versioned S3 bucket for statements. {#coding-s3}

```bash
BUCKET=example-bank-statements-prod
REGION=ap-southeast-1

aws s3api create-bucket --bucket "$BUCKET" --region "$REGION" \
  --create-bucket-configuration LocationConstraint="$REGION"

# never public
aws s3api put-public-access-block --bucket "$BUCKET" --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

# keep old versions, so an overwrite or delete can be undone
aws s3api put-bucket-versioning --bucket "$BUCKET" \
  --versioning-configuration Status=Enabled

# encrypt by default with a customer-managed KMS key
aws s3api put-bucket-encryption --bucket "$BUCKET" --server-side-encryption-configuration '{
  "Rules": [{
    "ApplyServerSideEncryptionByDefault": { "SSEAlgorithm": "aws:kms", "KMSMasterKeyID": "alias/statements-key" },
    "BucketKeyEnabled": true
  }]
}'

# move old statements to cheaper storage, expire very old versions
aws s3api put-bucket-lifecycle-configuration --bucket "$BUCKET" --lifecycle-configuration '{
  "Rules": [{
    "ID": "archive-old-statements", "Status": "Enabled", "Filter": { "Prefix": "customer-statements/" },
    "Transitions": [{ "Days": 90, "StorageClass": "GLACIER" }],
    "NoncurrentVersionExpiration": { "NoncurrentDays": 365 }
  }]
}'
```

Explain these points:

- Block public access is the first control. A bank also enforces it at the account level.
- Versioning protects against accidental overwrites and deletes.
- Default encryption with a customer-managed key gives control over who can decrypt. The key policy is part of the access model. The bucket key reduces the KMS request cost.
- The lifecycle rule moves data to Glacier after 90 days and removes old versions after a year. It should follow the retention policy.
- In practice you write this as CloudFormation, CDK or Terraform and deploy it with a pipeline. You do not type it by hand.

### [coding] Write a CloudFormation template for an SQS queue with a dead-letter queue and an alarm. {#coding-cfn}

```yaml
AWSTemplateFormatVersion: '2010-09-09'
Resources:
  PaymentsDlq:
    Type: AWS::SQS::Queue
    Properties:
      QueueName: payments-dlq
      MessageRetentionPeriod: 1209600            # 14 days to investigate
      SqsManagedSseEnabled: true

  PaymentsQueue:
    Type: AWS::SQS::Queue
    Properties:
      QueueName: payments-queue
      VisibilityTimeout: 180                     # longer than the consumer's timeout
      SqsManagedSseEnabled: true
      RedrivePolicy:
        deadLetterTargetArn: !GetAtt PaymentsDlq.Arn
        maxReceiveCount: 5                       # after 5 failed receives

  DlqNotEmptyAlarm:
    Type: AWS::CloudWatch::Alarm
    Properties:
      AlarmName: payments-dlq-not-empty
      Namespace: AWS/SQS
      MetricName: ApproximateNumberOfMessagesVisible
      Dimensions: [{ Name: QueueName, Value: !GetAtt PaymentsDlq.QueueName }]
      Statistic: Maximum
      Period: 60
      EvaluationPeriods: 1
      Threshold: 0
      ComparisonOperator: GreaterThanThreshold
      TreatMissingData: notBreaching
```

Explain these points:

- A message that fails five times moves to the dead-letter queue. So one poison message cannot block the rest or loop forever.
- The DLQ keeps messages for 14 days, so the team can look at them and redrive them.
- The visibility timeout is longer than the processing time of the consumer, to avoid duplicate handling.
- Encryption is on.
- The alarm fires as soon as anything lands in the DLQ. In a real stack you add an SNS action, so that someone is notified.
