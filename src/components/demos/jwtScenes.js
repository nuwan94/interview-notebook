// Frame data for the JWT walk-through.
// The first two scenes are about the token's parts, so JwtPartsStage draws the token itself: the encoded string,
// the decoded header, payload and signature, and the receiver's checks. The third scene is about who holds which
// key, so TokenFlowStage draws each service with the keys it holds and the messages between them.

import { JwtPartsStage } from './JwtPartsStage.jsx';
import { TokenFlowStage, flowFrames, m } from './TokenFlowStage.jsx';

const HEADER = [
  { k: 'alg', v: 'RS256' },
  { k: 'typ', v: 'JWT' },
  { k: 'kid', v: 'k1' },
];
const PAYLOAD = [
  { k: 'sub', v: 'alice' },
  { k: 'role', v: 'analyst' },
  { k: 'iss', v: 'auth.example.com' },
  { k: 'aud', v: 'reports-api' },
  { k: 'exp', v: 'in 15 minutes' },
];
const STRIP = ['eyJhbGciOiJSUzI1…', 'eyJzdWIiOiJhbGljZS…', 'Sx4pQ…'];
const SIG = { lines: ['RS256 signature', 'made with private key k1'], tone: 'ok' };
const tone = (rows, keys, t) => rows.map((r) => (keys.includes(r.k) ? { ...r, tone: t } : r));
const set = (rows, k, v, t) => rows.map((r) => (r.k === k ? { ...r, v, tone: t } : r));
const wait = (list) => list.map((t) => ({ t, s: 'wait' }));
const ALL_CHECKS = ['alg RS256 ok', 'key k1 (JWKS)', 'signature', 'iss', 'aud', 'exp'];

const KEY_LANES = [
  { id: 'i', name: 'Token issuer' },
  { id: 'o', name: 'Orders API' },
  { id: 'b', name: 'Billing API' },
  { id: 'r', name: 'Reports API' },
  { id: 'x', name: 'Attacker' },
];

