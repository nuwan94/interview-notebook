---
title: AWS CloudFormation — templates, stacks, change sets and drift
nav: CloudFormation
slug: cloudformation
summary: AWS infrastructure as code with CloudFormation, the template sections, parameters, mappings, conditions and intrinsic functions, stacks and their life cycle, change sets and what an update does to a resource, DeletionPolicy and UpdateReplacePolicy, rollback and the stuck states, drift detection and import, nested stacks, exports and StackSets, custom resources and macros, service roles and capabilities, CDK and SAM, running it in a pipeline with cfn-lint and cfn-guard, and how it compares with Terraform, with banking examples and interview questions.
tags: [CloudFormation, IaC, Infrastructure as code, AWS, CDK, StackSets, DevOps, Cloud, Java]
order: 97
topic: Cloud / Infrastructure as code
updated: 2026-11-30
subnav: true
---

An AWS interview often asks how you build the infrastructure, and CloudFormation is the answer AWS itself gives. Expect questions like these:

- What is a CloudFormation template, and what is a stack?
- What is a change set, and why use one?
- What happens to a resource when you update a property?
- What does `DeletionPolicy: Retain` do?
- A stack is stuck in `UPDATE_ROLLBACK_FAILED`. What now?
- What is drift, and how do you find it?
- How do you deploy the same template to fifty accounts?
- How is CloudFormation different from Terraform and CDK?

