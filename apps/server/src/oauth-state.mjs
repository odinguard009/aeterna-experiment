/* OAUTH STATE: shared by the Discord and Google sign-in (oauth-discord.mjs, oauth-google.mjs). http.mjs also puts the state in a short-lived
   cookie, so a callback only counts in the browser that started the sign-in. */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** The CSRF state is a random nonce plus its HMAC under the client secret, with a timestamp inside so
 *  a captured state expires: `nonce.ts.hmac(nonce + "." + ts)`. Nothing is stored server-side, which
 *  suits a single-process server; a forged or replayed state fails the constant-time check. */
const STATE_TTL_MS = 10 * 60 * 1000;

export function signedState(clientSecret) {
  const sign = n => createHmac('sha256', clientSecret).update(n).digest('base64url');
  const newState = () => {
    const n = randomBytes(24).toString('base64url');
    const ts = Date.now().toString(36);
    return `${n}.${ts}.${sign(n + '.' + ts)}`;
  };
  const validState = (s, { nowMs = Date.now(), ttlMs = STATE_TTL_MS } = {}) => {
    const parts = String(s || '').split('.');
    if (parts.length !== 3) return false;
    const [n, ts, h] = parts;
    if (!n || !ts || !h) return false;
    const a = Buffer.from(h), b = Buffer.from(sign(n + '.' + ts));
    if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
    const t = parseInt(ts, 36);
    if (!Number.isFinite(t)) return false;
    const age = nowMs - t;
    return age > -60000 && age <= ttlMs;                       // a little clock skew either way is fine
  };
  return { newState, validState };
}
