/**
 * Base URL for backend API calls.
 *
 * - Local dev (Vite dev server + Express on :3000): empty → same-origin
 *   relative paths like '/api/chat'.
 * - Static hosting builds (e.g. GitHub Pages): set VITE_API_BASE_URL to the
 *   deployed backend origin at build time so AI endpoints keep working
 *   cross-origin (the backend must allow that origin in its CORS allowlist —
 *   see server.ts CORS_ALLOWED_ORIGINS).
 *
 * Written defensively (no dependency on vite/client ambient types) so it type
 * checks under the project tsconfig.
 */
type ImportMetaLike = { env?: Record<string, string | undefined> };

const envLike = import.meta as unknown as ImportMetaLike;

export const API_BASE: string = (envLike.env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');