This lesson builds on [Terraform](lesson:terraform#what), [the AWS service map](lesson:aws-service-map#operations) and [CI/CD fundamentals](lesson:cicd-fundamentals#stages). The examples use a bank. Play the four scenes: template to stack, a change set, rollback and drift, and many accounts at once.

```demo
name: cloudformation-walk
```

> **One sentence to remember:** *A template describes the resources you want, AWS builds them as one stack, and a change set shows what an update will do before it happens.*

In more detail: AWS keeps the state for you, an update can replace a resource, so read the change set, and set a policy on anything that holds data.

## What CloudFormation is {#what}

**CloudFormation** is the infrastructure as code service of AWS. You write a **template**, a YAML or JSON file that lists the resources you want. CloudFormation reads it and creates the resources in the right order. The group of resources that one template creates is called a **stack**.

The ideas are the same as in Terraform ([infrastructure as code](lesson:terraform#what)): the template lives in git, a teammate reviews it, and the same template builds dev, stage and prod. The main differences are these:

- **AWS keeps the state.** There is no state file to store, lock or protect. CloudFormation remembers which real resource belongs to which part of the template.
- **It only works with AWS.** A few third-party resources exist, but the tool is built for AWS.
- **It is a managed service.** There is nothing to install on a server. AWS runs the engine, and it can roll a failed change back for you.
- **New AWS features can arrive late.** A new service may have no CloudFormation resource for a while.

You can use CloudFormation in three ways:

| Way | What you write | Typical use |
| --- | --- | --- |
| **Plain templates** | YAML or JSON | Small stacks, and teams that want to see exactly what is deployed |
| **AWS SAM** | A short YAML that expands into CloudFormation | Lambda and API Gateway applications |
| **AWS CDK** | Java, TypeScript or Python that produces a template | Larger systems where loops, functions and tests help |

All three end up as a CloudFormation stack, so the stack concepts in this lesson apply to all of them.

## The parts of a template {#template}

A template has these sections. Only `Resources` is required.

| Section | What it holds |
| --- | --- |
| `AWSTemplateFormatVersion` | The template version. The only value is `2010-09-09`. |
| `Description` | A text that explains the template. |
| `Metadata` | Extra information, for example how the console groups the parameters. |
| `Parameters` | Values you pass in when you create or update the stack. |
| `Rules` | Checks on the parameter values. |
| `Mappings` | A fixed lookup table, for example an AMI id for each region. |
| `Conditions` | Yes or no tests, used to create a resource only in some cases. |
| `Transform` | A macro that rewrites the template, such as SAM. |
| `Resources` | The things to create. This is the only required section. |
| `Outputs` | Values to show or share after the stack is created. |

A resource has a **logical id** (the name inside the template), a **type** such as `AWS::S3::Bucket`, and **properties**. The real thing that AWS creates has a **physical id**, for example the actual bucket name. Other parts of the template point to a resource by its logical id.

```yaml
AWSTemplateFormatVersion: '2010-09-09'
Description: A private bucket for statements

Parameters:
  Environment:
    Type: String
    AllowedValues: [dev, stage, prod]

Conditions:
  IsProd: !Equals [!Ref Environment, prod]

Resources:
  StatementsBucket:                  # the logical id
    Type: AWS::S3::Bucket
    Properties:
      VersioningConfiguration:
        Status: !If [IsProd, Enabled, Suspended]
      PublicAccessBlockConfiguration:
        BlockPublicAcls: true
        BlockPublicPolicy: true
        IgnorePublicAcls: true
        RestrictPublicBuckets: true

Outputs:
  BucketName:
    Value: !Ref StatementsBucket     # for a bucket, Ref returns the name
```

**Limits to know.** A stack can have 500 resources, and a template can have 200 parameters and 200 outputs. A template passed in the request can be up to 51,200 bytes. A template stored in S3 can be up to 1 MB. When a stack grows too big, split it into several stacks.

## Parameters, mappings and conditions {#params}

**Parameters** make one template work in many places. Give each one a type, a default if it makes sense, and rules:

```yaml
Parameters:
  Environment:
    Type: String
    AllowedValues: [dev, stage, prod]
  DbPassword:
    Type: String
    NoEcho: true                       # hides the value in the console and the API
  LatestAmiId:
    Type: AWS::SSM::Parameter::Value<AWS::EC2::Image::Id>
    Default: /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64
```

- **`NoEcho`** hides a value in the console and in the API output. It does not encrypt anything, and the value can still appear in other places. For real secrets, use a dynamic reference to Secrets Manager (see below).
- **SSM parameter types** read a value from Parameter Store when the stack runs, so the template does not hold an AMI id.
- **Parameter files.** You usually keep one small file for each environment and pass it with `--parameter-overrides`.

**Mappings** are lookup tables that never change, such as an instance size for each environment. Read them with `Fn::FindInMap`.

**Conditions** are tests such as `!Equals [!Ref Environment, prod]`. Put `Condition: IsProd` on a resource to create it only in production, or use `!If` inside a property to pick a value. Use `AWS::NoValue` to leave a property out.

**Dynamic references** read a value when the stack is created, so the secret is never in the template:

```yaml
MasterUserPassword: '{{resolve:secretsmanager:payments/db:SecretString:password}}'
```

For an RDS database it is even better to set `ManageMasterUserPassword: true` and let RDS keep the password in Secrets Manager ([databases](lesson:aws-databases#rds)).

## Intrinsic functions and pseudo parameters {#functions}

**Intrinsic functions** are the small helpers you use inside a template. The short form starts with `!`.

| Function | What it does | Example |
| --- | --- | --- |
| `!Ref` | Returns the value of a parameter, or the main id of a resource. | `!Ref StatementsBucket` |
| `!GetAtt` | Returns one attribute of a resource. | `!GetAtt StatementsBucket.Arn` |
| `!Sub` | Puts values into a string. | `!Sub 'arn:aws:s3:::${StatementsBucket}/*'` |
| `!Join` | Joins a list with a separator. | `!Join ['-', [payments, !Ref Environment]]` |
| `!Select`, `!Split` | Pick an item from a list, or split a string. | `!Select [0, !GetAZs '']` |
| `!FindInMap` | Reads a mapping. | `!FindInMap [Sizes, !Ref Environment, Db]` |
| `!If`, `!Equals`, `!And`, `!Or`, `!Not` | Conditions. | `!If [IsProd, 3, 1]` |
| `!ImportValue` | Reads an output that another stack exported. | `!ImportValue network-VpcId` |
| `!GetAZs`, `!Cidr` | Zones of a region, and CIDR ranges. | `!Cidr [10.0.0.0/16, 6, 8]` |
| `Fn::ForEach` | Repeats a block for a list (needs the `AWS::LanguageExtensions` transform). | Create a queue for each name |

**Pseudo parameters** are values that CloudFormation provides: `AWS::Region`, `AWS::AccountId`, `AWS::StackName`, `AWS::StackId`, `AWS::Partition` and `AWS::NoValue`. They help you build names and ARNs that work in every account and region, without writing the account number into the template.

**Dependencies.** When one resource uses `!Ref` or `!GetAtt` on another, CloudFormation knows the order. When there is no such link but the order still matters, add `DependsOn`. CloudFormation builds a graph, then creates independent resources at the same time, as Terraform does.

## Stacks and their life cycle {#stacks}

A **stack** is the running copy of a template. Each stack has a name, parameters, outputs, tags and a status. You create, update and delete the stack as one unit. Deleting the stack deletes its resources, unless a policy says to keep them.

The status tells you what is happening:

| Status | Meaning |
| --- | --- |
| `CREATE_IN_PROGRESS` and `CREATE_COMPLETE` | The first creation is running, or finished. |
| `UPDATE_IN_PROGRESS` and `UPDATE_COMPLETE` | An update is running, or finished. |
| `ROLLBACK_COMPLETE` | The **first creation failed** and was rolled back. The stack is empty, and you can only delete it. |
| `UPDATE_ROLLBACK_COMPLETE` | An **update failed** and went back to the last good state. The stack works. |
| `UPDATE_ROLLBACK_FAILED` | The rollback itself failed. The stack is stuck until you continue the rollback. |
| `DELETE_FAILED` | A resource could not be deleted. |
| `REVIEW_IN_PROGRESS` | A change set for a new stack exists, but it was not executed. |

**Stack events** show each step with a reason. When something fails, the first `CREATE_FAILED` or `UPDATE_FAILED` event is the one that explains it. Later events are only a result of it.

**Protections for a stack:**

- **Termination protection** stops someone from deleting the whole stack by accident.
- **A stack policy** is a JSON document that blocks updates to chosen resources, for example the production database.
- **A service role** (`--role-arn`) is an IAM role that CloudFormation assumes to do the work. The engineer needs permission to call CloudFormation and to pass that role, but not to create every resource.
- **Capabilities.** If a template creates IAM resources, you must confirm it with `CAPABILITY_IAM` or `CAPABILITY_NAMED_IAM`. If it uses macros or nested stacks, you need `CAPABILITY_AUTO_EXPAND`. This stops a template from creating permissions by surprise.

## Change sets and updates {#change-sets}

When you update a stack, you can apply the new template at once, or you can first create a **change set**. A change set is a **preview**: it lists what CloudFormation would add, modify or remove, and it changes nothing. After you read it, you execute it or delete it. This is the same idea as `terraform plan`.

```bash
aws cloudformation create-change-set --stack-name payments --change-set-name review-42 \
  --template-body file://template.yaml --parameters ParameterKey=Environment,ParameterValue=prod \
  --capabilities CAPABILITY_NAMED_IAM
aws cloudformation describe-change-set --stack-name payments --change-set-name review-42
aws cloudformation execute-change-set --stack-name payments --change-set-name review-42
```

**What an update does to a resource.** Each property of each resource type has one of three behaviours. The documentation for the resource type says which one:

| Behaviour | What happens |
| --- | --- |
| **No interruption** | The resource is changed in place and keeps running. |
| **Some interruption** | The resource is changed in place, but it may stop for a short time, for example a restart. |
| **Replacement** | CloudFormation creates a **new** resource, moves the stack to it, and then deletes the old one. |

Replacement is the one to watch. A new database is empty, a new bucket has a new name, and anything that pointed to the old resource now points to the new one. In a change set, look at the `Replacement` column: `True` is certain, and `Conditional` depends on a value.

**Two traps that cause replacements:**

- **Hard-coded names.** If you set a name such as `BucketName: payments-statements`, a change that needs a replacement fails, because the new resource cannot have the same name as the old one. Let CloudFormation generate the name, or add a suffix.
- **A property you cannot update in place.** Changing the engine of a database or the name of a table replaces it. Check the property documentation before you change it.

**`DeletionPolicy` and `UpdateReplacePolicy`** protect data:

| Policy | Values | What it controls |
| --- | --- | --- |
| `DeletionPolicy` | `Delete`, `Retain`, `RetainExceptOnCreate`, `Snapshot` | What happens when the resource is removed from the template, or the stack is deleted. |
| `UpdateReplacePolicy` | `Delete`, `Retain`, `Snapshot` | What happens to the **old** resource when an update replaces it. |

Set both on every database, bucket and key. `Snapshot` takes a final backup before the resource goes, and works for resources that support snapshots, such as RDS and EBS volumes. `Retain` leaves the resource in the account, outside the stack.

## Rollback and troubleshooting {#rollback}

CloudFormation **rolls back automatically** when a change fails:

- If the **first creation** fails, it deletes what it built, and the stack ends in `ROLLBACK_COMPLETE`. You must delete that stack before you can create it again with the same name. While you debug, you can turn the rollback off with `--disable-rollback` (or `--on-failure DO_NOTHING`), so the failed resources stay for you to inspect.
- If an **update** fails, it goes back to the last good version, and the stack ends in `UPDATE_ROLLBACK_COMPLETE`.
- **Rollback triggers** are CloudWatch alarms that watch the stack during an update. If an alarm fires, CloudFormation rolls the update back. This is how you add a health check to a deployment.

**Stuck in `UPDATE_ROLLBACK_FAILED`.** This happens when the rollback cannot restore a resource, for example someone deleted it by hand, or a role lost its permission. Fix the cause (recreate the resource or restore the permission), then run **continue update rollback**. If one resource cannot be fixed, you can tell CloudFormation to skip it.

**Common failures and what to check:**

| Symptom | Likely cause |
| --- | --- |
| `CREATE_FAILED` with "already exists" | A hard-coded name collides with a resource that exists. |
| `AccessDenied` or "not authorized" | The service role or the caller lacks a permission, or a service control policy blocks it. |
| A resource waits for a long time | A dependency is not ready, or a custom resource never sent its answer. |
| `Rollback requested by user` after a failure | The real reason is in an earlier event. Read the first failed event. |
| "Export cannot be deleted as it is in use" | Another stack imports that value. |
| Template validation error | A syntax or type problem. Run `aws cloudformation validate-template` and `cfn-lint`. |

A **`CreationPolicy`** with `cfn-signal` makes CloudFormation wait until an instance reports that its start-up script finished. Without it, CloudFormation only knows that the instance started, not that the application works.

## Drift {#drift}

**Drift** is when the real resource no longer matches the template, because someone changed it in the console. CloudFormation can look for it. **Drift detection** compares the actual properties with the expected ones, and marks each resource `IN_SYNC` or `MODIFIED`, and the stack `DRIFTED` or `IN_SYNC`.

```bash
aws cloudformation detect-stack-drift --stack-name payments
aws cloudformation describe-stack-resource-drifts --stack-name payments --stack-resource-drift-status-filters MODIFIED
```

- Not every resource type supports drift detection, and detection looks only at the properties that the template sets.
- CloudFormation **reports** drift. It does not fix it. To fix it, change the resource back by hand, or update the stack. An update does not always undo a console change, because CloudFormation compares the new template with the old template, not with reality. To be sure, make the template and the real resource match first.
- Prevent drift with permissions: let people read production, and let only the pipeline change it. Run detection on a schedule, and alert on `DRIFTED`.

**Import.** To bring an existing resource under CloudFormation, use **resource import**. You add the resource to the template with `DeletionPolicy: Retain`, give its identifier, and create an import change set. The **IaC generator** can also scan an account and produce a starting template. After the import, run drift detection to check that the template matches.

## Many stacks: nested stacks, exports and StackSets {#nested}

A big system does not fit in one stack. There are three ways to split it, and they solve different problems:

| Tool | What it does | When to use it |
| --- | --- | --- |
| **Nested stacks** | A parent template creates child stacks with `AWS::CloudFormation::Stack` and passes parameters. | Reuse one pattern, such as a standard queue, inside one application. |
| **Cross-stack references** | One stack **exports** an output, and another **imports** it with `!ImportValue`. | A shared network stack that many application stacks use. |
| **StackSets** | Deploy one template to many accounts and regions. | A baseline for every account in the organisation. |

**Exports have a cost.** While another stack imports an export, you cannot change or delete that export. This ties the two stacks together. A softer way is to write the value to **Parameter Store** and have the other stack read it with an SSM parameter type.

**StackSets** are how a bank applies a baseline everywhere: the logging bucket, the security roles, the GuardDuty settings. With **service-managed** permissions, StackSets works with AWS Organizations and deploys to an organisational unit, and new accounts get the stack by themselves. With **self-managed** permissions, you create the administrator and execution roles. You control how many accounts go at once, and how many failures stop the rollout ([accounts](lesson:aws-service-map#accounts)).

**Layout in practice.** Keep stacks along the lines of how often they change and who owns them: network, then data, then applications. A stack that changes every day should not hold a database that you never want to touch.

## Custom resources, macros and hooks {#custom}

Sometimes CloudFormation has no resource for what you need.

- **Custom resources** call a Lambda function (or an SNS topic) when the stack creates, updates or deletes them. The function does the work and **must send a response** back to a pre-signed URL. If it never answers, the stack waits for about an hour and then fails. Use the `cfn-response` module or the `crhelper` library, always handle the `Delete` request, and set a short timeout on the function.
- **Macros and transforms** rewrite the template before it runs. `AWS::Serverless-2016-10-31` is the SAM transform. `AWS::Include` pulls in a snippet from S3. You can also write your own macro as a Lambda function.
- **Hooks** run checks before a resource is created or updated, and can stop the change. For example, a hook can block an unencrypted bucket.
- **The registry** lets you use third-party resource types, and publish your own.

Use a custom resource as the last choice. Each one is code that you must test and keep.

## CDK and SAM {#cdk}

**AWS CDK** lets you write the infrastructure in a normal language. You create **constructs**, and `cdk synth` turns them into a CloudFormation template. `cdk deploy` then runs that template as a stack. So everything in this lesson about stacks, change sets and rollback still applies.

```java
Bucket statements = Bucket.Builder.create(this, "Statements")
        .versioned(true)
        .encryption(BucketEncryption.KMS_MANAGED)
        .blockPublicAccess(BlockPublicAccess.BLOCK_ALL)
        .removalPolicy(RemovalPolicy.RETAIN)       // becomes DeletionPolicy: Retain
        .build();
```

- **Higher-level constructs** set safe defaults and wire the permissions. `bucket.grantRead(role)` writes the IAM policy for you.
- **Bootstrapping** (`cdk bootstrap`) creates a stack with a bucket and roles that CDK needs in each account and region.
- **`cdk diff`** shows what would change, like a change set.
- **Test** the synthesised template with assertions (the `Template` class), and with `cfn-lint` and `cfn-guard`.
- **Generated names.** CDK makes logical ids from the construct path. Renaming or moving a construct changes the logical id, and CloudFormation then **replaces** the resource. Keep construct ids stable, and read `cdk diff` before you deploy.

**AWS SAM** is a shorter way to describe serverless applications. `AWS::Serverless::Function` expands into a Lambda function, a role and event sources. The `sam` CLI builds, tests locally and deploys.

## CloudFormation in a pipeline {#pipeline}

A good pipeline for CloudFormation follows the same plan, review, apply pattern as Terraform ([pipelines](lesson:terraform#pipeline)):

1. **On a pull request:** run `cfn-lint` (syntax and best practice), `cfn-guard` or Checkov (company rules), and create a **change set**. Post it for review.
2. **After approval:** a person or a rule approves, then the pipeline executes the **same** change set, so what was reviewed is what runs.
3. **In production:** deploy with a **service role**, add **rollback triggers** from CloudWatch alarms, and keep **termination protection** on.
4. **Sign in with OIDC.** The pipeline assumes a role through a short-lived token, with no stored AWS keys ([OIDC](lesson:aws-security#roles)).
5. **Watch for drift** with a nightly check.

```yaml
# GitHub Actions: a reviewed change set, then execute
- uses: aws-actions/configure-aws-credentials@v4
  with:
    role-to-assume: arn:aws:iam::111122223333:role/payments-deploy
    aws-region: ap-southeast-1
- run: cfn-lint template.yaml
- run: |
    aws cloudformation deploy --stack-name payments --template-file template.yaml \
      --parameter-overrides Environment=prod --capabilities CAPABILITY_NAMED_IAM \
      --no-execute-changeset
```

`aws cloudformation deploy` creates the change set and, by default, executes it. The `--no-execute-changeset` flag stops after the preview, so a person can approve it first.

## For a Java developer {#java}

- **CDK in Java.** You write the stack as a Java class, use your IDE, and test it with JUnit. The output is the same CloudFormation.
- **The SDK.** `CloudFormationClient` from the AWS SDK for Java v2 can create stacks and read events. Platform tools use it. Most application code does not.
- **Pass values, not secrets.** An application should read its settings from Parameter Store or Secrets Manager. The stack writes the names of those values into the task definition, so the code never needs a password from the template ([Spring configuration](lesson:spring-boot#config)).
- **Export what other stacks need.** A queue URL or a bucket name is output from the stack that owns it.

## An example for a bank {#bank}

- **Baseline with StackSets.** Every new account gets the same stack: a CloudTrail trail, a Config recorder, the security roles and the budget alarm.
- **Guardrails.** Service control policies block console changes to production. Only the pipeline role can change a stack there.
- **Change control.** A change set is attached to every change request. The approver sees replacements and deletions before anything runs.
- **Data protection.** Every database, bucket and key has `DeletionPolicy` and `UpdateReplacePolicy` set, KMS encryption on, and a stack policy that blocks updates to it by hand.
- **Evidence.** Stack events, change sets and CloudTrail show who changed what and when ([security](lesson:aws-security#detection)).
- **Separation of duties.** The developer who writes the template cannot approve or run the production deployment.

## Common mistakes {#mistakes}

- **Hard-coded resource names.** They make replacements fail and stacks collide between accounts.
- **No `DeletionPolicy` on data.** Deleting a stack, or replacing a resource, then deletes the data.
- **Applying without a change set.** A surprise replacement of a database is easy to miss.
- **Editing resources in the console.** The stack then drifts, and the next update can fail or undo the change.
- **One giant stack.** It is slow, risky to change, and close to the 500 resource limit.
- **Long chains of exports.** Stacks that import from each other become hard to change or delete.
- **Secrets in parameters or outputs.** `NoEcho` only hides a value. Use Secrets Manager.
- **Skipping `cfn-lint`.** Many errors are found in seconds, before AWS sees them.
- **Renaming a CDK construct.** The logical id changes, and the resource is replaced.

## Related pieces {#related}

- [Terraform](lesson:terraform#choose-q): the multi-cloud tool, and when to choose it instead.
- [Azure ARM templates and Bicep](lesson:azure-templates#what): the same idea on Azure.
- [AWS service map](lesson:aws-service-map#operations): CloudFormation among the operations tools.
- [AWS security](lesson:aws-security#organizations): service control policies and the account layout that StackSets deploy into.
- [Deployment strategies](lesson:deployment-strategies#overview): how the applications on this infrastructure are released.

## Cheat sheet {#cheatsheet}

| Topic | Remember |
| --- | --- |
| template | YAML or JSON. Only `Resources` is required. |
| stack | One running copy of a template. Create, update and delete it as a unit. |
| state | AWS keeps it. There is no state file to manage. |
| parameters | Make a template reusable. `NoEcho` hides but does not protect. |
| secrets | Dynamic references to Secrets Manager, or `ManageMasterUserPassword`. |
| `!Ref`, `!GetAtt`, `!Sub` | Point to resources, read attributes, build strings. |
| change set | A preview of the update. Read the `Replacement` column. |
| replacement | A new resource is created, then the old one is deleted. |
| `DeletionPolicy` | `Retain` or `Snapshot` on every database, bucket and key. |
| `UpdateReplacePolicy` | Protects the old resource when an update replaces it. |
| rollback | Automatic. `ROLLBACK_COMPLETE` means delete and retry. |
| stuck rollback | Fix the cause, then continue the update rollback. |
| drift | Detection reports it and does not fix it. |
| nested stack | Reuse a pattern inside one application. |
| exports | Tie stacks together. Prefer Parameter Store for loose links. |
| StackSets | One template to many accounts and regions. |
| custom resource | Lambda-backed. Always answer, and always handle delete. |
| CDK | Code that becomes a template. Keep construct ids stable. |
| pipeline | `cfn-lint`, `cfn-guard`, change set, approval, OIDC, rollback alarms. |

## Interview questions {#questions}

### [basic] What is CloudFormation? {#cfn-q}

It is the AWS service for infrastructure as code. You write a template in YAML or JSON that lists the resources you want. CloudFormation creates them in the right order as one stack.

1. The template is reviewed in git, like code.
2. AWS keeps the state, so there is no state file to manage.
3. It only works with AWS.

### [basic] What is the difference between a template and a stack? {#stack-q}

A template is the file. A stack is the running result of that file in one account and region.

You can create many stacks from one template, for example one for dev and one for prod, each with its own parameters. You create, update and delete a stack as one unit.

### [basic] What is a change set and why use one? {#changeset-q}

A change set is a preview of an update. It lists the resources that CloudFormation would add, modify, replace or remove, and it changes nothing.

1. Create the change set from the new template.
2. Read it, and look at the `Replacement` column.
3. Execute it, or delete it.

Use one for every production change, because an update can replace a resource and lose its data.

### [basic] What are the main sections of a template? {#sections-q}

`Resources` is the only required one. The others are optional.

- `Parameters` for input values.
- `Mappings` for fixed lookup tables.
- `Conditions` for yes or no tests.
- `Outputs` for values to show or share.
- `Transform` for macros such as SAM.

### [basic] What do `!Ref` and `!GetAtt` do? {#ref-q}

`!Ref` returns the value of a parameter, or the main id of a resource. For a bucket it is the name.

`!GetAtt` returns one other attribute, for example `!GetAtt Bucket.Arn`. Both also tell CloudFormation that one resource depends on another, so it builds them in the right order.

### [basic] What does `DeletionPolicy: Retain` do? {#retain-q}

It tells CloudFormation to keep the real resource when it is removed from the template or when the stack is deleted. The resource stays in the account, outside any stack.

`Snapshot` takes a final backup first, for resources that support it. Use these on databases, buckets and keys, so a deleted stack does not delete the data.

### [intermediate] What does CloudFormation do when you change a property? {#update-q}

It depends on the property. Each one has one of three behaviours:

1. **No interruption:** the resource changes in place.
2. **Some interruption:** it changes in place, but may stop for a short time.
3. **Replacement:** CloudFormation creates a new resource, then deletes the old one.

The documentation for the resource says which one applies, and the change set shows it. Replacement is dangerous for anything that holds data.

### [intermediate] Why can a hard-coded name make an update fail? {#name-q}

A replacement creates the new resource before it deletes the old one. If you set a fixed name, such as a bucket name, the new resource has the same name as the old one, and the creation fails.

Let CloudFormation generate the name. If you need a readable name, add a suffix such as the stack name or a short hash. Fixed names also make the same template fail when you deploy it twice in one account.

### [intermediate] What is drift and how do you find it? {#drift-q}

Drift means a real resource no longer matches the template, because someone changed it outside CloudFormation.

1. Run drift detection on the stack. It marks resources `IN_SYNC` or `MODIFIED`.
2. Read the differences for each property.
3. Fix it: change the resource back, or change the template to keep the new setting, then update.

Detection only reports. Not every resource type supports it. Run it on a schedule, and limit console access to production.

### [intermediate] A stack is in `ROLLBACK_COMPLETE`. What do you do? {#rollbackcomplete-q}

That status means the first creation failed and CloudFormation removed everything it built. The stack cannot be updated. You must delete it and create it again.

1. Read the stack events and find the first `CREATE_FAILED` event. That one gives the real reason.
2. Fix the template or the permission.
3. Delete the empty stack, and create it again.

While you debug, create it with rollback turned off, so the failed resources stay for you to inspect.

### [intermediate] A stack is in `UPDATE_ROLLBACK_FAILED`. How do you recover? {#stuck-q}

The rollback could not put a resource back, so the stack is stuck.

1. Read the events to see which resource failed and why. Often someone deleted the resource by hand, or a permission is missing.
2. Fix the cause: recreate the resource, or restore the permission.
3. Run **continue update rollback**. If one resource cannot be fixed, you can skip it, and then fix it later.

Afterwards, find out why the first update failed, and run drift detection.

### [intermediate] How do you share a value between two stacks? {#export-q}

There are two ways:

- **Export and import.** The first stack exports an output, and the second reads it with `!ImportValue`. It is simple, but the export cannot be changed or deleted while another stack uses it. That ties the stacks together.
- **Parameter Store.** The first stack writes the value to an SSM parameter, and the second reads it through an SSM parameter type. The link is looser, and you can change the value without touching the other stack.

For a very shared value, such as a VPC id, an export is fine. Prefer Parameter Store for the rest.

### [intermediate] What are nested stacks, and when do you use them? {#nested-q}

A nested stack is a stack that a parent stack creates with an `AWS::CloudFormation::Stack` resource, which points to a child template and passes parameters.

Use them to reuse one pattern, such as a queue with a dead-letter queue, in several places inside one application, and to stay under the resource limit. The parent updates the children, so one update runs through the whole tree.

### [intermediate] How do you handle secrets in a template? {#secrets-q}

Never put a secret in a parameter, a default value or an output. `NoEcho` only hides it on screen.

1. Use a **dynamic reference** such as `{{resolve:secretsmanager:payments/db:SecretString:password}}`, so the value is read when the stack runs.
2. For RDS, set `ManageMasterUserPassword: true`, and RDS keeps the password in Secrets Manager and rotates it.
3. Give the application a role to read the secret, instead of passing it in.

### [deep] When would you choose CloudFormation, CDK or Terraform? {#choose-q}

Choose by the team and the scope, not by fashion.

- **CloudFormation (plain templates):** you work only on AWS, you want AWS to run the engine and keep the state, and the team is fine with YAML.
- **CDK:** you work only on AWS, and you want loops, functions, tests and the IDE of a real language. It still ends as CloudFormation, so you keep stacks, change sets and rollback.
- **Terraform:** you use several clouds or many services outside AWS, the team already knows it, or you want one tool and one workflow everywhere.

A bank often has a standard, and a common one is Terraform for the platform and CDK or CloudFormation for AWS-only products. Pick one for each area, and avoid mixing tools inside one stack.

### [deep] How would you deploy a security baseline to two hundred accounts? {#stackset-q}

Use a StackSet with service-managed permissions, tied to AWS Organizations.

1. Write one template: the CloudTrail trail, the Config recorder, the security roles and the alarms.
2. Create the StackSet in the management or delegated administrator account, and target the organisational units.
3. Turn on automatic deployment, so every new account gets the stack.
4. Set the maximum concurrent accounts and the failure tolerance, so a mistake stops early.
5. Roll out to a test unit first, then widen. Keep the template in git and deploy it with a pipeline.

Add a service control policy that stops people from deleting the baseline, and monitor the stack instances for drift.

### [deep] An update replaced the production database and the data is gone. How do you prevent a repeat? {#replaced-q}

The change set was either not read or not used. Prevent it in layers:

1. Always create and review a **change set**. Make the pipeline fail when it shows `Replacement: True` for a database.
2. Set `DeletionPolicy` and `UpdateReplacePolicy` to `Snapshot` or `Retain`, so a replacement keeps the old data.
3. Add a **stack policy** that denies updates to the database resource.
4. Turn on **termination protection** and **deletion protection** on the database itself.
5. Take backups and test a restore ([backups](lesson:aws-storage#backup)).
6. Keep the database in its own stack, away from the stacks that change often.

### [deep] How do you add a safety check to a stack update? {#triggers-q}

Use rollback triggers and a gradual deployment.

- **Rollback triggers** point to CloudWatch alarms, for example the error rate of the load balancer. CloudFormation watches them during the update and for a set time afterwards. If one fires, it rolls the update back.
- For a service, combine them with a gradual release: CodeDeploy for Lambda and ECS can shift traffic in steps and roll back on an alarm ([deployment strategies](lesson:deployment-strategies#canary)).
- Add a **`CreationPolicy`** with `cfn-signal` for instances, so the stack waits for the application to be healthy.

### [coding] Write a template for a private, encrypted, versioned S3 bucket with an environment parameter, a condition and an output. {#coding-bucket}

```yaml
AWSTemplateFormatVersion: '2010-09-09'
Description: Statements bucket for the payments platform

Parameters:
  Environment:
    Type: String
    AllowedValues: [dev, stage, prod]
    Default: dev

Conditions:
  IsProd: !Equals [!Ref Environment, prod]

Resources:
  StatementsKey:
    Type: AWS::KMS::Key
    DeletionPolicy: Retain
    UpdateReplacePolicy: Retain
    Properties:
      EnableKeyRotation: true
      KeyPolicy:
        Version: '2012-10-17'
        Statement:
          - Sid: AccountAdministers
            Effect: Allow
            Principal: { AWS: !Sub 'arn:aws:iam::${AWS::AccountId}:root' }
            Action: 'kms:*'
            Resource: '*'

  StatementsBucket:
    Type: AWS::S3::Bucket
    DeletionPolicy: Retain
    UpdateReplacePolicy: Retain
    Properties:
      VersioningConfiguration:
        Status: !If [IsProd, Enabled, Suspended]
      BucketEncryption:
        ServerSideEncryptionConfiguration:
          - BucketKeyEnabled: true
            ServerSideEncryptionByDefault:
              SSEAlgorithm: aws:kms
              KMSMasterKeyID: !GetAtt StatementsKey.Arn
      PublicAccessBlockConfiguration:
        BlockPublicAcls: true
        BlockPublicPolicy: true
        IgnorePublicAcls: true
        RestrictPublicBuckets: true
      Tags:
        - { Key: environment, Value: !Ref Environment }

  StatementsBucketPolicy:
    Type: AWS::S3::BucketPolicy
    Properties:
      Bucket: !Ref StatementsBucket
      PolicyDocument:
        Version: '2012-10-17'
        Statement:
          - Sid: DenyInsecureTransport
            Effect: Deny
            Principal: '*'
            Action: 's3:*'
            Resource:
              - !GetAtt StatementsBucket.Arn
              - !Sub '${StatementsBucket.Arn}/*'
            Condition:
              Bool: { 'aws:SecureTransport': 'false' }

Outputs:
  BucketName:
    Value: !Ref StatementsBucket
  BucketArn:
    Value: !GetAtt StatementsBucket.Arn
```

Explain these points:

- There is **no bucket name**. CloudFormation generates one, so a replacement never collides with the old name.
- `DeletionPolicy` and `UpdateReplacePolicy` are `Retain` on the bucket and the key, so deleting or replacing them does not destroy the data.
- Versioning depends on the **condition**, so production keeps old versions and dev does not pay for them.
- The key **rotates every year**, and the bucket uses it by default, with a bucket key to reduce the KMS requests.
- Block Public Access and a policy that denies plain HTTP keep the bucket private ([storage](lesson:aws-storage#security)).
- `!GetAtt` and `!Sub` build the ARNs, so no account number is written into the template.

### [coding] Write the commands for a pipeline that lints a template, creates a change set, waits for approval and executes it. {#coding-pipeline}

```bash
STACK=payments-prod
CHANGESET="release-$(git rev-parse --short HEAD)"

# 1. check the template before AWS sees it
cfn-lint template.yaml
cfn-guard validate --data template.yaml --rules rules/bank.guard

# 2. create the change set from the new template (a preview, nothing changes)
aws cloudformation create-change-set \
  --stack-name "$STACK" --change-set-name "$CHANGESET" \
  --template-body file://template.yaml \
  --parameters ParameterKey=Environment,ParameterValue=prod \
  --capabilities CAPABILITY_NAMED_IAM \
  --role-arn arn:aws:iam::111122223333:role/cloudformation-service
aws cloudformation wait change-set-create-complete \
  --stack-name "$STACK" --change-set-name "$CHANGESET"

# 3. show it, and fail if a replacement is planned for a stateful resource
aws cloudformation describe-change-set --stack-name "$STACK" --change-set-name "$CHANGESET" \
  --query "Changes[?ResourceChange.Replacement=='True'].ResourceChange.[LogicalResourceId,ResourceType]" \
  --output text | tee replacements.txt
! grep -E "AWS::(RDS|DynamoDB|S3)::" replacements.txt

# 4. a person approves in the pipeline, then the same change set runs
aws cloudformation execute-change-set --stack-name "$STACK" --change-set-name "$CHANGESET"
aws cloudformation wait stack-update-complete --stack-name "$STACK"
```

Explain these points:

- `cfn-lint` finds syntax and best-practice problems, and `cfn-guard` checks company rules, both before any AWS call.
- The change set is a **preview**. The pipeline runs the **same** change set that was approved, so there is no gap between review and apply.
- The `Replacement` query fails the build if a database, table or bucket would be replaced, so a person must look at it on purpose.
- `--role-arn` makes CloudFormation use a **service role**, so the pipeline role needs only a few permissions.
- The pipeline signs in with OIDC, and keeps no stored keys.
- For a new stack, use `--change-set-type CREATE`, and the stack stays in `REVIEW_IN_PROGRESS` until you execute.

### [coding] Write a CDK stack in Java for the same private bucket, and explain how it relates to CloudFormation. {#coding-cdk}

```java
public class StatementsStack extends Stack {

    public StatementsStack(Construct scope, String id, StackProps props) {
        super(scope, id, props);

        Key key = Key.Builder.create(this, "StatementsKey")
                .enableKeyRotation(true)
                .removalPolicy(RemovalPolicy.RETAIN)
                .build();

        Bucket statements = Bucket.Builder.create(this, "Statements")
                .versioned(true)
                .encryption(BucketEncryption.KMS)
                .encryptionKey(key)
                .bucketKeyEnabled(true)
                .blockPublicAccess(BlockPublicAccess.BLOCK_ALL)
                .enforceSsl(true)
                .removalPolicy(RemovalPolicy.RETAIN)
                .build();

        Role reader = Role.Builder.create(this, "StatementsReader")
                .assumedBy(new ServicePrincipal("ecs-tasks.amazonaws.com"))
                .build();
        statements.grantRead(reader);          // writes the IAM policy, including the key permission

        CfnOutput.Builder.create(this, "BucketName").value(statements.getBucketName()).build();
    }
}
```

```java
public class App {
    public static void main(String[] args) {
        software.amazon.awscdk.App app = new software.amazon.awscdk.App();
        new StatementsStack(app, "payments-statements", StackProps.builder()
                .env(Environment.builder().account("111122223333").region("ap-southeast-1").build())
                .build());
        app.synth();
    }
}
```

Explain these points:

- `cdk synth` turns this code into a normal CloudFormation template, and `cdk deploy` runs it as a stack. `cdk diff` shows a preview, like a change set.
- `RemovalPolicy.RETAIN` becomes `DeletionPolicy: Retain` and `UpdateReplacePolicy: Retain`.
- `enforceSsl(true)` adds the policy that denies plain HTTP, and `grantRead` writes a least-privilege policy for the role, key permission included.
- Logical ids come from the construct ids and their path, so keep `"Statements"` and `"StatementsKey"` stable. Renaming one replaces the resource.
- Unit tests can assert on the synthesised template, for example that no bucket is public.
- The same checks still apply: read the diff, and keep `RETAIN` on data.
