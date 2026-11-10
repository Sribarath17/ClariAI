/**
 * Generic server-side verification of Firebase ID tokens.
 *
 * This is the shared cryptographic core used by both:
 *  - admin authorization (`server/adminAuth.ts`), which adds the admin allowlist
 *    check on top of the verified identity, and
 *  - user ownership (`server/userAuth.ts`), which scopes per-user data (e.g. the
 *    document cache) to the verified `uid`.
 *
 * The token is verified with Google's public Firebase JWKS (RS256). No service
 * account or private key is required, and the Firebase project id comes from the
 * existing `firebase-applet-config.json` (or the optional `FIREBASE_PROJECT_ID`).
 *
 * Never trust a caller-supplied user id, email, role or header — only the signed
 * token payload is used to establish identity.
 */

import crypto from 'node:crypto';
import firebaseConfig from '../firebase-applet-config.json';

const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const DEFAULT_PROJECT_ID: string =
  process.env.FIREBASE_PROJECT_ID || (firebaseConfig as { projectId?: string }).projectId || '';

const CLOCK_SKEW_MS = 60_000;
const DEFAULT_JWKS_TTL_MS = 60 * 60 * 1000;

export interface FirebaseJwk extends JsonWebKey {
  kid?: string;
  alg?: string;
  use?: string;
  kty?: string;
}

export interface JwkSet {
  keys: FirebaseJwk[];
}

export type VerifyReason =
  | 'authorized'
  | 'missing_token'
  | 'malformed_token'
  | 'unsupported_alg'
  | 'unknown_key'
  | 'invalid_signature'
  | 'token_expired'
  | 'token_not_yet_valid'
  | 'invalid_issuer'
  | 'invalid_audience'
  | 'invalid_subject'
  | 'not_authorized_admin'
  | 'email_not_verified'
  | 'keys_unavailable';

export interface VerifyResult {
  ok: boolean;
  /** HTTP status to surface to the caller: 200, 401 (unauthenticated) or 403 (forbidden). */
  status: 200 | 401 | 403;
  reason: VerifyReason;
  message: string;
  uid?: string;
  email?: string;
  emailVerified?: boolean;
}

export interface VerifyTokenOptions {
  /** Raw Firebase ID token (without the `Bearer ` prefix). */
  idToken?: string | null;
  /** Override the expected Firebase project id (tests / emulator). */
  projectId?: string;
  /** Current time in ms (tests). Defaults to Date.now(). */
  now?: number;
  /** Inject a JWK set instead of hitting the network (tests / offline). */
  jwks?: JwkSet;
  /** Inject a fetch implementation (tests). */
  fetchFn?: typeof fetch;
}

interface DecodedJwt {
  header: { alg?: string; kid?: string; typ?: string; [k: string]: unknown };
  payload: Record<string, any>;
  signingInput: Buffer;
  signature: Buffer;
}

function fail(status: 401 | 403, reason: VerifyReason, message: string): VerifyResult {
  return { ok: false, status, reason, message };
}

/** Extracts the token from an `Authorization: Bearer <token>` header value. */
export function extractBearerToken(header?: string | string[] | null): string | null {
  const value = Array.isArray(header) ? header[0] : header;
  if (!value || typeof value !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(value.trim());
  return match ? match[1].trim() : null;
}

function base64UrlToBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + padding, 'base64');
}

