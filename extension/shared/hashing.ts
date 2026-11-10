/**
 * Fast, deterministic 32-bit FNV-1a hash algorithm for duplicate prevention.
 * Generates identical hashes for identical text content across page states.
 */
export function computeContentHash(content: string, url = ''): string {
  // Normalize whitespace and clean string
  const cleanUrl = url.split('#')[0].split('?')[0];
  const normalized = (cleanUrl + '::' + content.trim().replace(/\s+/g, ' ').toLowerCase()).slice(0, 10000);
  
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}
