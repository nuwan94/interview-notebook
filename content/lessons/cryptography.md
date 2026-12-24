---
title: Encryption and cryptography — symmetric, asymmetric, hashing and signatures
nav: Cryptography
slug: cryptography
summary: How encryption works and when to use which kind: symmetric and asymmetric ciphers, hybrid encryption and TLS, hashing and password storage, MACs and digital signatures, certificates, key management and the mistakes interviewers ask about, with Java examples.
tags: [Security, Cryptography, Encryption, TLS]
order: 27
topic: Security / Foundations
updated: 2026-12-24
subnav: true
---

Security questions in a Java back-end interview usually start here:

- What is the difference between symmetric and asymmetric encryption?
- Is hashing encryption?
- How does HTTPS work?
- How do you store passwords?

The authentication lessons (OAuth 2.0, OpenID Connect, JWT) all build on these ideas, so this is the first lesson of the security series.

The examples use the usual names. **Alice** and **Bob** want to talk. **Eve** listens to the network. **Mallory** changes messages on the way.

The key you choose decides who can read a message and who could have written it:

```demo
name: who-can-open
```

> **One sentence to remember:** *Encrypt data with a symmetric key, share that key or prove identity with a key pair, hash passwords slowly, and never invent your own crypto.*

## Goals and vocabulary {#basics}

### What cryptography is for {#goals}

| Goal | Meaning | Provided by |
| --- | --- | --- |
| **Confidentiality** | Only the intended people can read the data. | Encryption. |
| **Integrity** | Nobody changed the data. | Hashes, MACs, signatures and authenticated encryption. |
| **Authenticity** | You know who produced the data. | MACs, signatures and certificates. |
| **Non-repudiation** | The author cannot deny it later. | Digital signatures (not MACs). |

Encryption alone does **not** give integrity. An attacker can often flip bits in encrypted data and change the readable text in a predictable way. So modern designs always use **authenticated encryption**, which gives confidentiality and integrity together.

### Terms {#terms}

- **Plaintext** is the readable data. **Ciphertext** is the encrypted result.
- A **cipher** is the algorithm that encrypts and decrypts. A **key** is the secret (or public) value that controls it.
- **Kerckhoffs's principle:** a system must stay secure even if everything except the key is public. So use well-known algorithms that experts have studied, and protect the **key**. A secret home-made algorithm ("security by obscurity") is a red flag.
- A **nonce** or **IV** (initialisation vector) is a value that must be **unique** for each encryption. "Nonce" means a number used once. It makes sure the same plaintext never gives the same ciphertext.
- **Randomness:** keys, IVs and salts must come from a **cryptographically secure random generator** (`SecureRandom`). Never use `Random` or `Math.random()`, because their output can be predicted.

### Encoding, encryption and hashing are different {#differences}

| | Can you reverse it? | Needs a key? | Purpose | Example |
| --- | --- | --- | --- | --- |
| **Encoding** | Yes, anyone can. | No. | Show data in another format. | Base64, URL encoding, hex. |
| **Encryption** | Yes, with the key. | Yes. | Keep data secret. | AES, RSA. |
| **Hashing** | **No**, it is one way. | No. | Fingerprint data and store passwords. | SHA-256, bcrypt, Argon2. |
| **MAC / signature** | Does not apply. | Yes. | Prove integrity and origin. | HMAC, ECDSA. |

A very common wrong answer is "Base64 encrypts the data". It does not. Anyone can decode Base64. That is why anybody who holds a JWT can read its payload.

## Symmetric encryption {#symmetric}

### One shared key {#symmetric-idea}

In **symmetric** (secret-key) encryption, the **same key** encrypts and decrypts.

It is fast: gigabytes per second with hardware support. It is also secure with small keys. So it is what really protects bulk data: files, database columns, disks, and every byte of an HTTPS connection.

The weakness is **key distribution**. Both sides must first get the key to each other safely. And with *n* people who all need private channels, you need *n(n-1)/2* separate keys.

### AES, block and stream ciphers {#aes}

**AES** (Advanced Encryption Standard) is the standard symmetric cipher.

- It is a **block cipher**: it works on blocks of 128 bits.
- Keys are 128, 192 or 256 bits long. AES-128 is secure today. AES-256 gives a larger safety margin, including against future quantum attacks.

**ChaCha20** is a modern **stream cipher**: it encrypts a stream of bytes instead of blocks. It is fast in software and used in TLS and on mobile devices.

Do not use the old ones. **DES** (56-bit key) is broken, **3DES** is obsolete, and **RC4** is broken.

### Modes of operation {#modes}

A block cipher encrypts only one block. A **mode** says how to encrypt longer data. The mode matters as much as the cipher.

