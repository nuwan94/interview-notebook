---
title: OAuth 2.0 — delegated authorization, flows, scopes and PKCE
nav: OAuth 2.0
slug: oauth2
summary: What OAuth 2.0 is and is not, its four roles, the authorization code flow with PKCE, client credentials, refresh tokens, scopes, token validation and the security pitfalls, with Spring Boot configuration and interview questions.
tags: [Security, OAuth, Authorization, Tokens, PKCE]
order: 29
topic: Security / OAuth and tokens
updated: 2026-12-24
subnav: true
---

OAuth 2.0 is the standard behind "let this app use my data". It is also behind most API security between microservices. Interviewers ask questions like these:

- What are the roles?
- Which grant type fits which client?
- What does PKCE fix?
- Is OAuth for login?

This lesson builds on the [authentication and authorization overview](lesson:authn-authz) and the [cryptography basics](lesson:cryptography). Login on top of OAuth is the [OpenID Connect lesson](lesson:oidc). The token format is the [JWT lesson](lesson:jwt).

See what an app can do with your password, and what it can do with a token:

```demo
name: give-access
```

> **One sentence to remember:** *OAuth 2.0 gives an app a limited, revocable access token for an API, with the user's consent and without the user's password.*

OAuth is about authorization, not about login.

## What problem it solves {#problem}

### Delegated authorization {#delegation}

Before OAuth, a third-party app that wanted your data asked for your password. That caused three problems:

- The app got full access, forever.
- You could not limit or revoke that access on its own.
- Users learned to type passwords into random apps.

OAuth 2.0 (RFC 6749) replaces the password with an **access token**. The token is **scoped**, which means it has limited permissions. It is **short-lived** and **revocable**. An **authorization server** issues it after the user agrees.

OAuth is **not** an authentication protocol. An access token says what the holder may do. It does not say who just logged in. For login and single sign-on, use [OpenID Connect](lesson:oidc), which is built on OAuth 2.0.

### The four roles {#roles}

| Role | What it is | Example |
| --- | --- | --- |
| **Resource owner** | The user, or other entity, who owns the data and can grant access. | Alice |
| **Client** | The application that wants access. | A print app, a mobile app or a backend job. |
| **Authorization server (AS)** | It logs the owner in, asks for consent and issues tokens. | Keycloak, Auth0, Okta, Entra ID or Spring Authorization Server. |
| **Resource server (RS)** | The API that holds the data. It accepts and validates access tokens. | The photo API. |

The authorization server and the resource server are often separate deployments. They can also be one system.

### Key vocabulary {#vocab}

- **Access token.** The credential the client sends to the API, usually as `Authorization: Bearer <token>`. It lives for minutes.
- **Refresh token.** A longer-lived credential. The client sends it only to the token endpoint, to get new access tokens.
- **Scope.** A named permission the client asks for, such as `photos.read` or `invoices.write`. The token is limited to the scopes that the user and the policy granted.
- **Client id and client secret.** The identity of the app and its secret. **Public clients**, such as single-page apps and mobile apps, cannot keep a secret. **Confidential clients**, such as server-side apps, can.
- **Redirect URI.** The place where the AS sends the user back. It must be registered and must match **exactly**.
- **Authorization endpoint and token endpoint.** The first is used by the browser. The second is a direct call from the client.
- **State.** A random value that the client sends and checks when the user returns. It prevents CSRF on the redirect.

## Grant types {#grants}

### Authorization code flow with PKCE {#code-flow}

Use this flow for anything with a user: server-rendered web apps, single-page apps, and mobile and desktop apps.

```mermaid
sequenceDiagram
  actor U as Alice (browser)
  participant C as Client app
  participant AS as Authorization server
  participant RS as Resource server (API)
  Note over C: Create code_verifier and code_challenge
  C->>AS: Redirect: client_id, redirect_uri, scope, state, code_challenge
  AS->>U: Login page and consent screen
  U->>AS: Authenticates and approves the scopes
  AS->>C: Redirect back with one-time code and state
  C->>AS: POST /token with code and code_verifier
  Note over AS: Check verifier against the stored challenge
  AS->>C: Access token and refresh token
  C->>RS: GET /photos with Bearer access token
  RS->>C: 200 OK (scope allows it)
```