export const JWT_SCENES = [
  {
    id: 'issue',
    label: 'Issue and verify',
    title: 'A JWT is signed once and checked by anyone who has the public key',
    stage: JwtPartsStage,
    frames: [
      {
        line: 'POST /login  (alice, password)',
        strip: [STRIP[0], STRIP[1], ''],
        header: tone(HEADER, ['alg', 'kid'], 'new'),
        payload: tone(PAYLOAD, ['sub', 'role'], 'new'),
        sig: { lines: ['not signed yet'], empty: true },
        focus: ['header', 'payload'],
        note: 'Alice logs in, and the token issuer checks her password. Then it prepares a token. The header names the signing algorithm and the key id. The payload holds the claims: who she is, her role, who issued the token, who it is for and when it expires.',
      },
      {
        line: 'signature = sign(base64url(header) + "." + base64url(payload), private key k1)',
        strip: STRIP,
        header: HEADER,
        payload: PAYLOAD,
        sig: { lines: [...SIG.lines, 'covers header + payload'], tone: 'ok' },
        focus: ['sig'],
        note: 'The issuer signs the encoded header and payload, joined by a dot, with its private key. The private key never leaves the issuer. The three parts joined by dots are the finished token.',
      },
      {
        line: 'GET /reports  Authorization: Bearer eyJhbGciOi…',
        strip: STRIP,
        header: HEADER,
        payload: tone(PAYLOAD, ['sub', 'role'], 'warn'),
        sig: SIG,
        tags: { payload: { text: 'anyone can read this', tone: 'warn' } },
        checks: { title: 'API service: received the token', items: wait(ALL_CHECKS) },
        focus: ['payload', 'checks'],
        note: 'Alice\'s app sends the token with every API call. The payload is only Base64URL encoded, not encrypted. Anyone who has the token can read it, so it must never hold secrets.',
      },
      {
        line: 'key = jwks.get("k1");  verify(signature, key)',
        strip: STRIP,
        header: tone(HEADER, ['alg', 'kid'], 'ok'),
        payload: tone(PAYLOAD, ['iss', 'aud', 'exp'], 'ok'),
        sig: SIG,
        checks: { title: 'API service checks', items: ALL_CHECKS.map((t) => ({ t, s: 'ok' })) },
        result: { text: 'valid', tone: 'ok' },
        focus: ['header', 'sig', 'checks'],
        note: 'The API finds the public key by its kid in the issuer\'s key set (the JWKS), which it keeps cached. It checks that the algorithm is one it expects. Then it checks the signature, and then the issuer, audience and expiry. It does not need to call the issuer.',
      },
      {
        line: 'sub = "alice", role = "analyst"  →  allow GET /reports',
        strip: STRIP,
        header: HEADER,
        payload: tone(PAYLOAD, ['sub', 'role'], 'ok'),
        sig: SIG,
        checks: { title: 'API service checks', items: [...ALL_CHECKS.map((t) => ({ t, s: 'ok' })), { t: 'role analyst may read', s: 'ok' }] },
        result: { text: '200 OK', tone: 'ok' },
        focus: ['payload', 'checks'],
        note: 'Now the API trusts the claims and applies its own rules. The signature proved who issued the token and that nobody changed it. It does not hide the content.',
      },
    ],
  },
  {
    id: 'attacks',
    label: 'Tampering attacks',
    title: 'What the signature stops, and what a careless verifier lets through',
    stage: JwtPartsStage,
    frames: [
      {
        line: 'payload.role = "admin"  // encode again, keep the old signature',
        strip: [STRIP[0], 'eyJzdWIiOiJhbGljZS…(edited)', STRIP[2]],
        header: HEADER,
        payload: set(PAYLOAD, 'role', 'admin', 'bad'),
        sig: { lines: ['old signature', 'made for role=analyst'], tone: 'warn' },
        tags: { payload: { text: 'edited by Mallory', tone: 'bad' } },
        focus: ['payload', 'sig'],
        note: 'Mallory is a normal user with role analyst. She decodes her token, which is easy because it is only Base64URL. She changes her role to admin and keeps the old signature.',
      },
      {
        line: 'GET /admin  Authorization: Bearer <edited token>',
        strip: [STRIP[0], 'eyJzdWIiOiJhbGljZS…(edited)', STRIP[2]],
        header: HEADER,
        payload: set(PAYLOAD, 'role', 'admin', 'bad'),
        sig: { lines: ['old signature', 'does not match'], tone: 'bad' },
        checks: { title: 'API service checks', items: [{ t: 'alg RS256 ok', s: 'ok' }, { t: 'key k1 (JWKS)', s: 'ok' }, { t: 'signature', s: 'bad' }] },
        result: { text: '401: signature does not match', tone: 'ok' },
        focus: ['sig', 'checks'],
        note: 'The API checks the signature against the edited payload, and it does not match. Mallory cannot make a new valid signature without the private key. So the API rejects the request.',
      },
      {
        line: 'header.alg = "none"  // and remove the signature',
        strip: ['eyJhbGciOiJub25l…', 'eyJzdWIiOiJhbGljZS…(edited)', ''],
        header: set(HEADER, 'alg', 'none', 'bad'),
        payload: set(PAYLOAD, 'role', 'admin', 'bad'),
        sig: { lines: ['(removed)'], empty: true },
        checks: { title: 'Careless server: trusts the alg in the token', items: [{ t: 'alg from token: none', s: 'bad' }, { t: 'nothing to verify', s: 'bad' }] },
        result: { text: 'accepted!', tone: 'bad' },
        focus: ['header', 'sig', 'checks'],
        note: 'Attack 2 is "alg none". Mallory sets the algorithm in the header to none and removes the signature. A server that trusts the algorithm named in the token has nothing to check, so it accepts the token.',
      },
      {
        line: 'allowed algorithms = [RS256]  // set by the server, never by the token',
        strip: ['eyJhbGciOiJub25l…', 'eyJzdWIiOiJhbGljZS…(edited)', ''],
        header: set(HEADER, 'alg', 'none', 'bad'),
        payload: set(PAYLOAD, 'role', 'admin', 'bad'),
        sig: { lines: ['(removed)'], empty: true },
        checks: { title: 'API service checks', items: [{ t: 'alg none is not on the list', s: 'bad' }] },
        result: { text: '401 rejected', tone: 'ok' },
        focus: ['header', 'checks'],
        note: 'The fix: the server decides which algorithms and keys it accepts. It keeps a fixed allow-list that never includes none. The token header may only pick a key, never the rules.',
      },
      {
        line: 'header.alg = "HS256";  signature = HMAC(public key, header.payload)',
        strip: ['eyJhbGciOiJIUzI1…', 'eyJzdWIiOiJhbGljZS…(edited)', 'Qm9ndXM…'],
        header: set(HEADER, 'alg', 'HS256', 'bad'),
        payload: set(PAYLOAD, 'role', 'admin', 'bad'),
        sig: { lines: ['HMAC signature', 'secret = the public key'], tone: 'bad' },
        checks: { title: 'API service checks', items: [{ t: 'key k1 is RSA: RS256 only', s: 'ok' }, { t: 'HS256 refused', s: 'bad' }] },
        result: { text: '401 rejected', tone: 'ok' },
        focus: ['header', 'sig', 'checks'],
        note: 'Attack 3 is algorithm confusion. The server expects RS256, where the public key checks the signature. Mallory switches the header to HS256 and signs with the public key as if it were a shared secret. A library that takes the algorithm from the header would accept it. Tying each key to one algorithm stops this.',
      },
    ],
  },
  {
    id: 'hs-vs-rs',
    label: 'HS256 vs RS256',
    title: 'Shared secret or key pair: who can forge a token?',
    stage: TokenFlowStage,
    frames: flowFrames(KEY_LANES, [
      {
        line: 'HS256: the same secret S signs and verifies',
        hidden: ['x'],
        holds: { i: ['secret S'], o: ['secret S'], b: ['secret S'], r: ['secret S'] },
        add: [m('i', 'o', 'copy of secret S'), m('i', 'b', 'copy of secret S'), m('i', 'r', 'copy of secret S')],
        note: 'HS256 uses one shared secret, with a method called HMAC. The issuer and every service that checks tokens hold the same secret.',
      },
      {
        line: 'Reports API is breached',
        holds: { i: ['secret S'], o: ['secret S'], b: ['secret S'], r: [{ t: 'secret S (leaked)', tone: 'bad' }], x: [{ t: 'secret S', tone: 'bad' }] },
        add: [m('x', 'r', 'breaks in, reads S', 'bad')],
        note: 'With HS256, anyone who can check a token can also create one. Suppose an attacker breaks into the Reports API. Now the attacker has the secret too.',
      },
      {
        line: 'sign({ sub: "mallory", role: "admin" }, S)',
        result: { text: 'forged token accepted', tone: 'bad' },
        holds: { i: ['secret S'], o: ['secret S'], b: [{ t: 'accepts the token', tone: 'bad' }], r: [{ t: 'secret S (leaked)', tone: 'bad' }], x: [{ t: 'secret S', tone: 'bad' }] },
        add: [m('x', 'b', 'admin token signed with S', 'bad')],
        note: 'The attacker signs an admin token with S and sends it to the Billing API. The signature is correct, so Billing accepts it. One breached service has made every service unsafe.',
      },
      {
        reset: true,
        line: 'RS256: the private key signs, the public key only verifies',
        hidden: ['x'],
        holds: { i: [{ t: 'private key (secret)', tone: 'ok' }, 'public key'], o: ['public key'], b: ['public key'], r: ['public key'] },
        add: [m('i', 'o', 'public key (JWKS)'), m('i', 'b', 'public key (JWKS)'), m('i', 'r', 'public key (JWKS)')],
        note: 'RS256 and ES256 use a key pair instead. Only the issuer holds the private key. The services get only the public key, which can check a signature but cannot make one.',
      },
      {
        line: 'Reports API is breached',
        holds: { i: [{ t: 'private key (secret)', tone: 'ok' }, 'public key'], o: ['public key'], b: ['public key'], r: [{ t: 'public key (leaked)', tone: 'warn' }], x: [{ t: 'public key only', tone: 'warn' }] },
        add: [m('x', 'r', 'breaks in, finds public key', 'bad')],
        note: 'The attacker breaks into the Reports API again. This time there is only a public key to steal, and it was public anyway.',
      },
      {
        line: 'verify(forgedToken, public key)  →  false',
        result: { text: '401: signature does not verify', tone: 'ok' },
        holds: { i: [{ t: 'private key (secret)', tone: 'ok' }, 'public key'], o: ['public key'], b: [{ t: 'rejects the token', tone: 'ok' }], r: [{ t: 'public key (leaked)', tone: 'warn' }], x: [{ t: 'public key only', tone: 'warn' }] },
        add: [m('x', 'b', 'forged admin token', 'bad')],
        note: 'The attacker cannot sign a valid token without the private key, so Billing rejects it. Use HS256 only when the same trusted service both issues and checks its tokens. Otherwise prefer RS256, ES256 or EdDSA.',
      },
    ]),
  },
];
