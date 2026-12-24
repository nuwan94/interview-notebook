---
title: Authentication and authorization — the map of methods
nav: AuthN vs AuthZ
slug: authn-authz
summary: Authentication vs authorization, 401 vs 403, and a comparison of the main methods (sessions, tokens, API keys, Basic, mTLS, OAuth 2.0, OIDC, SAML), plus MFA, RBAC vs ABAC and the common attacks. The overview that the separate OAuth, OIDC and JWT lessons hang from.
tags: [Security, Authentication, Authorization, OAuth, OIDC, JWT]
order: 28
topic: Security / Foundations
updated: 2026-12-24
subnav: true
---

This is the map for the security lessons that follow. Interviewers often start with *"what is the difference between authentication and authorization?"*. Then they ask you to pick a method for a system: a web app, a mobile app, a public API, or calls between services.

This lesson gives the words and the comparison. Each major method has its own lesson: OAuth 2.0, OpenID Connect and JWT. The building blocks (hashes, signatures, TLS) are in the [cryptography lesson](lesson:cryptography).

Start with the difference that interviewers ask about most. Answer five requests as the server:

```demo
name: door-check
```

> **One sentence to remember:** *Authentication proves who you are, authorization decides what you may do, and after login every request carries a short-lived proof.*

## The two questions {#basics}

### Authentication vs authorization {#authn-vs-authz}

| | Authentication (authN) | Authorization (authZ) |
| --- | --- | --- |
| Question | Who are you? | What are you allowed to do? |
| When | It happens first. | It is checked on every access, after authentication. |
| Based on | Credentials: something you know, have or are. | Roles, permissions, policies and who owns the resource. |
| Failure | **401 Unauthorized**, which really means "unauthenticated". | **403 Forbidden**. |
| Examples | A password, a one-time code, a passkey or a certificate. | An admin can delete. A user can edit only their own profile. |

Remember the two status codes:

- **401** means "I do not know who you are". The credentials are missing or wrong.
- **403** means "I know who you are, and the answer is no".
- Some APIs return **404** instead of 403. Then an attacker cannot learn that the resource exists.

A third word is **accounting**, or auditing. It means recording who did what. The three together are called **AAA**.

### Factors of authentication {#factors}

- **Something you know.** A password or a PIN.
- **Something you have.** A phone with an authenticator app, a hardware key, a smart card or a certificate.
- **Something you are.** A fingerprint or a face.

**Multi-factor authentication (MFA)** uses at least two *different* factors. A password plus a code is MFA. Two passwords are not.

Some second factors are weak:

- SMS codes can be intercepted, or stolen with a SIM swap.
- One-time codes can be phished in real time.