| Mode | What to know |
| --- | --- |
| **ECB** | It encrypts each block on its own. Equal plaintext blocks give equal ciphertext blocks, so **patterns show through** (the famous "ECB penguin" picture). **Never use it.** |
| **CBC** | It chains the blocks together. It needs a random, unpredictable IV and padding. It gives **no integrity**. Without a MAC (encrypt-then-MAC), it is open to **padding-oracle** attacks. |
| **CTR** | It turns the block cipher into a stream cipher. It needs a unique nonce. It gives no integrity. |
| **GCM** | It is **authenticated encryption (AEAD)**. It encrypts and also makes an authentication tag, so any change is detected. It is the default choice. **Never reuse a nonce with the same key**: that destroys both secrecy and the tamper check. |
| **ChaCha20-Poly1305** | The other widely used AEAD. The same rules apply. |

**AEAD** stands for authenticated encryption with associated data. "Associated data" is extra context that is not encrypted but is protected, such as a header or a user id. It is bound to the ciphertext, so the ciphertext cannot be moved to another message.

### AES-GCM in Java {#aes-java}

```java
SecretKey key = KeyGenerator.getInstance("AES").generateKey();      // 128-bit default; use init(256) for AES-256
SecureRandom random = new SecureRandom();

byte[] iv = new byte[12];                                           // 96-bit nonce, unique per message
random.nextBytes(iv);

Cipher enc = Cipher.getInstance("AES/GCM/NoPadding");
enc.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(128, iv));  // 128-bit authentication tag
enc.updateAAD(headerBytes);                                         // optional: authenticated but not encrypted
byte[] ciphertext = enc.doFinal(plaintext);                         // the tag is appended

// store or send iv + ciphertext (the IV is not secret)

Cipher dec = Cipher.getInstance("AES/GCM/NoPadding");
dec.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, iv));
dec.updateAAD(headerBytes);
byte[] plain = dec.doFinal(ciphertext);                             // throws AEADBadTagException if anything was altered
```

Points to mention:

- Use a fresh random 12-byte IV for **every** message.
- The IV travels with the ciphertext. It is not secret.
- If the tag check fails, Java throws an exception, and you must treat the data as invalid.
- The key comes from a key store or a key-management service, never from a constant in the code.

### Keys from passwords {#kdf}

People choose passwords, not 256-bit keys. To turn a password into a key, use a **key derivation function** (KDF).

A good KDF uses a random **salt** and is slow and memory-hard on purpose. Examples are PBKDF2, scrypt and Argon2. Never use a plain hash of the password as a key.

