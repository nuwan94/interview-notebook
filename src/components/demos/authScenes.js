// Frame data for the authentication / authorization walk-through.
// The first three scenes are drawn by AuthStage: what the client holds, the checks the server runs, and the
// table or issuer the server relies on. Delegated access stays an icon graph, because four parties calling
// each other is the real mechanism there.

import { AuthStage } from './AuthStage.jsx';

const b = (id, title, lines = [], tone, badge) => ({ id, title, lines, tone, badge });
const d = (from, to, label, tone) => ({ from, to, label, tone });

const line = (text, tone = 'none') => ({ kind: 'line', text, tone });
const check = (text, ok) => ({ kind: 'check', text, ok });
const key = (text, kind, extra = {}) => ({ kind: 'key', text, key: kind, ...extra });
const msg = (label, text, dir = 'right', tone = 'ok') => ({ label, text, dir, tone });

// the policy table for the first scene; hit marks the row the server is asking about
const policy = (hit, tone) => ({
  name: 'Policy (roles)',
  items: [
    {
      kind: 'table',
      cols: ['role', 'action', 'allowed'],
      widths: [0.4, 0.34, 0.26],
      rows: [
        { id: 'ar', cells: ['analyst', 'read', 'yes'], tone: hit === 'ar' ? tone : 'none' },
        { id: 'ad', cells: ['analyst', 'delete', 'no'], tone: hit === 'ad' ? tone : 'none' },
        { id: 'xd', cells: ['admin', 'delete', 'yes'], tone: 'none' },
      ],
    },
  ],
});

// the session store for the second scene
const sessions = (rows) => ({
  name: 'Session store',
  items: [{ kind: 'table', cols: ['session id', 'user', 'role'], widths: [0.38, 0.28, 0.34], rows }],
});

const token = (tone) => ({ kind: 'token', parts: ['eyJhb…', 'eyJzd…', 'SflKx…'], claims: ['sub: alice', 'roles: analyst', 'exp: +15 min'], tone });

