// A stand-in for the token a server will send: the shape of a JWT, with no signature.
// It decides which screens open on this phone. It proves nothing to a server, which must sign and check its own.
export type Claims = { sub: string; org: string; iat: number; exp: number }; // times in seconds, as in any JWT

export const SHIFT_SECONDS = 12 * 60 * 60;

const encode = (value: object) =>
  btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const decode = (part: string): unknown => JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));

export function createToken(sub: string, org: string, now = Date.now()): string {
  const iat = Math.floor(now / 1000);
  const claims: Claims = { sub, org, iat, exp: iat + SHIFT_SECONDS };
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode(claims)}.`;
}

// The claims, or null when the token is missing, damaged or out of date.
export function readToken(token: string | null, now = Date.now()): Claims | null {
  if (!token) return null;
  try {
    const claims = decode(token.split('.')[1]) as Partial<Claims> | null;
    if (typeof claims?.sub !== 'string' || typeof claims.org !== 'string') return null;
    if (typeof claims.iat !== 'number' || typeof claims.exp !== 'number' || claims.exp * 1000 <= now) return null;
    return claims as Claims;
  } catch {
    return null;
  }
}
