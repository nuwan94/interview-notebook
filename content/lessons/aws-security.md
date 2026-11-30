---
title: AWS identity and security — IAM, KMS, Secrets Manager, Cognito and detection
nav: AWS security
slug: aws-security
summary: How identity and security work on AWS for Java and Spring Boot, IAM principals, roles and temporary credentials, policy types and how a request is evaluated, least privilege tooling, roles for tasks, pods, functions and pipelines, IAM Identity Center for people, Organizations and service control policies, KMS envelope encryption and key policies, Secrets Manager and Parameter Store, Cognito user pools, protection with WAF and Shield, detection with CloudTrail, Config, GuardDuty, Security Hub, Inspector and Macie, and what a bank adds, with examples and interview questions.
tags: [AWS, IAM, KMS, Secrets Manager, Cognito, Security, CloudTrail, GuardDuty, Encryption, Java, Spring Boot]
order: 59
topic: Cloud / AWS
updated: 2026-11-30
subnav: true
---

A bank checks security first on any cloud design, so interviews go deep. They ask what an IAM role is and why it replaces access keys. They ask how a request is evaluated when several policies apply, and what a service control policy does. They ask how a task or a pipeline gets permissions, how KMS envelope encryption works, and where secrets live and how they rotate. They ask how Cognito relates to OAuth and OIDC, and how you detect and respond to a problem.

