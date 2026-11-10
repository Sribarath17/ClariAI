/**
 * Lightweight in-memory rate limiting for expensive AI endpoints.
 *
 * Why: `/api/chat`, `/api/analyze-document`, `/api/agreement/analyze`,
 * `/api/compare-documents` and `/api/chat-stream` each trigger a paid Gemini
 * request. Without a limit, one actor can drive unbounded API cost or exhaust
 * the shared quota for everyone else (the same 429 the models already suffer).
 *
 * Design: fixed-window counter keyed by the *verified* Firebase uid when the
 * caller is authenticated, otherwise by request IP. State is process-local —
 * acceptable for the single-instance deployment model of this server; it is
 * deliberately cheap (no external storage) and must never reject ordinary
 * human use (limits are deliberately generous above interactive rates).
 */

interface WindowCounter {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, WindowCounter>();

/** Periodic sweep so short-lived attack spikes don't keep memory allocated. */
const SWEEP_INTERVAL_MS = 5 * 60 * 1000;
let lastSweep = Date.now();

export interface RateLimitOptions {
  /** Requests allowed per window. */
  max: number;
  /** Window length in ms. */
  windowMs: number;
}

function sweep(now: number): void {
  if (now - lastSweep < SWEEP_INTERVAL_MS) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function isRateLimited(
  key: string,
  options: RateLimitOptions,
  now = Date.now()
): { limited: boolean; retryAfterSeconds: number } {
  sweep(now);
  const identity = key || 'anonymous';
  let counter: WindowCounter | undefined = buckets.get(identity);

  if (!counter || counter.resetAt <= now) {
    // Reuse the previous object's slot in the map to avoid churn.
    counter = { count: 0, resetAt: now + options.windowMs };
    buckets.set(identity, counter);
  }

  counter.count += 1;
  if (counter.count > options.max) {
    return {
      limited: true,
      retryAfterSeconds: Math.max(1, Math.ceil((counter.resetAt - now) / 1000)),
    };
  }
  return { limited: false, retryAfterSeconds: 0 };
}

/** Test/utility: clear all counters. */
export function clearRateLimitCounters(): void {
  buckets.clear();
}

/** Diagnostics: count of active buckets (tests / ops). */
export function rateLimitBucketCount(): number {
  return buckets.size;
}