Why are there two steps and a code? URLs in the browser (the front channel) can leak. So the token is never put in the redirect. The client exchanges the code over a direct, TLS-protected call (the back channel).

**PKCE** (Proof Key for Code Exchange, pronounced "pixie", RFC 7636) stops a stolen authorization code from being used. Only the party that holds the original verifier can finish the exchange. It was made for mobile apps. It is now recommended for **all** clients, and it is required in OAuth 2.1.

```demo
name: steal-the-code
```

### Client credentials {#client-credentials}

Use this grant for **machine-to-machine** calls with no user.

- The client logs in at the token endpoint with its own credentials. These are a secret, or better a signed JWT or an mTLS certificate.
- It receives a token that stands for **the client itself**.
- There is no redirect and no consent. Usually there is no refresh token.
- This is the standard way for one microservice to call another. Limit the scopes to what that service needs.

```http
POST /oauth2/token HTTP/1.1
Content-Type: application/x-www-form-urlencoded
Authorization: Basic base64(client_id:client_secret)

grant_type=client_credentials&scope=invoices.read
```

### Refresh token {#refresh}

Access tokens are short-lived on purpose. A **refresh token** lets the client get a new one without asking the user again:

```http
POST /oauth2/token
grant_type=refresh_token&refresh_token=RT1&client_id=print-app
```

The best practice is **refresh token rotation**. Each use returns a new refresh token and cancels the old one. If someone reuses an old (stolen) token, the server notices and revokes the whole token family.

Also store refresh tokens securely, bind them to the client, and revoke them on logout.

### Other grants, and the ones to avoid {#other-grants}

| Grant | Status | Notes |
| --- | --- | --- |
| **Authorization code (+ PKCE)** | Use it. | The default for clients with a user. |
| **Client credentials** | Use it. | For service-to-service calls. |
| **Refresh token** | Use it. | With rotation. |
| **Device code** | Use it. | For TVs and command-line tools. The user approves on another device by entering a short code. |
| **Token exchange** (RFC 8693) | Use it. | Swap a token for one with another audience or scope, for downstream calls on behalf of a user. |
| **Implicit** | **Removed in OAuth 2.1.** | It returned the token in the URL fragment. That leaks, and there is no refresh. Code with PKCE replaces it. |
| **Resource owner password** | **Removed in OAuth 2.1.** | The app collects the password. That defeats the purpose and breaks MFA. |

### Which grant for which client? {#choosing}

| Client | Grant |
| --- | --- |
| Server-side web app (confidential) | Authorization code (+ PKCE) with a client secret. |
| Single-page app | Authorization code with PKCE and no secret. Or a backend-for-frontend that holds the tokens. |
| Mobile or desktop app | Authorization code with PKCE, in the system browser, not an embedded web view. |
| Service, batch job or daemon | Client credentials. |
| TV, command-line tool or a device without a browser | Device code. |
| A service acting for a user downstream | Token exchange. |