This lesson follows the [service map](lesson:aws-service-map#security). It builds on [cloud basics](lesson:cloud-basics#iam) and the [shared responsibility model](lesson:cloud-basics#responsibility). It links to [authentication and authorization](lesson:authn-authz) and [cryptography](lesson:cryptography). Play the four scenes: roles, envelope encryption, secrets, and detection.

```demo
name: aws-security-walk
```

*The AWS service icons in the diagrams are the official AWS Architecture Icons, shown unmodified. This site is not affiliated with, endorsed by or sponsored by Amazon Web Services.*

> **One sentence to remember:** *Give every workload a role with only the permissions it needs, give people temporary access through single sign-on, encrypt with keys you control, keep secrets out of code, and record everything.*

```demo
name: aws-map-security
```

## The identity model {#identity}

IAM (Identity and Access Management) answers two questions for every API call: **who is calling**, and **are they allowed**.

- **Principals** are the callers: an **IAM role**, an IAM user, a federated user, an AWS service, or the account root.
- **The root user** of an account can do anything. Policies in the account cannot restrict it. Protect it with MFA. Store its credentials in a safe. Create no access keys for it. Use it only for the few tasks that require it.
- **IAM users** have long-lived passwords and access keys. These leak. So a modern design has **no IAM users, for people or for workloads**.
- **IAM roles** have no password and no keys. A principal **assumes** the role through **STS** (the Security Token Service). It receives **temporary credentials** (an access key, a secret and a session token), valid from 15 minutes to 12 hours. Services, applications, pipelines, other accounts, and people through single sign-on all use roles.
- **A role has two kinds of policy.** The **trust policy** says **who may assume** the role. The **permissions policies** say **what the role may do**. Mixing the two up is a common mistake.
- **Where credentials come from.** ECS tasks, EC2 instances, Lambda functions and EKS pods receive them from the metadata endpoint of the platform. The SDK finds them by itself through the **default credentials provider chain**: environment, web identity, container and instance providers, then profile files. Application code never handles a key ([Java](#java)).
- **Sessions and tags.** A session can carry **session tags** and a **session policy** that narrows its permissions for one use. This is how a broker gives a user a limited, short-lived grant.

## Policies and how a request is evaluated {#policies}

A policy is a JSON document of **statements**. Each has an `Effect` (Allow or Deny), an `Action`, a `Resource`, an optional `Principal` (in resource policies) and an optional `Condition`. There are several kinds:

| Policy | Attached to | Purpose |
| --- | --- | --- |
| **Identity-based** | A role, user or group. | What that identity may do. |
| **Resource-based** | The resource (a bucket, a key, a queue, a role trust). | Who may use the resource, **including other accounts**. |
| **Service control policy (SCP)** | An organization, OU or account. | The **maximum** permissions in the accounts. A guardrail. |
| **Permissions boundary** | A role or user. | The maximum that an identity policy can grant. Used for delegated administration. |
| **Session policy** | One assumed-role session. | Narrows that session. |
| **Endpoint policy** | A VPC endpoint. | What may pass through the endpoint ([endpoints](lesson:aws-networking#egress)). |

A request is evaluated like this:

1. **Everything is denied by default.**
2. An **explicit Deny in any policy always wins.**
3. Otherwise the request needs an **Allow** from the right places.
   - Within one account, an identity policy **or** a resource policy is enough.
   - An **SCP, a permissions boundary and a session policy must each also allow** the request. They only restrict. They never grant.
4. For **cross-account** access, both sides must agree: the identity policy of the caller **and** the resource policy in the other account.

Useful policy features:

- **Conditions.** Restrict by source IP, VPC or endpoint (`aws:SourceVpce`), MFA, TLS (`aws:SecureTransport`), time, region (`aws:RequestedRegion`), tags, and the organization (`aws:PrincipalOrgID`).
- **ABAC (attribute-based access control).** Allow when a tag of the principal equals a tag of the resource (`aws:PrincipalTag/team` equals `aws:ResourceTag/team`). One policy then serves many teams ([RBAC and ABAC](lesson:authn-authz#rbac-abac)).
- **Resource-level permissions.** Name the specific bucket prefix or table. Never use `"Resource": "*"` unless the action cannot be scoped.
- **Wildcards and `NotAction`** are easy to get wrong. `"Action": "*"` is the classic over-permission.

## Least privilege in practice {#least-privilege}

Nobody writes perfect policies at the start. So the process matters:

- **Start narrow.** Give the actions and resources the code needs, and read the `AccessDenied` messages as you test.
- **IAM Access Analyzer** finds resources shared outside your account or organization. It **generates a policy from CloudTrail activity** and validates policies against best practices. Its **unused access findings** list roles, users and permissions that nobody has used.
- **Last accessed information** shows which services and actions a role has really used, so you can remove the rest.
- **The policy simulator** and `aws iam simulate-principal-policy` test whether a call would be allowed.
- **Managed policies.** AWS managed policies (such as `AdministratorAccess` or `PowerUserAccess`) are broad. For real workloads, write **customer managed** policies, and keep them in code and under review ([infrastructure as code](lesson:aws-service-map#operations)).
- **Separate roles for separate jobs.** One role for each service and function, not one shared role for all. A compromise then stays small.

## Roles for workloads, pipelines and people {#roles}

| Who | How they get permissions |
| --- | --- |
| **ECS or Fargate task** | A **task role** (for the application) and a separate **execution role** (to pull the image and write logs). |
| **EKS pod** | **IRSA** or **EKS Pod Identity**, which map a Kubernetes service account to an IAM role ([EKS](lesson:aws-compute#ecs)). |
| **Lambda function** | An **execution role**, plus a resource policy that says who may invoke it. |
| **EC2 instance** | An **instance profile** that carries a role. |
| **CI/CD pipeline** | **OIDC federation**. The pipeline presents its signed identity token (GitHub Actions or GitLab CI) and assumes a role. There is **no stored AWS key**. The trust policy restricts it by repository and branch ([pipelines](lesson:cicd-fundamentals)). |
| **Another account** | **Cross-account role assumption**. The trust policy names the other account or organization. |
| **On-premises server** | **IAM Roles Anywhere**, using an X.509 certificate from the CA of the bank. |
| **Engineers and operators** | **IAM Identity Center**, below. |

**IAM Identity Center** is single sign-on for the workforce.

- It connects to the directory of the bank (SAML or SCIM from Entra ID, Okta and others).
- It enforces **MFA**.
- It maps a group to a **permission set**, which becomes a temporary role in each assigned account.
- Access is time-limited and central. It is removed when someone leaves the directory. There is no need for IAM users.

**Break-glass access.** Keep a tightly controlled, monitored emergency role for the case where single sign-on is down. Set alarms for when it is used.

## Accounts, organizations and guardrails {#organizations}

A bank does not run everything in one account. **AWS Organizations** groups accounts into **organizational units** (security, network, shared services, and workloads by environment). **Control Tower** builds the landing zone with baseline accounts and controls ([accounts](lesson:aws-service-map#accounts)). Separate accounts give a strong **blast radius** boundary. An IAM mistake or a compromise stops at the edge of the account.

**Service control policies** attach to the organization or an OU and set the **outer limit**. They do not grant anything. They do not apply to the management account. Typical guardrails:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyOutsideApprovedRegions",
      "Effect": "Deny",
      "NotAction": ["iam:*", "organizations:*", "route53:*", "cloudfront:*", "support:*"],
      "Resource": "*",
      "Condition": { "StringNotEquals": { "aws:RequestedRegion": ["ap-southeast-1", "ap-southeast-2"] } }
    },
    {
      "Sid": "ProtectAuditTrail",
      "Effect": "Deny",
      "Action": ["cloudtrail:StopLogging", "cloudtrail:DeleteTrail", "config:StopConfigurationRecorder", "guardduty:DeleteDetector"],
      "Resource": "*"
    },
    {
      "Sid": "NoRootUser",
      "Effect": "Deny",
      "Action": "*",
      "Resource": "*",
      "Condition": { "StringLike": { "aws:PrincipalArn": "arn:aws:iam::*:root" } }
    }
  ]
}
```

- The first statement keeps workloads in the approved regions (data residency).
- The second makes it impossible for anyone in the member accounts to switch off the audit trail.
- The third blocks use of the root user in member accounts.

Other common guardrails deny leaving the organization, creating IAM users or access keys, disabling S3 Block Public Access, and creating unencrypted volumes.

## AWS KMS {#kms}

**KMS** creates and controls encryption keys. Policy authorises every use, and CloudTrail logs it. The keys are protected in FIPS-validated hardware, and **the key material never leaves KMS**.

- **Key types.**
  - **AWS owned**: invisible, with no control for you.
  - **AWS managed** (`aws/s3`): created for you and rotated, with a fixed policy.
  - **Customer managed**: you set the key policy, the rotation, tags and aliases, and you can disable the key or schedule its deletion.
  - Banks mostly use **customer managed keys** for data in scope, because they give control and an audit trail.
- **Symmetric or asymmetric.** Symmetric keys (AES-256-GCM) cover encryption. Asymmetric keys (RSA, ECC) cover signing and key agreement, and the public key is available outside KMS.
- **Envelope encryption** (the second scene). KMS encrypts a **data key**, and the data key encrypts the data. `Encrypt` and `Decrypt` handle only **4 KB**. So for larger data the application calls `GenerateDataKey`, encrypts locally with AES-GCM, **discards the plaintext key** and stores the **encrypted data key** beside the ciphertext. Most AWS services (S3, EBS, RDS, DynamoDB) do this for you. The **AWS Encryption SDK** does it for your own code ([cryptography](lesson:cryptography#hybrid)).
- **Key policy.** Every key has a resource policy that is the **root of access**. A key policy that delegates to IAM (the default allows the account root) lets IAM policies grant use. Separate **key administrators** (who manage the key) from **key users** (who encrypt and decrypt). Deny use outside the organization.
- **Grants** give temporary, narrow permission to use a key. AWS services use them on your behalf.
- **Rotation.** Automatic **yearly rotation** of the key material keeps the same key ID and the old versions, so nothing has to be re-encrypted. Rotating by hand means a new key and an alias switch.
- **Encryption context.** Extra key-value data bound to the ciphertext and logged. It stops a ciphertext for one purpose from being decrypted for another.
- **Multi-Region keys** make related keys in several regions. Data encrypted in one region then decrypts in another (disaster recovery, global tables).
- **Quotas and cost.** KMS has **request rate limits**, and high-volume encryption can be throttled. Use **S3 Bucket Keys** and cache data keys. Each customer managed key costs a small monthly fee plus a fee per request.
- **CloudHSM** gives you a **dedicated hardware security module** under your sole control. It is for strict regulatory needs, at a much higher cost and effort. KMS custom key stores can use it.
- **Deleting a key** destroys all data under it. So KMS enforces a **7 to 30 day waiting period**, and you should set an alarm on `ScheduleKeyDeletion`.

## Secrets {#secrets}

- **Secrets Manager** stores a secret (a database credential, an API key, a certificate) encrypted with KMS. IAM and resource policies control access. It versions the secret and replicates it across regions. It **rotates it automatically** by calling a Lambda function (managed rotation exists for RDS and Aurora). The third scene shows this. It charges per secret and per API call.
- **Parameter Store** (in Systems Manager) holds configuration. `String` parameters are plain. `SecureString` parameters are KMS-encrypted. The standard tier is free and cheaper than Secrets Manager, but it has **no built-in rotation**.
- **Rules.** Nothing secret in source control, images, environment files, logs or tickets. Applications read secrets at start-up (or periodically) with their role, and keep them in memory only.
- **Avoid secrets where you can.** Use **IAM roles** instead of AWS keys. Use **IAM database authentication** (a 15 minute token) or RDS Proxy instead of a stored database password ([databases](lesson:aws-databases#connections)). Use OIDC federation instead of pipeline keys.
- **When one leaks.** Rotate it at once. Check CloudTrail for its use. Revoke sessions. Scan code and history for secrets (GitLeaks, GitHub secret scanning) in the pipeline.
- **ACM** (Certificate Manager) issues and **renews TLS certificates** for CloudFront, load balancers and API Gateway. Private CA issues certificates for internal and mutual TLS.

## Cognito and application identity {#cognito}

**Amazon Cognito** provides sign-in for **the users of your application** (customers). That differs from IAM, which is for AWS access:

- **User pool.** A user directory that handles registration, sign-in, **MFA**, password policies, account recovery, and social and SAML federation. It issues **OIDC tokens**: an ID token, an access token and a refresh token, all JWTs. It is an **OAuth 2.0 and OpenID Connect authorization server**. Your API validates the access token like any other ([OAuth 2.0](lesson:oauth2#validate), [OIDC](lesson:oidc#flow), [JWT validation](lesson:jwt#validation)).
- **Identity pool.** Exchanges a token (from a user pool or another provider) for **temporary AWS credentials**. A mobile app that uploads straight to S3 uses it.
- **Hosted UI, custom domain, Lambda triggers** (pre sign-up, token customisation) and **advanced security** (detection of compromised credentials and risky sign-ins).
- **With API Gateway or an ALB.** Both can validate Cognito tokens before the request reaches the service ([API Gateway](lesson:aws-networking#api-gateway)). A Spring Boot service can also act as an OAuth resource server ([Spring Security](lesson:spring-security#jwt-rs)).
- **Limits to know.** The user pool is a managed product with its own limits and its own migration cost. A bank with its own identity platform often keeps that platform. It uses Cognito only for a specific channel, or federates it.

## Protecting the application and the network {#protection}

- **WAF** filters web requests with managed rule groups, rate rules and custom rules. It attaches to CloudFront, an ALB, API Gateway or Cognito. **Shield** protects against DDoS: Standard is automatic and free, and **Advanced** adds response support and cost protection. **Network Firewall** filters traffic inside the VPC by domain and rule. The [networking lesson](lesson:aws-networking#edge) has the details.
- **Security groups and private subnets** keep the application away from the internet. **VPC endpoints with policies** keep AWS traffic private ([firewalls](lesson:aws-networking#firewalls)).
- **Encryption in transit** everywhere. Use TLS to the edge and the load balancer, and between services where the bank requires it. Use mutual TLS for service-to-service calls if needed ([mTLS](lesson:cryptography#mtls)).
- **S3 Block Public Access**, bucket policies that require TLS and the organization, and Object Lock for records ([storage security](lesson:aws-storage#security)).

## Detection and response {#detection}

Prevention sometimes fails. So record, check, alert and respond (the fourth scene):

| Service | What it does |
| --- | --- |
| **CloudTrail** | Records **every API call** (who, when, from where, what) for the management plane, and optionally data events (S3 object access). Send an **organization trail** to a locked bucket in a **log archive account**, with **log file validation**. |
| **AWS Config** | Records resource configuration over time and **checks it against rules** (no public bucket, encryption on, no open SSH). It has **conformance packs** and automatic remediation. |
| **GuardDuty** | Threat detection from CloudTrail, VPC Flow Logs, DNS logs, and S3 and EKS activity: compromised credentials, crypto-mining, unusual API use. |
| **Security Hub** | Collects findings from GuardDuty, Inspector, Macie, Config and partner tools across accounts. It scores the account against standards such as **CIS** and **PCI DSS**. |
| **Inspector** | Scans EC2, ECR images and Lambda functions for **known vulnerabilities**. |
| **Macie** | Finds **sensitive data** (card numbers, personal data) in S3. |
| **Detective** | Investigates a finding by showing the graph of related activity. |
| **IAM Access Analyzer** | External and unused access findings. |
| **EventBridge** | Routes findings to tickets, a chat channel, or an automatic action such as isolating an instance or disabling a key. |

Test the response runbook:

1. **Isolate** the resource: swap its security group, detach the role, deny with a policy.
2. **Preserve evidence**: snapshot the disk, keep the logs.
3. **Rotate** exposed credentials.
4. **Find the cause** in CloudTrail.
5. **Fix** it, and **learn**.

Run exercises. The first real incident is the wrong time to find a missing permission.

## Java and Spring Boot {#java}

- **No keys in code.** Build the SDK clients without credentials, for example `S3Client.create()`. The **default credentials provider chain** picks up the task role, the IRSA token, or the local profile in development.
- **Region and endpoint.** Set the region from configuration or the environment. Use VPC endpoints in the network without changing code.
- **Secrets.** Use **Spring Cloud AWS** (`spring.config.import=aws-secretsmanager:payments/db`), or the **AWS Secrets Manager JDBC library / caching client**. It caches the secret and refreshes it after a rotation. Reload the credentials of the connection pool after a rotation, or rely on RDS Proxy.
- **JWT validation.** A Spring Boot resource server points at the Cognito issuer URI. Spring downloads the keys and validates the signature, issuer, expiry and audience. Check the `scope` or group claims for authorization ([coding example](#coding-spring)).
- **Encryption in your own code.** Use the **AWS Encryption SDK**, or the KMS client with `GenerateDataKey` and AES-GCM, and bind an **encryption context** ([coding example](#coding-kms)).
- **Least privilege in tests.** Run integration tests against a role with the same limited policy, or against LocalStack with IAM enforcement. Then you find a missing permission in the pipeline.
- **Logging.** Never log tokens, secrets or full card numbers. Log the request ID, so CloudTrail and the application logs line up.

## Cost levers {#cost}

- **KMS.** Monthly key fees, per-request fees and throttling. Use S3 Bucket Keys and data key caching. Use one key for each data domain, not one for each object or table.
- **Secrets Manager.** A monthly price for each secret, plus API calls. Use Parameter Store for settings that are not secret, and cache secrets in the application.
- **CloudTrail.** The first management event trail is free. Extra trails and **data events** cost money and create volume. Log what an auditor needs.
- **GuardDuty, Config, Macie, Inspector and Security Hub** are priced by usage (events, resources, items scanned). Enable them for the organization and watch the bill for the first month, especially Macie on large buckets.
- **WAF** costs per web ACL, rule and request.
- **The cost of not doing it** (an incident, a failed audit) is far higher. So the right goal is the coverage you need at a sensible price, not the cheapest price.

## In a bank {#bank}

- **Landing zone.** Accounts for each environment and domain under Organizations. SCPs for the region, audit trail, encryption and public access guardrails. A separate **security** account and **log archive** account that workload teams cannot change.
- **People.** IAM Identity Center tied to the directory of the bank, with MFA. No IAM users. **Just-in-time elevated access**, with approval and a time limit. An alarmed break-glass role.
- **Workloads.** A role for each service, with least privilege reviewed in code. No long-lived keys. OIDC for pipelines. **Permissions boundaries** if teams may create their own roles.
- **Data protection.** Customer-managed KMS keys for each data domain, with separate administrators and users. Encryption everywhere (S3, EBS, RDS, DynamoDB, logs and backups). TLS enforced. Tokenisation or field-level encryption for card and personal data. Macie scans.
- **Secrets.** Secrets Manager with rotation. IAM database authentication where possible. Scans for secrets in source control.
- **Detection.** An organization CloudTrail with validation and Object Lock. Config conformance packs. GuardDuty and Security Hub in every account and region, with a delegated administrator. Alarms to the security operations centre. Tested playbooks.
- **Compliance evidence.** The controls above map to the frameworks of the bank (PCI DSS, MAS TRM in Singapore, ISO 27001, SOC 2). **AWS Artifact** gives the compliance reports of AWS itself for the audit.
- **Change and review.** Every IAM and SCP change goes through code review and an approval pipeline. **Access reviews** every quarter remove unused permissions.

Try it in the lab: [How IAM decides: deny by default, explicit deny wins](lab:aws-iam-evaluation).

## Cheat sheet {#cheatsheet}

| Topic | Remember |
| --- | --- |
| Roles | Temporary credentials through STS. A trust policy says who. Permissions policies say what. |
| No keys | Tasks, pods, functions and pipelines use roles. People use Identity Center. |
| Evaluation | Default deny. Explicit deny wins. SCP and boundary only limit. Cross-account needs both sides. |
| SCP | An organization guardrail. Never grants. Not for the management account. |
| Least privilege | Access Analyzer, last accessed, customer managed policies, one role for each job. |
| KMS | The key never leaves KMS. Envelope encryption with data keys. The key policy is the root of access. |
| Key types | AWS owned, AWS managed, customer managed (banks). |
| Rotation | KMS yearly and automatic. Secrets Manager on a schedule through Lambda. |
| Secrets | Secrets Manager (rotation) or Parameter Store (settings). Not in code. Prefer no secret at all. |
| Cognito | A user pool is sign-in and OIDC tokens. An identity pool gives AWS credentials. |
| Detect | CloudTrail, Config, GuardDuty, Security Hub, Inspector, Macie. |
| Logs | An organization trail to a locked log account, with validation. |
| Java | The default credentials chain, cached secrets, a resource server on the Cognito issuer. |

## Interview questions {#questions}

### [basic] What is an IAM role and why is it better than an access key? {#role-q}

An IAM role is an identity with permissions but no password and no long-lived keys. A principal assumes it through STS and gets temporary credentials that expire. So a leak has a short life, and there is nothing to store or rotate by hand.

Services, applications, pipelines, other accounts and people (through single sign-on) all use roles. The SDK picks up the credentials automatically.

### [basic] What is the difference between a trust policy and a permissions policy? {#trust-q}

The **trust policy** (a resource policy on the role) says who may assume the role. For example, the ECS tasks service, another account or a federated identity.

The **permissions policies** say what the role can do once assumed. For example, read one S3 prefix.

A role needs both: someone allowed to assume it, and permissions worth having.

### [basic] How does AWS decide whether to allow a request? {#evaluation-q}

Everything is denied by default. An explicit deny in any applicable policy wins.

Otherwise there must be an allow. Within one account, an identity policy or a resource policy is enough. But service control policies, permissions boundaries and session policies must also allow the request, because they only limit.

For cross-account access, both the identity policy of the caller and the policy of the resource in the other account must allow.

### [basic] What is a service control policy? {#scp-q}

It is a policy on an organization, an OU or an account. It sets the maximum permissions for the principals in those accounts. It grants nothing by itself. So a request needs an allow in the account, and the SCP must not block it.

Banks use SCPs as guardrails. For example: allow only approved regions, protect CloudTrail, block the root user, and prevent disabling encryption or public access settings. It does not apply to the management account.

### [basic] What is envelope encryption? {#envelope-q}

KMS encrypts a small data key, and the data key encrypts the data.

1. The application asks KMS for a data key. It gets a plaintext copy and an encrypted copy.
2. It encrypts the data locally with the plaintext key (AES-GCM), and discards that key.
3. It stores the ciphertext together with the encrypted data key.
4. To read the data, KMS decrypts the data key.

Large data is encrypted fast, the master key never leaves KMS, and each use is logged.

### [basic] When do you use Secrets Manager and when Parameter Store? {#secrets-q}

Use **Secrets Manager** for credentials and keys that need encryption, fine-grained access, audit and rotation, such as a database password. It costs a price for each secret.

Use **Parameter Store** for configuration values, with optional SecureString encryption. It costs less or nothing, but it has no built-in rotation.

Better still, remove the secret altogether with roles and IAM database authentication where possible.

### [basic] What is the difference between a Cognito user pool and an identity pool? {#cognito-q}

A **user pool** is a directory and sign-in service for the users of your application. It has registration, MFA and federation, and it issues OIDC tokens (JWTs) that your API validates.

An **identity pool** exchanges a token from a user pool or another provider for temporary AWS credentials. A client can then reach an AWS service directly.

Many applications use only a user pool.

### [intermediate] How does an ECS service get permission to read one S3 prefix and decrypt it with KMS? {#task-role-q}

Give the task a task role.

- The trust policy names `ecs-tasks.amazonaws.com`.
- The identity policy allows `s3:GetObject` on only that bucket prefix, and `kms:Decrypt` on the specific key. Ideally add a condition on the encryption context of the key, or on the S3 service.
- The key policy must also allow the role (or delegate to IAM).
- Keep the separate execution role for pulling the image and writing logs.

The SDK in the container finds the credentials from the task metadata. So no key appears anywhere.

### [intermediate] How would you let a GitHub Actions or GitLab pipeline deploy to AWS without storing keys? {#oidc-q}

1. Create an IAM OIDC identity provider for the CI system.
2. Create a deploy role. Its trust policy allows `sts:AssumeRoleWithWebIdentity` from that provider. Conditions on the audience and on the subject of the token pin it to one repository and branch or environment.
3. The pipeline requests its signed token and exchanges it for temporary credentials for the role. Then it deploys.

Nothing long-lived is stored. The credentials expire in an hour. CloudTrail shows each assumption.

### [intermediate] A developer has `AdministratorAccess` in a sandbox account but cannot create resources in an unapproved region. Why? {#scp-region-q}

An SCP on the organization or OU denies actions outside the approved regions. An SCP overrides what the identity policy allows.

The effective permissions are the intersection of the SCP, any permissions boundary and the identity policy, minus any explicit deny.

Check the SCPs on the OUs of the account, and the `aws:RequestedRegion` condition. Also confirm that the call is not to a global service that should be excluded.

### [intermediate] How do you give a partner's AWS account access to one bucket? {#cross-account-q}

There are two ways:

- A bucket policy that names the role of the partner as a principal, with specific actions and a prefix. Plus an identity policy in their account that allows the calls. Both sides are needed.
- A role in your account that trusts the account of the partner. They assume it with an external ID, to prevent the confused deputy problem.

Add conditions for TLS and, where possible, source IP or endpoint. Encrypt with a key whose policy also allows the partner. Log the access with CloudTrail data events.

### [intermediate] How do you rotate a database password without downtime? {#rotation-q}

Store it in Secrets Manager with rotation enabled. The rotation Lambda creates a new password version, sets it in the database, tests it and promotes it to current. The old version stays valid for a short time. The alternating users strategy keeps two database users, so the old one still works during the switch.

Applications read the secret through a caching client that refreshes on failure. Or they connect through RDS Proxy or with IAM authentication. Then connection pools pick up the change without a restart.

### [intermediate] How do you investigate suspected use of a leaked access key? {#incident-q}

1. Identify the key and its principal.
2. Deactivate the key before anything else. Or deny the sessions of the role with a policy that denies tokens issued before now.
3. Search CloudTrail for every call by that key, with source IPs and user agents. See what it did and where.
4. Check for new users, roles, keys, security group changes and data access.
5. Snapshot affected resources for evidence. Rotate related secrets. Review GuardDuty and Security Hub findings.
6. Fix the cause. For example, remove the key and use roles instead.

### [intermediate] How do customer-managed KMS keys help a bank, and what are their costs? {#cmk-q}

They give control and evidence.

- You define who can administer and who can use each key, and you separate those duties.
- You can rotate and disable keys, and share them across accounts.
- CloudTrail logs every use, which supports auditors and data classification.
- Disabling a key can make data unreadable.

The costs:

- A monthly fee for each key, and per-request charges.
- The risk of throttling at high volume. Use S3 Bucket Keys and data key caching.
- The work of writing key policies and keeping them correct.
- The danger of deleting a key that is still in use.

### [deep] Design access control for a bank's AWS platform with fifty teams. {#design-q}

1. **Structure.** An AWS Organizations structure with a security OU, a log archive account, a network account, shared services, and workload accounts for each team and environment. Create them through Control Tower or an account factory.
2. **Guardrails.** SCPs for approved regions, protected audit services, no root use, no IAM users or keys, and encryption and public access guardrails.
3. **People.** Sign in through IAM Identity Center from the bank directory, with MFA. Read-only by default, with just-in-time elevation.
4. **Workloads.** A role for each service. OIDC for pipelines. Teams create roles only under a permissions boundary.
5. **Data.** Customer-managed keys for each domain. Secrets in Secrets Manager. The organization trail goes to the locked log account.
6. **Detection.** Access Analyzer, Config, GuardDuty and Security Hub run everywhere with a delegated administrator and feed the security operations centre.
7. **Change.** All changes go through reviewed code and pipelines, with quarterly access reviews.

### [deep] How would you encrypt a customer's documents in your own service so that a leak of the bucket exposes nothing? {#design-kms-q}

Use envelope encryption with a customer-managed key for each data domain.

1. For each document, ask KMS for a data key, with an encryption context that names the customer and the document.
2. Encrypt locally with AES-GCM and a fresh nonce. Discard the plaintext key.
3. Store the ciphertext, the nonce and the encrypted data key.
4. In the key policy, allow `kms:Decrypt` only to the role of the service. Require the same context on decrypt. Then a stolen ciphertext cannot be decrypted by another caller or for another customer.
5. Add bucket encryption with SSE-KMS, a bucket policy that requires TLS, Block Public Access, and Object Lock if needed. Set alarms on unusual `Decrypt` volume.

Use the AWS Encryption SDK to avoid implementing it by hand.

### [deep] A service intermittently fails with KMS throttling errors. Why, and what do you change? {#kms-throttle-q}

KMS has request quotas for each account, for each operation, per second. A service that calls KMS for every object, every request or every small field exceeds them at peak.

Reduce the calls:

- Use S3 Bucket Keys.
- Cache data keys for a short time and reuse them for several operations. The caching materials manager of the Encryption SDK does this, with limits on age and use.
- Batch the work.
- Avoid decrypting on every read when a cache is allowed.

If needed, spread the load across a few keys or regions. Retry with backoff. Ask for a quota increase if the load is real. Monitor `ThrottledRequests`, and test at the expected peak.

### [coding] Write CloudFormation for an ECS task role with least privilege: read one S3 prefix, decrypt with one KMS key, read one secret, and nothing else. {#coding-role}

```yaml
Resources:
  PaymentsTaskRole:
    Type: AWS::IAM::Role
    Properties:
      RoleName: payments-task
      MaxSessionDuration: 3600
      PermissionsBoundary: !Sub arn:aws:iam::${AWS::AccountId}:policy/workload-boundary
      AssumeRolePolicyDocument:                      # the trust policy: who may assume this role
        Version: '2012-10-17'
        Statement:
          - Effect: Allow
            Principal: { Service: ecs-tasks.amazonaws.com }
            Action: sts:AssumeRole
            Condition:
              ArnLike: { 'aws:SourceArn': !Sub 'arn:aws:ecs:${AWS::Region}:${AWS::AccountId}:*' }
              StringEquals: { 'aws:SourceAccount': !Ref 'AWS::AccountId' }   # stops a confused deputy
      Policies:
        - PolicyName: payments-access
          PolicyDocument:                            # the permissions policy: what it may do
            Version: '2012-10-17'
            Statement:
              - Sid: ReadStatements
                Effect: Allow
                Action: [s3:GetObject]
                Resource: !Sub arn:aws:s3:::${StatementsBucket}/statements/*
              - Sid: ListOnlyThePrefix
                Effect: Allow
                Action: s3:ListBucket
                Resource: !Sub arn:aws:s3:::${StatementsBucket}
                Condition: { StringLike: { 's3:prefix': ['statements/*'] } }
              - Sid: DecryptWithPaymentsKey
                Effect: Allow
                Action: [kms:Decrypt, kms:GenerateDataKey]
                Resource: !GetAtt PaymentsKey.Arn
                Condition:
                  StringEquals: { 'kms:EncryptionContext:app': payments }     # only with the right context
              - Sid: ReadOwnSecret
                Effect: Allow
                Action: secretsmanager:GetSecretValue
                Resource: !Sub arn:aws:secretsmanager:${AWS::Region}:${AWS::AccountId}:secret:payments/db-*
```

Explain these points:

- The **trust policy** lets only ECS tasks in this account assume the role. The source conditions stop another service or account from tricking the ECS service into using it.
- The **permissions policy** names exact resources (one bucket prefix, one key, one secret) and has no wildcards on actions.
- Listing the bucket is allowed only for the prefix.
- The KMS permissions require the **encryption context**. So the role cannot decrypt data that was meant for other purposes.
- The **permissions boundary** caps what this role could ever be given.
- The session lasts one hour.
- The task uses a separate execution role to pull its image.
- The key policy must also allow this role. No access keys exist anywhere.

### [coding] Write Java that encrypts a document with KMS envelope encryption (GenerateDataKey and AES-GCM) and decrypts it again. {#coding-kms}

```java
public class EnvelopeCrypto {

    private static final int NONCE_BYTES = 12;
    private static final int TAG_BITS = 128;

    private final KmsClient kms;
    private final String keyId;
    private final SecureRandom random = new SecureRandom();

    public EnvelopeCrypto(KmsClient kms, String keyId) {
        this.kms = kms;
        this.keyId = keyId;
    }

    public record Envelope(byte[] encryptedDataKey, byte[] nonce, byte[] ciphertext) {}

    public Envelope encrypt(byte[] plaintext, Map<String, String> context) throws GeneralSecurityException {
        GenerateDataKeyResponse dk = kms.generateDataKey(r -> r
                .keyId(keyId)
                .keySpec(DataKeySpec.AES_256)
                .encryptionContext(context));                       // bound to the ciphertext and logged

        byte[] plainKey = dk.plaintext().asByteArray();
        try {
            byte[] nonce = new byte[NONCE_BYTES];
            random.nextBytes(nonce);                                // a new nonce for every message
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(plainKey, "AES"), new GCMParameterSpec(TAG_BITS, nonce));
            cipher.updateAAD(context.toString().getBytes(StandardCharsets.UTF_8));
            byte[] ciphertext = cipher.doFinal(plaintext);
            return new Envelope(dk.ciphertextBlob().asByteArray(), nonce, ciphertext);
        } finally {
            Arrays.fill(plainKey, (byte) 0);                        // discard the plaintext key
        }
    }

    public byte[] decrypt(Envelope e, Map<String, String> context) throws GeneralSecurityException {
        DecryptResponse dr = kms.decrypt(r -> r
                .ciphertextBlob(SdkBytes.fromByteArray(e.encryptedDataKey()))
                .keyId(keyId)
                .encryptionContext(context));                       // KMS refuses if the context differs

        byte[] plainKey = dr.plaintext().asByteArray();
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(plainKey, "AES"), new GCMParameterSpec(TAG_BITS, e.nonce()));
            cipher.updateAAD(context.toString().getBytes(StandardCharsets.UTF_8));
            return cipher.doFinal(e.ciphertext());                  // throws if the data was changed
        } finally {
            Arrays.fill(plainKey, (byte) 0);
        }
    }
}
```

Explain these points:

- `GenerateDataKey` returns the key twice: **plaintext** for local use, and **encrypted under the KMS key** for storage.
- The data is encrypted locally with **AES-256-GCM**. It gives confidentiality and tamper detection. Use a **fresh random nonce** each time, because reusing a nonce with the same key breaks GCM.
- The plaintext key is **wiped** after use.
- KMS checks the **encryption context** on decrypt and writes it to CloudTrail. So a ciphertext cannot be decrypted for a different customer or purpose. The context also goes into the GCM additional data.
- Only the small encrypted key travels to KMS, so a large file costs one KMS call.
- In production, prefer the **AWS Encryption SDK**. It does this with formats, key caching and algorithm suites that are already tested. Keep the `kms:Decrypt` permission of the role narrow.

### [coding] Configure a Spring Boot service as an OAuth resource server for a Cognito user pool, and load its database credentials from Secrets Manager. {#coding-spring}

```yaml
spring:
  config:
    import: aws-secretsmanager:payments/db        # Spring Cloud AWS, read with the task role
  datasource:
    url: jdbc:postgresql://${DB_HOST}:5432/payments
    username: ${username}                          # keys of the JSON secret become properties
    password: ${password}
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: https://cognito-idp.ap-southeast-1.amazonaws.com/${COGNITO_POOL_ID}

app:
  auth:
    client-id: ${COGNITO_CLIENT_ID}
```

```java
@Configuration
@EnableMethodSecurity
class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http, @Value("${app.auth.client-id}") String clientId) throws Exception {
        http
            .csrf(csrf -> csrf.disable())                                   // stateless API with bearer tokens
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/actuator/health/**").permitAll()
                .requestMatchers(HttpMethod.POST, "/payments/**").hasAuthority("SCOPE_payments/write")
                .anyRequest().authenticated())
            .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()));
        return http.build();
    }

    /** The issuer is checked by default. Cognito access tokens carry client_id instead of aud, so check it too. */
    @Bean
    JwtDecoder jwtDecoder(@Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}") String issuer,
                          @Value("${app.auth.client-id}") String clientId) {
        NimbusJwtDecoder decoder = JwtDecoders.fromIssuerLocation(issuer);
        OAuth2TokenValidator<Jwt> issuerValidator = JwtValidators.createDefaultWithIssuer(issuer);
        OAuth2TokenValidator<Jwt> clientValidator = jwt ->
                clientId.equals(jwt.getClaimAsString("client_id"))
                        ? OAuth2TokenValidatorResult.success()
                        : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "wrong client", null));
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(issuerValidator, clientValidator));
        return decoder;
    }
}
```

Explain these points:

- The application starts with the **task role only**. Spring Cloud AWS reads the secret `payments/db` with that role. So the database password never appears in the image, the repository or an environment file. A restart or a refresh picks up a rotation. IAM database authentication or RDS Proxy avoids the need.
- The **issuer URI** makes Spring download the signing keys of the pool and validate the signature, the issuer and the expiry.
- Cognito scopes become `SCOPE_` authorities. So the POST route needs the `payments/write` scope.
- The extra validator checks the **client** that the token was issued to. Cognito access tokens have a `client_id` claim and no `aud`.
- The API is stateless, so CSRF protection is off. That is safe for bearer tokens only.
- API Gateway or the ALB may validate the token too. The service still checks it, as defence in depth ([resource server](lesson:oauth2#spring-rs)).
