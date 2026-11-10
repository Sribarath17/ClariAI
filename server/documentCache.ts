/**
 * Per-user in-memory cache of uploaded documents.
 *
 * Security model
 * --------------
 * The cache is an optimization: it lets a signed-in user ask follow-up questions
 * about a large upload without re-sending the file every time. It must never let
 * a caller read a document they do not own.
 *
 * - Every entry records the **verified** Firebase `uid` of its owner (`ownerId`).
 * - Keys are namespaced by owner (`ownerId` + document id/file name), and every
 *   read re-checks `entry.ownerId === ownerId` (defense in depth, so a key change
 *   alone is never the only protection).
 * - Entries with no verified owner are **never stored**. Anonymous requests may
 *   still use inline document text for a single request, but they can neither
 *   populate nor read this shared cache.
 *
 * Never trust a client-supplied user id: `ownerId` must come from the verified
 * token (`req.auth.uid`), never from the request body.
 */

export interface CachedDocument {
  id: string;
  name: string;
  category: string;
  text: string;
  fileBase64?: string;
  mimeType?: string;
  cachedAt: number;
  /** Verified Firebase uid of the owner. Empty string = not cacheable. */
  ownerId: string;
}

// Bounds memory use / limits the blast radius of a compromised or spammy account.
export const MAX_CACHED_DOCUMENTS = 500;

const documentServerCache = new Map<string, CachedDocument>();

function scopedKey(ownerId: string, id: string): string {
  // NUL can never appear in a Firebase uid or a normal document id/name, so it
  // safely separates the namespace from the identifier.
  return `${ownerId}\u0000${id}`;
}

function pruneIfNeeded(): void {
  if (documentServerCache.size <= MAX_CACHED_DOCUMENTS) return;
  const oldestFirst = [...documentServerCache.entries()].sort(
    (a, b) => a[1].cachedAt - b[1].cachedAt
  );
  const overflow = documentServerCache.size - MAX_CACHED_DOCUMENTS;
  for (let i = 0; i < overflow; i += 1) {
    documentServerCache.delete(oldestFirst[i][0]);
  }
}

/**
 * Returns the cached document only when it exists *and* is owned by `ownerId`.
 * Anonymous callers (`ownerId` falsy) always receive `undefined`.
 */
export function getCachedDocument(
  ownerId: string | null | undefined,
  id: string | null | undefined
): CachedDocument | undefined {
  if (!ownerId || !id) return undefined;
  const entry = documentServerCache.get(scopedKey(ownerId, id));
  if (!entry || entry.ownerId !== ownerId) return undefined;
  return entry;
}

/**
 * Stores a document under its owner's namespace. Entries without a verified
 * owner are ignored so unauthenticated requests cannot create shared entries.
 */
export function setCachedDocument(entry: CachedDocument): void {
  if (!entry.ownerId) return;
  documentServerCache.set(scopedKey(entry.ownerId, entry.id), entry);
  if (entry.name) {
    documentServerCache.set(scopedKey(entry.ownerId, entry.name), entry);
  }
  pruneIfNeeded();
}

/** Clears the whole cache. Used by tests. */
export function clearDocumentCache(): void {
  documentServerCache.clear();
}

/** Current number of stored keys (tests / diagnostics). */
export function documentCacheSize(): number {
  return documentServerCache.size;
}