**Passkeys** (WebAuthn, also called FIDO2) are the strongest common option. The device holds a private key for each site. Nothing secret is sent to the server, so nothing can be phished. See [asymmetric encryption](lesson:cryptography#asymmetric) for the key-pair idea behind them.

### Identity, principal, claims {#vocab}

- **Principal, or subject.** The authenticated user, device or service.
- **Credential.** What proves the identity, such as a password, a token or a certificate.
- **Claim.** A statement about the subject, such as `sub=alice`, `role=analyst` or `email=...`.
- **Scope.** A named permission that an app was granted, such as `photos.read`.
- **Identity provider (IdP).** The system that logs users in and vouches for them. Examples are Keycloak, Auth0, Okta, Entra ID and Google.
- **Resource server.** The API that holds the protected data. It looks at the token or session and decides whether to allow the call.

## Methods compared {#methods}

### Quick comparison {#comparison}

| Method | How it works | Good for | Watch out for |
| --- | --- | --- | --- |
| **HTTP Basic** | The username and password go in a header on every request. They are Base64 encoded, not encrypted. | Scripts and internal tools, always over TLS. | The password is sent every time. There is no logout and no MFA. |
| **Session cookie** | The server stores the session. The browser sends a session id in a cookie. | Classic server-rendered web apps. | A shared session store is needed when you scale out. CSRF is a risk. |
| **Bearer token** (opaque or JWT) | The client sends a token in the `Authorization` header. | Single-page apps, mobile apps and APIs. | Token theft, revocation, and where to store the token. |
| **API key** | A long random string identifies the calling application. | Server-to-server calls, public developer APIs and quotas. | It identifies the app, not a user. It must stay secret and be rotated. |
| **OAuth 2.0** | An app gets a scoped access token to act for a user, without the password. | Third-party access and delegated authorization. | It is authorization, not login, and it has many flows. |
| **OpenID Connect (OIDC)** | OAuth 2.0 plus an ID token that says who logged in. | Login and single sign-on, such as "Sign in with Google". | Validating the ID token correctly. |
| **SAML 2.0** | An IdP and a service provider exchange XML assertions. | Enterprise single sign-on. | The XML is verbose, and signature-wrapping bugs exist. |
| **mTLS** | The client and the server both present certificates. | Service-to-service calls and high-assurance APIs. | Issuing and rotating certificates. |
| **Passkey / WebAuthn** | A device-held private key signs a challenge. | Login that cannot be phished. | Account recovery. |

### Sessions vs tokens {#session-vs-token}

This comparison comes up in most interviews.

| | Server session (cookie) | Signed token (JWT) |
| --- | --- | --- |
| State | **Stateful.** The server keeps a record. | **Stateless.** The token carries the claims. |
| Sent as | A cookie. The browser adds it by itself. | An `Authorization: Bearer` header. Your script adds it. |
| Revocation | Easy. Delete the session. | Hard. The token is valid until it expires, so you need a deny list or short lifetimes. |
| Scaling out | Needs a shared store such as Redis or a database, or sticky sessions. | Any service with the public key can verify it. |
| Size | A small id. | Larger, and it grows with the claims. |
| Browser risk | CSRF, because cookies are sent automatically. | XSS, if the token sits in `localStorage`. |
| Across domains and services | Awkward. | Natural, for microservices and mobile. |

The biggest difference shows up when you want to end a login early:

```demo
name: log-out
```

Neither is "better".

- A server-rendered app with one backend is simplest and safest with sessions.
- A mobile client, a single-page app and many microservices usually use tokens from an identity provider.
- Many systems combine them. They use a short-lived access token and a refresh token kept in an `HttpOnly` cookie.

### Opaque tokens vs JWTs {#token-types}

An **opaque token** is a random string. It means nothing to the client. The resource server asks the issuer what it stands for. This call is named **token introspection**. An opaque token is easy to revoke, but it needs a call, or a cache, on every request.

A **JWT** is a signed token that describes itself. A service checks it locally, with no call.

A common middle path is a JWT access token that lives for minutes, plus refresh tokens. Revocation then relies on short expiry. See the [cryptography lesson on signatures](lesson:cryptography#signatures) for why the signature prevents tampering. The JWT lesson covers the structure and the pitfalls.

### Which should you choose? {#choosing}

| Situation | Typical choice |
| --- | --- |
| Server-rendered web app with one backend | A session cookie with `HttpOnly`, `Secure` and `SameSite`. |
| Single-page or mobile app with its own users | OIDC with the authorization code flow and PKCE against an IdP, then access tokens. |
| "Sign in with Google", or corporate single sign-on | OIDC, or SAML for older enterprise systems. |
| A third-party app needs limited access to a user's data | OAuth 2.0 with scopes. |
| A public developer API with quotas | API keys, plus OAuth for access at user level. |
| Microservice to microservice | OAuth 2.0 client-credentials tokens, or mTLS, often both. |
| An internal script calling an internal API | mTLS or a short-lived token, not a shared password. |

## Authorization models {#authorization}

### RBAC, ABAC and others {#models}

- **Access control list (ACL).** Each resource has a list of who can do what.
- **RBAC** (role-based). Permissions belong to **roles**, such as `ADMIN` or `ANALYST`. Users are given roles. It is simple and easy to audit. It can lead to "role explosion", which means too many roles.
- **ABAC** (attribute-based). A policy looks at attributes of the user, the resource and the context. An example is "analysts can read reports of their own department during working hours". It is flexible but harder to reason about.
- **ReBAC** (relationship-based). Permissions follow relationships, such as "the owner of a folder can edit everything in it". Document-sharing systems work this way.
- **Scopes** (OAuth). They say what an *app* may do for a user. They come on top of what the user may do.

### Where to enforce {#enforcement}

Authorize **on the server, at every entry point**. Check at three levels:

- **Endpoint.** For example, `/admin/**` needs `ADMIN`.
- **Method.** For example, `@PreAuthorize`.
- **Object.** This user may see *this* document.

Hiding a button in the UI is not authorization.

The most common real-world flaw is a missing object-level check. It is called **IDOR** (insecure direct object reference), or broken object-level authorization. A user changes `/documents/42` to `/documents/43` and gets someone else's data. Always check ownership, not only "logged in".

In microservices, authenticate **at the edge**. The API gateway validates the token. Each service must still authorize its own calls. Never trust "it came from inside the network". This idea is called zero trust.

## Common attacks and defences {#attacks}

| Attack | What happens | Defence |
| --- | --- | --- |
| **Credential stuffing or brute force** | Leaked or guessed passwords are tried at scale. | Rate limits, lockout or delay, MFA, and breached-password checks. |
| **Phishing** | A user is tricked into giving a password or a code. | Passkeys (FIDO2) and user education. |
| **Session fixation** | An attacker sets a known session id before the user logs in. | Issue a new session id on login. |
| **Session or token theft (XSS)** | A script steals the cookie or the token. | `HttpOnly` cookies, Content Security Policy, escaping output, and short-lived tokens. |
| **CSRF** | Another site makes the browser send your cookie with a state-changing request. | `SameSite` cookies and CSRF tokens. |
| **Replay** | A captured token or request is sent again. | TLS, short expiry, nonces and `jti` ids. |
| **Broken access control** (IDOR, privilege escalation) | A user reaches data or actions beyond their rights. | Object-level checks on the server, and deny by default. |
| **Man-in-the-middle** | Traffic is read or changed on the way. | TLS everywhere, certificate validation and HSTS. |
| **Weak password storage** | A database leak exposes passwords. | Salted, slow hashes. See [storing passwords](lesson:cryptography#passwords). |

Remember the three cookie flags:

- **`HttpOnly`** means scripts cannot read the cookie.
- **`Secure`** means the cookie is sent only over HTTPS.
- **`SameSite=Lax|Strict`** limits sending the cookie from other sites.

## The series ahead {#series}

Each of these has its own lesson:

- [OAuth 2.0](lesson:oauth2): roles, grant types, scopes, PKCE and refresh tokens.
- [OpenID Connect](lesson:oidc): the identity layer on top of OAuth, the ID token and single sign-on.
- [JWT](lesson:jwt): the structure, signing algorithms, validation and common pitfalls.
- [Spring Security](lesson:spring-security): the filter chain, method security, the resource server and password encoding in Spring Boot.

Try it in the lab: [Login, session cookie, role check, logout](lab:authn-session-cookie).

## Cheat sheet {#cheatsheet}

| Need | Use |
| --- | --- |
| Prove identity | A password plus MFA, or a passkey. |
| Decide permissions | RBAC for simple cases. ABAC or ReBAC for rich rules. Always check on the server. |
| Browser app with one backend | A session cookie with `HttpOnly`, `Secure` and `SameSite`. |
| Single-page app, mobile, many services | OIDC plus short-lived OAuth 2.0 access tokens. |
| Let a third party act for the user | OAuth 2.0 with the smallest scopes. |
| Service-to-service | OAuth client credentials, or mTLS. |
| Public API for apps | API keys with rate limits, rotated regularly. |
| Wrong credentials, or no permission | 401, or 403. |

## Interview questions {#questions}

### [basic] What is the difference between authentication and authorization? {#authn-vs-authz-q}

Authentication checks **who** you are. Authorization decides **what** you may do.

1. Authentication comes first. It uses a password, a code, a certificate or a passkey, and it gives an identity.
2. Authorization is checked on each access, against that identity and the resource.
3. Failing the first gives 401. Failing the second gives 403.

### [basic] What is the difference between 401 and 403? {#status-codes}

**401 Unauthorized** means the request has no valid authentication. **403 Forbidden** means the server knows who you are and refuses the action.

- With 401 the credentials are missing, expired or wrong. The response normally has a `WWW-Authenticate` header.
- With 403 the identity lacks the permission.
- Retrying a 401 with valid credentials can work. Retrying a 403 with the same identity will not.

### [basic] What are the authentication factors, and what is MFA? {#mfa-q}

The three factors are something you **know**, something you **have** and something you **are**. MFA needs two or more of them, from *different* groups.

- The factors are a password, a phone or hardware key or certificate, and a fingerprint or face.
- SMS is the weakest second factor, because of interception and SIM swap.
- Authenticator apps and hardware keys are better.
- Passkeys (WebAuthn) cannot be phished, because nothing reusable is typed or sent.

### [basic] What is the difference between a session and a token? {#session-vs-token-q}

A session is **state on the server**. A token is **self-contained and signed**.

- A session is found with a random id in a cookie. It is easy to revoke, but scaling out needs a shared store.
- A token, often a JWT, can be checked by any service with no lookup. It suits microservices and mobile clients. But it stays valid until it expires, so it is harder to revoke.
- A token in a header avoids CSRF, because the browser does not send it by itself. It still needs protection from XSS.

### [basic] What is an API key, and when is it enough? {#api-key-q}

An API key is a long random secret that identifies the **calling application**, not a user. It is enough for simple server-to-server access, metering and quotas.

- It is not suitable for permissions at user level.
- It is not suitable for browsers and mobile apps, because the key cannot be kept secret there.
- Send it in a header over TLS, store only a hash on the server, allow rotation and limit its permissions.

### [basic] What are RBAC and ABAC? {#rbac-abac}

RBAC gives permissions to **roles**. ABAC uses **attributes** in policies.

- In RBAC you assign roles to users. It is simple and easy to audit.
- In ABAC a policy looks at the user, the resource and the environment, such as department, owner, time and location. It is more flexible and fine-grained, but harder to manage.
- Many systems use RBAC for coarse access and add ownership or attribute checks for single resources.

### [intermediate] Where should authorization checks happen? {#authz-where}

On the **server**, for every request, and **deny by default**.

- Check at the endpoint (URL patterns), at the method (`@PreAuthorize`) and at the **object** (does this user own or may they reach this record).
- Hiding things in the UI is only a convenience.
- In microservices the gateway authenticates, but each service still authorizes, because an internal caller can be compromised.

### [intermediate] What is IDOR, or broken object-level authorization? {#idor}

It is a flaw where an endpoint takes an object id from the client and does not check that the caller may use that object.

- Example: a request for `/documents/43` returns the document, so changing the id exposes other users' data.
- Fix it by checking ownership or permission on every access, for example `WHERE id = ? AND owner_id = :currentUser`.
- Hiding ids, or using ids that are hard to guess, is not a fix on its own.
- It is the top item in the OWASP API Security list.

### [intermediate] Compare session cookies and JWT bearer tokens. {#compare-q}

Cookies are best for browser apps on one site. Bearer tokens fit calls across services and mobile apps.

- A cookie is sent by the browser by itself. That is convenient, but it needs `SameSite` and CSRF protection. It points to state on the server.
- A bearer token is added by your code in the `Authorization` header. It is checked without state. It needs short lifetimes and a plan for revocation.
- Where a browser app stores a bearer token decides its XSS risk: in memory, in `localStorage` or in an `HttpOnly` cookie.

### [intermediate] How do you secure a REST API used by a single-page app? {#spa-q}

Use an identity provider with **OIDC authorization code flow and PKCE**. Never use the old implicit flow.

1. Receive short-lived access tokens, plus refresh tokens with rotation.
2. Keep tokens out of `localStorage` where you can. Hold them in memory, or let a backend-for-frontend keep them behind an `HttpOnly` session cookie.
3. Validate tokens at the API: signature, issuer, audience and expiry.
4. Enforce scopes and object-level authorization.
5. Use TLS, limit CORS to the app origin and set a strict Content Security Policy.

### [intermediate] How is service-to-service authentication done in microservices? {#s2s}

There are two main options, and you can use both.

- **OAuth 2.0 client credentials.** Each service gets a token for itself.
- **mTLS.** Services use certificates, often handled by a service mesh.

To carry the *user's* identity across calls, forward the user's token or exchange it for a new one (token exchange). Do not trust an internal header. Do not copy long-lived shared secrets between services. Use a secret manager and rotation.

### [intermediate] What are the cookie flags HttpOnly, Secure and SameSite for? {#cookie-flags}

Each flag blocks one kind of attack.

- `HttpOnly` stops JavaScript from reading the cookie. This limits theft through XSS.
- `Secure` sends the cookie only over HTTPS.
- `SameSite=Lax` or `Strict` stops the browser from attaching the cookie to requests from other sites. It is the main defence against CSRF.
- Also set a sensible expiry and path, and create a new session id on login to prevent fixation.

### [intermediate] What is CSRF and how do you prevent it? {#csrf-q}

Cross-site request forgery is an attack where a malicious page makes the victim's browser send a state-changing request to your site. The browser attaches the victim's session cookie.

Defences:

- `SameSite` cookies.
- Anti-CSRF tokens. These are secret values in the form or header that the attacker cannot read.
- Checking the `Origin` or `Referer` header.
- Requiring a custom header.

An API that uses only a bearer header is not exposed, because the browser does not add that header by itself.

### [intermediate] Why do tokens expire, and how do refresh tokens help? {#refresh-q}

An expiry limits how long a leaked token works. So access tokens live for minutes. A longer-lived **refresh token** gets new access tokens without asking the user to log in again.

- Store refresh tokens securely.
- Rotate them on every use, so a reused token is detected.
- Bind them to the client, and revoke them on logout.
- The authorization server can refuse to refresh. That is how access is cut off.

### [deep] Is OAuth 2.0 an authentication protocol? {#oauth-authn}

No. OAuth 2.0 is a framework for **delegated authorization**.

- It lets an app get a scoped access token for an API.
- The token says what the app may do. It does not say who the user is, or whether they just logged in.
- **OpenID Connect** adds the missing part. It adds an **ID token**, which is a signed JWT with the user's identity, the issuer, the audience and a nonce. It also adds a standard `userinfo` endpoint.
- So use OIDC when you need login.

### [deep] How would you design logout and token revocation with stateless tokens? {#revocation}

Keep access tokens short and revoke the refresh token. For an immediate cut-off, add a small amount of state.

1. Keep access tokens short, 5 to 15 minutes, so natural expiry limits the damage.
2. Revoke the **refresh token** on logout, so no new access tokens are issued.
3. For an immediate cut-off of access tokens, keep a small deny list by token id (`jti`), or a per-user "not before" time that services check.
4. For the most sensitive APIs, use opaque tokens with introspection.

State the trade-off: every revocation check brings some state back.

### [deep] What is the confused deputy problem, and how do audience and scope help? {#confused-deputy}

It happens when a service with real privileges is tricked into using them for a caller who lacks them. It also happens when a token meant for one API is accepted by another.

- Check the token **audience** (`aud`), so each API accepts only tokens issued for it.
- Keep **scopes** narrow.
- Use token exchange to get a token for the downstream audience.
- Never forward a broad token to every internal service.

### [deep] How do you protect a login endpoint? {#login-protect}

Use several layers together:

- Rate limit per account and per IP.
- Add growing delays or a temporary lockout, without letting an attacker lock real users out.
- Require MFA, and check passwords against breach lists.
- Return the same message for an unknown user and a wrong password.
- Hash passwords with Argon2 or bcrypt.
- Log failures and alert on them.
- Use a CAPTCHA only on suspicious traffic.
- Create a new session id after a successful login.

### [coding] This endpoint checks the token but leaks data. What is wrong? {#coding-idor}

```java
@GetMapping("/documents/{id}")
public Document get(@PathVariable long id) {
    return documentRepository.findById(id).orElseThrow();     // any logged-in user can read any document
}
```

Authentication is there, but there is no **object-level authorization**. Any logged-in user can read any id. Fix it by scoping the query to the caller, or by checking after loading:

```java
@GetMapping("/documents/{id}")
public Document get(@PathVariable long id, Authentication auth) {
    return documentRepository.findByIdAndOwner(id, auth.getName())
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));   // 404 avoids revealing that it exists
}
```

In Spring Security the same check can be written as `@PostAuthorize("returnObject.owner == authentication.name")`.

### [coding] Set a safe session cookie in Spring Boot. {#coding-cookie}

```yaml
server:
  servlet:
    session:
      cookie:
        http-only: true
        secure: true
        same-site: lax
      timeout: 30m
```

Explain these points:

- With Spring Security, the default session fixation protection already creates a new session id on login (`sessionManagement.sessionFixation().migrateSession()`).
- CSRF protection is on by default for form logins.
- For a stateless token API, set `SessionCreationPolicy.STATELESS` and turn the session off completely.
