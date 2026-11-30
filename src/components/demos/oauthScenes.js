// Frame data for the OAuth 2.0 walk-through.
// Every scene is a flow of requests over time, so every scene is drawn by TokenFlowStage: one lane per party,
// a card with what each party holds, and the messages in time order.

import { TokenFlowStage, flowFrames, m } from './TokenFlowStage.jsx';

const CODE_LANES = [
  { id: 'u', name: 'Alice (browser)' },
  { id: 'c', name: 'Print app', icon: 'Client' },
  { id: 'as', name: 'Auth server', icon: 'Authorization server' },
  { id: 'rs', name: 'Photo API' },
  { id: 'x', name: 'Attacker' },
];

const CC_LANES = [
  { id: 'c', name: 'Reporting job', icon: 'Worker' },
  { id: 'as', name: 'Auth server', icon: 'Authorization server' },
  { id: 'rs', name: 'Billing API' },
];

const REFRESH_LANES = [
  { id: 'rs', name: 'Photo API' },
  { id: 'c', name: 'Client app', icon: 'Client' },
  { id: 'as', name: 'Auth server', icon: 'Authorization server' },
  { id: 'x', name: 'Attacker' },
];

export const OAUTH_SCENES = [
  {
    id: 'code',
    label: 'Authorization code + PKCE',
    title: 'Authorization code flow with PKCE: the flow for web, single-page and mobile apps',
    stage: TokenFlowStage,
    frames: flowFrames(CODE_LANES, [
      {
        line: 'code_challenge = SHA-256(code_verifier)',
        hidden: ['x'],
        holds: { u: ['wants to print photos'], c: ['code_verifier (secret)', 'code_challenge'], as: [], rs: ['Alice\'s photos'] },
        add: [m('c', 'c', 'make verifier + challenge', 'new')],
        note: 'A print app wants to read Alice\'s photos. First it makes a random secret called the code verifier and keeps it. Then it makes a hash of the verifier, called the code challenge.',
      },
      {
        line: 'GET /authorize?client_id=print-app&scope=photos.read&state=xyz&code_challenge=…',
        hidden: ['x'],
        holds: { u: ['wants to print photos'], c: ['code_verifier (secret)', 'code_challenge', 'state=xyz'], as: ['code_challenge'], rs: ['Alice\'s photos'] },
        add: [m('c', 'u', '302 redirect to /authorize'), m('u', 'as', 'GET /authorize + challenge')],
        note: 'The app sends Alice\'s browser to the authorization server. The request carries the app\'s id, the scope it wants, a random state value and the code challenge. Only the challenge travels, never the verifier.',
      },
      {
        line: 'login page, then "Allow Print app to read your photos?"',
        hidden: ['x'],
        holds: { u: ['logged in at the server'], c: ['code_verifier (secret)', 'code_challenge', 'state=xyz'], as: ['code_challenge', 'approved photos.read'], rs: ['Alice\'s photos'] },
        add: [m('as', 'u', 'login page + consent'), m('u', 'as', 'password, then "Allow"', 'ok')],
        note: 'Alice logs in at the authorization server, not in the app. So the app never sees her password. Then she approves the scope photos.read on the consent screen.',
      },
      {
        line: 'GET /callback?code=abc&state=xyz',
        hidden: ['x'],
        holds: { u: ['logged in at the server'], c: ['code_verifier (secret)', 'code=abc', 'state matches'], as: ['code=abc for this challenge'], rs: ['Alice\'s photos'] },
        add: [m('as', 'u', '302 back: code=abc, state'), m('u', 'c', 'GET /callback?code=abc')],
        note: 'The server sends the browser back to the app with a one-time authorization code and the same state. The app checks that the state matches, which protects against CSRF. The code works only once and only for a short time.',
      },
      {
        line: 'POST /token  code=abc&code_verifier=…',
        hidden: ['x'],
        result: { text: 'SHA-256(verifier) equals the challenge', tone: 'ok' },
        holds: { u: ['logged in at the server'], c: ['code_verifier (secret)', 'code=abc'], as: ['PKCE check passed'], rs: ['Alice\'s photos'] },
        add: [m('c', 'as', 'POST /token code + verifier', 'ok')],
        note: 'The app calls the token endpoint directly, not through the browser. It sends the code and the original code verifier. The server hashes the verifier and compares it with the stored challenge. A match proves that the same app started and finished the flow.',
      },
      {
        line: 'GET /photos  Authorization: Bearer <access token>',
        hidden: ['x'],
        result: { text: '200 OK: scope photos.read', tone: 'ok' },
        holds: { u: ['logged in at the server'], c: ['access token (minutes)', 'refresh token'], as: ['tokens issued'], rs: ['checks token + scope'] },
        add: [m('as', 'c', 'access + refresh token', 'ok'), m('c', 'rs', 'GET /photos + Bearer', 'ok')],
        note: 'The server returns an access token that lasts a few minutes, and usually a refresh token. The app calls the photo API with the access token in the Authorization header. The API checks the token and its scope, then returns the photos.',
      },
      {
        line: 'POST /token  code=abc  (no code_verifier)',
        result: { text: 'invalid_grant: no verifier', tone: 'ok' },
        holds: { u: ['logged in at the server'], c: ['access token (minutes)', 'refresh token'], as: ['verifier missing'], rs: ['checks token + scope'], x: [{ t: 'stolen code=abc', tone: 'bad' }, 'no code_verifier'] },
        add: [m('x', 'as', 'POST /token code only', 'bad')],
        note: 'Why PKCE matters: suppose an attacker steals the code from the redirect, for example with a fake app on the phone. The attacker cannot swap it for a token, because only the real app has the code verifier.',
      },
    ]),
  },
  {
    id: 'client-credentials',
    label: 'Client credentials',
    title: 'Client credentials: one service calls another, with no user involved',
    stage: TokenFlowStage,
    frames: flowFrames(CC_LANES, [
      {
        line: 'client_id=reporting-job, client_secret from a secret manager',
        holds: { c: ['client_id', 'client_secret'], as: ['knows the job', 'allowed: invoices.read'], rs: ['invoices (protected)'] },
        note: 'A nightly reporting job needs to call the billing API. There is no user here. The job itself is the caller. It was registered with the authorization server and has a client id and a secret (or, better, a certificate).',
      },
      {
        line: 'POST /oauth2/token  grant_type=client_credentials&scope=invoices.read',
        holds: { c: ['client_id', 'client_secret'], as: ['checks id + secret', 'checks allowed scope'], rs: ['invoices (protected)'] },
        add: [m('c', 'as', 'POST /token (own credentials)', 'new')],
        note: 'The job logs in to the token endpoint with its own credentials and asks for a scope. The server checks the credentials. It also checks that the job may have that scope.',
      },
      {
        line: '{ "access_token": "…", "expires_in": 300 }',
        holds: { c: ['client_id', 'client_secret', 'access token (sub = job)'], as: ['token issued'], rs: ['invoices (protected)'] },
        add: [m('as', 'c', 'access_token', 'ok')],
        note: 'The job gets an access token that stands for the job itself. Its subject is the client id, not a person. There is normally no refresh token. When the token expires, the job simply asks again.',
      },
      {
        line: 'GET /invoices  Authorization: Bearer <token>',
        result: { text: '200 OK: scope invoices.read', tone: 'ok' },
        holds: { c: ['client_id', 'client_secret', 'access token (sub = job)'], as: ['token issued'], rs: ['signature ok, aud ok', 'scope invoices.read ok'] },
        add: [m('c', 'rs', 'GET /invoices + Bearer', 'ok')],
        note: 'The job calls the API with the token. The API checks the signature, the audience, the expiry and the scope, then answers. This is the usual way for one microservice to call another.',
      },
      {
        line: 'DELETE /invoices/9  Authorization: Bearer <token>',
        result: { text: '403 Forbidden: no invoices.write', tone: 'bad' },
        holds: { c: ['client_id', 'client_secret', 'access token (sub = job)'], as: ['token issued'], rs: ['scope invoices.read only'] },
        add: [m('c', 'rs', 'DELETE /invoices/9', 'bad')],
        note: 'The same token cannot delete an invoice. Its scope allows reading only, so the API answers 403. Give each service only the scopes it needs.',
      },
    ]),
  },
  {
    id: 'refresh',
    label: 'Refresh token',
    title: 'Refresh tokens: short access tokens without logging in again',
    stage: TokenFlowStage,
    frames: flowFrames(REFRESH_LANES, [
      {
        line: 'access token: expires in 5 minutes, refresh token: RT1',
        hidden: ['x'],
        holds: { rs: ['photos (protected)'], c: ['access token (5 min)', 'refresh token RT1'], as: ['RT1 active'] },
        note: 'The access token lasts only a few minutes, so a leaked one is useful for a short time only. The app also holds a refresh token, RT1, which lasts longer.',
      },
      {
        line: 'GET /photos  Authorization: Bearer <expired token>',
        hidden: ['x'],
        result: { text: '401: token expired', tone: 'warn' },
        holds: { rs: ['token expired'], c: [{ t: 'access token expired', tone: 'warn' }, 'refresh token RT1'], as: ['RT1 active'] },
        add: [m('c', 'rs', 'GET /photos (old token)', 'warn'), m('rs', 'c', '401 Unauthorized', 'warn')],
        note: 'Later the access token has expired. The API answers 401, and the app knows it must get a new token.',
      },
      {
        line: 'POST /token  grant_type=refresh_token&refresh_token=RT1',
        hidden: ['x'],
        result: { text: 'RT1 used up, RT2 issued', tone: 'ok' },
        holds: { rs: ['photos (protected)'], c: ['new access token', 'refresh token RT2'], as: ['RT1 used', 'RT2 active'] },
        add: [m('c', 'as', 'POST /token refresh=RT1', 'new'), m('as', 'c', 'new access token + RT2', 'ok')],
        note: 'The app sends RT1 to the token endpoint. Alice does not have to log in again. The server returns a new access token and a new refresh token, RT2, and marks RT1 as used. This is called refresh token rotation.',
      },
      {
        line: 'POST /token  refresh_token=RT1  (already used)',
        result: { text: 'reuse found: all tokens revoked', tone: 'ok' },
        holds: { rs: ['photos (protected)'], c: ['new access token', { t: 'RT2 revoked', tone: 'bad' }], as: [{ t: 'RT1 reused!', tone: 'bad' }, 'whole family revoked'], x: [{ t: 'stolen RT1', tone: 'bad' }] },
        add: [m('x', 'as', 'POST /token refresh=RT1', 'bad'), m('as', 'as', 'revoke RT1 and RT2', 'bad')],
        note: 'An attacker who stole RT1 now tries to use it. The server sees a refresh token that was already used, so it treats this as theft. It revokes the whole family of tokens, RT2 included, and Alice must log in again.',
      },
    ]),
  },
];
