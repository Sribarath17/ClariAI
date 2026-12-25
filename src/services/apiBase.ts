/**
 * Base URL resolution for ClariAI backend API calls.
 *
 * - Full-stack Node/Express deployment (local `npm run dev` / `npm start` or
 *   self-hosted): returns '' so relative `/api/...` routes hit same-origin.
 * - Static hosting (e.g. GitHub Pages): uses `VITE_API_BASE_URL` if provided at
 *   build time, or a validated user-configured backend URL saved in localStorage
 *   via Settings -> Backend Connection.
 *
 * Security: only `https://...` origins or `http://localhost[:port]` /
 * `http://127.0.0.1[:port]` are permitted; arbitrary plain-HTTP external URLs
 * and non-HTTP(S) schemes are rejected.
 */

type ImportMetaLike = { env?: Record<string, string | undefined> };

const STORAGE_KEY = 'clari_api_base_url';
const envLike = import.meta as unknown as ImportMetaLike;
const ENV_API_BASE = (envLike.env?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export function isPermittedBackendOrigin(value: string): boolean {
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!trimmed) return true; // empty means same-origin
  return (
    /^https:\/\/[a-z0-9.-]+(:\d+)?(\/.*)?$/i.test(trimmed) ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(trimmed)
  );
}

export function getStoredApiBase(): string {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || '';
    const cleaned = raw.trim().replace(/\/+$/, '');
    if (cleaned && isPermittedBackendOrigin(cleaned)) {
      return cleaned;
    }
  } catch {
    /* localStorage unavailable */
  }
  return '';
}

export function setApiBaseOverride(url: string): { ok: boolean; error?: string; value: string } {
  const cleaned = url.trim().replace(/\/+$/, '');
  if (!isPermittedBackendOrigin(cleaned)) {
    return {
      ok: false,
      error: 'Use an https:// server URL, or http://localhost[:port] / http://127.0.0.1[:port] for local runs.',
      value: getApiBase(),
    };
  }
  try {
    if (cleaned) {
      localStorage.setItem(STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    /* ignore storage error */
  }
  return { ok: true, value: getApiBase() };
}

export function getApiBase(): string {
  return getStoredApiBase() || (isPermittedBackendOrigin(ENV_API_BASE) ? ENV_API_BASE : '');
}

export function isStaticOnlyHost(): boolean {
  if (typeof window === 'undefined') return false;
  return /\.github\.io$/i.test(window.location.hostname) && !getApiBase();
}

export async function checkBackendHealth(customUrl?: string): Promise<{
  ok: boolean;
  geminiConfigured?: boolean;
  error?: string;
}> {
  const base = (customUrl !== undefined ? customUrl : getApiBase()).trim().replace(/\/+$/, '');
  if (customUrl !== undefined && !isPermittedBackendOrigin(base)) {
    return { ok: false, error: 'Invalid backend URL scheme.' };
  }
  try {
    const res = await fetch(`${base}/api/health`, { method: 'GET' });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return { ok: false, error: `Backend returned HTTP ${res.status}.` };
    }
    const data = await res.json();
    return { ok: Boolean(data?.ok), geminiConfigured: Boolean(data?.geminiConfigured) };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Unable to reach ClariAI backend.' };
  }
}

export const API_BASE: string = getApiBase();
