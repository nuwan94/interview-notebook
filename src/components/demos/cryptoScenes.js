// Frame data for the encryption walk-through.
// Every scene is drawn by CryptoStage: the sender and the receiver with their keys and data, the messages on the
// wire between them, and the listener (Eve) or attacker (Mallory) under the wire.

import { CryptoStage } from './CryptoStage.jsx';

const key = (text, kind, extra = {}) => ({ kind: 'key', text, key: kind, ...extra });
const doc = (label, text, tone = 'none') => ({ kind: 'doc', label, text, tone });
const check = (text, ok) => ({ kind: 'check', text, ok });
const line = (text, tone = 'none') => ({ kind: 'line', text, tone });
const msg = (label, text, dir = 'right', tone = 'ok') => ({ label, text, dir, tone });

export const CRYPTO_SCENES = [
  {
    id: 'symmetric',
    label: 'Symmetric',
    title: 'Symmetric encryption: one shared key locks and unlocks',
    stage: CryptoStage,
    frames: (() => {
      const K = key('K (shared secret)', 'shared');
      const plain = doc('message', '"meet at 9"');
      const ct = doc('ciphertext', '9f3a…c71e', 'new');
      const eve = (items) => ({ name: 'Eve (listens)', tone: 'warn', items });
      return [
        {
          line: 'Alice and Bob both hold key K',
          left: { name: 'Alice', items: [K, plain] },
          right: { name: 'Bob', items: [K] },
          eve: eve([line('sees all network traffic')]),
          note: 'Alice wants to send Bob a private message. They already share one secret key, K. Eve can see everything that travels over the network.',
        },
        {
          line: 'c = AES-GCM.encrypt(K, "meet at 9")',
          left: { name: 'Alice', items: [K, plain, ct] },
          right: { name: 'Bob', items: [K] },
          eve: eve([line('sees all network traffic')]),
          focus: ['left'],
          note: 'Alice encrypts the message with K, using a cipher such as AES-GCM. The result is ciphertext: bytes that look random.',
        },
        {
          line: 'send c to Bob',
          left: { name: 'Alice', items: [K, plain, ct] },
          right: { name: 'Bob', items: [K, ct] },
          wire: [msg('ciphertext', '9f3a…c71e')],
          eve: eve([doc('her copy', '9f3a…c71e', 'warn'), line('no key: cannot read it', 'bad')]),
          focus: ['wire', 'eve', 'right'],
          result: { text: 'Eve sees only noise', tone: 'ok' },
          note: 'The ciphertext crosses the network. Eve copies it, but she does not have K, so she cannot read it.',
        },
        {
          line: 'AES-GCM.decrypt(K, c)',
          left: { name: 'Alice', items: [K, plain] },
          right: { name: 'Bob', items: [K, ct, doc('message', '"meet at 9"', 'ok'), check('tag OK: not changed', true)] },
          eve: eve([doc('her copy', '9f3a…c71e', 'warn'), line('still cannot read it', 'bad')]),
          focus: ['right'],
          result: { text: 'decrypted, tag valid', tone: 'ok' },
          note: 'Bob decrypts with the same key K and gets the message back. GCM also checks an authentication tag. If anyone had changed the ciphertext on the way, decryption would fail.',
        },
        {
          line: 'but how did K get to Bob?',
          left: { name: 'Alice', tone: 'warn', items: [K] },
          right: { name: 'Bob', tone: 'warn', items: [K] },
          wire: [msg('first share K', 'safely… how?', 'right', 'bad')],
          eve: { name: 'Carol (joins)', tone: 'bad', tap: false, items: [line('needs a key for Alice'), line('and one for Bob'), line('10 people: 45 keys', 'bad')] },
          focus: ['wire', 'eve'],
          result: { text: 'n people need n(n-1)/2 keys', tone: 'warn' },
          note: 'The weak point is key distribution. Alice and Bob had to share K safely before they could talk. Each pair of people needs its own key, so n people need n(n-1)/2 keys. Asymmetric encryption solves the sharing problem.',
        },
      ];
    })(),
  },
  {
    id: 'asymmetric',
    label: 'Asymmetric',
    title: 'Asymmetric encryption: lock with the public key, unlock with the private key',
    stage: CryptoStage,
    frames: (() => {
      const priv = key('Bob private (secret)', 'private');
      const pub = key('Bob public', 'public');
      const plain = doc('message', '"meet at 9"');
      const ct = doc('ciphertext', '51d0…8a2f', 'new');
      const eve = (items) => ({ name: 'Eve (listens)', tone: 'warn', items });
      return [
        {
          line: 'Bob creates a key pair',
          left: { name: 'Alice', items: [pub, plain] },
          right: { name: 'Bob', items: [priv, pub] },
          wire: [msg('public key', 'Bob public', 'left')],
          eve: eve([key('Bob public', 'public'), line('the public key is no secret')]),
          note: 'Bob creates a key pair. His private key never leaves him. He publishes the public key, so anyone can have it, even Eve. Knowing the public key does not reveal the private key.',
        },
        {
          line: 'c = RSA-OAEP.encrypt(Bob public, "meet at 9")',
          left: { name: 'Alice', items: [pub, plain, ct] },
          right: { name: 'Bob', items: [priv, pub] },
          eve: eve([key('Bob public', 'public')]),
          focus: ['left'],
          note: 'Alice encrypts her message with Bob\'s public key. They did not have to share any secret first.',
        },
        {
          line: 'send c to Bob',
          left: { name: 'Alice', items: [pub, plain, ct] },
          right: { name: 'Bob', items: [priv, pub, ct] },
          wire: [msg('ciphertext', '51d0…8a2f')],
          eve: eve([key('Bob public', 'public'), doc('her copy', '51d0…8a2f', 'warn'), line('public key cannot unlock', 'bad')]),
          focus: ['wire', 'eve', 'right'],
          result: { text: 'Eve cannot decrypt', tone: 'ok' },
          note: 'Eve copies the ciphertext. She has the public key too, but the public key can only lock. Only Bob\'s private key can unlock it.',
        },
        {
          line: 'RSA-OAEP.decrypt(Bob private, c)',
          left: { name: 'Alice', items: [pub, plain] },
          right: { name: 'Bob', items: [priv, pub, ct, doc('message', '"meet at 9"', 'ok')] },
          eve: eve([key('Bob public', 'public'), doc('her copy', '51d0…8a2f', 'warn')]),
          focus: ['right'],
          result: { text: 'decrypted', tone: 'ok' },
          note: 'Bob decrypts with his private key. The cost: asymmetric encryption is slow and can only lock small amounts of data. So in practice it protects a symmetric key, not the whole message.',
        },
      ];
    })(),
  },
  {
    id: 'signature',
    label: 'Digital signature',
    title: 'A signature uses the keys the other way round: sign with the private key',
    stage: CryptoStage,
    frames: (() => {
      const priv = key('Alice private (secret)', 'private');
      const pub = key('Alice public', 'public');
      const m = doc('message', '"pay 10 to Bob"');
      const sig = doc('signature', '7c2e…b90d', 'new');
      const mallory = (items, tone = 'bad') => ({ name: 'Mallory (changes)', tone, items });
      return [
        {
          line: 'Alice will sign "pay 10 to Bob"',
          left: { name: 'Alice', items: [priv, pub, m] },
          right: { name: 'Bob', items: [pub] },
          eve: mallory([line('can change messages'), line('on the network')], 'warn'),
          note: 'A signature proves who wrote a message and that nobody changed it. Alice has a key pair, and everyone, including Bob, knows her public key.',
        },
        {
          line: 'sig = sign(Alice private, hash(message))',
          left: { name: 'Alice', items: [priv, pub, m, sig] },
          right: { name: 'Bob', items: [pub] },
          eve: mallory([line('can change messages'), line('on the network')], 'warn'),
          focus: ['left'],
          note: 'Alice hashes the message and signs the hash with her private key. Only she can make this signature, because only she has the private key.',
        },
        {
          line: 'verify(Alice public, message, sig)',
          left: { name: 'Alice', items: [priv, pub, m, sig] },
          right: { name: 'Bob', items: [pub, m, sig, check('signature valid', true)] },
          wire: [msg('message', '"pay 10 to Bob"'), msg('signature', '7c2e…b90d')],
          eve: mallory([line('lets it through')], 'warn'),
          focus: ['wire', 'right'],
          result: { text: 'valid: from Alice, unchanged', tone: 'ok' },
          note: 'Bob gets the message and the signature. He checks them with Alice\'s public key. The check passes, so the message came from Alice and was not changed.',
        },
        {
          line: 'verify(Alice public, changed message, sig)',
          left: { name: 'Alice', items: [priv, pub, m, sig] },
          right: { name: 'Bob', tone: 'bad', items: [pub, doc('message', '"pay 1000 to M."', 'bad'), sig, check('signature INVALID', false)] },
          wire: [msg('message', '"pay 1000 to M."', 'right', 'bad'), msg('signature', '7c2e…b90d')],
          eve: mallory([line('changed the amount', 'bad'), line('has no Alice private key')]),
          focus: ['wire', 'eve', 'right'],
          result: { text: 'invalid: Bob rejects it', tone: 'bad' },
          note: 'Mallory changes the amount on the way. The hash of the changed message no longer matches the signature, so the check fails and Bob rejects it. A signature gives integrity, authenticity and non-repudiation. It does not hide the message: anyone can still read it.',
        },
      ];
    })(),
  },
  {
    id: 'hybrid',
    label: 'Hybrid (TLS)',
    title: 'Hybrid encryption in TLS: asymmetric agrees a key, symmetric moves the data',
    stage: CryptoStage,
    frames: (() => {
      const srvKey = key('server private key', 'private');
      const cert = doc('certificate', 'bank.com + public key');
      const a = key('a (private value)', 'private');
      const A = key('A (public value)', 'public');
      const b = key('b (private value)', 'private');
      const B = key('B (public value)', 'public');
      const S = key('S (session key)', 'secret', { tone: 'new' });
      const eve = (items) => ({ name: 'Eve (listens)', tone: 'warn', items });
      return [
        {
          line: 'browser opens https://bank.com',
          left: { name: 'Browser', items: [line('wants a private channel')] },
          right: { name: 'Server', items: [srvKey, cert] },
          eve: eve([line('sees the whole handshake')]),
          note: 'A browser opens an HTTPS connection to a server. Symmetric encryption is fast but needs a shared key. Asymmetric cryptography can create that key over an open network. TLS uses both.',
        },
        {
          line: 'check the server certificate',
          left: { name: 'Browser', items: [cert, check('signed by a trusted CA', true), check('not expired', true), check('name is bank.com', true)] },
          right: { name: 'Server', items: [srvKey, cert] },
          wire: [msg('certificate', 'bank.com + public key', 'left')],
          eve: eve([doc('her copy', 'certificate', 'warn'), line('it is public: no harm')]),
          focus: ['wire', 'left'],
          result: { text: 'certificate valid', tone: 'ok' },
          note: 'The server proves who it is with a certificate. A certificate authority (CA) that the browser trusts has signed it. The browser checks the signature chain, the expiry date and that the name matches the site.',
        },
        {
          line: 'ECDHE: swap public values A and B',
          left: { name: 'Browser', items: [a, A, B] },
          right: { name: 'Server', items: [srvKey, b, B, A] },
          wire: [msg('public value', 'A'), msg('public value', 'B, signed', 'left')],
          eve: eve([key('saw A', 'public'), key('saw B', 'public'), line('a and b never travel', 'bad')]),
          note: 'Both sides run an ephemeral Diffie-Hellman exchange (ECDHE). Each one makes a fresh private value and sends only the matching public value. The server signs its value with its key, so the browser knows it really came from bank.com.',
        },
        {
          line: 'S = combine(a, B) = combine(b, A)',
          left: { name: 'Browser', items: [a, A, B, S] },
          right: { name: 'Server', items: [srvKey, b, B, A, S] },
          eve: eve([key('saw A', 'public'), key('saw B', 'public'), line('cannot compute S', 'bad')]),
          focus: ['left', 'right', 'eve'],
          result: { text: 'same key on both sides, never sent', tone: 'ok' },
          note: 'Each side combines its own private value with the other side\'s public value. Both get the same secret, S, and turn it into the session key. S never crossed the network, and Eve cannot compute it from A and B alone.',
        },
        {
          line: 'AES-GCM.encrypt(S, request)',
          left: { name: 'Browser', items: [S, doc('request', 'GET /balance')] },
          right: { name: 'Server', items: [S, doc('response', '200 OK')] },
          wire: [msg('request', '1b7e…04aa'), msg('response', 'c93d…7f10', 'left')],
          eve: eve([doc('her copy', 'ciphertext only', 'warn')]),
          note: 'From now on, all application data is encrypted with a fast symmetric cipher (AES-GCM or ChaCha20-Poly1305) under the session key S.',
        },
        {
          line: 'session ends: a, b and S are deleted',
          left: { name: 'Browser', items: [key('a (private value)', 'private', { gone: true }), key('S (session key)', 'secret', { gone: true })] },
          right: { name: 'Server', tone: 'warn', items: [key('server key: stolen later', 'private', { tone: 'warn' }), key('b (private value)', 'private', { gone: true }), key('S (session key)', 'secret', { gone: true })] },
          eve: eve([doc('old recording', '1b7e…04aa', 'warn'), line('still cannot decrypt', 'bad')]),
          focus: ['left', 'right', 'eve'],
          result: { text: 'forward secrecy', tone: 'ok' },
          note: 'When the session ends, both sides delete a, b and S. Suppose an attacker steals the server\'s long-term private key later. Old recordings still cannot be decrypted, because that key was never used to make S. This is called forward secrecy.',
        },
      ];
    })(),
  },
];