export const AUTH_SCENES = [
  {
    id: 'authn-authz',
    label: 'AuthN vs AuthZ',
    title: 'Authentication asks "who are you?". Authorization asks "what may you do?"',
    stage: AuthStage,
    frames: [
      {
        line: 'GET /reports/42',
        client: { name: 'Alice', items: [line('wants to read report 42')] },
        server: { name: 'Server', items: [check('1. Who are you?', null), check('2. May you do this?', null)] },
        store: policy(),
        top: [msg('request', 'GET /reports/42')],
        focus: ['client', 'top', 'server'],
        note: 'Alice asks the server for report 42. The server does not know who she is yet. So the first step is authentication: proving who she is.',
      },
      {
        line: 'credential: wrong password',
        client: { name: 'Alice', tone: 'bad', items: [line('wants to read report 42'), line('typed the wrong password', 'bad')] },
        server: { name: 'Server', tone: 'bad', items: [check('1. Who are you? unknown', false), check('2. May you do this?', null)] },
        store: policy(),
        top: [msg('request', 'GET + bad password'), msg('response', '401 Unauthorized', 'left', 'bad')],
        focus: ['client', 'top', 'server'],
        result: { text: '401: not authenticated', tone: 'bad' },
        note: 'Alice sends a credential, such as a password, a one-time code or a certificate. If the server cannot confirm it, it answers 401 Unauthorized. Despite its name, 401 means "I do not know who you are".',
      },
      {
        line: 'credential: password + one-time code',
        client: { name: 'Alice', items: [line('wants to read report 42'), line('password + one-time code', 'ok')] },
        server: { name: 'Server', items: [check('1. Who are you? alice', true), check('2. May you do this?', null)] },
        store: policy(),
        top: [msg('request', 'GET + credential')],
        focus: ['client', 'top', 'server'],
        result: { text: 'authentication passed', tone: 'ok' },
        note: 'This time the credential is correct. The server now knows the caller is alice, with the role analyst. Authentication is done.',
      },
      {
        line: 'may an analyst read a report?',
        client: { name: 'Alice', items: [line('role: analyst')] },
        server: { name: 'Server', tone: 'ok', items: [check('1. Who are you? alice', true), check('2. May she read? yes', true)] },
        store: policy('ar', 'ok'),
        top: [msg('request', 'GET /reports/42'), msg('response', '200 OK + report', 'left')],
        link: { label: 'analyst, read?', dir: 'down' },
        focus: ['server', 'store', 'link', 'top'],
        result: { text: '200 OK', tone: 'ok' },
        note: 'Now authorization: may alice read report 42? The server checks the rules for her role. Analysts may read reports, so she gets the report.',
      },
      {
        line: 'DELETE /reports/42',
        client: { name: 'Alice', tone: 'warn', items: [line('role: analyst'), line('tries to delete the report', 'warn')] },
        server: { name: 'Server', tone: 'bad', items: [check('1. Who are you? alice', true), check('2. May she delete? no', false)] },
        store: policy('ad', 'bad'),
        top: [msg('request', 'DELETE /reports/42'), msg('response', '403 Forbidden', 'left', 'bad')],
        link: { label: 'analyst, delete?', dir: 'down', tone: 'bad' },
        focus: ['server', 'store', 'link', 'top'],
        result: { text: '403: known, but not allowed', tone: 'bad' },
        note: 'The same Alice tries to delete the report. The server knows who she is, but analysts may not delete. So the answer is 403 Forbidden. A different failure gets a different status code.',
      },
    ],
  },
  {
    id: 'session',
    label: 'Session cookie',
    title: 'Server-side session: the server remembers you',
    stage: AuthStage,
    frames: [
      {
        line: 'POST /login',
        client: { name: 'Browser', items: [line('cookies: none')] },
        server: { name: 'Server', items: [check('password hash matches', true)] },
        store: sessions([]),
        top: [msg('request', 'alice + password')],
        focus: ['client', 'top', 'server'],
        note: 'Alice logs in with her password. The server checks it against the password hash it has stored.',
      },
      {
        line: 'Set-Cookie: SID=f81c…',
        client: { name: 'Browser', items: [{ kind: 'cookie', text: 'SID=f81c…', sub: 'HttpOnly Secure SameSite' }] },
        server: { name: 'Server', items: [check('password hash matches', true), check('session created', true)] },
        store: sessions([{ id: 'f81c', cells: ['f81c…', 'alice', 'analyst'], tone: 'new' }]),
        top: [msg('response', 'Set-Cookie: SID', 'left')],
        link: { label: 'save session', dir: 'down' },
        focus: ['client', 'top', 'server', 'store', 'link'],
        note: 'The server saves a session record under a random session id that nobody can guess. It sends the id back in a cookie, marked HttpOnly, Secure and SameSite.',
      },
      {
        line: 'GET /reports  (Cookie: SID=f81c…)',
        client: { name: 'Browser', items: [{ kind: 'cookie', text: 'SID=f81c…', sub: 'sent automatically' }] },
        server: { name: 'Server', tone: 'ok', items: [check('SID found: alice', true)] },
        store: sessions([{ id: 'f81c', cells: ['f81c…', 'alice', 'analyst'], tone: 'ok' }]),
        top: [msg('request', 'Cookie: SID=f81c…')],
        link: { label: 'look up f81c…', dir: 'down' },
        focus: ['client', 'top', 'server', 'store', 'link'],
        result: { text: 'known: alice', tone: 'ok' },
        note: 'On every later request, the browser sends the cookie by itself. The server looks the id up in the store and knows who is calling.',
      },
      {
        line: 'logout: delete session f81c…',
        client: { name: 'Browser', tone: 'warn', items: [{ kind: 'cookie', text: 'SID=f81c…', sub: 'still sent, now useless' }] },
        server: { name: 'Server', tone: 'bad', items: [check('SID not found', false)] },
        store: sessions([{ id: 'f81c', cells: ['f81c…', 'alice', 'analyst'], tone: 'bad', gone: true }]),
        top: [msg('request', 'Cookie: SID=f81c…'), msg('response', '401 Unauthorized', 'left', 'bad')],
        link: { label: 'delete f81c…', dir: 'down', tone: 'bad' },
        focus: ['server', 'store', 'link', 'top'],
        result: { text: '401: session gone', tone: 'bad' },
        note: 'To log out, or to block a user, the server just deletes the record, and it works at once. The cost: the store is shared state. Many servers need one shared store (such as Redis) or sticky sessions, and cookies need protection against CSRF.',
      },
    ],
  },
  {
    id: 'token',
    label: 'Signed token',
    title: 'Self-contained token: the token itself carries who you are',
    stage: AuthStage,
    frames: [
      {
        line: 'POST /login',
        client: { name: 'Client', items: [line('alice + password')] },
        server: { name: 'API service', items: [key('issuer public key', 'public')] },
        store: { name: 'Token issuer', items: [key('signing key (private)', 'private'), check('password OK', true)] },
        bottom: [msg('login', 'alice + password')],
        focus: ['client', 'bottom', 'store'],
        note: 'Alice logs in once, at an identity provider or at the login endpoint of the API. This is the token issuer.',
      },
      {
        line: 'issuer signs { sub, roles, exp }',
        client: { name: 'Client', items: [token()] },
        server: { name: 'API service', items: [key('issuer public key', 'public')] },
        store: { name: 'Token issuer', items: [key('signing key (private)', 'private'), check('token signed', true)] },
        bottom: [msg('token', 'eyJhb….eyJzd….Sfl…', 'left')],
        focus: ['client', 'bottom', 'store'],
        note: 'The issuer returns a signed token. It holds the claims: who she is, her roles and when it expires. Because it is signed, any change to it would be detected.',
      },
      {
        line: 'GET /reports  (Authorization: Bearer eyJ…)',
        client: { name: 'Client', items: [token()] },
        server: { name: 'API service', tone: 'ok', items: [check('signature valid', true), check('not expired', true), check('alice, analyst', true)] },
        store: { name: 'Token issuer', items: [key('signing key (private)', 'private')] },
        top: [msg('request', 'Bearer eyJ…')],
        link: { label: 'no call needed', dir: 'none', tone: 'none' },
        focus: ['client', 'top', 'server', 'link'],
        result: { text: 'verified locally', tone: 'ok' },
        note: 'The client sends the token in the Authorization header. The service checks the signature with the issuer\'s public key (or a shared secret) and reads the claims. It needs no lookup and no shared session store.',
      },
      {
        line: 'a stolen token is sent again',
        client: { name: 'Attacker', tone: 'bad', items: [line('stole the token', 'bad'), token('bad')] },
        server: { name: 'API service', tone: 'warn', items: [check('signature valid', true), check('not expired', true), line('accepts it', 'warn')] },
        store: { name: 'Token issuer', items: [line('is never asked')] },
        top: [msg('replay', 'Bearer eyJ…', 'right', 'bad')],
        link: { label: 'no call', dir: 'none', tone: 'none' },
        focus: ['client', 'top', 'server'],
        result: { text: 'works until it expires', tone: 'warn' },
        note: 'The trade-off: the service never asks the issuer, so a stolen token keeps working until it expires. Cancelling it early takes extra work. That is why access tokens live only a few minutes and come with refresh tokens.',
      },
    ],
  },
  {
    id: 'delegation',
    label: 'Delegated access',
    title: 'The OAuth 2.0 idea: let an app act for you without giving it your password',
    frames: [
      {
        note: 'A printing app wants to read Alice\'s photos at a photo service. If Alice gave the app her password, it could do everything, forever. OAuth avoids that.',
        boxes: [b('a', 'Alice (resource owner)', ['owns the photos'], 'ok'), b('app', 'Print app (client)', ['wants to read photos'], 'warn'), b('as', 'Authorization server', ['knows Alice'], 'ok'), b('rs', 'Photo API (resource server)', ['holds the photos'], 'ok')],
        deps: [],
      },
      {
        note: 'The app sends Alice to the authorization server. She logs in there, so the app never sees her password. Then she approves one narrow permission: "read photos".',
        boxes: [b('a', 'Alice (resource owner)', ['logs in at the auth server', 'approves scope: photos.read'], 'new', 'consent'), b('app', 'Print app (client)', ['waiting'], 'none'), b('as', 'Authorization server', ['authenticates Alice', 'records consent'], 'ok')],
        deps: [d('Print app', 'Authorization server', 'redirect Alice here', 'ok'), d('Alice', 'Authorization server', 'login + approve', 'ok')],
      },
      {
        note: 'The authorization server gives the app a short-lived access token. The token allows only that one scope.',
        boxes: [b('app', 'Print app (client)', ['access token (scope photos.read)'], 'new', 'token'), b('as', 'Authorization server', ['issued token'], 'ok')],
        deps: [d('Authorization server', 'Print app', 'access token', 'ok')],
      },
      {
        note: 'The app calls the photo API with the token. The API lets it read photos, but refuses a delete, because the scope does not allow it. Alice can cancel the grant at any time without changing her password.',
        boxes: [b('app', 'Print app (client)', ['Bearer access token'], 'ok'), b('rs', 'Photo API (resource server)', ['scope allows read: 200', 'delete not in scope: 403'], 'ok', 'scoped')],
        deps: [d('Print app', 'Photo API', 'GET /photos', 'ok'), d('Print app', 'Photo API', 'DELETE /photos/7', 'bad')],
      },
    ],
  },
];