function decodeJwt(token: string): DecodedJwt | null {
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some((p) => p.length === 0)) return null;
  try {
    const header = JSON.parse(base64UrlToBuffer(parts[0]).toString('utf8'));
    const payload = JSON.parse(base64UrlToBuffer(parts[1]).toString('utf8'));
    if (!header || typeof header !== 'object' || Array.isArray(header)) return null;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
    return {
      header,
      payload,
      signingInput: Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8'),
      signature: base64UrlToBuffer(parts[2]),
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// JWKS cache
// ---------------------------------------------------------------------------

let jwksCache: { keys: FirebaseJwk[]; expiresAt: number } | null = null;

/** Clears the in-process JWKS cache (used on key rotation and in tests). */
export function clearJwksCache(): void {
  jwksCache = null;
}

/**
 * Fetches Google's Firebase ID-token signing keys, caching them for the
 * lifetime advertised by the endpoint's `Cache-Control` header.
 */
export async function fetchFirebaseJwks(
  fetchFn: typeof fetch = fetch,
  now: number = Date.now()
): Promise<FirebaseJwk[]> {
  if (jwksCache && jwksCache.expiresAt > now) {
    return jwksCache.keys;
  }

  const response = await fetchFn(FIREBASE_JWKS_URL);
  if (!response.ok) {
    throw new Error(`JWKS request failed with status ${response.status}`);
  }
  const body = (await response.json()) as { keys?: FirebaseJwk[] };
  if (!body || !Array.isArray(body.keys) || body.keys.length === 0) {
    throw new Error('JWKS response did not contain any keys');
  }

  const maxAgeMatch = /max-age=(\d+)/i.exec(response.headers?.get?.('cache-control') || '');
  const ttlMs = maxAgeMatch ? Math.max(60_000, Number(maxAgeMatch[1]) * 1000) : DEFAULT_JWKS_TTL_MS;
  jwksCache = { keys: body.keys, expiresAt: now + ttlMs };
  return body.keys;
}

// ---------------------------------------------------------------------------
// Verification
// ---------------------------------------------------------------------------

/**
 * Verifies a Firebase ID token's signature and standard claims and returns the
 * verified identity. Never throws for malformed/unauthorized input; always
 * returns a structured result so callers can map it to 401/403.
 */
export async function verifyFirebaseIdToken(options: VerifyTokenOptions = {}): Promise<VerifyResult> {
  const {
    idToken,
    projectId = DEFAULT_PROJECT_ID,
    now = Date.now(),
    fetchFn = fetch,
  } = options;

  if (!projectId || typeof projectId !== 'string') {
    return fail(401, 'keys_unavailable', 'Server is not configured with a Firebase project id.');
  }

  if (!idToken || typeof idToken !== 'string' || idToken.trim().length === 0) {
    return fail(401, 'missing_token', 'Authentication required: no bearer token was provided.');
  }
  const token = idToken.trim();

  const decoded = decodeJwt(token);
  if (!decoded) {
    return fail(401, 'malformed_token', 'Authentication required: the token could not be parsed.');
  }
  const { header, payload, signingInput, signature } = decoded;

  if (header.alg !== 'RS256') {
    return fail(401, 'unsupported_alg', 'Unsupported token signing algorithm.');
  }
  if (typeof header.kid !== 'string' || header.kid.length === 0) {
    return fail(401, 'unknown_key', 'Token header is missing a key id.');
  }

  let keys: FirebaseJwk[];
  try {
    keys = options.jwks ? options.jwks.keys : await fetchFirebaseJwks(fetchFn, now);
  } catch {
    return fail(401, 'keys_unavailable', 'Unable to verify credentials right now. Please try again.');
  }

  let jwk = keys.find((k) => k && k.kid === header.kid);
  if (!jwk && !options.jwks) {
    clearJwksCache();
    try {
      keys = await fetchFirebaseJwks(fetchFn, now);
      jwk = keys.find((k) => k && k.kid === header.kid);
    } catch {
      /* fall through to unknown_key */
    }
  }
  if (!jwk) {
    return fail(401, 'unknown_key', 'The token was signed with an unknown key.');
  }

  let signatureValid = false;
  try {
    const publicKey = crypto.createPublicKey({ key: jwk as any, format: 'jwk' });
    signatureValid = crypto.verify('RSA-SHA256', signingInput, publicKey, signature);
  } catch {
    signatureValid = false;
  }
  if (!signatureValid) {
    return fail(401, 'invalid_signature', 'The token signature is invalid.');
  }

  if (typeof payload.exp !== 'number' || payload.exp * 1000 <= now - CLOCK_SKEW_MS) {
    return fail(401, 'token_expired', 'Your session has expired. Please sign in again.');
  }
  if (typeof payload.iat === 'number' && payload.iat * 1000 > now + CLOCK_SKEW_MS) {
    return fail(401, 'token_not_yet_valid', 'The token is not valid yet.');
  }
  const audienceOk = Array.isArray(payload.aud) ? payload.aud.includes(projectId) : payload.aud === projectId;
  if (!audienceOk) {
    return fail(401, 'invalid_audience', 'The token audience does not match this project.');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    return fail(401, 'invalid_issuer', 'The token issuer does not match this project.');
  }
  if (typeof payload.sub !== 'string' || payload.sub.trim().length === 0) {
    return fail(401, 'invalid_subject', 'The token has no subject.');
  }
  if (typeof payload.user_id === 'string' && payload.user_id !== payload.sub) {
    return fail(401, 'invalid_subject', 'The token subject is inconsistent.');
  }

  const email = typeof payload.email === 'string' ? payload.email.toLowerCase().trim() : '';
  return {
    ok: true,
    status: 200,
    reason: 'authorized',
    message: 'Token verified.',
    uid: payload.sub,
    email,
    emailVerified: payload.email_verified === true,
  };
}
