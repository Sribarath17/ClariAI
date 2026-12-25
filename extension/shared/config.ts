// Default hosted ClariAI backend used by the browser extension.
// Build-time override (set by scripts/build-extension.js from the explicit
// CLARIAI_BACKEND_URL environment variable — never guessed):
declare const CLARIAI_BUILD_BACKEND_URL: string | undefined;

const BUILD_BACKEND =
  typeof CLARIAI_BUILD_BACKEND_URL === 'string' && CLARIAI_BUILD_BACKEND_URL
    ? CLARIAI_BUILD_BACKEND_URL.trim().replace(/\/+$/, '')
    : null;

export const PRODUCTION_BACKEND_URL = 'https://clariai-backend.onrender.com';

export function isPermittedBackendUrl(value: string): boolean {
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return Boolean(parsed.hostname);
    }
    if (parsed.protocol === 'http:') {
      return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    }
    return false;
  } catch {
    return false;
  }
}

// IMPORTANT: This must be the ClariAI server, NOT the origin of the visited website.
// Without an explicit value the extension would otherwise try to POST agreement text to
// whatever third-party site the user happens to be browsing.
export const DEFAULT_CLARIAI_API_BASE_URL =
  BUILD_BACKEND && isPermittedBackendUrl(BUILD_BACKEND)
    ? BUILD_BACKEND
    : PRODUCTION_BACKEND_URL;

// chrome.storage.local key that lets a user point the extension at a custom
// ClariAI instance (e.g. http://localhost:3000 while developing locally).
export const API_BASE_URL_STORAGE_KEY = 'clari_backend_url';

/**
 * Resolves the ClariAI backend base URL.
 * Priority: user override in chrome.storage.local -> compiled default.
 * No secrets are stored here; only the public API origin.
 */
export async function resolveApiBaseUrl(): Promise<string> {
  try {
    const stored = await chrome?.storage?.local?.get(API_BASE_URL_STORAGE_KEY);
    const override = stored?.[API_BASE_URL_STORAGE_KEY];
    if (override && typeof override === 'string') {
      const cleaned = override.trim().replace(/\/+$/, '');
      if (isPermittedBackendUrl(cleaned)) {
        return cleaned;
      }
    }
  } catch {
    // chrome.storage unavailable (e.g. running detection logic outside the extension)
  }
  return DEFAULT_CLARIAI_API_BASE_URL;
}

export const CLARIAI_CONFIG = {
  // Backend API URL (public ClariAI origin). Never derive this from window.location.
  API_BASE_URL: DEFAULT_CLARIAI_API_BASE_URL,

  // Confidence Threshold for triggering Corner Assistant
  CONFIDENCE_THRESHOLD: 70,

  // Debounce timing for DOM MutationObserver (ms)
  DEBOUNCE_MS: 350,

  // Max characters to extract to avoid oversized payloads
  MAX_EXTRACT_CHARS: 25000,

  // Minimum characters for a valid standalone agreement
  MIN_AGREEMENT_CHARS: 150,

  // Tagline
  TAGLINE: 'Understand Before You Agree.',
};
