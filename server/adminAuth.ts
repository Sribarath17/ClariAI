/**
 * Server-side authorization for administrative endpoints.
 *
 * Why this file exists
 * --------------------
 * `/api/admin/sync-knowledge` used to trust any caller. Frontend checks are not
 * security: an attacker can call the endpoint directly with curl. This module
 * verifies a Firebase ID token cryptographically (RS256 against Google's public
 * JWKS for the Firebase project) and then checks the *verified* token email
 * against the single authorized administrator allowlist.
 *
 * The cryptographic verification itself lives in `server/firebaseAuth.ts` so it
 * can be shared with per-user ownership checks (`server/userAuth.ts`). This file
 * adds only the admin allowlist policy on top of the verified identity.
 *
 * Design notes
 * ------------
 * - No secrets are needed: ID tokens are verified with Google's public JWKS
 *   (`securetoken@system.gserviceaccount.com`). We intentionally do NOT require
 *   a service account, and we do not add the heavy `firebase-admin` dependency.
 * - Never trust a caller-supplied email, role, localStorage value, header or URL
 *   parameter. Only the signed token payload is used.
 * - 401 = unauthenticated (missing / malformed / expired / bad signature /
 *   wrong issuer or audience). 403 = authenticated but not the authorized admin.
 */

import type { Request, Response, NextFunction } from 'express';
import {
  extractBearerToken,
  verifyFirebaseIdToken,
  type VerifyResult,
  type VerifyTokenOptions,
} from './firebaseAuth';

// Re-exported so existing callers/tests keep a single import surface.
export {
  extractBearerToken,
  fetchFirebaseJwks,
  clearJwksCache,
  type FirebaseJwk,
  type JwkSet,
  type VerifyReason,
  type VerifyResult,
} from './firebaseAuth';

/**
 * Single authorized administrator. MUST stay in sync with:
 * - `firestore.rules` -> isAdmin()
 * - `src/types/admin.ts` -> AUTHORIZED_ADMIN_EMAIL
 */
export const AUTHORIZED_ADMIN_EMAIL = 'sb9176478370@gmail.com';

export interface VerifyAdminTokenOptions extends VerifyTokenOptions {
  /** Override the authorized admin allowlist (tests). */
  adminEmail?: string;
}

function fail(status: 401 | 403, reason: VerifyResult['reason'], message: string): VerifyResult {
  return { ok: false, status, reason, message };
}

/**
 * Verifies a Firebase ID token and confirms it belongs to the authorized
 * administrator. Never throws for malformed/unauthorized input; always returns
 * a structured result so callers can map it to 401/403.
 */
export async function verifyAdminIdToken(options: VerifyAdminTokenOptions = {}): Promise<VerifyResult> {
  const { adminEmail = AUTHORIZED_ADMIN_EMAIL } = options;

  const result = await verifyFirebaseIdToken(options);
  if (!result.ok) {
    return result;
  }

  // ---- Authorization: verified admin allowlist ----
  if ((result.email || '') !== adminEmail.toLowerCase().trim()) {
    return fail(403, 'not_authorized_admin', 'This account is not authorized for administrative actions.');
  }
  if (result.emailVerified !== true) {
    return fail(403, 'email_not_verified', 'A verified email address is required.');
  }

  return {
    ...result,
    message: 'Authorized administrator.',
  };
}

// ---------------------------------------------------------------------------
// Express middleware
// ---------------------------------------------------------------------------

export interface RequireAdminOptions {
  /** Override the verifier (used by tests to inject keys/clock). */
  verify?: (options: VerifyAdminTokenOptions) => Promise<VerifyResult>;
  verifyOptions?: Omit<VerifyAdminTokenOptions, 'idToken'>;
}

/**
 * Express middleware that rejects any request without a valid admin ID token.
 * On success it attaches `{ uid, email }` to `req.admin` for auditing.
 */
export function createRequireAdminMiddleware(options: RequireAdminOptions = {}) {
  const verify = options.verify || verifyAdminIdToken;

  return async function requireAdmin(req: Request, res: Response, next: NextFunction) {
    const idToken = extractBearerToken(req.headers.authorization);
    let result: VerifyResult;
    try {
      result = await verify({ ...options.verifyOptions, idToken });
    } catch (error) {
      console.error('[ClariAI] Admin token verification error:', error);
      result = fail(401, 'keys_unavailable', 'Unable to verify credentials right now. Please try again.');
    }

    if (!result.ok) {
      return res.status(result.status).json({ error: result.message, reason: result.reason });
    }

    (req as Request & { admin?: { uid?: string; email?: string } }).admin = {
      uid: result.uid,
      email: result.email,
    };
    return next();
  };
}
