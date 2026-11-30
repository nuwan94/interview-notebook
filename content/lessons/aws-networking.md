---
title: AWS networking — VPC, load balancers, Route 53, CloudFront and API Gateway
nav: AWS networking
slug: aws-networking
summary: How traffic reaches and leaves a service on AWS, VPC with subnets, route tables, internet and NAT gateways, security groups and network ACLs, Application and Network Load Balancers with target groups and health checks, Route 53 routing and failover, CloudFront and WAF at the edge, API Gateway with authorizers and throttling, VPC endpoints and PrivateLink, Direct Connect, VPN and Transit Gateway, what Java services must configure behind them, cost traps, and what a bank adds, with examples and interview questions.
tags: [AWS, VPC, ALB, Route 53, CloudFront, API Gateway, Networking, Security group, Java, Spring Boot]
order: 58
topic: Cloud / AWS
updated: 2026-11-30
subnav: true
---

Networking is where cloud security, availability and cost meet. Interviewers like it because it shows whether you understand what happens to a request. They ask how a VPC is laid out and what makes a subnet public. They ask how a private service reaches the internet or S3, and how security groups differ from network ACLs. They ask what a load balancer does, how Route 53 and CloudFront fit in front, when to use API Gateway instead of a load balancer, and how a bank connects its data centre.

