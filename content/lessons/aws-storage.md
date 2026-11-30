---
title: AWS storage — S3, EBS, EFS and AWS Backup
nav: AWS storage
slug: aws-storage
summary: How to store data on AWS and choose between object, block and file storage, S3 buckets and keys, consistency and durability, storage classes and lifecycle rules, versioning, Object Lock and replication, presigned URLs and events, bucket security with Block Public Access, policies, KMS and VPC endpoints, EBS volume types and snapshots, EFS and FSx, AWS Backup with vault lock and cross-region copies, cost traps, and what a bank needs for retention and audit, with Java examples and interview questions.
tags: [AWS, S3, EBS, EFS, Backup, Storage, Encryption, Lifecycle, Java]
order: 56
topic: Cloud / AWS
updated: 2026-11-30
subnav: true
---

Almost every system stores files, documents, disks or backups. AWS gives three kinds of storage for them. Interviews ask what the difference between object, block and file storage is. They ask how S3 works and why it is so durable, and how storage classes and lifecycle rules cut cost. They ask how you secure a bucket, how an upload can skip your API, what EBS and EFS are for, how backups are protected from deletion, and how a bank meets retention and audit rules.

This lesson follows the [service map](lesson:aws-service-map#storage). Play the four scenes: a presigned upload, storage classes, securing a bucket, and disks, files and backup.

```demo
name: aws-storage-walk
```

*The AWS service icons in the diagrams are the official AWS Architecture Icons, shown unmodified. This site is not affiliated with, endorsed by or sponsored by Amazon Web Services.*

> **One sentence to remember:** *Use S3 for files, EBS for one server's disk and EFS for files that many servers share, keep every bucket private, and protect backups from deletion.*

```demo
name: aws-map-storage
```

## Three kinds of storage {#kinds}

| | **Object** (S3) | **Block** (EBS) | **File** (EFS, FSx) |
| --- | --- | --- | --- |
| Access | An HTTP API, by bucket and key. | A disk attached to one instance. | A mounted file system (NFS or SMB). |
| Structure | Flat keys. Objects up to 5 TB. | Fixed-size blocks, with a file system that you format. | Directories and files. |
| Shared by | Any number of clients. | One instance at a time (Multi-Attach for special cases). | Many instances at once. |
| Scope | A region (data spread over zones). | **One availability zone.** | A region (across zones), mounted per zone. |
| Edit part of a file | No. You replace the whole object. | Yes. | Yes. |
| Typical use | Documents, images, backups, data lakes and static sites. | A server's disk, or a database on EC2. | Shared content, home directories and legacy apps. |

If an application needs to **write into the middle of a file**, or needs a normal file system, it needs block or file storage. If it stores **whole files addressed by name**, S3 is almost always the right and cheapest answer.

## S3 basics {#s3}

- **Buckets and objects.** A **bucket** is a container with a globally unique name, created in one **region**. An **object** has a **key** (such as `customer-statements/2026/10/acct-123.pdf`), the data and some metadata. The slashes are only part of the key. S3 has **prefixes** that look like folders, but it is a flat store.
- **Durability** is designed at 99.999999999 percent (eleven nines). The data is stored redundantly across at least three availability zones (except in the One Zone classes). **Availability** is lower and depends on the class. Durability does not protect you from **your own mistakes**, such as an accidental delete. That is why versioning, Object Lock and backups exist.
- **Consistency.** S3 is **strongly consistent**. After a successful write or delete, the next read or list sees it.
- **Limits and speed.** One object can be up to **5 TB**, uploaded in parts. Use **multipart upload** above about 100 MB, and always for large files. It is faster in parallel and you can restart it. Request rates scale per **prefix** (thousands of requests per second for each prefix), so spread hot keys over prefixes.
- **Versioning** keeps every version of an object, so you can undo an overwrite or a delete. A delete adds a *delete marker*. **MFA delete** adds an extra check before a permanent delete.
- **Object Lock** gives **WORM** (write once, read many) protection.
  - *Governance mode* can be bypassed by privileged users.
  - *Compliance mode* cannot be removed by anyone, including the root user, until the retention ends.
  - A **legal hold** blocks deletion without an end date.
- **Replication.** **Cross-Region Replication** copies new objects to a bucket in another region, for disaster recovery or for latency for readers. **Same-Region Replication** copies to another account or bucket, for log aggregation or a separate-account backup. Both need versioning. They replicate only objects written after you switch them on, unless you use batch replication.
- **Events.** Object created and deleted events go to **EventBridge**, SNS, SQS or Lambda, which then process the object ([event-driven](lesson:aws-service-map#events)).
- **Other features.** Static website hosting (usually behind CloudFront), **Transfer Acceleration**, **access points** (a named policy for each application), **Batch Operations** (do something to millions of objects) and **S3 Inventory** (a list of objects, for audit and cost).

### Storage classes {#classes}

| Class | Access | Relative cost | Use for |
| --- | --- | --- | --- |
| **Standard** | Frequent, instant. | The highest per GB. | Active data. |
| **Intelligent-Tiering** | Unknown or changing. | Moves objects between tiers by itself, for a small monitoring fee. | Data with unpredictable access. |
| **Standard-IA** | Infrequent, instant. | Lower storage cost, a retrieval fee and a 30-day minimum. | Monthly access, and backups. |
| **One Zone-IA** | Infrequent, one zone only. | Lower again. | Data you can re-create (losing the zone loses it). |
| **Glacier Instant Retrieval** | Rare, instant. | Low. | Archives that you read a few times a year. |
| **Glacier Flexible Retrieval** | Rare, minutes to hours. | Very low. | Archives. |
| **Glacier Deep Archive** | Very rare, up to 12 hours. | The lowest. | Long-term retention of compliance data. |

**Lifecycle rules** (the second scene) move or delete objects automatically, by age, prefix or tag. For example: Standard, then Standard-IA after 30 days, then Glacier after 90 days, then expire after the retention period.

Rules can also **abort incomplete multipart uploads** and **expire old versions**. These are two common hidden costs.

Mind the **minimum storage duration** and the **minimum object size** of the cheaper classes, and the **retrieval fees**. Moving millions of tiny objects can cost more than it saves.

## Upload and download patterns {#patterns}

- **Presigned URLs** (the first scene). The API creates a URL, signed with its own credentials, that allows exactly one operation (a `PUT` or a `GET`) for a short time. The client uses it directly against S3. So large files never pass through your servers.
  - Limit the lifetime to minutes.
  - Fix the object key and the content type on the server side. The signature is only as narrow as you make it.
  - Use **presigned POST** to add conditions such as a maximum size.
- **Private downloads.** Serve through **CloudFront with an origin access control** and signed URLs or cookies. Then the bucket is never public.
- **After an upload.** An event triggers validation (type, size, malware scan) and a status record. The file moves from a quarantine prefix to the clean prefix only after it passes.
- **Large and many files.** Use multipart uploads and the `S3TransferManager` in the Java SDK v2 for parallel transfer. Use ranged `GET`s to read a part. Use **S3 Select or Athena** to query data in place.
- **Do not use S3 as a database.** It has no transactions and no queries across objects. Keep the metadata (owner, status) in a database and the bytes in S3.

## Securing a bucket {#security}

Add these layers, as in the third scene:

1. **Block Public Access** on the account and on every bucket. This is the single most important control. **Disable ACLs** by setting object ownership to *bucket owner enforced*, so only policies grant access.
2. **Policies.** IAM policies on roles, and a **bucket policy** on the bucket. Inside one account, access is allowed if either one allows it and nothing denies it. An explicit deny always wins. Give each application a role limited to its prefix. Use **access points** when there are many consumers.
3. **Encryption at rest.** All objects are encrypted by default.
   - **SSE-S3** uses keys that S3 manages.
   - **SSE-KMS** uses a KMS key whose policy and use you control and audit. Use a customer-managed key for sensitive data.
   - **Client-side encryption** encrypts before the upload.
   - Turn on a **bucket key** to cut the KMS request cost.
4. **Encryption in transit.** A bucket policy that **denies requests without TLS** (`aws:SecureTransport` false).
5. **Network.** A **VPC gateway endpoint**, so the traffic stays on the AWS network. Add a policy condition that allows access only through it (`aws:SourceVpce`).
6. **Detection and audit.** **CloudTrail data events** for object-level calls. **S3 server access logs.** **IAM Access Analyzer for S3**, which finds buckets shared outside the account. **Macie**, which finds personal data. Config rules that flag a public or unencrypted bucket.
7. **Protection against deletion.** Versioning, Object Lock, replication to another account, and backups.

The most common real incidents are a **public bucket**, an **over-broad role** and **leaked credentials**. The controls above prevent the first two. Using roles instead of keys prevents the third.

## EBS {#ebs}

**Elastic Block Store** provides network-attached disks for EC2 (the fourth scene):

- **Placement.** A volume lives in **one AZ** and attaches to an instance in that zone. If you choose, it lasts longer than the instance. It is replicated within its zone.
- **Types.**
  - **gp3** is general purpose SSD and the default. You set IOPS and throughput independently.
  - **io2 and io2 Block Express** have provisioned IOPS, for demanding databases.
  - **st1 and sc1** are HDD, for large sequential throughput and cold data. They are not boot disks.
- **Snapshots** are **incremental** point-in-time backups. AWS stores them in S3. You can restore one to a new volume in any zone, copy it to another region or account, and automate it with **Data Lifecycle Manager** or AWS Backup. For a consistent snapshot of a database volume, quiesce the database first.
- **Encryption** with KMS is a setting you can enforce for the whole account. Snapshots of an encrypted volume are encrypted.
- **Instance store** is a local disk. It is fast and free, but it **disappears** when the instance stops or fails. Use it for caches and scratch space only.
- A managed database (RDS) manages its volumes for you. So raw EBS is mainly for servers, and for databases that you run yourself.

## EFS and FSx {#efs}

- **EFS** is an elastic NFS file system. It grows and shrinks by itself and is available in several AZs through **mount targets**. Many EC2 instances, ECS tasks, EKS pods and Lambda functions can mount it at once. It has **performance and throughput modes**, **infrequent access** storage classes with lifecycle management, and encryption. Use it for shared content, CMS media, and tools that need a shared POSIX file system. Do not use it for databases.
- **FSx** offers specialised managed file systems:
  - **FSx for Windows File Server** (SMB and Active Directory).
  - **FSx for Lustre** (high-performance computing).
  - **FSx for NetApp ONTAP** and **OpenZFS** (enterprise features and migrations).
- **Moving data in.**
  - **DataSync** copies large datasets online.
  - **Storage Gateway** gives on-premises systems an S3 or file interface.
  - **Transfer Family** exposes S3 or EFS over SFTP. Partners who exchange files with a bank often need this.
  - The **Snow family** moves data physically.

## AWS Backup {#backup}

**AWS Backup** applies one policy to many services (EBS, EFS, RDS, DynamoDB, S3, EC2 and more). The last frame of the fourth scene shows it.

- A **backup plan** sets the schedule, the retention (for example daily for 35 days and monthly for a year), and **copy rules** to another region and account. Resources are selected by **tags**, so a new tagged resource is protected automatically.
- A **backup vault** stores the recovery points, encrypted with a KMS key. **Vault Lock** makes the vault **WORM**: nobody, including administrators, can delete the backups before their retention ends. That protects them from **ransomware and from a compromised account**. Keep the vault in a **separate account** to limit the blast radius further.
- **Restore testing** matters most. A backup that has never been restored is a hope, not a backup. Automate regular restore tests, and measure the real recovery time against your RTO ([RTO and RPO](lesson:cloud-basics#availability)).
- **Audit Manager and reports** show that the plans are applied and compliant.

## Cost traps {#cost}

- **Requests and retrieval.** Very many small `PUT`s and `GET`s, and retrieval fees on the IA and Glacier classes, can dominate the bill. Batch small files into larger objects.
- **Data transfer.** Transfer out to the internet and across regions costs money. Transfer into S3, and within the same region, is free. A **gateway VPC endpoint** for S3 avoids NAT gateway charges.
- **Hidden storage.** Old object **versions**, **incomplete multipart uploads**, old **EBS snapshots** and unattached volumes. Lifecycle rules and tag-based clean-up remove them.
- **The wrong class.** Glacier for data you read weekly, or Standard for ten-year archives. Use **Intelligent-Tiering** when you cannot predict the pattern. Use S3 Storage Lens to see where the bytes are.
- **Over-provisioned disks.** Right-size EBS volumes, prefer gp3 to gp2, and delete what is not attached.

## Choosing storage {#choosing}

| Need | Choice |
| --- | --- |
| Documents, images, statements, exports | S3 |
| A server's boot or data disk | EBS (gp3) |
| A database with very high IOPS on EC2 | EBS io2 |
| Files shared by many containers or servers | EFS |
| Windows file shares with Active Directory | FSx for Windows File Server |
| A long-term compliance archive | S3 Glacier Deep Archive with Object Lock |
| A data lake | S3 with Glue and Athena |
| Files from partners over SFTP | Transfer Family into S3 |
| Protection against deletion and ransomware | AWS Backup with Vault Lock, and cross-account copies |

## In a bank {#bank}

- **Retention and immutability.** Records such as statements and transaction logs must be kept for years and must not change. Use **Object Lock in compliance mode**, and lifecycle rules to Glacier for the retention period. Delete only after it ends, with legal holds for investigations.
- **Encryption with customer-managed keys** for each data classification. Key policies separate the people who administer keys from the people who use them. Rotate the keys, and log their use in CloudTrail.
- **No public data.** Service control policies enforce Block Public Access, and Config checks it. Use VPC endpoints for private access, and review with Access Analyzer.
- **Residency.** The region of the bucket is the legal location of the data. So allowed regions are enforced, and replication targets are chosen to stay inside the permitted jurisdictions.
- **Separation of accounts.** Production data, the log archive and the backup vault live in different accounts, with limited cross-account roles.
- **Classification and discovery.** Macie scans for personal data. Tags drive the retention, the access and the backup plan.
- **Evidence.** Data events and access logs go to a protected log account. Backup and restore tests are recorded for audit.

Try it in the lab: [S3: private by default, presigned URLs and lifecycle](lab:aws-s3-presigned-lifecycle).

## Cheat sheet {#cheatsheet}

| Topic | Remember |
| --- | --- |
| Object, block, file | S3 by key. EBS for one instance in one AZ. EFS is shared NFS. |
| S3 durability | Eleven nines across zones, but not safe from your own deletes. |
| Consistency | Strong read-after-write. |
| Versioning, Object Lock | Undo mistakes. WORM for compliance. |
| Classes | Standard, Intelligent-Tiering, IA, Glacier tiers, Deep Archive. |
| Lifecycle | Age to a cheaper class, expire, abort multipart, expire old versions. |
| Upload | A presigned URL or multipart, not through the API. |
| Security | Block Public Access, no ACLs, policies, KMS, TLS only, VPC endpoint, audit. |
| EBS | gp3 by default, io2 for IOPS, incremental snapshots, one AZ. |
| EFS | Shared NFS across zones, not for databases. |
| Backup | An AWS Backup plan, cross-region and cross-account copies, Vault Lock, test restores. |
| Cost | Requests, transfer, old versions, multipart leftovers, the wrong class. |

## Interview questions {#questions}

### [basic] What is the difference between object, block and file storage? {#kinds-q}

- **Object storage (S3)** stores whole objects, addressed by bucket and key through an HTTP API. It scales without limit and any client can share it.
- **Block storage (EBS)** is a raw disk attached to one instance. The instance formats it and can change any block. Latency is low.
- **File storage (EFS, FSx)** is a shared file system with directories that many servers mount at once.

Use S3 for documents and backups, EBS for a server's disk, and EFS for shared files.

### [basic] What is S3 and how durable is it? {#s3-q}

The Simple Storage Service is object storage with effectively unlimited capacity, reached by an API. Objects can be up to 5 TB.

It is designed for eleven nines of durability, because it stores data redundantly across at least three availability zones. That protects against hardware and zone failure. It does not protect against a user or application that deletes or overwrites data. So you still need versioning, Object Lock and backups.

### [basic] What are S3 storage classes? {#classes-q}

Classes trade access speed and retrieval cost for price.

- **Standard** is for frequent access.
- **Intelligent-Tiering** moves data between tiers by itself.
- **Standard-IA** and **One Zone-IA** are cheaper for infrequent access, with a retrieval fee.
- **Glacier** (Instant, Flexible, Deep Archive) is very cheap for archives. Retrieval takes from an instant to many hours.

Lifecycle rules move objects between classes as they age.

### [basic] What is S3 versioning and why use it? {#versioning-q}

Versioning keeps every version of an object. An overwrite or a delete does not destroy the earlier data. A delete only adds a delete marker, and you can restore an older version.

It protects against accidental or malicious changes. Replication and Object Lock need it. The cost is the storage of old versions, which a lifecycle rule should expire.

### [basic] What is a presigned URL? {#presigned-q}

It is a URL made with the signer's credentials. It allows one operation on one object, such as an upload or a download, for a limited time.

Anyone who has the URL can do exactly that. So a client can talk to S3 directly, without AWS credentials and without the file passing through your servers. Keep the lifetime short, and fix the key and content type on the server.

### [basic] What is the difference between EBS and EFS? {#ebs-efs-q}

EBS is a block disk attached to one EC2 instance in one availability zone. It gives low latency, for a server's disk or a database.

EFS is a managed NFS file system that grows automatically. Many instances, containers and functions can mount it across zones at once, so it suits shared files.

EBS cannot be shared across zones. EFS is not meant for databases.

### [intermediate] How do you secure an S3 bucket that stores customer documents? {#secure-q}

Apply these controls:

- Turn on Block Public Access for the account and the bucket, and disable ACLs.
- Grant access only to named roles, with a bucket policy and least-privilege IAM policies.
- Encrypt with SSE-KMS under a customer-managed key.
- Deny requests that do not use TLS, and allow access only through a VPC endpoint.
- Turn on versioning, and Object Lock where records must not change.
- Log object access with CloudTrail data events, and check exposure with Access Analyzer and Macie.
- Keep a copy in another account or region.

### [intermediate] How would you let mobile users upload large files without overloading your API? {#upload-q}

1. The API authenticates the user, decides the object key, and returns a presigned URL (or a presigned POST with a size condition) that is valid for a few minutes.
2. The client uploads straight to S3, with multipart upload for big files. The servers carry no file traffic.
3. An S3 event triggers validation and a malware scan. The file stays in a quarantine prefix until it passes.
4. A status record tells the application when the document is ready.

### [intermediate] How do lifecycle rules reduce cost, and what must you watch out for? {#lifecycle-q}

They move objects to cheaper classes by age or tag, expire objects at the end of retention, remove old versions and abort incomplete multipart uploads.

Watch for:

- The minimum storage durations and minimum object sizes of the IA and Glacier classes.
- Retrieval fees, if the data is read after all.
- The per-request cost of transitions on millions of small objects.
- Compliance rules that forbid early deletion.

Model the access pattern first. Use Intelligent-Tiering when it is unpredictable.

### [intermediate] What is Object Lock and when do you use compliance mode? {#object-lock-q}

Object Lock enforces write once, read many. An object version cannot be deleted or overwritten during its retention period.

Governance mode can be overridden by users with a special permission. Compliance mode cannot be shortened or removed by anyone, including the root user, until the retention ends. Use compliance mode for regulated records such as financial statements and audit logs, where you must be able to prove that nothing changed.

A legal hold blocks deletion without a fixed date.

### [intermediate] What is the difference between cross-region and same-region replication? {#replication-q}

Both copy new objects asynchronously from a source bucket to a destination bucket, and both need versioning.

- **Cross-Region Replication** targets another region. Use it for disaster recovery, lower read latency, or a geographic copy that compliance requires.
- **Same-Region Replication** targets another bucket or account in the same region. Use it for log aggregation or a separate-account backup.

Existing objects need batch replication. Delete markers and encryption settings are configurable.

### [intermediate] How do EBS snapshots work and how do you protect them? {#snapshots-q}

A snapshot is an incremental point-in-time backup stored in S3. The first copies all used blocks. Later ones copy only the changes.

A snapshot can create a new volume in any zone, and you can copy it across regions and accounts. It inherits encryption.

To protect them: automate snapshots with Data Lifecycle Manager or AWS Backup, quiesce a database for a consistent copy, copy the snapshots to another account, and protect them from deletion with a locked backup vault.

### [intermediate] How does AWS Backup help against ransomware or an insider who deletes data? {#backup-q}

A backup plan creates recovery points on a schedule for many resource types, and copies them to another region and account.

The vault is encrypted with a KMS key and protected with Vault Lock in compliance mode. So no one can delete the recovery points before their retention ends, even with administrator rights.

A vault in a separate account, with restricted access, limits the damage from a compromised production account. Regular restore tests prove that the backups work.

### [deep] Design the storage for a banking platform: customer documents, statements kept for seven years, and a database on EC2. {#design-q}

1. **Documents and statements** go to S3 in the allowed region.
   - Block Public Access, SSE-KMS with a customer-managed key, and bucket policies that allow only TLS and only the VPC endpoint.
   - Versioning, and Object Lock in compliance mode for the statements.
   - Lifecycle rules: Standard-IA after 30 days, Glacier after 90 days, and delete after seven years once a legal-hold check passes.
2. **Uploads** use presigned URLs, a quarantine prefix and an event-driven scan.
3. **The EC2 database** uses encrypted io2 volumes, with snapshots by AWS Backup.
4. **Backups** are copied to a locked vault in a separate account and to a second region. Restore tests are automated.
5. **Audit and detection.** CloudTrail data events go to a log account. Macie and Config watch for exposure and drift.

### [deep] Your S3 bill grew 3x. How do you find out why and fix it? {#s3-cost-q}

Start with Cost Explorer by usage type. It shows whether the growth is storage, requests, retrieval or data transfer. Then use S3 Storage Lens and Inventory to see which buckets and prefixes grew.

Typical causes:

- Old versions piling up in a versioned bucket.
- Incomplete multipart uploads.
- A job making millions of small requests.
- Data moved to IA or Glacier and then read.
- Cross-region replication or internet transfer.
- Logs with no expiry.

Fixes: lifecycle rules for versions and multipart uploads, batching small objects, the right class or Intelligent-Tiering, a gateway endpoint to avoid NAT charges, and budgets and alerts to catch the next change early.

### [deep] How would you migrate 200 TB of files from an on-premises file server to AWS? {#migration-q}

1. **Decide the target.** S3 if the applications can use an object API. EFS or FSx if they need a file system (FSx for Windows if they need SMB and Active Directory).
2. **Choose the transfer.** DataSync over Direct Connect or the internet for the bulk copy and the incremental syncs. Snowball devices if the bandwidth is too small. A Storage Gateway as a bridge for applications that cannot change yet.
3. **Copy and repeat.** Run an initial full copy, then repeat incremental syncs until the cut-over window. Verify checksums.
4. **Cut over.** Move the applications. Keep the old data read-only for a while.
5. **Plan the new location:** its permissions, encryption and lifecycle policy.

### [coding] Write Java code that creates a presigned PUT URL for an upload with the AWS SDK v2. {#coding-presign}

```java
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.PresignedPutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

import java.time.Duration;
import java.util.UUID;

public class UploadLinks {

    private final S3Presigner presigner = S3Presigner.builder()
            .region(Region.AP_SOUTHEAST_1)            // credentials from the task role
            .build();

    private static final String BUCKET = "example-bank-kyc-documents";

    public UploadLink create(String customerId) {
        // the server decides the key, so the client cannot choose where the file goes
        String key = "quarantine/" + customerId + "/" + UUID.randomUUID() + ".pdf";

        PutObjectRequest put = PutObjectRequest.builder()
                .bucket(BUCKET)
                .key(key)
                .contentType("application/pdf")        // the signature binds the content type
                .build();

        PresignedPutObjectRequest signed = presigner.presignPutObject(
                PutObjectPresignRequest.builder()
                        .signatureDuration(Duration.ofMinutes(5))
                        .putObjectRequest(put)
                        .build());

        return new UploadLink(signed.url().toString(), key);
    }

    public record UploadLink(String url, String key) {}
}
```

Explain these points:

- The API holds no AWS keys. It signs with the **task role**.
- The URL is valid for **five minutes** and for one `PUT` of one key. The **content type is bound** into the signature, so the client cannot send a different type or choose another key.
- The file goes directly to S3 and never through the service.
- The object lands in a **quarantine prefix**. An event triggers a scan, and only a clean file moves to the final prefix.
- To enforce a **maximum size**, use a presigned POST with a content-length condition, or check the size in the validation step.
- Create one `S3Presigner` and reuse it.

### [coding] Write a bucket policy that denies non-TLS requests, denies uploads that are not KMS-encrypted, and allows access only through a VPC endpoint. {#coding-policy}

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyInsecureTransport",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": ["arn:aws:s3:::example-bank-statements", "arn:aws:s3:::example-bank-statements/*"],
      "Condition": { "Bool": { "aws:SecureTransport": "false" } }
    },
    {
      "Sid": "DenyUnencryptedUploads",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::example-bank-statements/*",
      "Condition": { "StringNotEquals": { "s3:x-amz-server-side-encryption": "aws:kms" } }
    },
    {
      "Sid": "DenyOutsideTheVpcEndpoint",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": ["arn:aws:s3:::example-bank-statements", "arn:aws:s3:::example-bank-statements/*"],
      "Condition": {
        "StringNotEquals": { "aws:SourceVpce": "vpce-0a1b2c3d4e5f67890" },
        "ArnNotLike": { "aws:PrincipalArn": "arn:aws:iam::111122223333:role/breakglass-admin" }
      }
    }
  ]
}
```

Explain these points:

- All three statements are **explicit denies**. A deny always overrides any allow, so they act as guardrails whatever the IAM policies say.
- The first rejects plain HTTP.
- The second rejects any upload that is not encrypted with KMS.
- The third rejects any request that does not come through the **VPC endpoint**. It has one exception, a **break-glass role**, so that an administrator is not locked out if the endpoint changes.
- Test such a policy on a non-production bucket first. A wrong deny can lock everyone out.
- Combine it with Block Public Access and a default encryption setting on the bucket.

### [coding] Write a CloudFormation AWS Backup plan with daily backups, 35-day retention, a cross-region copy and a locked vault. {#coding-backup}

```yaml
Resources:
  BackupVault:
    Type: AWS::Backup::BackupVault
    Properties:
      BackupVaultName: payments-vault
      EncryptionKeyArn: !GetAtt BackupKey.Arn
      LockConfiguration:                       # Vault Lock: recovery points cannot be deleted early
        MinRetentionDays: 7
        MaxRetentionDays: 365
        ChangeableForDays: 3                   # after 3 days the lock can no longer be removed

  BackupPlan:
    Type: AWS::Backup::BackupPlan
    Properties:
      BackupPlan:
        BackupPlanName: payments-daily
        BackupPlanRule:
          - RuleName: daily-35-days
            TargetBackupVault: !Ref BackupVault
            ScheduleExpression: cron(0 17 * * ? *)       # 01:00 Singapore time
            StartWindowMinutes: 60
            CompletionWindowMinutes: 360
            Lifecycle: { DeleteAfterDays: 35 }
            CopyActions:
              - DestinationBackupVaultArn: arn:aws:backup:ap-southeast-2:111122223333:backup-vault:payments-vault-dr
                Lifecycle: { DeleteAfterDays: 35 }

  BackupSelection:
    Type: AWS::Backup::BackupSelection
    Properties:
      BackupPlanId: !Ref BackupPlan
      BackupSelection:
        SelectionName: tagged-resources
        IamRoleArn: !GetAtt BackupRole.Arn
        ListOfTags:
          - { ConditionType: STRINGEQUALS, ConditionKey: backup, ConditionValue: daily }
```

Explain these points:

- The plan runs every night and keeps the recovery points for 35 days.
- Each recovery point is **copied to a vault in another region**, for disaster recovery.
- The **vault lock** sets a minimum and maximum retention. After the three-day cooling-off period it becomes **immutable, even for administrators**. That is the protection against ransomware and an insider.
- Resources are selected by the **tag** `backup=daily`. So a new tagged database or volume is covered automatically.
- The vault is encrypted with a customer-managed KMS key.
- Add a restore test (AWS Backup restore testing), so the recovery time is measured regularly.
