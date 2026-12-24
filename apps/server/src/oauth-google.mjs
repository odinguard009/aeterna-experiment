/* ---------------------------------------------------------------------
   GOOGLE SIGN-IN (OpenID Connect, 2026-12-24). The same shape as oauth-discord.mjs: it only proves identity and returns
   { googleId }, the "sub" of the account. The scope is `openid` alone, so Google hands over neither the name nor the email:
   a real name must not appear in front of an opponent by accident. The player picks a display name in the lobby.
   The ID token comes straight from Google's token endpoint over TLS, so its claims are checked (iss, aud, exp) and its
   signature is not (OpenID Connect Core 3.1.3.7, point 6).
   --------------------------------------------------------------------- */
import { signedState } from './oauth-state.mjs';

export function googleOAuth({ clientId, clientSecret, redirectUri, scope = 'openid', fetchImpl = fetch, now = () => Date.now() } = {}) {
  if (!clientId || !clientSecret || !redirectUri) throw new Error('googleOAuth: clientId, clientSecret and redirectUri are required');
  if (typeof fetchImpl !== 'function') throw new Error('googleOAuth: fetchImpl must be a function');

  const authorizeUrl = state => 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: redirectUri, scope, state, prompt: 'select_account' });

  /** code -> { googleId }; throws on a bad code, a provider error or a token that is not for this app. */
  const exchange = async code => {
    const tok = await fetchImpl('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, grant_type: 'authorization_code', code, redirect_uri: redirectUri }),
    });
    if (!tok.ok) throw new Error('googleOAuth: token exchange failed (' + tok.status + ')');
    const t = await tok.json();
    let claims = null;
    try { claims = JSON.parse(Buffer.from(String(t.id_token).split('.')[1], 'base64url').toString('utf8')); } catch (e) { /* refused below */ }
    if (!claims || !claims.sub) throw new Error('googleOAuth: no user in the response');
    if (!['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss) || claims.aud !== clientId || !(claims.exp * 1000 > now())) throw new Error('googleOAuth: the ID token is not valid for this app');
    return { googleId: String(claims.sub) };
  };

  return { ...signedState(clientSecret), authorizeUrl, exchange };
}
