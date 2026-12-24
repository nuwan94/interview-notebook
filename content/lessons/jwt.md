---
title: JWT — structure, signing algorithms and validation pitfalls
nav: JWT
slug: jwt
summary: What a JSON Web Token is, its three parts and claims, signed (JWS) vs encrypted (JWE) tokens, HS256 vs RS256 and the other algorithms, the validation steps, the classic attacks (alg none, algorithm confusion), storage and revocation, with Java and Spring examples and interview questions.
tags: [Security, JWT, Tokens, Signatures, Authentication]
order: 31
topic: Security / OAuth and tokens
updated: 2026-12-24
subnav: true
---

JWT (pronounced "jot") is the token format behind most modern API security. OAuth access tokens, OpenID Connect ID tokens and many logins without sessions use it. Interviewers ask questions like these:

- What is inside a JWT, and is it encrypted?
- What is the difference between HS256 and RS256?
- How do you validate a JWT?
- How do you revoke one?
- What goes wrong?

This lesson builds on [signatures and HMAC](lesson:cryptography#signatures) and on the [sessions vs tokens comparison](lesson:authn-authz#session-vs-token). It is also the token format of [OAuth 2.0](lesson:oauth2#validate) and of the [OIDC ID token](lesson:oidc#id-token).

Everything depends on the signature and on how the server checks it. Try to get around both:

```demo
name: forge-token
```

> **One sentence to remember:** *Anyone can read a JWT, only the key holder can sign it, and the receiver must check it with the algorithm and key it chose itself.*

## What a JWT is {#what}

### The three parts {#structure}

A **JSON Web Token** (RFC 7519) is a compact string that is safe to put in a URL. It has three **Base64URL** parts, separated by dots:

```text
eyJhbGciOiJSUzI1NiIsImtpZCI6ImsxIn0 . eyJzdWIiOiJhbGljZSIsInJvbGUiOiJhbmFseXN0IiwiZXhwIjoxNzk0NTAwMDAwfQ . Sx4pQ...
        header                                       payload                                            signature
```

| Part | Contents | Example (decoded) |
| --- | --- | --- |
| **Header** | The token type, the signing **algorithm** (`alg`) and the key id (`kid`). | `{"alg":"RS256","typ":"JWT","kid":"k1"}` |
| **Payload** | The **claims**. These are statements about the subject and the token. | `{"sub":"alice","role":"analyst","exp":1794500000}` |
| **Signature** | A signature over `base64url(header) + "." + base64url(payload)`. | Binary data, Base64URL encoded. |

Remember two facts:

- The payload is **only encoded, not encrypted**. Anyone can decode it, so never put a password or a secret in it.
- The signature protects **integrity and authenticity**. It does not give secrecy.

Base64URL is the Base64 alphabet with `-` and `_` and no padding. That is why it is safe in URLs and headers.

### JWS and JWE {#jws-jwe}

"JWT" names the claims format. Two related standards say how the token is protected:

- **JWS** (JSON Web Signature). The token is **signed**. In about 95% of cases, "JWT" means this. It has three parts.
- **JWE** (JSON Web Encryption). The token is **encrypted**, so only the recipient can read the claims. It has five parts. Use it when the claims are sensitive and the token passes through parties you do not trust. See [hybrid encryption](lesson:cryptography#hybrid): a content key encrypts the payload, and that key is wrapped with the recipient's key.

A **JWK** is a key written in JSON. A **JWKS** is a set of keys. The issuer publishes it, so verifiers can fetch the public keys.

### Claims {#claims}

| Claim | Name | Meaning |
| --- | --- | --- |
| `iss` | Issuer | Who created the token. This is the identity provider's URL. |
| `sub` | Subject | Who the token is about. This is a stable user id. |
| `aud` | Audience | Who the token is **for**. This is the API or the client id. |
| `exp` | Expiration | After this time the token is not valid. The value is in seconds since the epoch. |
| `nbf` | Not before | The token is not valid before this time. |
| `iat` | Issued at | When the token was issued. |
| `jti` | JWT id | A unique id. It is used for revocation lists and replay checks. |

These are the **registered claims**. Any other claim is a **public** or **private** claim, such as `role`, `scope`, `tenant` or `email`.

Keep the payload small. It travels with every request. A bigger token costs bandwidth and header space, and many proxies limit headers to 8 KB.

Try it in the lab: [Issuing and verifying a JWT](lab:jwt-sign-verify).

## Signing algorithms {#algorithms}

### Choosing an algorithm {#choosing}

| Algorithm | Type | Key | Typical use |
| --- | --- | --- | --- |
| **HS256** (HMAC-SHA-256) | Symmetric | One shared secret. | One service that both issues and verifies tokens. |
| **RS256** (RSA, SHA-256) | Asymmetric | The private key signs. The public key verifies. | Identity providers with many verifiers. It has the widest support. |
| **PS256** (RSA-PSS) | Asymmetric | The same as RS256. | A newer and preferred RSA padding. |
| **ES256** (ECDSA P-256) | Asymmetric | Smaller keys and smaller tokens. | The modern default for new systems. |
| **EdDSA** (Ed25519) | Asymmetric | Small and fast. | Modern systems. [Java 15 and later](lesson:java-version-history#java-15) support it. |
| **none** | None | None | **Never accept it.** |

**The deciding question is this:** who needs to verify tokens, and should they also be able to create them?

- With **HS256**, every verifier holds the secret, so every verifier can **forge** tokens. If one service leaks the secret, all of them are compromised. The secret must be long and random, at least 256 bits. Otherwise it can be guessed offline.
- With **RS256** or **ES256**, only the issuer holds the private key. Verifiers use a public key from the issuer's **JWKS** endpoint.

That is why identity providers use asymmetric algorithms. See [HMAC vs signatures](lesson:cryptography#hmac).

### Key ids and rotation {#kid}

The header field `kid` names the key that signed the token. The issuer publishes several public keys in its JWKS. A verifier picks the right key by `kid`, caches the set, and fetches it again when it meets a `kid` it does not know.

This lets the issuer **rotate keys** with no downtime:

1. Publish the new key.
2. Start signing with it.
3. Keep the old public key until the old tokens have expired.
4. Remove the old key.

Try it in the lab: [HS256 or RS256: who can forge a token?](lab:jwt-hs-vs-rs).

## Validating a token {#validation}

### The checks, in order {#checks}

```mermaid
flowchart TD
  A["Receive token from the Authorization header"] --> B["Split into 3 parts and decode the header"]
  B --> C{{"Is alg on my allow-list and not none?"}}
  C -- no --> X["Reject: 401"]
  C -- yes --> D["Find the key by kid<br/>from my trusted JWKS"]
  D --> E{{"Does the signature verify?"}}
  E -- no --> X
  E -- yes --> F{{"iss, aud, exp, nbf all valid?"}}
  F -- no --> X
  F -- yes --> G["Read the claims and apply authorization<br/>scopes, roles, object-level checks"]
  style X fill:#fbe0de,stroke:#b4332f
  style G fill:#dff3e6,stroke:#2f7d4f
  style C fill:#fdeccd,stroke:#a65b0a
  style E fill:#fdeccd,stroke:#a65b0a
  style F fill:#fdeccd,stroke:#a65b0a
```

Each check stops a different bad token:

```demo
name: bad-tokens
```

Follow these rules:

- Do not skip any step.
- Do not trust the payload before the signature is verified.
- Allow a little **clock skew**, a few seconds, on `exp` and `nbf`.
- Use a maintained library, such as Nimbus JOSE + JWT, jjwt or Spring Security. Do not parse the token yourself.

### The classic attacks {#attacks}

| Attack | How it works | Defence |
| --- | --- | --- |
| **Modified payload** | The attacker edits the claims, for example the role becomes admin. | The signature check fails. Always verify. |
| **`alg: none`** | The header says there is no signature, and the library accepts it. | Reject `none`. Use an allow-list of algorithms. |
| **Algorithm confusion** | The server expects RS256. The attacker sends HS256, signed with the *public key* as the HMAC secret. | Tie the algorithm to the key. Never take it from the token. |
| **Weak HS256 secret** | A short or guessable secret is cracked offline from one token. | Use a random 256-bit secret, or use asymmetric keys. |
| **`kid`, `jku` or `x5u` abuse** | The header points at the attacker's key or URL. Or it injects text into a file or SQL lookup. | Use only keys from your own trusted JWKS. Ignore `jku` and `x5u`. Never put `kid` in a path or a query. |
| **Missing `aud` or `iss` check** | A token for another API or issuer is accepted. | Validate both. |
| **No expiry, or a very long one** | A stolen token works forever. | Use a short `exp` and refresh tokens. |
| **Token theft (XSS, logs, URLs)** | Someone else replays the token. | Use `HttpOnly` cookies or memory storage. Keep it out of URLs and logs. Use a short lifetime and TLS. |
| **Sensitive data in the payload** | Anyone can read the secrets. | Keep the claims minimal, or use JWE. |

### Revocation {#revocation}

A self-contained token is valid until it expires. That is its strength, because no lookup is needed. It is also its weakness, because you cannot simply cancel it.

You have three options:

- Keep access tokens **short-lived**, 5 to 15 minutes. Revoke the **refresh token**, so no new access tokens are issued.
- Keep a **deny list** of `jti` ids, or a per-user "valid after" time, that services check. This brings some state back.
- Use **opaque tokens** with introspection for the most sensitive APIs.

Details and trade-offs are in [OAuth token revocation](lesson:oauth2#q-revoke-q).

Try it in the lab: [Three ways to attack a JWT verifier](lab:jwt-attacks).

## Using JWTs {#using}

### Where to keep and send the token {#storage}

Send the token as `Authorization: Bearer <token>` over **TLS**.

In a browser you have two main choices:

- `localStorage`. Any injected script (XSS) can read it.
- An `HttpOnly`, `Secure`, `SameSite` cookie. Scripts cannot read it, but it needs CSRF protection. See the [cookie flags](lesson:authn-authz#q-cookie-flags).

The safest pattern for a single-page app is a backend-for-frontend. It holds the token and gives the browser a session cookie.

Never put a JWT in a URL query string. It ends up in logs and in the browser history.

### When a JWT is a good fit, and when not {#fit}

A JWT is a good fit for:

- stateless APIs
- microservices that pass identity between services
- short-lived access tokens
- ID tokens

It is a poor fit for:

- classic server-rendered sessions that need an instant logout. Use a server session there.
- storing large or sensitive data.

"A JWT instead of a session cookie" is not automatically better. You trade easy revocation for statelessness.

## In Java {#java}

### Creating and verifying with jjwt {#jjwt}

```java
// issuing (private key)
String token = Jwts.builder()
    .header().keyId("k1").and()
    .issuer("https://auth.example.com")
    .subject("alice")
    .audience().add("reports-api").and()
    .claim("role", "analyst")
    .issuedAt(new Date())
    .expiration(Date.from(Instant.now().plus(15, ChronoUnit.MINUTES)))
    .id(UUID.randomUUID().toString())
    .signWith(privateKey, Jwts.SIG.RS256)
    .compact();

// verifying (public key): signature, expiry, issuer and audience are checked
Jws<Claims> jws = Jwts.parser()
    .verifyWith(publicKey)                       // the key decides the algorithm family
    .requireIssuer("https://auth.example.com")
    .requireAudience("reports-api")
    .build()
    .parseSignedClaims(token);                   // throws JwtException if anything is wrong
String subject = jws.getPayload().getSubject();
```

### Verifying in Spring Security {#spring}

In a resource server, Spring does the whole checklist for you. It uses the issuer's JWKS:

```java
@Bean
JwtDecoder jwtDecoder() {
    NimbusJwtDecoder decoder = NimbusJwtDecoder
        .withJwkSetUri("https://auth.example.com/.well-known/jwks.json")
        .jwsAlgorithm(SignatureAlgorithm.RS256)             // pin the algorithm
        .build();
    decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
        JwtValidators.createDefaultWithIssuer("https://auth.example.com"),   // signature, exp, nbf, iss
        new JwtClaimValidator<List<String>>("aud", a -> a != null && a.contains("reports-api"))));
    return decoder;
}
```

Roles and scopes become authorities through a `JwtAuthenticationConverter`. By default the `scope` claim becomes `SCOPE_x`. A custom claim such as `roles` can become `ROLE_x`. The full filter chain is in the [Spring Security lesson](lesson:spring-security).

## Cheat sheet {#cheatsheet}

| Question | Answer |
| --- | --- |
| What is the structure? | `header.payload.signature`, each part Base64URL. |
| Is it encrypted? | No. A JWS is only signed. A JWE is the encrypted form. |
| Who can read it? | Anyone who has the token. |
| Who can forge it? | Only the holders of the signing key. |
| HS256 or RS256? | A shared secret or a key pair. Prefer asymmetric when several services verify. |
| What must you validate? | The signature, the `alg` allow-list, `iss`, `aud`, `exp` and `nbf`. |
| How do you pick the key? | By `kid`, from your own trusted JWKS. |
| What must you never accept? | `alg: none`, or an algorithm chosen by the token. |
| How do you revoke? | Short expiry, revoke the refresh token, or keep a `jti` deny list. |
| Which claims are registered? | `iss sub aud exp nbf iat jti`. |

## Interview questions {#questions}

### [basic] What is a JWT and what are its parts? {#what-is-jwt}

A JSON Web Token is a compact string with three Base64URL parts, separated by dots.

1. The **header** holds the algorithm, the type and the key id.
2. The **payload** holds the claims, such as `sub`, `iss`, `aud`, `exp` and custom ones.
3. The **signature** covers the header and the payload.

The receiver verifies the signature and the claims. Then it trusts the data without calling the issuer.

### [basic] Is a JWT encrypted? {#encrypted-q}

No. A normal signed JWT (JWS) is only Base64URL **encoded**.

- Anyone holding the token can read the claims. The signature stops changes, not reading.
- Never store secrets in it.
- If you need secrecy, use a JWE (an encrypted JWT). Or keep the sensitive data on the server and put only an identifier in the token.

### [basic] What are the registered claims `iss`, `sub`, `aud`, `exp`, `nbf`, `iat` and `jti`? {#claims-q}

They are standard claim names:

- `iss` is the issuer.
- `sub` is the subject, which is the user id.
- `aud` is the audience. It says which API or client the token is for.
- `exp` is the expiry time.
- `nbf` is the earliest time the token is valid.
- `iat` is the time it was issued.
- `jti` is a unique token id. It is used for revocation and replay checks.

A verifier should check at least `iss`, `aud`, `exp` and `nbf`.

### [basic] What is the difference between HS256 and RS256? {#hs-vs-rs-q}

HS256 uses **one shared secret**. RS256 uses an **RSA key pair**.

- HS256 (HMAC) uses the same secret to sign and to verify. It is fast and simple. But every verifier can also forge tokens. It suits one service that issues and verifies its own tokens.
- RS256 signs with the issuer's private key. Services verify with the public key, so a leak at a verifier cannot forge tokens.
- So identity providers and systems with many services use RS256, or ES256 or EdDSA.

### [basic] Where would you store a JWT in a browser app? {#storage-q}

Not in `localStorage`, if you can avoid it. Any XSS can read it there.

- Better: in memory, with short lifetimes and a refresh.
- Or in an `HttpOnly`, `Secure`, `SameSite` cookie, with CSRF protection.
- Best: let a backend-for-frontend hold the token, so the browser never sees the access token.
- Never in a URL.

### [intermediate] How do you validate a JWT? {#validate-q}

Check the token in this order:

1. Check the algorithm against an allow-list, and reject `none`.
2. Pick the key by `kid` from the issuer's trusted JWKS.
3. **Verify the signature.**
4. Check that `iss` is the expected issuer and that `aud` contains your API.
5. Check `exp` and `nbf` against the current time, with a small skew.
6. Only then read the claims and apply authorization: scopes, roles and object-level checks.

Use a library that does all of this.

### [intermediate] What is the `alg: none` attack? {#alg-none}

The header can say `"alg":"none"`, which means "not signed". A verifier that obeys the header would accept a token with an empty signature. Then an attacker can write any claims.

- The verifier must choose the allowed algorithms itself. Its allow-list must exclude `none`.
- It must always require a valid signature.
- Modern libraries reject `none` by default.

### [intermediate] What is the algorithm confusion attack? {#alg-confusion}

The attacker tricks a server that expects RS256 into verifying an HMAC.

1. The server verifies tokens with an RSA public key (RS256).
2. The attacker takes that public key, which is public. They change the header to HS256 and sign the token as an HMAC, with the public key bytes as the secret.
3. A library that picks the algorithm from the header uses the public key as an HMAC secret and accepts the forgery.

Prevent it by tying the algorithm to the key. An RSA key can only verify RS or PS algorithms. Never trust the `alg` in the header.

### [intermediate] How do you revoke a JWT? {#revoke-q}

You cannot cancel a self-contained token before `exp` without extra state. So design for it:

- Use short-lived access tokens, a few minutes, with refresh tokens that you can revoke.
- Keep a deny list of `jti` values, or a per-user "tokens issued before" time, that services check.
- Rotate the signing keys to invalidate everything in an emergency.
- Use opaque tokens with introspection for highly sensitive APIs.

Each revocation check brings some state back. State this trade-off in your answer.

### [intermediate] What is `kid`, and how does key rotation work? {#kid-q}

`kid` (key id) is a header field that names the key used to sign.

- The issuer publishes its public keys in a JWKS.
- Verifiers choose the key by `kid`, cache the set, and fetch it again for an unknown `kid`.
- To rotate, add the new key to the JWKS and start signing with it. Keep the old public key until its tokens have expired, then drop it.
- There is no downtime, and no need to coordinate with the verifiers.

### [intermediate] What is the difference between JWS and JWE? {#jws-jwe-q}

JWS **signs** a token. JWE **encrypts** it.

- JWS gives integrity and authenticity. The content is readable. It has three parts.
- JWE gives secrecy and integrity. Only the recipient can read the content. It has five parts: protected header, encrypted key, IV, ciphertext and tag.
- They can be nested: sign first, then encrypt.
- Most OAuth and OIDC tokens are JWS only.

### [intermediate] Are JWTs better than sessions? {#jwt-vs-session}

Not in general. They trade different things.

- JWTs are stateless. Any service with the public key can verify them. This suits microservices, mobile apps and APIs across domains. But they cannot be revoked easily, they grow with their claims, and in `localStorage` they carry an XSS risk.
- Server sessions allow an instant revocation and have small cookies. But they need shared state or sticky sessions.
- Choose by architecture. Often you combine short-lived JWT access tokens with a refresh token or a session kept on the server.

### [deep] Why is a weak HS256 secret dangerous, even though the signature is "secure"? {#weak-secret}

Because the attacker can guess the secret offline.

- HMAC verification needs no contact with the issuer.
- An attacker who captures one token can try millions of secrets until one reproduces the signature. Then they can forge any token.
- Short secrets that a person chose, and default secrets such as `secret` or `changeme`, fall in seconds.
- Use at least 256 random bits from a secure generator, and keep them in a secret manager. Or avoid the problem with asymmetric keys.

### [deep] What risks come from the `jku`, `x5u` and `jwk` headers? {#jku}

These headers let a token tell the verifier **where to find the key**. The key is a URL or is embedded in the token.

- If the verifier follows them, an attacker points to their own key and signs a token that looks valid.
- Verifiers must ignore these headers. They must use only keys from a configured, trusted JWKS URL, and pin the issuer.
- Treat `kid` as an opaque lookup key. Never join it into a file path or a query.

### [deep] How do you handle clock skew and the time claims? {#skew}

The services and the issuer have slightly different clocks. So a fresh token can look not yet valid (`nbf`, `iat`), or just expired.

- Allow a small leeway, at most 30 to 60 seconds, when you check `exp` and `nbf`.
- Keep clocks in sync with NTP.
- Keep lifetimes short, so the leeway does not matter.
- Do not use a long leeway to hide clock problems. It makes a stolen token useful for longer.

### [deep] How would you make an access token safe against theft? {#theft}

Make the damage window small, and bind the token to its client.

- Use a short lifetime.
- Rotate refresh tokens, and detect when one is reused.
- Use TLS everywhere.
- Keep the token out of URLs, logs and `localStorage`.
- Limit the audience and the scopes.
- For high-value APIs use sender-constrained tokens (DPoP or mTLS-bound). A copied token is then useless without the client's key.
- Watch for unusual use, and revoke the refresh token when you suspect abuse.

### [coding] What is wrong with this verification code? {#coding-bug}

```java
DecodedJWT jwt = JWT.decode(token);                       // decode only, no verification
String role = jwt.getClaim("role").asString();
if ("admin".equals(role)) {
    allowAdminAccess();
}
```

The code only **decodes** the token. It never checks the signature, so anybody can make a token with `role=admin`. It also skips the issuer, the audience and the expiry. Fix it by verifying with a configured verifier before reading any claim:

```java
Algorithm alg = Algorithm.RSA256(publicKey, null);        // algorithm and key fixed by the server
DecodedJWT jwt = JWT.require(alg)
    .withIssuer("https://auth.example.com")
    .withAudience("reports-api")
    .build()
    .verify(token);                                       // throws JWTVerificationException on any failure
```

### [coding] Issue a short-lived token with HS256 correctly. {#coding-hs256}

```java
byte[] secret = Base64.getDecoder().decode(System.getenv("JWT_SECRET_B64"));   // 32+ random bytes from a secret manager
SecretKey key = Keys.hmacShaKeyFor(secret);

String token = Jwts.builder()
    .subject("alice")
    .issuer("orders-service")
    .claim("role", "analyst")
    .issuedAt(new Date())
    .expiration(Date.from(Instant.now().plusSeconds(600)))
    .signWith(key)                                        // jjwt picks HS256/384/512 from the key length
    .compact();

Claims claims = Jwts.parser().verifyWith(key).requireIssuer("orders-service").build()
    .parseSignedClaims(token).getPayload();
```

Explain these points:

- Only one service should both issue and verify with HS256.
- The secret is random. It is not hard-coded and not made from a password.
- The expiry is short.
- If other services must verify the token, switch to an asymmetric algorithm.

### [coding] Read roles from a JWT claim in Spring Security. {#coding-roles}

```java
@Bean
JwtAuthenticationConverter jwtAuthConverter() {
    JwtGrantedAuthoritiesConverter roles = new JwtGrantedAuthoritiesConverter();
    roles.setAuthoritiesClaimName("roles");                // custom claim, e.g. ["ADMIN", "ANALYST"]
    roles.setAuthorityPrefix("ROLE_");
    JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(roles);
    return converter;
}

// in the filter chain
http.oauth2ResourceServer(o -> o.jwt(j -> j.jwtAuthenticationConverter(jwtAuthConverter())));
```

Explain these points:

- After this, `hasRole("ADMIN")` and `@PreAuthorize("hasRole('ADMIN')")` work from the token's `roles` claim.
- The converter runs only after Spring has validated the signature, the issuer and the expiry.
