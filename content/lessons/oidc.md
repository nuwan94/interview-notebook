---
title: OpenID Connect — login and single sign-on on top of OAuth 2.0
nav: OpenID Connect
slug: oidc
summary: How OpenID Connect adds identity to OAuth 2.0: the ID token, claims and scopes, the login flow and its validation steps, userinfo, discovery, single sign-on and logout, how it differs from OAuth and SAML, and Spring Security configuration with interview questions.
tags: [Security, OIDC, OpenID Connect, SSO, Authentication, JWT]
order: 30
topic: Security / OAuth and tokens
updated: 2026-12-24
subnav: true
---

[OAuth 2.0](lesson:oauth2) answers "what may this app do?". It does not tell the app who the user is. **OpenID Connect (OIDC)** is a thin identity layer on top of OAuth that does. It is how "Sign in with Google" and corporate single sign-on work.

Interviewers ask questions like these:

- How is OIDC different from OAuth?
- What is in an ID token?
- What must you validate?
- How do single sign-on and logout work?

This lesson builds on the [overview](lesson:authn-authz). It uses the signed tokens from the [JWT lesson](lesson:jwt).

Why is an access token not enough for a login? Try to enter a bank with a token from a game:

```demo
name: wrong-app-token
```

> **One sentence to remember:** *OIDC is the OAuth code flow plus the `openid` scope, and it returns an ID token that says who logged in.*

An ID token is a signed JWT. It names the user, the app it is for and the login time.

## What OIDC adds {#what}

### OAuth is not login {#oauth-not-login}

An OAuth access token is meant for an **API**. A client cannot rely on it to learn who the user is:

- The token may be opaque.
- It has no standard identity claims.
- *Another* app can obtain it and replay it to yours.

Early "login with OAuth" systems were attacked for exactly this reason.

OIDC (2014, built on OAuth 2.0) standardises authentication. The identity provider returns an **ID token** addressed to your app. It holds the user's identifier and details of how and when the user logged in.

| | OAuth 2.0 | OpenID Connect |
| --- | --- | --- |
| Purpose | Delegated **authorization**. | **Authentication**, and identity. |
| Main token | The access token, for an API. | The **ID token**, for the app, plus the access token. |
| Does it tell the app who the user is? | No. | Yes, through `sub` and other claims. |
| Scope | Any custom scopes. | The special scope **`openid`** is required. |
| Extra endpoint | None. | **Userinfo**, and a discovery document. |
| Typical use | "The app may read my photos." | "Sign in with Google." |

### Roles {#roles}

OIDC gives new names to two OAuth roles:

- **OpenID Provider (OP).** The identity provider. It is the OAuth authorization server, and it also logs users in and issues ID tokens. Examples are Keycloak, Auth0, Okta, Entra ID and Google.
- **Relying Party (RP).** The application, which is the OAuth client. It relies on the provider to log users in.
- The **end user** logs in at the provider.

## The login flow {#flow}

### Authorization code flow with `openid` {#code-flow}

