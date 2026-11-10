/**
 * One-time handoff tokens for "Open in Full ClariAI App" from the browser extension.
 *
 * Security model (matches the existing architecture in server/adminAuth.ts and
 * server/chatContext.ts: server-derived state only, never client-supplied identity):
 *
 * - The extension POSTs the extracted agreement text (explicit user action).
 * - The server issues a cryptographically random, single-use, short-lived token
 *   (crypto.randomBytes, 10-minute TTL, deleted on first redemption).
 * - ONLY the opaque token travels in the URL — never the agreement text,
 *   never API keys, never Firebase tokens.
 * - The app redeems the token via GET; after redemption the token is dead
 *   (replay attempts return 404).
 * - The token grants no identity, no role, no administrator access — it only
 *   releases the exact document payload the extension uploaded for it.
 * - In-memory storage only: everything is transient and lost on restart,
 *   minimizing sensitive data retention by design.
 */

import * as crypto from 'crypto';

export interface HandoffPayload {
  title: string;
  text: string;
  sourceUrl: string;
}

interface HandoffEntry extends HandoffPayload {
  expiresAt: number;
  redeemedAt: number | null;
}

const TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ENTRIES = 200;
const MAX_TITLE_CHARS = 300;
const MAX_TEXT_CHARS = 50000; // extension extractions are far below this
const MAX_SOURCE_URL_CHARS = 2048;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_PER_WINDOW = 10;

const handoffStore = new Map<string, HandoffEntry>();
const issuerTimestamps = new Map<string, number[]>();

export const HANDOFF_TOKEN_TTL_MS = TOKEN_TTL_MS;

function isValidHttpUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    // eslint-disable-next-line no-new
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

export interface CreateHandoffResult {
  ok: boolean;
  status: number;
  error?: string;
  token?: string;
  expiresInMs?: number;
}

/**
 * Issues a new one-time handoff token.
 * `rateWindow` injection keeps the issuer testable.
 */
export function createHandoffToken(
  payload: HandoffPayload,
  rateLimitKey: string = 'default',
  now: number = Date.now()
): CreateHandoffResult {
  const rawTitle = typeof payload?.title === 'string' ? payload.title.trim() : '';
  const rawText = typeof payload?.text === 'string' ? payload.text : '';
  const rawSourceUrl = typeof payload?.sourceUrl === 'string' ? payload.sourceUrl.trim() : '';

  if (rawText.trim().length < 50) {
    return { ok: false, status: 400, error: 'Meaningful agreement text (min 50 chars) is required for handoff' };
  }
  if (rawText.length > MAX_TEXT_CHARS) {
    return { ok: false, status: 413, error: 'Agreement text exceeds handoff size limit (50000 chars)' };
  }
  if (rawTitle.length > MAX_TITLE_CHARS) {
    return { ok: false, status: 400, error: 'Agreement title exceeds handoff size limit' };
  }
  if (rawSourceUrl && !isValidHttpUrl(rawSourceUrl)) {
    return { ok: false, status: 400, error: 'sourceUrl must be a valid http(s) URL' };
  }

  // Simple in-memory rate limiting per issuer (extension-originated requests share one key).
  const timestamps = (issuerTimestamps.get(rateLimitKey) || []).filter(
    (t) => now - t < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX_PER_WINDOW) {
    return { ok: false, status: 429, error: 'Too many handoff requests. Please try again shortly.' };
  }
  timestamps.push(now);
  issuerTimestamps.set(rateLimitKey, timestamps);

  // Evict expired + oversize entries before admitting a new one.
  for (const [key, entry] of handoffStore) {
    if (entry.expiresAt <= now) handoffStore.delete(key);
  }
  while (handoffStore.size >= MAX_ENTRIES) {
    const oldest = [...handoffStore.entries()].sort((a, b) => a[1].expiresAt - b[1].expiresAt)[0];
    if (!oldest) break;
    handoffStore.delete(oldest[0]);
  }

  const token = crypto.randomBytes(32).toString('hex');
  handoffStore.set(token, {
    title: rawTitle || 'Detected Agreement',
    text: rawText,
    sourceUrl: rawSourceUrl,
    expiresAt: now + TOKEN_TTL_MS,
    redeemedAt: null,
  });

  return { ok: true, status: 200, token, expiresInMs: TOKEN_TTL_MS };
}

export interface RedeemHandoffResult {
  ok: boolean;
  status: number;
  error?: string;
  payload?: HandoffPayload;
}

/**
 * Redeems a token at-most-once. Valid shapes: 64 hex chars.
 * Unknown/invalid/expired/replayed tokens all return non-ok (404 or 410 for expired).
 */
export function redeemHandoffToken(token: string, now: number = Date.now()): RedeemHandoffResult {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
    return { ok: false, status: 400, error: 'Invalid handoff token format' };
  }
  const entry = handoffStore.get(token);
  if (!entry) {
    // Covers spoofed tokens AND successfully-redeemed (replayed) tokens identically.
    return { ok: false, status: 404, error: 'Handoff token not found or already used' };
  }
  if (entry.redeemedAt !== null) {
    return { ok: false, status: 404, error: 'Handoff token already used' };
  }
  if (entry.expiresAt <= now) {
    handoffStore.delete(token);
    return { ok: false, status: 410, error: 'Handoff token expired' };
  }

  // Single-use: delete immediately so a concurrent replay cannot read it twice.
  handoffStore.delete(token);

  return {
    ok: true,
    status: 200,
    payload: {
      title: entry.title,
      text: entry.text,
      sourceUrl: entry.sourceUrl,
    },
  };
}

/** Test/utility only. */
export function clearHandoffStore(): void {
  handoffStore.clear();
  issuerTimestamps.clear();
}

export function handoffStoreSize(): number {
  return handoffStore.size;
}