This lesson follows the [service map](lesson:aws-service-map#networking) and builds on [cloud basics](lesson:cloud-basics#networking). Play the four scenes: the VPC, the path from user to container, private connections, and API Gateway.

```demo
name: aws-network-walk
```

*The AWS service icons in the diagrams are the official AWS Architecture Icons, shown unmodified. This site is not affiliated with, endorsed by or sponsored by Amazon Web Services.*

> **One sentence to remember:** *Only the load balancer is public, everything else is private, security groups point at each other, and AWS services are reached through endpoints.*

```demo
name: aws-map-networking
```

## The VPC {#vpc}

A **VPC** (Virtual Private Cloud) is your isolated network inside one region. You choose its **CIDR range** (for example `10.0.0.0/16`) and divide it into **subnets**. Each subnet lives in **one availability zone**.

- **Public subnet.** It has a route to an **internet gateway**, so resources with a public address can talk to the internet. Put only the load balancers and NAT gateways here.
- **Private subnet.** It has **no route** to the internet gateway. The application, the databases and the caches live here. Resources reach out through a NAT gateway or endpoints, and nothing reaches in.
- **A third tier** is sometimes used: **isolated** subnets with no outbound route at all, for databases.
- **Route tables.** Each subnet uses a route table, which is a list of destination ranges and targets.
  - The line `0.0.0.0/0 -> igw-...` makes a subnet public.
  - The line `0.0.0.0/0 -> nat-...` gives a private subnet outbound access.
  - The line `10.0.0.0/16 -> local` is always there.
- **Zones.** Build each tier in **at least two, usually three, zones**, with the same subnets in each. A zone failure then leaves the others running ([availability](lesson:cloud-basics#availability)).
- **Address planning.** Choose ranges that **do not overlap** with other VPCs, other accounts and the bank's data centre. Overlapping ranges cannot be routed together later. Leave room to grow, and think about IPv6.
- **The default VPC.** Every region has one, with public subnets. Do not use it for real workloads. Some banks delete it.

## Reaching the internet and AWS services {#egress}

- **Internet gateway (IGW).** A horizontally scaled gateway that connects the VPC to the internet. It carries inbound and outbound traffic for public addresses. It costs nothing by itself.
- **NAT gateway.** It lets resources in private subnets **start** connections to the internet (a partner API, a package repository) and receive the replies. Nothing outside can start a connection to them.
  - It lives in a **public subnet**. You need **one per zone** for resilience.
  - It charges **per hour and per GB processed**. That is a common surprise on the bill.
- **VPC endpoints** keep traffic to AWS services on the AWS network. They **remove the NAT cost** for that traffic:
  - **Gateway endpoints** for **S3 and DynamoDB**. They are a route table entry, and they are **free**.
  - **Interface endpoints** (powered by **PrivateLink**) for most other services (SQS, Secrets Manager, ECR, KMS, CloudWatch). They are a private network interface in your subnet, charged per hour and per GB.
  - An **endpoint policy** limits what can be reached through the endpoint. A bucket policy can require `aws:SourceVpce`, so the bucket is readable only from your network ([bucket security](lesson:aws-storage#security)).
- **PrivateLink** also exposes **your own service** to other VPCs and accounts, through a Network Load Balancer. The consumer sees one private address. Only that service is reachable. Address ranges may overlap.
- **Egress control.** To restrict where private workloads may call, route outbound traffic through **AWS Network Firewall** or a proxy that filters by domain name.

## Security groups and network ACLs {#firewalls}

| | Security group | Network ACL |
| --- | --- | --- |
| Level | The **network interface** of a resource. | The **subnet**. |
| State | **Stateful**: the reply is allowed automatically. | **Stateless**: you must allow the return traffic too. |
| Rules | **Allow** only. | **Allow and deny**, evaluated in number order. |
| Default | Denies all inbound, allows all outbound. | The default NACL allows everything. |
| Use | The main control. | A coarse extra layer, for example to block an address range. |

The pattern that matters is **security groups that reference each other**:

- The load balancer group accepts 443 from the internet.
- The application group accepts its port **only from the load balancer group**.
- The database group accepts its port **only from the application group**.

There are no address lists to maintain. A compromised host elsewhere in the VPC cannot reach the database. Never open `0.0.0.0/0` to SSH or database ports. Use **Systems Manager Session Manager** instead of a bastion host.

## Load balancers {#load-balancing}

Elastic Load Balancing spreads traffic over healthy targets in several zones:

| | **ALB** (Application) | **NLB** (Network) | **GWLB** |
| --- | --- | --- | --- |
| Layer | 7: HTTP, HTTPS, gRPC, WebSocket. | 4: TCP, UDP, TLS. | 3: appliances. |
| Routing | By host, path, header, query and method. | By port. | Transparent to firewalls. |
| Address | A DNS name, with changing IPs. | A **static IP** for each zone, and Elastic IPs. | |
| Extras | Redirects, fixed responses, OIDC or Cognito authentication, WAF, slow start. | Extreme throughput, low latency, a PrivateLink source, keeps the client IP. | Inspection fleets. |

- **Target group.** The set of targets (instances, IP addresses, Lambda functions, containers) with a **health check** (path, interval, thresholds). Only healthy targets receive traffic. Make `/health` check what the service needs, but not every dependency. Otherwise a failing database takes every task out at once ([readiness vs liveness](lesson:spring-observability)).
- **Cross-zone balancing** is on by default for an ALB. On an NLB it has a data charge.
- **TLS.** End it at the load balancer, with a certificate from **Certificate Manager (ACM)**. ACM issues and renews it for free. Choose a modern security policy. Re-encrypt to the targets when the bank requires encryption in transit inside the VPC.
- **Timeouts and draining.** The ALB **idle timeout** (60 seconds by default) closes quiet connections. The **deregistration delay** (300 seconds by default) lets in-flight requests finish when a target leaves. Set the keep-alive timeout of the application **longer** than the ALB idle timeout. Shut the application down gracefully ([Java settings below](#java)).
- **Client address.** The application sees the address of the load balancer. The real address is in the `X-Forwarded-For` header.
- **Listener rules** let one ALB serve many services by path or host. That saves money, at the cost of a shared failure domain and shared limits.
- **Containers and Kubernetes.** ECS registers tasks in target groups by itself. On EKS, the **AWS Load Balancer Controller** creates ALBs and NLBs from Ingress and Service objects ([compute](lesson:aws-compute#ecs)).

## Route 53 {#route53}

Route 53 is a managed DNS service with a 100 percent availability target. It has **hosted zones** (public, or private for names inside a VPC) and **records**:

- **Alias records** point a name, even the bare domain, to an AWS resource (CloudFront, ALB, API Gateway, an S3 website). They cost nothing per query and follow the address changes of the resource. A `CNAME` cannot sit at the zone apex.
- **Routing policies:**
  - **Simple**: one answer.
  - **Weighted**: a share of traffic to each answer, for gradual shifts and tests.
  - **Latency**: the region with the lowest latency.
  - **Geolocation** and **geoproximity**: by the location of the user, for data residency.
  - **Failover**: a primary and a secondary.
  - **Multivalue answer.**
- **Health checks** watch an endpoint or a CloudWatch alarm and remove an unhealthy answer. That gives **DNS failover** between regions ([disaster recovery](lesson:cloud-basics#availability)).
- **TTL.** DNS answers are cached for the TTL, so failover is **not instant**. Use a short TTL (30 to 60 seconds) for records that must move. Remember that some resolvers and **JVMs cache longer** than asked.
- **Private hosted zones** give internal names such as `payments.internal` that resolve only inside the VPC. **Resolver endpoints** forward queries between the VPC and the DNS of the bank's data centre.
- **DNSSEC** signing is available for public zones.

## CloudFront and WAF {#edge}

**CloudFront** is a content delivery network with hundreds of edge locations:

- **Caching and speed.** Static files, images and cacheable API responses are served from the edge near the user. Dynamic requests travel to the origin over the AWS backbone, which is faster than the open internet. Cache by path with **cache policies**, control it with `Cache-Control` headers, and invalidate by path.
- **Origins.** An S3 bucket (use **origin access control**, so the bucket is not public), a load balancer, API Gateway, or any HTTP server. Protect an ALB origin by requiring a **secret header** or a managed prefix list, so only CloudFront can reach it.
- **Security.** TLS at the edge with an **ACM certificate in us-east-1**. **AWS WAF** attached to the distribution. Free **Shield Standard** DDoS protection. Geo restrictions. Signed URLs and cookies for private content.
- **Edge compute.** **CloudFront Functions** and **Lambda@Edge** rewrite or redirect requests at the edge.
- **Banking use.** Cache only public content that holds no personal data. Never cache an authenticated response without a cache key that includes the user. Better, forward the `Authorization` header and do not cache at all.

**AWS WAF** filters HTTP requests with managed rule groups (OWASP-style injection and cross-site scripting rules, known bad inputs, IP reputation), rate-based rules and your own rules. It attaches to CloudFront, an ALB, API Gateway or Cognito.

**Shield Advanced** adds DDoS response support and cost protection.

**Global Accelerator** gives two static anycast addresses. They route TCP and UDP traffic over the AWS backbone to the closest healthy region. Use it for non-HTTP traffic, or for fast regional failover without DNS caching.

## API Gateway {#api-gateway}

API Gateway is a managed front door for APIs:

- **Types.**
  - **HTTP API**: cheaper and faster, with JWT authorizers. Enough for most uses.
  - **REST API**: more features, such as usage plans, API keys, request validation, caching, WAF and private endpoints.
  - **WebSocket API.**
- **What it does for you.** TLS. **Authorization** (Cognito or any JWT/OIDC issuer, IAM, or a Lambda authorizer). **Throttling** and **usage plans** for each client. Request validation and transformation. Stages and canary releases. Custom domains. Access logs and metrics.
- **Integrations.** Lambda (proxy), an HTTP endpoint, an **ALB or NLB through a VPC link** (to reach private services), and AWS services directly.
- **Limits.** About **29 seconds** of integration time and a **10 MB** payload. A long job returns `202 Accepted` and finishes asynchronously through a queue ([messaging](lesson:messaging)).
- **Pricing.** Per request. It is excellent for spiky or low-volume APIs. It is **expensive at steady, very high volume**, where an ALB is cheaper.
- **API Gateway or ALB?**
  - Use API Gateway when you want built-in authorization, throttling for each client, API keys for partners and a serverless back end.
  - Use an ALB when you have containers, high steady traffic, gRPC or WebSocket, and you do authorization in the service or in a gateway such as [Spring Cloud Gateway](lesson:spring-cloud#gateway).
  - Many banks put in both: the edge, then an API gateway, then the services ([gateway pattern](lesson:microservice-communication#gateway)).

## Connecting networks {#hybrid}

- **Direct Connect.** A **dedicated private line** from the data centre of the bank, or from a colocation facility, to AWS. It has steady latency and throughput, and no internet. You usually order it months ahead. Use **two connections in different locations**, because a single line is a single point of failure.
- **Site-to-Site VPN.** IPsec tunnels over the internet. It is quick to set up and encrypted, with lower bandwidth and variable latency. It is the usual **backup for Direct Connect**, or a starter link.
- **Transit Gateway.** A regional **hub** that connects many VPCs, VPNs and Direct Connect with route tables. It replaces a mesh of **VPC peering** links. Peering is simpler for two VPCs, but it is not transitive.
- **Cross-account sharing.** AWS **Resource Access Manager** shares subnets or a Transit Gateway across accounts. PrivateLink exposes single services.
- **Multi-account layout.** A bank usually has a **network account** that owns Direct Connect, the Transit Gateway, inspection and shared DNS. Workload accounts attach to it ([accounts](lesson:aws-service-map#accounts)).
- **Overlapping addresses** are the classic problem. So reserve ranges centrally before the first VPC exists.

## What a Java service must configure {#java}

- **Forwarded headers.** Behind a load balancer, set `server.forward-headers-strategy=native` (or `framework`). Spring then builds correct redirect URLs and sees the real scheme and client address.
- **Keep-alive above the idle timeout.** If Tomcat closes an idle connection before the ALB does, the ALB may reuse a closed connection and return **502**. Set the Tomcat `keep-alive-timeout` above 60 seconds, for example 65.
- **Graceful shutdown.** `server.shutdown=graceful`, with a timeout shorter than the deregistration delay and the ECS `stopTimeout`. In-flight requests then finish when a task is replaced ([deployments](lesson:deployment-strategies)).
- **Health endpoint.** Expose `/actuator/health` (liveness and readiness groups) for the target group, and keep it cheap.
- **DNS caching.** The JVM caches successful lookups. A DNS name that moves (a database failover, a Route 53 failover) needs a short `networkaddress.cache.ttl`, such as 30 seconds.
- **Timeouts.** Set connect and read timeouts on every client. **Retry only idempotent calls, with backoff.** Then a slow dependency does not exhaust your threads ([resilience](lesson:microservice-resilience)).
- **Connection reuse.** Use pooled HTTP clients with keep-alive. New TLS connections are slow, and NAT gateways limit the simultaneous connections for each destination.
- **Trust and TLS.** Use the platform trust store and keep certificates short-lived. Consider mutual TLS between services if the bank requires it.

## Cost levers {#cost}

- **NAT gateway.** Hourly and per-GB charges. Use **gateway endpoints** for S3 and DynamoDB, and interface endpoints for chatty services such as ECR. Keep one NAT for each zone only where the availability need justifies it.
- **Data transfer.** Traffic **between zones** and **between regions** is charged. Internet egress costs the most. Keep chatty services in the same zone when you can. Use CloudFront (cheaper egress, and caching). Watch cross-zone load balancing.
- **Load balancers** cost per hour plus capacity units. Share one ALB across services with host and path rules where isolation allows.
- **Public IPv4 addresses** are charged per hour. Do not give them to resources that do not need them.
- **API Gateway** has per-request pricing and an ALB has hourly pricing. Do the arithmetic at your traffic level.
- **Idle resources.** Unused NAT gateways, load balancers and Elastic IPs keep billing.

## In a bank {#bank}

- **Private by default.** Only the edge and the load balancers are public. Applications and data are in private or isolated subnets. Databases are never publicly accessible. A service control policy can deny creating internet gateways or public addresses outside the network account.
- **Layered protection.** DNS, then CloudFront and WAF with managed rules and rate limits, then Shield, then an ALB or API Gateway with authentication, then security groups for each tier. Encrypt in transit everywhere, including inside the VPC.
- **Segmentation.** Separate accounts and VPCs for production, non-production and shared services. They connect through a Transit Gateway with inspection. There is **no direct route** between production and non-production.
- **Private connectivity.** Direct Connect with a redundant second line and a VPN backup to the data centre. PrivateLink and endpoints with endpoint policies for AWS services. No internet path for sensitive data.
- **Egress allow-list.** Outbound calls pass a firewall or proxy that allows only approved domains.
- **Visibility.** **VPC Flow Logs** to a protected log account. ALB and CloudFront access logs. WAF logs. DNS query logging. GuardDuty. Alarms on unusual traffic.
- **Resilience.** Three zones. A tested regional failover (Route 53 or Global Accelerator). Health checks that reflect real readiness. Capacity for the loss of a zone.
- **Compliance.** Documented network diagrams and IP plan. Change control through code review of the infrastructure templates ([infrastructure as code](lesson:aws-service-map#operations)). Region choices that respect data residency.

Try it in the lab: [Inside a VPC: public and private subnets](lab:aws-vpc-request-path).

## Cheat sheet {#cheatsheet}

| Topic | Remember |
| --- | --- |
| VPC | Your network in one region. Subnets in single zones. CIDR ranges that must not overlap. |
| Public subnet | A route to the internet gateway. Holds only load balancers and NAT. |
| Private subnet | No inbound path. Outbound through NAT or endpoints. |
| NAT gateway | Outbound only. One per zone. A per-hour plus per-GB charge. |
| Endpoints | Gateway (S3, DynamoDB, free). Interface (PrivateLink, others, charged). |
| Security group | Stateful. Allow only. References other groups. |
| Network ACL | Stateless. Subnet level. Allow and deny. A coarse extra layer. |
| ALB / NLB | Layer 7 with path and host routing / layer 4 with static IPs and top speed. |
| Target group | Targets plus a health check. Only healthy ones get traffic. |
| Route 53 | Alias records, weighted, latency, failover. The TTL limits failover speed. |
| CloudFront | Edge cache, TLS with ACM, WAF, origin access control. |
| API Gateway | Auth, throttling, usage plans, 29 s and 10 MB limits, a per-request price. |
| Hybrid | Direct Connect (primary), VPN (backup), Transit Gateway (hub). |
| Java | Forwarded headers, keep-alive above the idle timeout, graceful shutdown, a short DNS TTL. |

## Interview questions {#questions}

### [basic] What makes a subnet public or private? {#subnet-q}

A subnet is public when its route table has a route to an internet gateway (`0.0.0.0/0` to the IGW) and its resources have public addresses.

A private subnet has no such route. So nothing from the internet can reach it. It reaches out only through a NAT gateway or endpoints.

Put load balancers and NAT gateways in public subnets, and applications and databases in private ones, in each availability zone.

### [basic] What is the difference between a security group and a network ACL? {#sg-nacl-q}

A **security group** is a stateful, allow-only firewall on the network interface of a resource. Reply traffic is allowed automatically.

A **network ACL** works at the subnet level. It is stateless, so return traffic needs its own rule. It supports allow and deny rules, evaluated in order.

Security groups are the main control, especially when they reference each other. A network ACL is an optional coarse layer, for example to block a range of addresses.

### [basic] What does a NAT gateway do? {#nat-q}

It lets resources in private subnets start connections to the internet and receive the replies. It translates their addresses to its own public address. It blocks connections that start from outside.

It lives in a public subnet. You need one per zone for resilience. It charges per hour and per gigabyte, so use VPC endpoints for AWS service traffic to cut the cost.

### [basic] What is the difference between ALB and NLB? {#alb-nlb-q}

An **ALB** works at layer 7 and understands HTTP. It routes by host, path, header or method. It handles redirects, authentication and WebSocket, and it integrates with WAF.

An **NLB** works at layer 4, on TCP, UDP and TLS. It gives a static IP for each zone and handles extreme throughput with low latency. It preserves the client address. PrivateLink services sit behind it.

Choose an ALB for web and API traffic. Choose an NLB for non-HTTP protocols, static addresses or the highest performance.

### [basic] What is a VPC endpoint? {#endpoint-q}

It is a private path from your VPC to an AWS service. It does not use the internet or a NAT gateway.

- A **gateway endpoint** (S3 and DynamoDB) is a route table entry and is free.
- An **interface endpoint** (PrivateLink) is a network interface with a private address in your subnet. It serves most other services and is charged.

Endpoint policies limit what can be reached. Bucket policies can require that access comes from a specific endpoint.

### [basic] What does Route 53 do? {#route53-q}

It is the DNS service of AWS. It hosts public and private zones and answers queries with records.

- Alias records point names, including the bare domain, at AWS resources.
- Routing policies (weighted, latency, geolocation, failover) decide which answer to give.
- Health checks remove unhealthy answers, which gives DNS failover.

Answers are cached for the TTL, so failover is not immediate.

### [intermediate] A private ECS service must call an external partner API and read from S3. How do you set up the network? {#egress-q}

1. Place the tasks in private subnets across zones.
2. Route outbound internet traffic to a NAT gateway in a public subnet of the same zone (one per zone). Ideally pass it through a firewall or proxy that allows only the domain of the partner.
3. For S3, add a gateway VPC endpoint. Those requests then stay on the AWS network and avoid NAT charges. Add an endpoint policy, and a bucket policy that requires the endpoint.
4. Add interface endpoints for ECR, Secrets Manager and CloudWatch Logs if the tasks must start without internet access.

### [intermediate] Users get sporadic 502 errors behind an ALB from a Spring Boot service. What do you check? {#502-q}

First, check whether the keep-alive timeout of Tomcat is shorter than the ALB idle timeout (60 seconds by default). Then the application closes an idle connection and the ALB reuses it, which gives a 502. Set the keep-alive above the idle timeout.

Then check:

- That tasks leave gracefully: the deregistration delay, graceful shutdown and the ECS stop timeout.
- That health checks pass during start-up and deployment.
- That the application is not crashing or running out of memory.
- The ALB access logs and the target response codes, to tell an application error from a connection error.

### [intermediate] How do you design a service so one zone can fail without an outage? {#zones-q}

- Run the load balancer, the tasks and the data tier in at least two zones, preferably three. Keep enough capacity after losing one.
- Use a Multi-AZ database or an Aurora cluster.
- Use one NAT gateway per zone, with route tables per zone.
- Use a target group health check that removes failed targets.
- Use an Auto Scaling group or ECS service that spreads tasks across zones and replaces lost ones.
- Turn on cross-zone load balancing.

Then test it by failing a zone or a set of tasks. Failover that you have never tested tends to fail.

### [intermediate] How would you place CloudFront and WAF in front of an application and stop people bypassing them? {#bypass-q}

Point the DNS name at CloudFront with an alias record. End TLS there with an ACM certificate in us-east-1. Attach WAF to the distribution, with managed rule groups and rate limits.

To stop requests going straight to the origin, allow only CloudFront to reach the load balancer:

- Use the CloudFront managed prefix list in the ALB security group.
- Require a secret header that CloudFront adds and the ALB or application checks.

For an S3 origin, use origin access control and keep the bucket private.

### [intermediate] When would you choose API Gateway over an ALB? {#apigw-alb-q}

Choose API Gateway when the API needs:

- Built-in authorization (Cognito, JWT, IAM or a Lambda authorizer).
- Throttling and usage plans for each client, or API keys for partners.
- Request validation, stages and canary releases.
- A Lambda back end with spiky or low traffic.

An ALB is better for containerised services with high, steady traffic, because the per-request price adds up. It is also better for gRPC, WebSocket and long requests. API Gateway has a 29-second integration limit and a 10 MB payload limit.

Banks often combine them: API Gateway for external partner APIs, and ALBs inside.

### [intermediate] What are the options for connecting a bank data centre to AWS? {#hybrid-q}

- **Direct Connect** is a dedicated private line with steady latency and bandwidth. You order it in advance, and you should duplicate it across two locations.
- **Site-to-Site VPN** is encrypted IPsec over the internet. It is quick to set up, with lower and less predictable performance. It is the usual backup path.

Both attach to a Transit Gateway that connects the VPCs. Plan non-overlapping address ranges early. Use BGP routing. Share DNS through Route 53 Resolver endpoints. Monitor both links.

### [intermediate] What is the difference between VPC peering, Transit Gateway and PrivateLink? {#connect-q}

- **Peering** is a one-to-one connection between two VPCs. It is simple and cheap, but it is not transitive, and the ranges must not overlap.
- **Transit Gateway** is a hub that connects many VPCs, VPNs and Direct Connect with route tables. It scales better than a mesh of peerings and allows central inspection.
- **PrivateLink** exposes one service to consumers without connecting the networks. Only that service is reachable, and the ranges may overlap. It suits a service that you provide to other teams, accounts or partners.

### [deep] Design the network for a bank's internet-facing payments API on AWS. {#design-q}

1. **Landing zone.** A multi-account design. A network account owns the Transit Gateway, Direct Connect to the data centre (two locations) with a VPN backup, inspection and shared DNS.
2. **The VPC.** In the payments account, a VPC across three zones. Public subnets hold only the load balancer. Private subnets hold the ECS or EKS tasks. Isolated subnets hold the Aurora database. Security groups reference each other.
3. **Entry.** Traffic enters through Route 53 and CloudFront, with WAF, Shield and rate limits. Then comes an ALB that only CloudFront can reach. API Gateway serves the partner APIs, with usage plans and JWT authorization.
4. **Outbound.** Tasks reach AWS services through endpoints with policies. Outbound calls pass an egress firewall with a domain allow-list.
5. **Evidence and resilience.** Flow logs, access logs, WAF logs and GuardDuty go to a protected log account. TLS is used everywhere. A second region is ready behind Route 53 failover. Reviewed infrastructure code creates everything.

### [deep] DNS failover to the second region took ten minutes instead of one. Why, and what would you change? {#failover-q}

Resolvers, operating systems and the JVM cache DNS answers for the TTL or longer. So clients keep using the old address after Route 53 changes its answer.

Causes:

- A TTL that was too long (300 seconds or more).
- Clients and resolvers that ignore the TTL.
- A health check with a slow detection interval and thresholds.
- Connections that stay open to the failed region.

Changes:

- Lower the TTL, the health check interval and the failure threshold for records that must fail over.
- Configure the JVM DNS cache TTL.
- Close and retry stale connections.
- Consider Global Accelerator, whose static anycast addresses fail over without DNS caching.
- Rehearse the failover and measure the real recovery time.

### [deep] Your AWS bill shows large NAT gateway and data transfer charges. How do you investigate and reduce them? {#nat-cost-q}

Use VPC Flow Logs and Cost Explorer with the usage type. They show which workloads send the data and where.

The usual causes:

- Traffic to S3, DynamoDB, ECR or other AWS services passing through the NAT gateway.
- Cross-zone traffic from chatty services and load balancers.
- Cross-region replication.
- Large downloads from the internet.

Fixes:

- Gateway endpoints for S3 and DynamoDB.
- Interface endpoints for the heavy services (ECR, CloudWatch).
- Keep chatty services in the same zone.
- Serve content through CloudFront, and compress it.
- Use a single NAT instead of one per zone in non-production.

Measure again after each change.

### [coding] Write CloudFormation for an internet-facing ALB, an application security group that accepts traffic only from it, and a target group with a health check and a draining delay. {#coding-alb}

```yaml
Resources:
  AlbSecurityGroup:
    Type: AWS::EC2::SecurityGroup
    Properties:
      GroupDescription: ALB, HTTPS from the internet
      VpcId: !Ref Vpc
      SecurityGroupIngress:
        - { IpProtocol: tcp, FromPort: 443, ToPort: 443, CidrIp: 0.0.0.0/0 }

  AppSecurityGroup:
    Type: AWS::EC2::SecurityGroup
    Properties:
      GroupDescription: Payments tasks, traffic only from the ALB
      VpcId: !Ref Vpc
      SecurityGroupIngress:
        - IpProtocol: tcp
          FromPort: 8080
          ToPort: 8080
          SourceSecurityGroupId: !Ref AlbSecurityGroup   # a group, not an address range

  LoadBalancer:
    Type: AWS::ElasticLoadBalancingV2::LoadBalancer
    Properties:
      Type: application
      Scheme: internet-facing
      Subnets: [!Ref PublicSubnetA, !Ref PublicSubnetB, !Ref PublicSubnetC]
      SecurityGroups: [!Ref AlbSecurityGroup]
      LoadBalancerAttributes:
        - { Key: idle_timeout.timeout_seconds, Value: '60' }
        - { Key: routing.http.drop_invalid_header_fields.enabled, Value: 'true' }

  TargetGroup:
    Type: AWS::ElasticLoadBalancingV2::TargetGroup
    Properties:
      VpcId: !Ref Vpc
      Protocol: HTTP
      Port: 8080
      TargetType: ip                                   # Fargate tasks
      HealthCheckPath: /actuator/health/readiness
      HealthCheckIntervalSeconds: 15
      HealthyThresholdCount: 2
      UnhealthyThresholdCount: 3
      TargetGroupAttributes:
        - { Key: deregistration_delay.timeout_seconds, Value: '30' }   # draining time for in-flight requests

  HttpsListener:
    Type: AWS::ElasticLoadBalancingV2::Listener
    Properties:
      LoadBalancerArn: !Ref LoadBalancer
      Port: 443
      Protocol: HTTPS
      SslPolicy: ELBSecurityPolicy-TLS13-1-2-2021-06
      Certificates: [{ CertificateArn: !Ref Certificate }]
      DefaultActions:
        - { Type: forward, TargetGroupArn: !Ref TargetGroup }
```

Explain these points:

- The load balancer group is the only one open to the internet. The application group names it as the **source**. So the tasks accept traffic only from the ALB, and not from anything else in the VPC.
- The ALB sits in **public subnets** in three zones. The tasks stay private.
- The health check of the target group uses the readiness endpoint. Two successes make a target join. Three failures make it leave.
- The short **deregistration delay** lets in-flight requests finish when a task is replaced. Set the stop timeout of the service and the graceful shutdown of Spring to fit inside it.
- The listener ends TLS 1.2 and 1.3 with an ACM certificate.

### [coding] Configure Spring Boot to run correctly behind an ALB: forwarded headers, keep-alive above the idle timeout, graceful shutdown and health groups. {#coding-spring}

```yaml
server:
  port: 8080
  forward-headers-strategy: native         # trust X-Forwarded-For and X-Forwarded-Proto from the load balancer
  shutdown: graceful                       # finish in-flight requests on SIGTERM
  tomcat:
    keep-alive-timeout: 65s                # longer than the ALB idle timeout of 60 seconds
    max-keep-alive-requests: 1000
    connection-timeout: 20s
    remoteip:
      internal-proxies: 10\.\d+\.\d+\.\d+  # only trust the VPC range as a proxy

spring:
  lifecycle:
    timeout-per-shutdown-phase: 25s        # shorter than the ALB draining delay and the ECS stop timeout

management:
  endpoint:
    health:
      probes:
        enabled: true                      # /actuator/health/liveness and /readiness
      group:
        readiness:
          include: readinessState,db       # leave the optional dependencies out
  endpoints:
    web:
      exposure:
        include: health,info,prometheus
```

```java
@Configuration
class DnsCacheConfig {
    @PostConstruct
    void shortDnsCache() {
        // a database or service name that moves on failover must be looked up again soon
        java.security.Security.setProperty("networkaddress.cache.ttl", "30");
        java.security.Security.setProperty("networkaddress.cache.negative.ttl", "5");
    }
}
```

Explain these points:

- `forward-headers-strategy` makes redirects and generated links use `https` and the real client address. Trust only the VPC range.
- A **keep-alive timeout above the idle timeout** removes the race that causes sporadic 502s.
- **Graceful shutdown** finishes requests during the draining time. So its timeout must be shorter than the deregistration delay of the target group and the ECS stop timeout.
- The readiness group decides when the task receives traffic. It includes only the dependencies that the service cannot work without.
- A **short JVM DNS cache** lets the application follow a database failover or a Route 53 change. In practice you set the DNS properties before the first lookup, for example with `-Dsun.net.inetaddr.ttl`.

### [coding] Write CloudFormation for an HTTP API in API Gateway with a JWT authorizer, a private ALB integration through a VPC link, and throttling. {#coding-apigw}

```yaml
Resources:
  VpcLink:
    Type: AWS::ApiGatewayV2::VpcLink
    Properties:
      Name: payments-vpc-link
      SubnetIds: [!Ref PrivateSubnetA, !Ref PrivateSubnetB, !Ref PrivateSubnetC]
      SecurityGroupIds: [!Ref VpcLinkSecurityGroup]

  Api:
    Type: AWS::ApiGatewayV2::Api
    Properties:
      Name: payments-api
      ProtocolType: HTTP

  JwtAuthorizer:
    Type: AWS::ApiGatewayV2::Authorizer
    Properties:
      ApiId: !Ref Api
      AuthorizerType: JWT
      Name: cognito-jwt
      IdentitySource: ['$request.header.Authorization']
      JwtConfiguration:
        Issuer: !Sub https://cognito-idp.${AWS::Region}.amazonaws.com/${UserPool}
        Audience: [!Ref UserPoolClient]

  PrivateAlbIntegration:
    Type: AWS::ApiGatewayV2::Integration
    Properties:
      ApiId: !Ref Api
      IntegrationType: HTTP_PROXY
      IntegrationMethod: ANY
      IntegrationUri: !Ref InternalListener            # the internal ALB listener
      ConnectionType: VPC_LINK
      ConnectionId: !Ref VpcLink
      PayloadFormatVersion: '1.0'
      TimeoutInMillis: 10000                           # fail faster than the 29 second maximum

  PaymentsRoute:
    Type: AWS::ApiGatewayV2::Route
    Properties:
      ApiId: !Ref Api
      RouteKey: 'ANY /payments/{proxy+}'
      AuthorizationType: JWT
      AuthorizerId: !Ref JwtAuthorizer
      AuthorizationScopes: [payments/write]
      Target: !Sub integrations/${PrivateAlbIntegration}

  DefaultStage:
    Type: AWS::ApiGatewayV2::Stage
    Properties:
      ApiId: !Ref Api
      StageName: $default
      AutoDeploy: true
      DefaultRouteSettings:
        ThrottlingRateLimit: 100                       # requests per second
        ThrottlingBurstLimit: 200
      AccessLogSettings:
        DestinationArn: !GetAtt AccessLogGroup.Arn
        Format: '{"requestId":"$context.requestId","status":"$context.status","ip":"$context.identity.sourceIp","route":"$context.routeKey"}'
```

Explain these points:

- The **VPC link** lets the API reach an **internal** ALB. So the containers keep private addresses, and the ALB is not on the internet.
- The **JWT authorizer** checks the signature, issuer, audience and expiry of the token before any backend call. The route also requires a scope.
- The integration timeout is shorter than the 29-second maximum, so a slow service fails fast.
- The stage **throttles** to 100 requests a second with a burst of 200. Limits for each client need a REST API with usage plans.
- Access logs go to CloudWatch, for audit.
- Add WAF to protect the API, and a custom domain with an ACM certificate in the same region.