OIDC uses the same [authorization code flow with PKCE](lesson:oauth2#code-flow). The request adds the `openid` scope and a `nonce`, and the answer adds an ID token:

```mermaid
sequenceDiagram
  actor U as Alice (browser)
  participant A as Web app (relying party)
  participant P as Identity provider
  U->>A: Click "Sign in"
  A->>P: Redirect: scope=openid, state, nonce, PKCE challenge
  P->>U: Login page (password, MFA, passkey) and consent
  U->>P: Authenticates and approves
  P->>A: Redirect back with code and state
  A->>P: POST /token with code and PKCE verifier
  P->>A: ID token, access token, refresh token
  Note over A: Validate the ID token: signature, iss, aud, exp, nonce
  A->>U: Set session cookie, logged in
```

Other flows exist, called implicit and hybrid. But the code flow with PKCE is the current recommendation for every client, including single-page and mobile apps.

### The ID token {#id-token}

The ID token is a signed **JWT** (see [cryptography on signatures](lesson:cryptography#signatures)). Its audience is the **relying party**. These are its key claims:

| Claim | Meaning |
| --- | --- |
| `iss` | The issuer. This is the URL of the provider. |
| `sub` | The **subject**. It is a stable, unique id of the user at this provider. Use it, and not the email, as the key. |
| `aud` | The audience. It must contain your **client id**. |
| `exp`, `iat` | The expiry time and the time it was issued. |
| `nonce` | The value your app sent, returned unchanged. |
| `auth_time` | When the user really logged in. |
| `acr`, `amr` | The level of assurance, and the methods used, such as a password or MFA. |
| `azp` | The authorized party. It is the client the token was issued to. |
| `at_hash` | A hash of the access token that was issued with it. |
| `name`, `email`, `picture` and others | Profile claims. Which ones appear depends on the granted scopes. |

### Validating the ID token {#validation}

The client must check these things before it trusts the token:

1. The **signature**. Use the provider's public key from its **JWKS** endpoint, and the expected algorithm. Never accept `none`, and never let the token choose a weaker algorithm.
2. **`iss`** is the provider you meant to talk to.
3. **`aud`** contains your own client id.
4. **`exp`** is in the future, with a small clock skew, and `iat` makes sense.
5. **`nonce`** is the value you sent in this login attempt. This blocks replay.
6. Optionally, `auth_time` and `acr`, if you demand a recent login or MFA.

Libraries such as Spring Security and Nimbus do this when you configure them correctly. Never just decode the JWT and trust the payload.

### Userinfo, claims and scopes {#userinfo}

Scopes control which claims you may receive:

- `openid` gives only `sub`.
- `profile` gives the name, the picture and the locale.
- `email` gives `email` and `email_verified`.
- `phone` and `address` give those details.

Claims can be in the ID token, or you can fetch them from the **userinfo endpoint** by calling it with the access token. Keep the ID token small, and fetch extra data from userinfo.

Always check **`email_verified`** before you trust an email address. Never use the email as the primary key.

Try it in the lab: [Logging Alice in with OpenID Connect](lab:oidc-login).

## Using OIDC {#using}

### Discovery and endpoints {#discovery}

A provider publishes a **discovery document** at `<issuer>/.well-known/openid-configuration`. It contains:

- the endpoint URLs: `authorization_endpoint`, `token_endpoint`, `userinfo_endpoint`, `end_session_endpoint` and `jwks_uri`
- the supported scopes, claims and algorithms

A client is set up with only the **issuer URL** and discovers the rest. Key rotation works because the ID token header names the key (`kid`) in the JWKS.

### Single sign-on and logout {#sso}

The provider keeps its own login session, which is a cookie at the provider. When a second app sends the user there, the provider finds the session and sends the user straight back with a code. There is no password prompt. That is **SSO**. Each app still builds its own local session from its ID token.

```demo
name: one-login
```

**Logout** has layers:

- Logging out of one app ends only that app's session.
- **RP-initiated logout** redirects to the provider's `end_session_endpoint`, with `id_token_hint`, to end the provider session.
- The other apps learn about the logout through **front-channel logout** or **back-channel logout**. Front-channel uses hidden iframes, and browser privacy changes make it unreliable. Back-channel means the provider sends a signed logout token to each app, which is more reliable.
- Also set short sessions, because the message is not guaranteed to arrive.

### OIDC vs SAML {#vs-saml}

| | OIDC | SAML 2.0 |
| --- | --- | --- |
| Format | JSON and JWT. | XML assertions. |
| Built on | OAuth 2.0 over HTTPS. | Its own bindings: HTTP redirect and POST. |
| Typical clients | Web, single-page and mobile apps, and APIs. | Enterprise web apps. |
| Complexity | Lower, and friendlier for developers. | Higher, with pitfalls in XML signatures. |
| Mobile and API support | Built in. | Awkward. |
| Age | Modern (2014). | Older (2005), and still common in enterprises. |

New systems choose OIDC. SAML stays where legacy enterprise applications need it. The identity provider often bridges the two.

### Federation and social login {#federation}

An identity provider can pass the login on to other providers, such as Google, a corporate Active Directory or another SAML IdP. Then your apps talk to one OIDC provider, while users sign in with their existing accounts. This is **identity federation**.

Log in once with the trusted source. Then map the stable `sub`, together with the issuer, to a local user record. Do not create separate passwords.

Try it in the lab: [Two tokens, two audiences](lab:oidc-two-tokens), [Log in once, use two apps](lab:oidc-sso).

## In Spring Boot {#spring}

### Login with OIDC {#spring-login}

A web app that uses `spring-boot-starter-oauth2-client` needs only the registration and the issuer:

```yaml
spring:
  security:
    oauth2:
      client:
        registration:
          corp:
            client-id: web-app
            client-secret: ${WEB_APP_SECRET}
            scope: openid,profile,email
        provider:
          corp:
            issuer-uri: https://auth.example.com/realms/demo     # discovery fills in the endpoints and JWKS
```

```java
@Bean
SecurityFilterChain web(HttpSecurity http) throws Exception {
    return http
        .authorizeHttpRequests(a -> a.requestMatchers("/", "/public/**").permitAll().anyRequest().authenticated())
        .oauth2Login(Customizer.withDefaults())                                   // redirect, code exchange, ID token validation
        .logout(l -> l.logoutSuccessHandler(oidcLogoutHandler))                   // RP-initiated logout
        .build();
}
```

Spring does these steps for you:

- the redirect, and the `state` and `nonce` handling
- the code exchange, and PKCE for public clients
- the validation of the ID token

Then it stores an `OidcUser` in the session. In a controller, read it with `@AuthenticationPrincipal OidcUser user`. The useful methods are `user.getSubject()`, `user.getEmail()` and `user.getIdToken()`.

For logout, `OidcClientInitiatedLogoutSuccessHandler` redirects to the provider's `end_session_endpoint`.

## Security notes {#security}

### Pitfalls {#pitfalls}

| Pitfall | Defence |
| --- | --- |
| Treating the access token as proof of login. | Use the ID token, after validating it. |
| Not checking `aud`, `iss` or `nonce`. | Validate all three, and use a library. |
| Accepting an ID token for API access. | APIs accept only access tokens that have their own audience. |
| Using `email` as the user key. | Use `iss` plus `sub`, and check `email_verified`. |
| Accepting `alg: none`, or algorithm confusion. | Pin the expected algorithms. |
| Skipping `state`. | This allows CSRF. An attacker logs the victim into the attacker's account. |
| Long sessions that stay after the provider logout. | Use back-channel logout and short sessions. |
| An open redirect after login. | Check `post_logout_redirect_uri` and `redirect_uri` against exact registered values. |
| The implicit flow in single-page apps. | Use the code flow with PKCE. |

## Cheat sheet {#cheatsheet}

| Need | Answer |
| --- | --- |
| Who logged in? | The **ID token**, validated: `sub`, `iss`, `aud`, `exp` and `nonce`. |
| What may the app do? | The **access token** (OAuth), checked by the API. |
| Required scope | `openid`, plus `profile` and `email`. |
| More user data | The **userinfo endpoint**, called with the access token. |
| Endpoints and keys | The discovery document `/.well-known/openid-configuration`, and the **JWKS**. |
| A stable user key | `iss` plus `sub`, never the email. |
| Replay protection | `nonce` for the ID token, and `state` for the callback. |
| SSO | A session cookie at the provider. Each app keeps its own session. |
| Logout everywhere | RP-initiated logout plus back-channel logout. |
| Roles | OpenID Provider (OP) and Relying Party (RP). |

## Interview questions {#questions}

### [basic] What is OpenID Connect and how does it relate to OAuth 2.0? {#what-is-oidc}

OIDC is an identity layer on top of OAuth 2.0.

- OAuth gives an app an access token to call APIs.
- OIDC adds an **ID token**, which is a signed JWT with the user's identity and login details. It also adds standard claims and scopes, a userinfo endpoint and discovery.
- Use OAuth to authorize API access. Use OIDC to authenticate users, for login and single sign-on.

### [basic] What is an ID token, and how is it different from an access token? {#id-vs-access}

The **ID token** is for the client application. The **access token** is for an API.

- The ID token says who logged in, when and how. Its audience is the client id.
- The access token says what the client may do. Its audience is the API.
- The app reads the ID token. It sends the access token to APIs.
- An API must not accept an ID token for authorization. An app must not use the access token as proof of identity.

### [basic] What is the `openid` scope? {#openid-scope}

It is the scope that turns an OAuth request into an OIDC request. Without it, the provider returns no ID token. More scopes, such as `profile`, `email`, `phone` and `address`, select which standard claims are released.

### [basic] What are the standard claims `sub`, `iss`, `aud` and `exp`? {#claims-q}

Together they say who, from whom, for whom and until when.

- `sub` is the stable unique id of the user at the provider.
- `iss` is the issuer URL.
- `aud` is the intended audience, which is the client id.
- `exp` is the expiry time.

Use `iss` plus `sub` as the account key.

### [basic] What is single sign-on? {#sso-q}

It means the user logs in once at the identity provider and then reaches several applications without logging in again.

- The provider keeps its own session. It silently issues codes and ID tokens to each app that redirects there.
- It reduces password fatigue.
- It puts MFA, auditing and offboarding in one place.

### [intermediate] Walk through the OIDC authorization code login. {#flow-q}

The flow has these steps:

1. The app redirects the browser to the provider's authorization endpoint with `scope=openid ...`, `state`, `nonce` and a PKCE challenge.
2. The user logs in and agrees.
3. The provider redirects back with a code and the state.
4. The app calls the token endpoint over the back channel with the code and the PKCE verifier. It receives the ID token, the access token and the refresh token.
5. The app validates the ID token: signature, issuer, audience, expiry and nonce.
6. It creates its own session. It may call userinfo for more claims.

### [intermediate] What must you validate in an ID token? {#validate-q}

Check these things:

- The **signature**, with the provider's JWKS and the expected algorithm.
- **`iss`** is the expected issuer.
- **`aud`** contains your client id, and so does `azp` if it is present.
- **`exp`** has not passed, with a small skew.
- **`nonce`** is the one you sent.
- Where required, `auth_time` and `acr`.

Skipping any of these opens the door to token substitution, replay or mix-up attacks.

### [intermediate] What are `state` and `nonce` for? {#state-nonce}

Both stop attacks. They protect different messages, so you use both.

- `state` ties the authorization response to the request your app started. It prevents CSRF on the callback, where an attacker injects their own code.
- `nonce` is placed inside the ID token, and the app checks it. It binds the token to this login attempt, so a stolen ID token cannot be replayed.

### [intermediate] What is the userinfo endpoint and when would you use it? {#userinfo-q}

It is a protected endpoint. The app sends the access token and receives the claims that the granted scopes allow.

- It keeps ID tokens small.
- It returns fresh data.
- It lets you get profile details that the app needs only now and then.
- The `sub` it returns must match the `sub` in the ID token.

### [intermediate] What is the discovery document and the JWKS endpoint? {#discovery-q}

The **discovery document** at `/.well-known/openid-configuration` lists the provider's endpoints, supported scopes, claims and signing algorithms. A client needs only the issuer URL.

The **JWKS endpoint** (`jwks_uri`) serves the public keys that verify token signatures. Each key has a `kid`. Clients cache the keys and fetch them again when they see an unknown `kid`. This makes key rotation smooth.

### [intermediate] Why should you not use the email as the user identifier? {#email-key}

Because the email is not a safe key.

- Emails can change.
- An email can be given to another person later.
- It is not always verified, so check `email_verified`.
- Different providers may claim the same email for different people. That allows account takeover when accounts are linked by email.

The stable, unique key is the pair of **issuer and `sub`**.

### [intermediate] OIDC vs SAML: how do they compare? {#oidc-vs-saml}

Both give federated login and SSO.

- SAML is based on XML. It is older and common in enterprise web apps.
- OIDC uses JSON and JWT over OAuth 2.0. It works naturally for single-page apps, mobile apps and APIs, and its libraries are simpler.
- Choose OIDC for new work. Choose SAML when a partner or a legacy system needs it.

### [intermediate] How does logout work with SSO? {#logout-q}

Ending the app's own session is not enough. The provider session would silently log the user in again.

1. **RP-initiated logout** sends the browser to the provider's `end_session_endpoint` with an `id_token_hint`. This ends the provider session.
2. To end the sessions in other apps, the provider uses **front-channel logout**, which runs in the browser and is unreliable. Or it uses **back-channel logout**, where a signed logout token is posted from server to server.
3. Keep sessions short, because the message can fail to arrive.

### [deep] How does the implicit flow in OIDC differ from the code flow, and why is it avoided? {#implicit-oidc}

The implicit flow returned tokens straight from the authorization endpoint, in the URL fragment. It had no back-channel exchange and no client authentication.

- Tokens leaked through the history, referrers and scripts.
- They could not be bound to the client.
- Refresh was not possible.
- The code flow with PKCE keeps tokens off the front channel and works for single-page apps.

So implicit is deprecated, and it is removed in OAuth 2.1.

### [deep] How would you add "Sign in with Google" and also support your own accounts safely? {#linking}

Use OIDC with Google as one provider.

1. Create a local user keyed by (`iss`, `sub`), not by email.
2. To link a social login to an existing local account, make the user prove control of the local account by logging in with it. Do not match on email. Also require `email_verified`.
3. Keep one identity per user, and allow several linked providers.
4. Store no passwords for federated users.
5. Plan for provider outages and for consent that the user revokes.

### [deep] Can you use an ID token to call your API? {#id-token-api}

No, you should not.

- The ID token's audience is the client application, so a correct API rejects it.
- It carries no scopes meant for authorization.
- If an API accepted it, any app that got an ID token for the same user could call your API. This is token substitution.
- The API should accept only access tokens issued for it, with the right audience and scopes.

### [deep] How do you handle token refresh and session lifetime in an OIDC web app? {#session-lifetime}

The app has its own session, a cookie with its own timeout. The ID token is checked once, at login.

- Use the refresh token to renew the access token for API calls, with rotation.
- When the refresh fails, because it was revoked or expired or the user is disabled, end the session.
- To check the user again, send `prompt=login` or `max_age`, and check `auth_time`.
- To require MFA, ask for an `acr` value and check it in the returned token.

### [coding] Read the logged-in user in a Spring controller. {#coding-principal}

```java
@GetMapping("/me")
public Map<String, Object> me(@AuthenticationPrincipal OidcUser user) {
    return Map.of(
        "subject", user.getSubject(),                         // stable id: issuer + subject is the key
        "name", user.getFullName(),
        "email", user.getEmail(),
        "emailVerified", Boolean.TRUE.equals(user.getEmailVerified()),
        "issuer", user.getIssuer().toString());
}
```

Explain these points:

- Spring has already validated the ID token (signature, issuer, audience, expiry and nonce) before it creates an `OidcUser`.
- The app then runs on its own session cookie.
- Roles usually come from a claim. You map it to authorities with a `GrantedAuthoritiesMapper` or an `OidcUserService`.

### [coding] Map a roles claim from the ID token to Spring authorities. {#coding-roles}

```java
@Bean
GrantedAuthoritiesMapper authoritiesMapper() {
    return authorities -> authorities.stream()
        .flatMap(a -> a instanceof OidcUserAuthority oidc
            ? ((List<String>) oidc.getIdToken().getClaims().getOrDefault("roles", List.of())).stream()
            : Stream.empty())
        .map(role -> new SimpleGrantedAuthority("ROLE_" + role.toUpperCase()))
        .collect(Collectors.toSet());
}
```

Explain these points:

- After this, `hasRole("ADMIN")` works in `authorizeHttpRequests`.
- Roles depend on the provider. Keycloak puts them under `realm_access.roles`, so adjust the claim path.
- Trust only claims from the validated token.
- Keep authorization decisions on the server, not in the UI.
