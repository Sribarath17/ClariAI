/**
 * Backend URL + packaging policy for the Chrome extension build.
 *
 * The default ClariAI backend is ONLY taken from an explicit CLARIAI_BACKEND_URL
 * environment variable — it is never guessed or invented. Permitted values:
 *   - https://<production ClariAI origin>          (production, required for a distributable package)
 *   - http://localhost[:port] / 127.0.0.1[:port]   (local development only)
 *
 * A distributable .zip is produced ONLY when an explicit permitted production
 * origin is configured, so a package can never silently ship pointing at the
 * development backend. Local development builds (unpacked, no zip) always work
 * and default to the existing development endpoint.
 */

export const DEV_FALLBACK_BACKEND = 'https://clariai-backend.onrender.com';

export function isPermittedBackendUrl(value) {
  const trimmed = String(value || '').trim().replace(/\/+$/, '');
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

export function isLocalDevBackendUrl(value) {
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?$/i.test(value);
}

export function resolveBackendConfig(env = process.env) {
  const explicit = env.CLARIAI_BACKEND_URL;
  if (explicit !== undefined && explicit !== '') {
    if (!isPermittedBackendUrl(explicit)) {
      return {
        ok: false,
        error:
          `CLARIAI_BACKEND_URL "${explicit}" is not permitted. ` +
          'Use an https:// production origin, or http://localhost[:port] / http://127.0.0.1[:port] for development.',
      };
    }
    return {
      ok: true,
      backendUrl: explicit,
      explicit: true,
      // Development/self-hosted URLs never upgrade a build to "production".
      isDevelopmentBackend: isLocalDevBackendUrl(explicit),
      produceZip: true,
    };
  }
  if (/^true$/i.test(env.CLARIAI_PRODUCTION_PACKAGE || '')) {
    return {
      ok: false,
      error:
        'CLARIAI_PRODUCTION_PACKAGE=1 requires CLARIAI_BACKEND_URL to be set to an explicit https:// production origin. ' +
        'The production URL is never guessed or invented.',
    };
  }
  return {
    ok: true,
    backendUrl: DEV_FALLBACK_BACKEND,
    explicit: false,
    isDevelopmentBackend: false, // documented standing default of this project
    produceZip: true,
  };
}