Try it in the lab: [A print app asks for Alice's photos: code flow with PKCE](lab:oauth-code-pkce), [A nightly job calls the billing API: client credentials](lab:oauth-client-credentials).

## Tokens and validation {#tokens}

### Scopes and audience {#scopes}

A **scope** limits what the token allows.

- The client asks for scopes. The user can approve fewer.
- The resource server **enforces** them, for example `SCOPE_photos.read`.
- Ask for the **least** scope you need.

The token's **audience** (`aud`) says which API the token is for. So one API cannot reuse a token meant for another. See the confused-deputy question below.

Scopes limit the *app*. They do not replace the user's own permissions. The effective right is what both the scope and the user allow.

### Opaque or JWT access tokens {#token-format}

OAuth does not require a token format.

- An **opaque** token is a random string. The resource server calls the AS **introspection endpoint** (RFC 7662) to learn whether the token is active and what it allows.
- A **JWT** access token carries its claims. The API validates it locally.

The trade-offs are in the [overview](lesson:authn-authz#token-types) and in the [JWT lesson](lesson:jwt).

### What a resource server must check {#validate}

For a JWT access token, the API checks these things:

1. The **signature**. Use the public key from the AS, fetched from its **JWKS** endpoint and cached. Also check that the algorithm is the expected one.
2. The **issuer** (`iss`) is the trusted authorization server.
3. The **audience** (`aud`) includes this API.
4. The **expiry** (`exp`) and the not-before time (`nbf`), with a small clock skew.
5. The **scope or roles** allow the operation. Then apply the usual object-level checks on the data.

### Discovery and JWKS {#discovery}

An AS publishes its settings at `/.well-known/oauth-authorization-server` (OAuth) or `/.well-known/openid-configuration` (OIDC). The document lists the endpoint URLs, the supported grants and the `jwks_uri`, which holds the public signing keys.

Clients and resource servers read this document instead of hard-coding URLs. Key rotation works because each token carries a key id (`kid`) that selects the right key. See [signatures](lesson:cryptography#signatures) for why verifying needs only the public key.

Try it in the lab: [Short access tokens and refresh token rotation](lab:oauth-refresh-tokens).

## Security best practices {#security}

### Pitfalls and defences {#pitfalls}

| Pitfall | Defence |
| --- | --- |
| Someone intercepts the authorization code. | Use **PKCE**, match the `redirect_uri` exactly and use HTTPS. |
| An **open redirect or a wildcard redirect URI** lets an attacker receive the code. | Register exact URIs. Never use wildcards. |
| CSRF on the callback. | Check the `state` value, or the PKCE and nonce. |
| The token is in the URL (implicit flow or a query string). | Never do this. Use the code flow and the Authorization header. |
| A token in `localStorage` can be read through XSS. | Keep it in memory, or in a backend-for-frontend with an `HttpOnly` cookie. Add a strong CSP. |
| Long-lived access tokens. | Use minutes, plus rotating refresh tokens. |
| Scopes that are too broad. | Use least privilege, and separate read and write scopes. |
| A token accepted by the wrong API. | Validate `aud` and `iss`. |
| Secrets in mobile or single-page app code. | Treat these as public clients. Use no secret, and use PKCE. |
| Embedded web views for login. | Use the system browser (RFC 8252), so the app cannot capture the password. |
| A mix-up between several authorization servers. | Validate the issuer (the `iss` parameter, RFC 9207). |

### OAuth 2.1 {#oauth21}

OAuth 2.1 gathers OAuth 2.0 and today's best practice in one document:

- **PKCE is required** for the code flow.
- The **implicit and password grants are removed**.
- Redirect URIs must match exactly.
- Bearer tokens may not be in query strings.
- Refresh tokens for public clients must be sender-constrained or rotated.

You may be asked about more hardening:

- **DPoP** and **mTLS-bound tokens.** The token only works with the client's key, so a stolen token is useless.
- **PAR** (pushed authorization requests). It moves the request parameters to a back channel.

## In Spring Boot {#spring}

### Resource server {#spring-rs}

An API that accepts JWT access tokens needs one dependency, `spring-boot-starter-oauth2-resource-server`, and the issuer:

```yaml
spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: https://auth.example.com/realms/demo   # discovers the JWKS and validates iss
```

```java
@Bean
SecurityFilterChain api(HttpSecurity http) throws Exception {
    return http
        .authorizeHttpRequests(a -> a
            .requestMatchers(HttpMethod.GET, "/photos/**").hasAuthority("SCOPE_photos.read")
            .requestMatchers("/admin/**").hasRole("ADMIN")
            .anyRequest().authenticated())
        .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()))
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .build();
}
```

Spring maps the `scope` claim to authorities with the `SCOPE_` prefix. Add an audience validator to the `JwtDecoder`, so tokens for other APIs are rejected. Use `@PreAuthorize` or object-level checks for the data.

### Client {#spring-client}

A web app that logs users in and calls APIs uses `spring-boot-starter-oauth2-client`.

- `oauth2Login()` handles the login.
- `OAuth2AuthorizedClientManager`, or `WebClient` with the client filter, attaches the tokens.
- A service that uses client credentials is set up as a registration with `authorization-grant-type: client_credentials`. Spring fetches and caches the token, and renews it when it expires.

The authorization server can be Keycloak or another product. You can also build one with **Spring Authorization Server**. The details of the filter chain are in the Spring Security lesson (coming).

## Cheat sheet {#cheatsheet}

| Need | Answer |
| --- | --- |
| The roles | Resource owner, client, authorization server and resource server. |
| An app with a user | Authorization code with **PKCE**. |
| Service to service | Client credentials. |
| A device without a browser | Device code. |
| A new access token without asking the user | A refresh token, which you rotate. |
| Limit what an app can do | Scopes, with least privilege. |
| Which API a token is for | The audience, `aud`. |
| Login, and who the user is | **OpenID Connect** (the ID token), not plain OAuth. |
| Never use | The implicit flow, the password grant and wildcard redirect URIs. |

| Endpoint | Purpose |
| --- | --- |
| `/authorize` | The browser logs in and consents. It returns a code. |
| `/token` | The back channel. It swaps a code, credentials or a refresh token for tokens. |
| `/introspect` | A resource server asks whether an opaque token is active. |
| `/revoke` | The client revokes a token. |
| `/jwks` | The public keys for verifying JWT signatures. |

## Interview questions {#questions}

### [basic] What is OAuth 2.0 and what problem does it solve? {#what-is-oauth}

OAuth 2.0 is an authorization framework. It lets an application use a user's resources on an API **without the user's password**.

1. The user agrees at an authorization server.
2. The server issues the app a scoped, short-lived, revocable access token.
3. Without OAuth, third-party apps would need the password. That gives unlimited access that cannot be limited or revoked on its own.

### [basic] Name the four OAuth roles. {#roles-q}

The four roles are:

- The **resource owner**, who is the user that owns the data.
- The **client**, which is the application asking for access.
- The **authorization server**, which logs the user in, gets consent and issues tokens.
- The **resource server**, which is the API that validates tokens and serves the data.

### [basic] What is the difference between an access token and a refresh token? {#access-vs-refresh}

The access token goes to the **API**. The refresh token goes **only to the token endpoint**.

- The access token is sent on every call. It is short-lived, a few minutes, and limited by its scope.
- The refresh token gets new access tokens. It lives longer, so it must be protected more carefully and ideally rotated.
- Together they limit the damage of a leaked access token, and users do not have to log in again and again.

### [basic] What is a scope? {#scope-q}

A scope is a named permission that the client asks for and the user approves, for example `photos.read`.

- The token carries the granted scopes, and the resource server enforces them.
- Scopes limit what the app can do for the user.
- They do not give the user rights that the user does not already have.

### [basic] Is OAuth 2.0 an authentication protocol? {#oauth-authn-q}

No. It is delegated **authorization**.

- The access token tells an API what the bearer may do. It does not say who logged in, or when.
- Using it as proof of login causes bugs. For example, a token issued to another app can be replayed.
- OpenID Connect adds an ID token, a nonce and standard claims, so the client can authenticate the user properly.

### [basic] Which grant type would you use for a microservice calling another microservice? {#s2s-grant}

**Client credentials.** The service logs in with its own credentials, which are a secret, a signed JWT or an mTLS certificate. It gets a token for itself, with only the scopes it needs.

If the call is on behalf of a user, forward the user's token or exchange it (token exchange). Do not use the service's own identity. Then the downstream service can authorize the real user.

### [intermediate] Walk through the authorization code flow. {#code-flow-q}

The flow has these steps:

1. The client sends the user's browser to the authorization endpoint. The request has `client_id`, `redirect_uri`, `scope`, `state` and the PKCE challenge.
2. The user logs in and agrees at the authorization server.
3. The server redirects back with a one-time code and the `state`.
4. The client checks `state`. Then it calls the token endpoint directly with the code and the PKCE verifier. A confidential client also authenticates.
5. The server returns an access token, and usually a refresh token.
6. The client sends the access token as a bearer token to the API.

### [intermediate] Why return a code and not the token directly? {#why-code}

Because the redirect goes through the browser. There it can appear in the history, in logs and in referrer headers, and other apps can read it.

- A code is short-lived and single-use.
- It is worthless without the back-channel exchange, which is authenticated and uses TLS.
- So the token itself never appears in a browser URL.
- The implicit flow returned the token in the redirect. It was removed for this reason.

### [intermediate] What is PKCE and what attack does it prevent? {#pkce-q}

PKCE stops an attacker from using a stolen authorization code.

1. The client makes a random **code verifier**.
2. It sends the hash of the verifier, the **code challenge**, in the authorization request.
3. Later it proves that it holds the verifier when it redeems the code.

An attacker may intercept the code. For example, a malicious app may be registered for the same redirect scheme, or a URL may leak. Without the verifier, the attacker cannot exchange the code.

PKCE protects public clients that cannot keep a secret. It is now recommended for every client.

### [intermediate] What is the `state` parameter for? {#state-q}

It binds the response to the request, which prevents **CSRF** on the callback.

- The client makes a random, unguessable value for each request and stores it, for example in the session.
- When the user comes back, the client compares the value with the one returned.
- Without it, an attacker could feed the victim's client the attacker's authorization code. The victim's account would then be linked to the attacker's.
- PKCE also gives this protection. OIDC adds `nonce` for the ID token.

### [intermediate] Which clients are confidential and which are public? {#confidential-public}

Confidential clients can keep a secret. These are server-side web apps and backends. Public clients cannot. These are single-page apps and native or mobile apps, because a secret shipped in the code can be extracted.

Public clients must not rely on a client secret. They use the authorization code flow with PKCE. Or they use a backend-for-frontend, which is itself a confidential client.

### [intermediate] Why were the implicit and password grants removed? {#removed-grants}

Both were unsafe.

- **Implicit** returned the access token in the URL fragment. That exposed it to the browser history, scripts and extensions, and the token could not be bound to the client. Code with PKCE does the job safely.
- **Resource owner password** makes the app collect the user's credentials. That defeats the point of OAuth, teaches users to type passwords into apps, and cannot support MFA or federated login.

Both are gone from OAuth 2.1.

### [intermediate] How does a resource server validate a JWT access token? {#validate-q}

It checks the token in this order:

1. Verify the **signature** with the authorization server's public key from its JWKS endpoint, using the expected algorithm.
2. Check the **issuer**.
3. Check the **audience**, which must be this API.
4. Check the **expiry** and the not-before time, with a small clock skew.
5. Enforce the **scope or roles** for the operation.
6. Apply the object-level rules.

In Spring, this means `issuer-uri` or `jwk-set-uri` settings, an audience validator and `hasAuthority("SCOPE_...")` rules.

### [intermediate] How do you handle logout and revoking access? {#revoke-q}

Revoke the **refresh token** at the revocation endpoint (`/revoke`), and end the session at the authorization server. Then no new access tokens are issued. Existing access tokens expire soon, because they are short-lived.

- For immediate effect on critical APIs, use opaque tokens with introspection, or a deny list by token id.
- Users can also revoke an app's grant from the provider's account page.

### [intermediate] What is token introspection and when would you use it? {#introspection}

Introspection is an endpoint (RFC 7662) where a resource server sends an opaque token. It gets back whether the token is active, its scopes, its subject and its expiry.

- It allows an instant revocation and keeps tokens meaningless to clients.
- The cost is a network call on each request. A short cache reduces it.
- JWTs avoid the call, because they are validated locally.

### [deep] What is the confused deputy problem in OAuth, and how do you prevent it? {#confused-deputy-q}

An API that accepts any valid token from the authorization server might be given a token that was issued for a **different** API with the same issuer. It then acts on that token.

- Validate the **audience** claim.
- Use narrow scopes.
- Ask for a separate token for each downstream API (token exchange). Do not forward the user's token everywhere.
- Keep the scopes specific to each resource server.

### [deep] How do you secure tokens in a single-page application? {#spa-tokens}

Use the authorization code flow with PKCE. The safest pattern is a **backend-for-frontend** (BFF).

- A component on the server is the confidential client. It keeps the access and refresh tokens.
- The browser gets only an `HttpOnly`, `Secure`, `SameSite` session cookie.
- API calls go through the BFF, which adds the token.

If tokens must live in the browser, keep them in memory only. Make them short-lived, rotate the refresh tokens, use a strict Content Security Policy and allow no third-party scripts. Avoid `localStorage`, because any XSS can read it.

### [deep] What are sender-constrained tokens (DPoP, mTLS-bound)? {#dpop}

A normal bearer token works for whoever holds it. A **sender-constrained** token is tied to a key that the client holds.

- With **DPoP**, the client signs each request with a private key. The token carries a hash of the matching public key.
- With **mTLS-bound** tokens, the token is tied to the client certificate.
- A stolen token is then useless without the key.

They are used for high-security APIs, such as in finance.

### [deep] How do refresh token rotation and reuse detection work? {#rotation-q}

Each refresh request returns a new refresh token and cancels the previous one. The server remembers the chain.

If an already used token appears again, the server cannot tell who is the real client. It may be a stolen copy or a client bug. So the server **revokes the whole family**, and the user must log in again.

This turns a silent token theft into an event you can detect. That is why it suits public clients, which cannot authenticate themselves.

### [deep] How would you add authorization to an API behind a gateway with several microservices? {#gateway-q}

Check tokens at the gateway, and again in each service.

- The gateway validates the token (signature, issuer and expiry) and rejects unauthenticated traffic early.
- Each service still validates the token, or a trusted internal one. It checks the audience and the scopes, and does the object-level authorization. Being inside the network earns no trust.
- For calls between services, use client credentials or token exchange to get a token with the right audience. Keep tokens short-lived.
- Central policy can live in the authorization server, as scopes and roles in claims. The fine-grained rules stay in the services that own the data.

### [coding] Configure a Spring Boot API as an OAuth 2.0 resource server. {#coding-rs}

```java
@Configuration
@EnableMethodSecurity
class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http) throws Exception {
        return http
            .csrf(c -> c.disable())                                         // stateless bearer API, no cookies
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/actuator/health").permitAll()
                .requestMatchers(HttpMethod.GET, "/reports/**").hasAuthority("SCOPE_reports.read")
                .anyRequest().authenticated())
            .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()))
            .build();
    }

    @Bean
    JwtDecoder jwtDecoder(OAuth2ResourceServerProperties props) {
        NimbusJwtDecoder decoder = JwtDecoders.fromIssuerLocation(props.getJwt().getIssuerUri());
        OAuth2TokenValidator<Jwt> audience = new JwtClaimValidator<List<String>>("aud", aud -> aud != null && aud.contains("reports-api"));
        OAuth2TokenValidator<Jwt> withIssuer = JwtValidators.createDefaultWithIssuer(props.getJwt().getIssuerUri());
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(withIssuer, audience));
        return decoder;
    }
}
```

Explain these points:

- `issuer-uri` discovers the JWKS.
- The default validators already check the signature, the issuer and the expiry.
- The extra audience validator blocks tokens that were issued for other APIs.
- Scopes become `SCOPE_` authorities.

### [coding] Call a protected API from a service with client credentials. {#coding-client}

```yaml
spring:
  security:
    oauth2:
      client:
        registration:
          billing:
            provider: demo
            client-id: reporting-job
            client-secret: ${REPORTING_CLIENT_SECRET}      # from a secret manager, not the repository
            authorization-grant-type: client_credentials
            scope: invoices.read
        provider:
          demo:
            token-uri: https://auth.example.com/oauth2/token
```

```java
@Bean
WebClient billingClient(OAuth2AuthorizedClientManager manager) {
    ServletOAuth2AuthorizedClientExchangeFilterFunction oauth = new ServletOAuth2AuthorizedClientExchangeFilterFunction(manager);
    oauth.setDefaultClientRegistrationId("billing");
    return WebClient.builder().baseUrl("https://billing.example.com").apply(oauth.oauth2Configuration()).build();
}
```

Explain these points:

- Spring fetches the token from the token endpoint and caches it until it expires.
- It adds `Authorization: Bearer ...` to each request and renews the token by itself.
- A certificate or a signed-JWT client login (`private_key_jwt`) is better than a shared secret.