Java 25 adds a standard Key Derivation Function API ([Java 25](lesson:java-version-history#java-25)). Before that, use `SecretKeyFactory` with `PBKDF2WithHmacSHA256`.

## Asymmetric encryption {#asymmetric}

### A key pair {#asymmetric-idea}

**Asymmetric** (public-key) cryptography uses a **pair of keys that are linked by maths**:

- a **public key**, which you can give to anyone, and
- a **private key**, which you keep secret.

What one key does, only the other key can undo.

This solves the key-distribution problem. Alice can encrypt for Bob using only his *public* key. They do not need to agree on a secret first.

The price: it is **roughly a thousand times slower** than symmetric encryption, and it can only handle small amounts of data.

There are two main uses, and the keys go in opposite directions:

| Use | Alice uses | Bob uses |
| --- | --- | --- |
| **Encryption** (confidentiality) | Bob's **public** key to encrypt. | His **private** key to decrypt. |
| **Digital signature** (authenticity) | Her **private** key to sign. | Her **public** key to verify. |

### RSA and elliptic curves {#rsa-ec}

- **RSA** is based on how hard it is to factor large numbers. Use keys of **at least 2048 bits** (3072 bits for long-term protection). Encrypt with **OAEP** padding, never the old PKCS#1 v1.5 padding. RSA is slow and its keys are large.
- **Elliptic-curve cryptography (ECC)** gives the same security with much smaller and faster keys. A 256-bit EC key is about as strong as a 3072-bit RSA key. Common choices are **ECDSA** (P-256) and **Ed25519** for signatures, and **ECDH** and **X25519** for key agreement. Java supports Ed25519 and EdDSA since [Java 15](lesson:java-version-history#java-15).
- **Diffie-Hellman (DH / ECDH)** is **key agreement**, not encryption. Two parties swap public values, and each one computes the same shared secret. The secret itself never crosses the network.

```java
KeyPairGenerator gen = KeyPairGenerator.getInstance("RSA");
gen.initialize(2048);
KeyPair pair = gen.generateKeyPair();

OAEPParameterSpec oaep = new OAEPParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA256, PSource.PSpecified.DEFAULT);
Cipher enc = Cipher.getInstance("RSA/ECB/OAEPPadding");                          // "ECB" here is just a JCA naming quirk
enc.init(Cipher.ENCRYPT_MODE, pair.getPublic(), oaep);
byte[] ct = enc.doFinal(smallSecret);                                            // at most ~190 bytes for RSA-2048 with OAEP-SHA-256

Cipher dec = Cipher.getInstance("RSA/ECB/OAEPPadding");
dec.init(Cipher.DECRYPT_MODE, pair.getPrivate(), oaep);
byte[] secret = dec.doFinal(ct);
```

Pass the `OAEPParameterSpec` explicitly. If you use only the string `OAEPWithSHA-256AndMGF1Padding`, the JDK uses SHA-1 inside the mask function. That surprises people when the other system uses SHA-256.

### Hybrid encryption {#hybrid}

Real systems combine the two kinds:

1. Make a random **symmetric session key**.
2. Encrypt the data with it, which is fast.
3. Protect only that small key with the asymmetric scheme, or agree on it with Diffie-Hellman.

This is **hybrid encryption**. TLS, PGP, S/MIME and envelope encryption all work this way.

**Envelope encryption** is how cloud key-management services (KMS) use it:

- A **data encryption key** (DEK) encrypts the data. The DEK is stored next to the data, but encrypted.
- A **master key** (KEK, key encryption key) encrypts the DEK. It lives in a KMS or a hardware security module (HSM) and never leaves it.

To rotate the master key, you only re-encrypt the small DEKs, not all the data.

## Hashing {#hashing}

### What a cryptographic hash is {#hash-basics}

A **hash function** turns data of any size into a fixed-size value, called a **digest**. The same input always gives the same digest, and there is no way back.

A cryptographic hash has these properties:

- **Preimage resistance:** from a digest, you cannot find an input that produces it.
- **Second-preimage resistance:** from one input, you cannot find a different input with the same digest.
- **Collision resistance:** you cannot find *any* two inputs with the same digest.
- **Avalanche effect:** changing one bit of the input changes about half the bits of the output.

```demo
name: one-letter
```

Use **SHA-256**, **SHA-3** or SHA-512. **MD5 and SHA-1 are broken** for collision resistance: people have produced real collisions. Do not use them for security.

Hashing is **not encryption**. There is no key and no way back.

```java
MessageDigest md = MessageDigest.getInstance("SHA-256");
byte[] digest = md.digest(data);                                    // file fingerprint, integrity check
```

Uses:

- checking that a file or download is complete and unchanged,
- content-addressed storage and deduplication,
- commit ids,
- and as a building block inside signatures, MACs and password storage.

### Storing passwords {#passwords}

A plain `SHA-256(password)` is **not** safe storage, for two reasons:

- Hashes are very fast, so an attacker with a stolen table can try billions of guesses per second.
- The same password always gives the same hash, so attackers can use **rainbow tables** (huge lists of passwords with their hashes, computed in advance).

```demo
name: crack-it
```

A password hash needs:

1. A unique random **salt** for each user, stored with the hash. Then the same password hashes differently for different users, and precomputed tables are useless.
2. An algorithm that is **slow and memory-hard** on purpose, with a cost you can tune. Use **Argon2id** (preferred), **scrypt**, **bcrypt** or **PBKDF2**. For PBKDF2 use a high iteration count, for example 600,000 with HMAC-SHA-256 under current OWASP guidance.
3. Optionally a **pepper**: a secret value kept outside the database (in a vault) and mixed into every hash.

```java
PasswordEncoder encoder = new BCryptPasswordEncoder(12);            // Spring Security: salt and cost are built in
String stored = encoder.encode(rawPassword);                        // "$2a$12$..." contains algorithm, cost, salt and hash
boolean ok = encoder.matches(rawPassword, stored);
```

`DelegatingPasswordEncoder` is Spring's default. It puts the algorithm id in front of each hash (`{bcrypt}...`), so you can move to a new algorithm over time.

Compare secrets in **constant time** with `MessageDigest.isEqual`. A normal comparison stops at the first different byte, and an attacker can measure that time difference.

### HMAC: a hash with a key {#hmac}

An **HMAC** is a hash that also mixes in a secret key. Only someone with the key can make or check it. It gives **integrity and authenticity** between parties that share the key.

```java
Mac mac = Mac.getInstance("HmacSHA256");
mac.init(new SecretKeySpec(sharedKey, "HmacSHA256"));
byte[] tag = mac.doFinal(message);                                  // send message + tag; the receiver recomputes and compares
```

Uses: signing webhooks and API requests, session cookies, and the **HS256** signature of a JWT.

Both sides hold the same key. So an HMAC proves the message came from *someone* with the key, but not *which* of them. There is no non-repudiation.

## Digital signatures {#signatures}

A **digital signature** is the hash of a message, signed with the signer's **private key**. Anyone with the matching **public key** can check it.

It gives three things:

- **integrity:** the message was not changed,
- **authenticity:** only the key owner could have made it,
- **non-repudiation:** the signer cannot deny it later.

It does **not** hide the message.

```java
Signature signer = Signature.getInstance("SHA256withECDSA");        // or "Ed25519" (Java 15+), "SHA256withRSA"
signer.initSign(privateKey);
signer.update(message);
byte[] signature = signer.sign();

Signature verifier = Signature.getInstance("SHA256withECDSA");
verifier.initVerify(publicKey);
verifier.update(message);
boolean valid = verifier.verify(signature);                         // false if the message or signature was altered
```

| | HMAC (MAC) | Digital signature |
| --- | --- | --- |
| Key | One **shared** secret. | A **private and public** key pair. |
| Who can verify | Only those who hold the secret. | Anyone with the public key. |
| Non-repudiation | No. | Yes. |
| Speed | Very fast. | Slower. |
| Typical use | Between two parties that trust each other. | Software updates, JWTs from an identity provider, certificates and contracts. |

This is why **RS256/ES256** JWTs are preferred when one issuer makes tokens and many services must *check* them. The services need only the public key, so a service that is broken into cannot create fake tokens.

## Certificates and TLS {#tls}

### The trust problem {#trust}

Asymmetric cryptography leaves one question open: how does Alice know that a public key really belongs to Bob, and not to Mallory?

A **certificate** (an **X.509** document) answers it. It binds an **identity** (a domain name, a person or an organisation) to a **public key**. It is **signed by a certificate authority (CA)** that the client already trusts.

Operating systems and browsers come with a **trust store**: a list of root CAs. A **certificate chain** runs from the server's certificate, through intermediate CAs, up to a trusted root.

When a client validates a certificate, it checks:

- the **signature chain** up to a trusted root,
- the **validity dates**,
- that the **hostname matches**,
- that the certificate is **not revoked** (with CRL or OCSP),
- and what the certificate is allowed to be used for.

A **self-signed certificate** has no chain. It is trusted only if you install it on purpose. That is fine for local development and internal services, but not for the public internet.

### How HTTPS (TLS 1.3) works, in outline {#handshake}

```mermaid
sequenceDiagram
  participant C as Client (browser)
  participant S as Server
  C->>S: Client hello: cipher suites and ECDHE public value
  S->>C: Server hello: chosen suite, ECDHE value, certificate, signature over the handshake
  Note over C: Validate the certificate chain, hostname and signature
  Note over C,S: Both derive the same shared secret and session keys
  C->>S: Finished
  S->>C: Finished
  C->>S: Application data, encrypted (AES-GCM or ChaCha20-Poly1305)
  S->>C: Application data, encrypted
```

Properties worth naming:

- **Forward secrecy.** The session keys are temporary (ephemeral). If someone steals the server's long-term key later, they still cannot decrypt traffic they recorded.
- **One round trip** before data can flow.
- **Weak options removed.** TLS 1.3 dropped RSA key exchange, CBC, RC4 and SHA-1.
- **0-RTT** early data is optional. It is faster, but an attacker can replay it, so use it only for idempotent requests (requests that are safe to repeat).

Java supports TLS 1.3 since [Java 11](lesson:java-version-history#java-11).

### Mutual TLS {#mtls}

In normal TLS, only the **server** proves who it is. In **mutual TLS (mTLS)**, the client also shows a certificate, so both sides are authenticated.

It is common between services inside a network, for example in service meshes such as Istio, or with Spring Cloud and client certificates. It is also used for high-assurance APIs.

### Key stores in Java {#keystores}

Java keeps keys and certificates in **key stores**:

- A **keystore** holds your own private keys and certificates. PKCS12 is the default format since Java 9.
- A **truststore** holds the CA certificates you trust.

You manage them with `keytool`. You configure them with `-Djavax.net.ssl.keyStore` and `-Djavax.net.ssl.trustStore`, or with Spring Boot's `server.ssl.*` properties and SSL bundles.

## Using cryptography correctly {#practice}

### Rules to follow {#rules}

- **Do not design your own algorithm or protocol.** Use tested libraries: the JCA/JCE built into Java, Bouncy Castle, Google Tink or libsodium. Tink is a safe high-level API that picks modes and nonces for you.
- **Protect keys, not algorithms.** Keep keys in a KMS, an HSM or a secret manager. Never put them in source code, in config files in the repository, or in logs. **Rotate** keys, and give each purpose its own key.
- Use **authenticated encryption** (AES-GCM, ChaCha20-Poly1305). Never use raw CBC or ECB.
- Make keys, IVs and salts with `SecureRandom`.
- **Never turn off certificate validation**, for example with a `TrustAllCerts` trust manager or a `hostnameVerifier` that always returns true. It makes TLS pointless, and it is one of the most common real vulnerabilities.
- Encrypt data **in transit** (TLS) and **at rest** (disk, database, backups). Sometimes also encrypt it **end to end**: only the two endpoints hold the keys, as in messaging apps, so not even the server can read the data.

### Common mistakes {#mistakes}

| Mistake | Why it is wrong | Instead |
| --- | --- | --- |
| Base64 "encryption". | It is encoding, so anyone can decode it. | Use a real cipher. |
| MD5 or SHA-256 for passwords. | They are far too fast, so guessing is cheap. | Argon2id, bcrypt, scrypt or PBKDF2. |
| AES in ECB mode. | It leaks patterns. | AES-GCM. |
| A fixed or zero IV, or a reused GCM nonce. | It breaks secrecy, and in GCM also the tamper check. | A fresh random IV for each message. |
| CBC without a MAC. | It allows tampering and padding-oracle attacks. | AEAD. |
| Keys and secrets written in the code. | Anyone with the code has the key. | A KMS or secret manager. |
| `Random` for tokens and keys. | Its output can be predicted. | `SecureRandom`. |
| Comparing MACs with `equals`. | The time it takes leaks information. | `MessageDigest.isEqual`. |
| Turning off certificate checks. | It removes the guarantee of who you talk to. | Fix the trust store. |
| Writing your own crypto. | It will have subtle flaws. | Tink, JCA or libsodium. |

### Post-quantum cryptography {#post-quantum}

A large quantum computer would break RSA, Diffie-Hellman and elliptic curves, using Shor's algorithm. Symmetric ciphers and hashes are only weakened, by Grover's algorithm. That is why AES-256 and SHA-256 (or larger) are still acceptable.

Attackers can already **harvest now, decrypt later**: record traffic today and decrypt it once quantum computers exist.

Quantum-resistant standards exist: **ML-KEM** for key exchange and **ML-DSA** for signatures. Java added them in [Java 24](lesson:java-version-history#java-24), on top of its KEM API from [Java 21](lesson:java-version-history#java-21). Hybrid post-quantum key exchange for TLS 1.3 is announced for [Java 27](lesson:java-version-history#java-27).

Try it in the lab: [Hash, encrypt, sign: three tools, three guarantees](lab:crypto-hash-encrypt-sign).

## Cheat sheet {#cheatsheet}

| Need | Use |
| --- | --- |
| Encrypt bulk data (files, database fields, disk) | AES-256-GCM or ChaCha20-Poly1305 |
| Share a key over an open network | Diffie-Hellman (ECDHE, X25519) |
| Encrypt a small secret for one recipient | RSA-OAEP or ECIES (hybrid) |
| Prove who wrote data, so that anyone can check | A digital signature (Ed25519, ECDSA, RSA-PSS) |
| Prove integrity between two parties that share a secret | HMAC-SHA-256 |
| Fingerprint a file | SHA-256 |
| Store a password | Argon2id, bcrypt, scrypt or PBKDF2, with a salt |
| Secure a connection | TLS 1.3 (mTLS when both sides must prove who they are) |
| Protect keys | A KMS, HSM or secret manager, with rotation |

| Symmetric | Asymmetric |
| --- | --- |
| One shared key. | A key pair: public and private. |
| Fast, with small keys (128 or 256 bits). | Slow, with larger keys (RSA 2048+, EC 256). |
| Used for bulk data. | Used for key exchange, signatures and small secrets. |
| Key distribution is the problem. | It needs a trust model (certificates). |
| AES, ChaCha20. | RSA, ECC, Diffie-Hellman. |

## Interview questions {#questions}

### [basic] What is the difference between symmetric and asymmetric encryption? {#sym-vs-asym}

Symmetric uses one shared key. Asymmetric uses a key pair.

- **Symmetric** encryption (AES) uses the same secret key to encrypt and decrypt. It is fast and good for bulk data. But both sides must first share the key safely.
- **Asymmetric** encryption (RSA, elliptic curves) uses a key pair. Data encrypted with the public key can only be decrypted with the private key. It removes the key-sharing problem, but it is far slower. So it is used for key exchange, signatures and small data.

Real systems combine them. This is called hybrid encryption.

### [basic] What is the difference between encoding, encryption and hashing? {#enc-enc-hash}

They do different jobs:

- **Encoding** (Base64, URL encoding) only changes the format. Anyone can reverse it, with no secret.
- **Encryption** (AES, RSA) hides the data. Only someone with the key can reverse it.
- **Hashing** (SHA-256, bcrypt) makes a fixed-size fingerprint. It is one way: there is no key and no way back. It is used for integrity checks and password storage.

So "I Base64 encoded the password" is not protection.

### [basic] What is a hash function, and what properties must it have? {#hash-q}

A hash function turns input of any size into a fixed-size digest.

A cryptographic hash must be deterministic and fast to compute. It must also be:

1. **preimage resistant:** you cannot get the input back from the digest,
2. **second-preimage resistant:** you cannot find another input with the same digest as a given one,
3. **collision resistant:** you cannot find any two inputs with the same digest,
4. and show the **avalanche effect:** a tiny change in the input changes the whole digest.

Use SHA-256 or SHA-3. MD5 and SHA-1 are broken.

### [basic] How should you store passwords? {#store-passwords}

Store a slow, salted hash, never the password itself.

1. Do not store it as plain text or encrypted, because encryption can be reversed.
2. Do not use a fast hash.
3. Use a slow, salted, memory-hard function: **Argon2id**, scrypt, bcrypt, or PBKDF2 with a high iteration count.
4. Give each user a **unique random salt**.
5. To check a login, hash the attempt with the stored salt and compare in constant time.
6. A secret **pepper** kept outside the database adds protection if the database leaks.

In Spring, use `DelegatingPasswordEncoder`, `BCryptPasswordEncoder` or `Argon2PasswordEncoder`.

### [basic] What is a salt, and why is it needed? {#salt}

A salt is a random value, unique for each password. It is mixed into the hash and stored with it. It is not secret.

- Two users with the same password get different hashes.
- Precomputed rainbow tables become useless, so the attacker must attack each password on its own.

A salt does **not** make a weak password strong, and it does not slow down a single guess. Slowing down guesses is the job of the slow hash.

### [basic] What is a digital signature, and how does it differ from encryption? {#signature-q}

A signature proves who wrote a message. Encryption hides the message.

- A signature is made with the sender's **private** key over a hash of the message. Anyone with the **public** key can check it. It proves **who** made the message and that it was **not changed**, and the signer cannot deny it. It does not hide the message.
- Encryption hides the content from everyone who does not have the key.

The keys are used the other way round. To encrypt, you use the recipient's public key. To sign, you use your own private key.

### [basic] What is TLS, and what does HTTPS protect? {#tls-q}

TLS (Transport Layer Security) is the protocol that secures a connection. It does three things:

1. It **authenticates the server** with a certificate, and optionally the client too.
2. It **agrees on session keys**.
3. It then **encrypts and integrity-protects** all data with a symmetric AEAD cipher.

HTTPS is HTTP over TLS. It protects data in transit from listening and tampering. It does not protect the data once it reaches the server, and it does not protect you from a malicious server.

### [basic] What is a certificate and what is a certificate authority? {#cert-q}

- A **certificate** is a signed document that binds an identity, such as a domain name, to a public key.
- A **certificate authority (CA)** is a trusted party. It checks the identity and then signs the certificate. Its root certificates come pre-installed in browsers and operating systems.

A client trusts a server certificate if four things hold. It chains up to a trusted root, it is within its validity period, it matches the hostname, and it has not been revoked.

### [intermediate] Explain how the TLS handshake works. {#handshake-q}

In TLS 1.3 it takes one round trip:

1. The client sends a hello with the cipher suites it supports and an ECDHE public value.
2. The server replies with the chosen suite, its own ECDHE value, its certificate, and a signature over the handshake made with its private key.
3. The client checks the certificate chain, the hostname and the signature.
4. Both sides compute the same shared secret from the two ECDHE values, and derive the session keys from it.
5. Each side sends a Finished message.
6. Data then flows encrypted with AES-GCM or ChaCha20-Poly1305.

It gives forward secrecy, because the key exchange values are ephemeral (used once and thrown away).

### [intermediate] What is forward secrecy, and why does it matter? {#forward-secrecy}

Forward secrecy means a stolen long-term key cannot decrypt old traffic.

The session keys come from ephemeral key-exchange values that are thrown away after the session. They do not come from the server's long-term private key. So if that key is stolen later, recorded traffic still cannot be decrypted.

Without it, as with the old RSA key exchange, an attacker can record traffic today, steal the key tomorrow and read everything. TLS 1.3 makes forward secrecy mandatory.

### [intermediate] What is hybrid encryption, and why is it used? {#hybrid-q}

It uses asymmetric encryption for the key and symmetric encryption for the data.

Asymmetric encryption is too slow and too limited in size for bulk data. Symmetric encryption needs a shared key. So:

1. Make a random symmetric key.
2. Encrypt the data with it, which is fast.
3. Protect only that key with the recipient's public key, or agree on it with Diffie-Hellman.

TLS, PGP and cloud envelope encryption all work this way. In envelope encryption, the data key is stored encrypted by a master key in a KMS. So rotating the master key does not mean re-encrypting the data.

### [intermediate] Which AES mode should you use, and why not ECB or plain CBC? {#aes-mode}

Use **GCM**, or ChaCha20-Poly1305.

- GCM is authenticated encryption. It gives confidentiality and integrity, and it detects tampering.
- **ECB** turns equal blocks into equal ciphertext, so patterns leak.
- **CBC** gives no integrity. With padding, it is open to padding-oracle attacks unless a MAC is added correctly.

Whatever the mode, the IV or nonce must be unique for each message. Reusing a nonce in GCM with the same key breaks both secrecy and the tamper check.

### [intermediate] What is the difference between a MAC (HMAC) and a digital signature? {#mac-vs-sig}

Both prove integrity and authenticity. The difference is the key.

- An **HMAC** uses one **shared secret key**. It is fast. But anyone who can check it can also forge it, so it cannot prove which party made it. There is no non-repudiation.
- A **signature** uses a private and public key pair. Only the holder of the private key can sign, and anyone with the public key can check. So it gives non-repudiation.

A signature suits one issuer with many checkers, such as a certificate authority or an identity provider that signs tokens.

### [intermediate] What is Diffie-Hellman key exchange? {#dh-q}

It is a way for two parties to create the same shared secret over an open channel.

1. Each side picks a private value and sends a public value made from it.
2. Each side combines its own private value with the other side's public value.
3. Both get the same result.

Someone who sees only the public values cannot compute the secret, because the discrete logarithm problem is hard. The ephemeral version (ECDHE, X25519) gives forward secrecy.

It is key agreement, not encryption. On its own, it does not prove who the parties are, so it is combined with signatures or certificates.

### [intermediate] What is the difference between RSA and elliptic-curve cryptography? {#rsa-vs-ec}

Both are asymmetric. Elliptic curves give the same security with much smaller keys.

- **RSA** relies on how hard it is to factor numbers. It needs large keys: 2048 to 3072 bits and more.
- **Elliptic curves** rely on the elliptic-curve discrete logarithm. A 256-bit curve is about as strong as RSA-3072. Keys are faster, and signatures and certificates are smaller.

ECC is the modern default (ECDSA, Ed25519, X25519). RSA is still widely supported. Quantum computers threaten both.

### [intermediate] How does certificate validation work, and what happens if you disable it? {#cert-validation}

The client builds a chain from the server's certificate, through the intermediates, to a trusted root. Then it checks:

- each signature in the chain,
- the validity dates,
- that the hostname matches,
- and that the certificate is not revoked.

If you turn these checks off (a trust-all trust manager, or a hostname verifier that always says yes), the connection is still encrypted. But you may be talking to an attacker who shows any certificate. That attacker sits in the middle and can read and change everything.

For development, use a proper local CA, or add the self-signed certificate to a trust store.

### [intermediate] What is mutual TLS, and when would you use it? {#mtls-q}

In mutual TLS, both sides show a certificate.

In normal TLS only the server proves who it is. In mutual TLS the client also presents a certificate, and the server checks it. So both sides are authenticated at the transport layer.

Use it for service-to-service traffic (zero-trust networks, service meshes) and for high-assurance APIs. It fits where you can manage client certificates: issuing, rotating and revoking them.

### [intermediate] What is the difference between data in transit, at rest and in use? {#data-states}

They are the three states data can be in:

- **In transit:** moving over a network. TLS protects it.
- **At rest:** stored on a disk, in a database or in a backup. Disk, volume or field-level encryption protects it, with the keys kept separately.
- **In use:** being processed in memory. It is normally not encrypted there. Confidential computing (hardware enclaves) addresses this.

A complete design covers all three, and treats key management as the real security boundary.

### [intermediate] What is end-to-end encryption? {#e2e}

It is encryption where only the two endpoints hold the keys. Nobody in between can read the content, not even the service provider.

In messaging apps, each user has a key pair, and messages are encrypted for the recipient's devices.

TLS alone is not end-to-end. It protects each hop, but the server at the other end sees the plaintext.

### [deep] Why must a nonce never be reused in AES-GCM? {#gcm-nonce}

Because reuse breaks both secrecy and the tamper check.

GCM uses the key and nonce to make a keystream (counter mode) and an authentication key.

- If two messages use the same key and nonce, XOR-ing the two ciphertexts cancels the keystream. That leaks the XOR of the two plaintexts.
- The repeated authentication material lets an attacker recover the authentication key and forge messages.

Random 96-bit nonces are safe only for a limited number of messages per key, about 2^32. Beyond that, use a counter, a new key per session, or a misuse-resistant mode such as AES-GCM-SIV.

### [deep] What is a padding-oracle attack? {#padding-oracle}

It is an attack on CBC mode that reads the plaintext without the key.

With CBC and padding, a server may reveal whether a decrypted message had valid padding, through an error message or a timing difference. The attacker uses that answer as an "oracle". They change ciphertext blocks, ask again and again, and learn the plaintext byte by byte.

The fix:

1. Authenticate the ciphertext first: encrypt-then-MAC, or use an AEAD such as GCM.
2. Return the same error for every failure.

### [deep] How does a JWT signature relate to HMAC and public-key signatures? {#jwt-sig}

A JWT can be signed either way.

A JWT has three parts: a header, a payload and a signature.

- **HS256** signs with an HMAC and a shared secret. Every service that checks the token must hold the secret, so each of them could also forge tokens.
- **RS256** and **ES256** sign with a private key that only the issuer holds. Services check with the public key, often fetched from a JWKS endpoint, so they cannot create tokens.

The payload is only Base64URL encoded, **not encrypted**. Anyone can read it. The signature only stops changes. The JWT lesson in this series covers this in depth.

### [deep] What are the risks of using symmetric keys across many services, and how do you manage keys at scale? {#key-management}

A shared secret copied into many services has two problems. Every copy is one more place it can leak from. And you cannot prove which service did something.

Better:

1. Use central key management (a KMS or an HSM). Keys are made there, never exported, and used through an API with access control and audit logs.
2. Use separate keys for each purpose and each tenant.
3. Rotate keys automatically, and tag data with a key id so old data can still be decrypted.
4. Use envelope encryption for data.
5. Use asymmetric keys where many parties must check but only a few should issue.

### [deep] How does quantum computing affect cryptography today? {#quantum-q}

It threatens today's key exchange and signatures, but not symmetric encryption much.

- **Shor's algorithm** would break RSA, Diffie-Hellman and elliptic curves. These are the base of today's key exchange and signatures.
- **Grover's algorithm** only halves the effective strength of symmetric keys and hashes. So AES-256 and SHA-256 are still acceptable.

Encrypted traffic can be recorded now and decrypted later, so long-lived secrets are already at risk.

The response is post-quantum algorithms (ML-KEM, ML-DSA). There is also hybrid key exchange, which combines a classic scheme with a post-quantum one. Java and TLS implementations are adopting both.

### [coding] What is wrong with this encryption code? {#coding-aes-bug}

```java
SecretKeySpec key = new SecretKeySpec("my-secret-key-123".getBytes(), "AES");
Cipher cipher = Cipher.getInstance("AES");                 // no mode specified
cipher.init(Cipher.ENCRYPT_MODE, key);
byte[] ct = cipher.doFinal(data);
```

There are three problems:

1. **The key is written in the code** and made from a text string. It has little randomness, and anyone with the source code has it.
2. `Cipher.getInstance("AES")` defaults to **AES/ECB/PKCS5Padding**, which leaks patterns.
3. There is **no IV and no integrity check**, so someone can change the ciphertext without being noticed.

A fixed version loads a random key from a key store or KMS, uses GCM mode and a fresh IV for each message:

```java
Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
byte[] iv = new byte[12];
new SecureRandom().nextBytes(iv);
cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(128, iv));    // key loaded from a KeyStore or KMS
byte[] ct = cipher.doFinal(data);
// output: iv + ct
```

### [coding] Store and verify a password correctly. {#coding-password}

```java
String hash = Hex.encodeHexString(MessageDigest.getInstance("SHA-256").digest(password.getBytes()));
```

This code has no salt and is fast. An attacker with the table can crack common passwords at once, with rainbow tables or brute force.

Use a slow, salted algorithm. With Spring Security:

```java
PasswordEncoder encoder = new BCryptPasswordEncoder(12);        // or Argon2PasswordEncoder, or DelegatingPasswordEncoder
String stored = encoder.encode(password);                       // salt and cost are inside the string
boolean ok = encoder.matches(attempt, stored);                  // constant-time comparison inside
```

Without Spring, use PBKDF2:

1. Make a random 16-byte salt.
2. Use `PBKDF2WithHmacSHA256` with at least 600,000 iterations and a 256-bit output.
3. Store the salt, the iteration count and the hash together.
4. Compare with `MessageDigest.isEqual`.

Also add a rate limit on login attempts.

### [coding] Sign a payload and verify it on the other side. {#coding-sign}

Make an EC key pair once. Keep the private key secret, in a key store or KMS, and publish the public key. The signer and the checker then use the `Signature` API:

```java
KeyPairGenerator gen = KeyPairGenerator.getInstance("EC");
gen.initialize(new ECGenParameterSpec("secp256r1"));
KeyPair pair = gen.generateKeyPair();

// issuer
Signature s = Signature.getInstance("SHA256withECDSA");
s.initSign(pair.getPrivate());
s.update(payload);
byte[] sig = s.sign();

// verifier, who only has the public key
Signature v = Signature.getInstance("SHA256withECDSA");
v.initVerify(pair.getPublic());
v.update(payload);
if (!v.verify(sig)) throw new SecurityException("bad signature");
```

Points to mention:

- Sign the **exact bytes** (a canonical form) that the checker will check.
- Put an expiry time or a nonce in the payload, to stop replay.
- On Java 15 and later, `Ed25519` is a simpler and faster alternative to ECDSA.
