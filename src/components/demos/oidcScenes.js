// Frame data for the OpenID Connect walk-through.
// The login and single sign-on scenes are flows of requests over time (TokenFlowStage). The token scene is about
// what is inside the two tokens and who may receive each one (OidcTokensStage).

import { TokenFlowStage, flowFrames, m } from './TokenFlowStage.jsx';
import { OidcTokensStage } from './OidcTokensStage.jsx';

const LOGIN_LANES = [
  { id: 'u', name: 'Alice (browser)' },
  { id: 'a', name: 'Web app', icon: 'Browser app' },
  { id: 'i', name: 'Identity provider' },
];

const SSO_LANES = [
  { id: 'u', name: 'Alice (browser)' },
  { id: 'hr', name: 'HR app', icon: 'Browser app' },
  { id: 'ex', name: 'Expense app', icon: 'Browser app' },
  { id: 'i', name: 'Identity provider' },
];

// the two tokens the web app holds after login
const ID_TOKEN = [
  { k: 'iss', v: 'https://id.example.com' },
  { k: 'aud', v: 'web-app' },
  { k: 'sub', v: 'alice' },
  { k: 'email', v: 'alice@example.com' },
  { k: 'nonce', v: 'n1' },
  { k: 'auth_time', v: '09:00' },
];
const ACCESS_TOKEN = [
  { k: 'iss', v: 'https://id.example.com' },
  { k: 'aud', v: 'photo-api' },
  { k: 'sub', v: 'alice' },
  { k: 'scope', v: 'photos.read' },
];
const mark = (list, keys, hl) => list.map((c) => (keys.includes(c.k) ? { ...c, hl } : c));
const IDLE = {
  app: { lines: ['holds both tokens'] },
  api: { lines: ['accepts access tokens', 'with aud = photo-api'] },
  idp: { lines: ['/userinfo endpoint'] },
};

