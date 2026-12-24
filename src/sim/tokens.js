// Real hashing and signing for the security demos, done by the browser's own crypto.
const utf8 = new TextEncoder();
export const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const part = (obj) => base64url(utf8.encode(JSON.stringify(obj)));

export const sha256 = async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', utf8.encode(text)));

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey('raw', utf8.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return base64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, utf8.encode(text))));
}

export const STRONG = '9f2c6b1de07a45c8b3e1f4a6d7c80921';
export const WEAK = 'secret';

/** A token the server gave to Ada, changed by a thief in one of three ways, and what the server says to it. */
export async function forge({ role, trick, strongKey, fixedAlg }) {
  const serverKey = strongKey ? STRONG : WEAK;
  const payload = { sub: 'ada', role };
  const real = `${part({ alg: 'HS256' })}.${part({ sub: 'ada', role: 'user' })}`;
  const header = { alg: trick === 'none' ? 'none' : 'HS256' };
  const body = `${part(header)}.${part(payload)}`;
  const signature = trick === 'none' ? '' : trick === 'guess' ? await hmac(WEAK, body) : await hmac(serverKey, real);
  const accepted = header.alg === 'none' ? !fixedAlg : signature === (await hmac(serverKey, body));
  return { header, payload, body, signature, accepted };
}

/** How many of the 256 bits differ between two digests. */
export const bitsChanged = (a, b) => a.reduce((n, byte, i) => n + (byte ^ b[i]).toString(2).replaceAll('0', '').length, 0);

const GUESSES = { fast: 1e10, slow: 1e4 }; // tries per second on one strong graphics card, rounded examples
export const crackSeconds = (length, kind) => 36 ** length / GUESSES[kind];
export function humanTime(s) {
  if (s < 1) return 'under a second';
  const units = [[60, 'second'], [60, 'minute'], [24, 'hour'], [365, 'day'], [Infinity, 'year']];
  let n = s;
  for (const [size, name] of units) {
    if (n < size) {
      if (n >= 1e9) return 'over a billion years';
      if (n >= 1e6) return `${Math.round(n / 1e6).toLocaleString('en-GB')} million years`;
      const r = Math.round(n);
      return `${r.toLocaleString('en-GB')} ${name}${r === 1 ? '' : 's'}`;
    }
    n /= size;
  }
  return '';
}
