const ASSERTION_LIMIT = 8192;
const CONSENT = 'render-transient';
const decoder = new TextDecoder('utf-8', { fatal: true });
const encoder = new TextEncoder();
const base64url = /^[A-Za-z0-9_-]+$/;

function fromBase64url(text) {
  if (!base64url.test(text)) throw new Error('Invalid base64url.');
  return Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
}

function part(text) {
  return JSON.parse(decoder.decode(fromBase64url(text)));
}

function accessConfig(env) {
  const { SCENE_ACCESS_ORIGIN: origin, SCENE_ACCESS_TEAM: team, SCENE_ACCESS_AUDIENCE: audience, SCENE_ACCESS_JWKS: jwks } = env;
  if (typeof origin !== 'string' || !/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(origin) ||
      typeof team !== 'string' || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(team) ||
      typeof audience !== 'string' || !/^[a-f0-9]{64}$/.test(audience) ||
      typeof jwks !== 'string' || jwks.length > 5120) return null;
  try {
    const { keys } = JSON.parse(jwks);
    if (!Array.isArray(keys) || !keys.length || keys.length > 8) return null;
    return { origin, issuer: `https://${team}.cloudflareaccess.com`, audience, keys };
  } catch {
    return null;
  }
}

async function verify(assertion, config, time) {
  if (typeof assertion !== 'string' || !assertion.length || assertion.length > ASSERTION_LIMIT) return false;
  const parts = assertion.split('.');
  if (parts.length !== 3) return false;
  try {
    const [header, payload, signature] = parts;
    const { alg, kid, crit } = part(header);
    if (alg !== 'RS256' || crit !== undefined || typeof kid !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(kid)) return false;
    const claims = part(payload);
    if (claims.iss !== config.issuer || claims.type !== 'app' || !Array.isArray(claims.aud) ||
        !claims.aud.includes(config.audience) || !Number.isSafeInteger(claims.exp) || claims.exp <= time ||
        (claims.nbf !== undefined && (!Number.isSafeInteger(claims.nbf) || claims.nbf > time)) ||
        !Number.isSafeInteger(claims.iat) || claims.iat > time + 30 || claims.iat >= claims.exp ||
        typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 256 ||
        typeof claims.email !== 'string' || !/^[^\s@]+@[^\s@]+$/.test(claims.email) || claims.email.length > 254) return false;

    const matching = config.keys.filter(candidate => candidate?.kid === kid && candidate.kty === 'RSA' &&
      (candidate.alg === undefined || candidate.alg === 'RS256') && (candidate.use === undefined || candidate.use === 'sig') &&
      typeof candidate.n === 'string' && base64url.test(candidate.n) && fromBase64url(candidate.n).length >= 256 &&
      typeof candidate.e === 'string');
    if (matching.length !== 1) return false;
    const { n, e } = matching[0];
    const key = await crypto.subtle.importKey(
      'jwk', { kty: 'RSA', n, e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']
    );
    return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, fromBase64url(signature), encoder.encode(`${header}.${payload}`))
      .catch(() => false);
  } catch {
    return false;
  }
}

export async function checkPrivateSceneAccess(request, env) {
  const config = accessConfig(env);
  if (!config || new URL(request.url).origin !== config.origin) {
    return { authorized: false, status: 404, message: 'Private scene rendering is unavailable.' };
  }
  const valid = await verify(request.headers.get('Cf-Access-Jwt-Assertion'), config, Math.floor(Date.now() / 1000));
  if (!valid) return { authorized: false, status: 401, message: 'An authorized Access session is required.' };
  if (request.headers.get('X-Scene-Consent') !== CONSENT) {
    return { authorized: false, status: 403, message: 'Explicit consent to render this transient scene is required.' };
  }
  return { authorized: true };
}