export const OIDC_SCENES = [
  {
    id: 'login',
    label: 'Login flow',
    title: 'OpenID Connect login: the OAuth code flow plus an ID token',
    stage: TokenFlowStage,
    frames: flowFrames(LOGIN_LANES, [
      {
        line: 'GET /authorize?scope=openid profile email&state=s1&nonce=n1&code_challenge=…',
        holds: { u: ['clicked "Sign in"'], a: ['state=s1, nonce=n1', 'code_verifier (secret)'], i: [] },
        add: [m('u', 'a', 'click "Sign in"'), m('a', 'u', '302 to the provider'), m('u', 'i', 'GET /authorize scope=openid')],
        note: 'A web app wants to know who the visitor is. It does not store passwords, because it trusts an identity provider. It starts the normal authorization code flow. The scope openid is what makes it OpenID Connect. The app also sends a random state, a nonce and a PKCE challenge.',
      },
      {
        line: 'password + one-time code, then "Share your profile and email?"',
        holds: { u: ['logged in at the provider'], a: ['state=s1, nonce=n1', 'code_verifier (secret)'], i: ['SSO session for Alice'] },
        add: [m('i', 'u', 'login page + consent'), m('u', 'i', 'password, MFA, "Allow"', 'ok')],
        note: 'Alice logs in at the identity provider, for example with a password and a one-time code. She approves sharing her profile and email. The web app never sees her password.',
      },
      {
        line: 'GET /callback?code=abc&state=s1',
        holds: { u: ['logged in at the provider'], a: ['code=abc', 'state matches s1'], i: ['SSO session for Alice', 'code=abc issued'] },
        add: [m('i', 'u', '302 back: code=abc, state'), m('u', 'a', 'GET /callback?code=abc')],
        note: 'The provider sends the browser back to the app with a one-time code and the same state. The app checks the state first.',
      },
      {
        line: 'POST /token  code=abc&code_verifier=…',
        holds: { u: ['logged in at the provider'], a: ['ID token', 'access token', 'refresh token'], i: ['SSO session for Alice', 'code + verifier ok'] },
        add: [m('a', 'i', 'POST /token code + verifier'), m('i', 'a', 'ID + access + refresh token', 'ok')],
        note: 'The app calls the token endpoint directly with the code and the PKCE verifier. The answer holds three tokens. The ID token says who logged in. The access token is for calling APIs. The refresh token gets new access tokens later.',
      },
      {
        line: 'check signature (JWKS), iss, aud = web-app, exp, nonce = n1',
        result: { text: 'ID token valid: sub = alice', tone: 'ok' },
        holds: { u: ['logged in at the provider'], a: [{ t: 'ID token checked', tone: 'ok' }, 'sub = alice'], i: ['SSO session for Alice'] },
        add: [m('a', 'a', 'validate the ID token', 'ok')],
        note: 'The ID token is a signed JWT, and the app must check it before trusting it. It checks the signature with the provider\'s public key, the issuer, that the audience is its own client id, the expiry, and that the nonce is n1. The nonce check stops an old token from being replayed.',
      },
      {
        line: 'Set-Cookie: SID=…; HttpOnly; Secure',
        result: { text: 'Alice is logged in', tone: 'ok' },
        holds: { u: ['cookie SID'], a: ['own session for Alice'], i: ['SSO session for Alice'] },
        add: [m('a', 'u', 'Set-Cookie: SID', 'ok')],
        note: 'The app now creates its own session for Alice, stored in a cookie. From here on it uses this normal session. The ID token was only the proof of login.',
      },
    ]),
  },
  {
    id: 'tokens',
    label: 'ID vs access token',
    title: 'Two tokens for two receivers: do not mix them up',
    stage: OidcTokensStage,
    frames: [
      {
        line: 'POST /token  →  { id_token, access_token }',
        tokens: { id: mark(ID_TOKEN, ['aud'], 'new'), at: mark(ACCESS_TOKEN, ['aud'], 'new') },
        recv: IDLE,
        focus: ['id', 'at'],
        note: 'After login the app holds two tokens. Both may be JWTs, so they look alike. But they answer different questions, and each one has its own receiver, named in its aud (audience) claim.',
      },
      {
        line: 'idToken.getSubject()  // "alice"',
        tokens: { id: mark(ID_TOKEN, ['aud', 'sub', 'email'], 'ok'), at: ACCESS_TOKEN },
        recv: { ...IDLE, app: { lines: ['aud = web-app: mine', 'user is alice'], tone: 'ok' } },
        sends: [{ from: 'id', to: 'app', label: 'read the claims', tone: 'ok' }],
        result: { text: 'the app learns who logged in', tone: 'ok' },
        note: 'The app reads the ID token itself to learn who the user is. The token is addressed to the app, because its audience is the app\'s client id. It proves that a login happened.',
      },
      {
        line: 'GET /photos  Authorization: Bearer <access token>',
        tokens: { id: ID_TOKEN, at: mark(ACCESS_TOKEN, ['aud', 'scope'], 'ok') },
        recv: { ...IDLE, api: { lines: ['aud = photo-api: ok', 'scope photos.read: ok'], tone: 'ok' } },
        sends: [{ from: 'at', to: 'api', label: 'Bearer access token', tone: 'ok' }],
        result: { text: '200 OK', tone: 'ok' },
        note: 'The app sends the access token to the API. The API checks the signature, that the audience is photo-api, and the scope. This part is plain OAuth 2.0.',
      },
      {
        line: 'GET /photos  Authorization: Bearer <ID token>',
        tokens: { id: mark(ID_TOKEN, ['aud'], 'bad'), at: ACCESS_TOKEN },
        recv: { ...IDLE, api: { lines: ['aud = web-app: not me', 'no scope at all'], tone: 'bad' } },
        sends: [{ from: 'id', to: 'api', label: 'Bearer ID token', tone: 'bad' }],
        result: { text: '401: wrong audience', tone: 'bad' },
        note: 'A common mistake is to send the ID token to the API. Its audience is the web app, not the API, so a correct API rejects it. An API must never accept an ID token as permission to do something.',
      },
      {
        line: 'GET /userinfo  Authorization: Bearer <access token>',
        tokens: { id: ID_TOKEN, at: mark(ACCESS_TOKEN, ['scope'], 'ok') },
        recv: { ...IDLE, idp: { lines: ['returns name, phone', 'as far as scope allows'], tone: 'ok' } },
        sends: [{ from: 'at', to: 'idp', label: 'Bearer access token', tone: 'ok' }],
        result: { text: 'JSON with more claims', tone: 'ok' },
        note: 'Sometimes the app needs more profile data than the ID token carries. Then it calls the provider\'s userinfo endpoint with the access token. It gets back the claims that the granted scopes allow, such as profile and email.',
      },
    ],
  },
  {
    id: 'sso',
    label: 'Single sign-on',
    title: 'Single sign-on: log in once, use many apps',
    stage: TokenFlowStage,
    frames: flowFrames(SSO_LANES, [
      {
        line: 'GET /authorize?client_id=hr-app&scope=openid',
        holds: { u: ['no session yet'], hr: ['not logged in'], ex: ['not logged in'], i: ['SSO session for Alice'] },
        add: [m('u', 'hr', 'open the HR app'), m('hr', 'u', '302 to the provider'), m('u', 'i', 'log in (password)', 'new')],
        note: 'Alice opens the HR app. It sends her to the identity provider, where she logs in. The provider remembers this login in its own session cookie.',
      },
      {
        line: 'GET /callback?code=…  then POST /token',
        holds: { u: ['cookie at the provider'], hr: [{ t: 'session for Alice', tone: 'ok' }], ex: ['not logged in'], i: ['SSO session for Alice'] },
        add: [m('i', 'u', '302 back with a code'), m('u', 'hr', 'code, then ID token', 'ok')],
        note: 'The provider sends her back with a code. The HR app swaps the code for an ID token and creates its own session. Alice is in.',
      },
      {
        line: 'GET /authorize?client_id=expense-app  (provider cookie sent)',
        result: { text: 'no login screen', tone: 'ok' },
        holds: { u: ['cookie at the provider'], hr: ['session for Alice'], ex: [{ t: 'session for Alice', tone: 'ok' }], i: ['session found'] },
        add: [m('u', 'ex', 'open the Expense app'), m('u', 'i', 'redirect + provider cookie'), m('i', 'u', 'code at once, no login', 'ok')],
        note: 'Later Alice opens the expense app. It also sends her to the same provider. The provider already has her session, so it shows no password prompt. It sends her straight back with a code. That is single sign-on.',
      },
      {
        line: 'GET /end_session?id_token_hint=…',
        result: { text: 'logged out everywhere', tone: 'ok' },
        holds: { u: ['no session'], hr: [{ t: 'session ended', tone: 'warn' }], ex: [{ t: 'session ended', tone: 'warn' }], i: [{ t: 'SSO session ended', tone: 'warn' }] },
        add: [m('hr', 'i', 'end_session request'), m('i', 'ex', 'back-channel logout token', 'ok')],
        note: 'Logout is harder than login. Logging out of one app ends only that app\'s session. RP-initiated logout also ends the provider session. Then front-channel or back-channel logout tells the other apps to end their sessions too.',
      },
    ]),
  },
];
