/**
 * Per-user authentication middleware.
 *
 * Establishes *who* is calling from the signed Firebase ID token. This is the
 * identity used to scope private data (e.g. the in-memory document cache) so that
 * one authenticated user can never read another user's document, extracted text,
 * or analysis by reusing the same document id or file name.
 *
 * Policy:
 *  - `optionalAuth`: if no `Authorization` header is present the request proceeds
 *    as anonymous (`req.auth = null`). If a header *is* present but the token is
 *    invalid, the request is rejected with 401 — we never silently downgrade a
 *    malformed credential to an anonymous request.
 *  - `requireAuth`: rejects anonymous requests with 401.
 *
 * The verified identity is derived exclusively from the token (`sub`/`email`).
 * Caller-supplied ids, roles, headers or body fields are ignored.
 */

import type { Request, Response, NextFunction } from 'express';
import {
  extractBearerToken,
  verifyFirebaseIdToken,
  type VerifyResult,
  type VerifyTokenOptions,
} from './firebaseAuth';

export interface RequestAuth {
  uid: string;
  email?: string;
  emailVerified?: boolean;
}

export interface AuthMiddlewareOptions {
  /** Override the verifier (used by tests to inject keys/clock). */
  verify?: (options: VerifyTokenOptions) => Promise<VerifyResult>;
  verifyOptions?: Omit<VerifyTokenOptions, 'idToken'>;
}

function fail(reason: VerifyResult['reason'], message: string): VerifyResult {
  return { ok: false, status: 401, reason, message };
}

async function resolveAuth(
  req: Request,
  options: AuthMiddlewareOptions
): Promise<{ present: boolean; result: VerifyResult }> {
  const idToken = extractBearerToken(req.headers.authorization);
  if (!idToken) {
    return { present: false, result: fail('missing_token', 'Authentication required.') };
  }

  const verify = options.verify || verifyFirebaseIdToken;
  try {
    const result = await verify({ ...options.verifyOptions, idToken });
    return { present: true, result };
  } catch (error) {
    console.error('[ClariAI] Token verification error:', error);
    return {
      present: true,
      result: fail('keys_unavailable', 'Unable to verify credentials right now. Please try again.'),
    };
  }
}

/**
 * Attaches the verified user (`req.auth`) when a valid bearer token is supplied.
 * Anonymous requests are allowed through with `req.auth = null`; malformed or
 * invalid tokens are rejected with 401.
 */
export function createOptionalAuthMiddleware(options: AuthMiddlewareOptions = {}) {
  return async function optionalAuth(req: Request, res: Response, next: NextFunction) {
    const { present, result } = await resolveAuth(req, options);

    if (!present) {
      (req as Request & { auth?: RequestAuth | null }).auth = null;
      return next();
    }

    if (!result.ok) {
      return res.status(result.status).json({ error: result.message, reason: result.reason });
    }

    (req as Request & { auth?: RequestAuth | null }).auth = {
      uid: result.uid as string,
      email: result.email,
      emailVerified: result.emailVerified,
    };
    return next();
  };
}

/**
 * Rejects anonymous requests. On success attaches the verified user to `req.auth`.
 */
export function createRequireAuthMiddleware(options: AuthMiddlewareOptions = {}) {
  return async function requireAuth(req: Request, res: Response, next: NextFunction) {
    const { present, result } = await resolveAuth(req, options);

    if (!present) {
      return res.status(401).json({
        error: 'Authentication required: no bearer token was provided.',
        reason: 'missing_token',
      });
    }

    if (!result.ok) {
      return res.status(result.status).json({ error: result.message, reason: result.reason });
    }

    (req as Request & { auth?: RequestAuth | null }).auth = {
      uid: result.uid as string,
      email: result.email,
      emailVerified: result.emailVerified,
    };
    return next();
  };
}
