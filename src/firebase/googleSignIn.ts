import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  User,
} from 'firebase/auth';
import { auth, googleProvider } from './config';

/**
 * Centralized Google sign-in flow for ClariAI.
 *
 * Primary flow:  signInWithPopup (works in standalone browser tabs).
 * Fallback flow: signInWithRedirect + getRedirectResult when popups are
 *                blocked or unsupported (e.g. sandboxed preview iframes).
 * Last resort:   "Open ClariAI in a new tab" for embedded previews where
 *                neither popup nor redirect can complete.
 *
 * Security notes:
 * - Only error *codes* are ever logged; no tokens or credentials are stored
 *   or logged anywhere in this module.
 * - A user closing the popup is treated as information, never as a failure
 *   that grants access; no fallback identity is ever constructed here.
 */

/** sessionStorage flag marking an in-flight redirect sign-in (loop protection). */
const GOOGLE_REDIRECT_PENDING = 'clariai_google_redirect_pending';

/** Simple module-level mutex so overlapping clicks never open two flows. */
let signInAttemptInFlight = false;

/**
 * True when ClariAI runs inside an iframe (AI Studio preview / embeddings).
 * Wrapped in try/catch: reading window.top can throw cross-origin.
 */
export function isEmbeddedFrame(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    // Cross-origin access threw → the page is framed by a different origin.
    return true;
  }
}

/**
 * URL for opening ClariAI in its own (top-level) browser tab. Used as the
 * escape hatch in embedded previews where popup/redirect auth cannot run.
 */
export function standaloneTabHref(): string {
  try {
    const url = new URL(window.location.href);
    url.hash = '';
    url.search = '';
    return url.toString();
  } catch {
    return window.location.origin;
  }
}

/** Marker error so callers can distinguish "another attempt is running". */
function concurrentAttemptError(): Error & { code: string } {
  const err = new Error('A Google sign-in attempt is already in progress.') as Error & { code: string };
  err.code = 'auth/cancelled-popup-request';
  return err;
}

/**
 * Sign in with a Google popup. Throws the original Firebase error on failure
 * so callers can classify it (popup-blocked, unauthorized-domain, …).
 */
export async function attemptGooglePopupSignIn(): Promise<User> {
  if (signInAttemptInFlight) throw concurrentAttemptError();
  signInAttemptInFlight = true;
  try {
    const result = await signInWithPopup(auth, googleProvider);
    if (!result?.user || !result.user.email) {
      throw new Error('Google sign-in did not return a verified account.');
    }
    return result.user;
  } finally {
    signInAttemptInFlight = false;
  }
}

/**
 * Start the redirect-based sign-in. The page will navigate away to Google and
 * return to the app afterwards. Marks the flow in sessionStorage first so the
 * resumed page knows a redirect was expected (and will never auto-restart one,
 * preventing sign-in loops).
 */
export async function beginGoogleRedirectSignIn(): Promise<void> {
  if (signInAttemptInFlight) throw concurrentAttemptError();
  signInAttemptInFlight = true;
  try {
    try {
      sessionStorage.setItem(GOOGLE_REDIRECT_PENDING, '1');
    } catch {
      // sessionStorage unavailable → proceed anyway; loop safety still holds
      // because the pending flag is only used to *clear* state, never to auto-retry.
    }
    await signInWithRedirect(auth, googleProvider);
    // Navigation happens asynchronously from here; keep the mutex held.
  } catch (err) {
    signInAttemptInFlight = false;
    try {
      sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING);
    } catch {}
    throw err;
  }
}

let redirectResultResolved = false;

/**
 * Resolve the result of a redirect sign-in when the app boots. Returns the
 * signed-in Google user, or null when there was no redirect attempt (this is
 * NOT an authentication failure — e.g. a normal first visit).
 *
 * - Called at most once per page load (Firebase only allows one consumer).
 * - Always clears the pending flag so a failed redirect can never loop.
 */
export async function resolveGoogleRedirectResult(): Promise<User | null> {
  if (redirectResultResolved) return null;
  redirectResultResolved = true;

  let redirectWasPending = false;
  try {
    redirectWasPending = sessionStorage.getItem(GOOGLE_REDIRECT_PENDING) === '1';
  } catch {}

  // Explicitly clear the flag up-front: whatever happens below, the app must
  // never interpret stale pending state as "retry me" (loop protection).
  try {
    sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING);
  } catch {}

  if (!redirectWasPending) {
    // No redirect was started by ClariAI (normal page load) — skip work and
    // avoid a second getRedirectResult consumer on fast reloads.
    return null;
  }

  try {
    const result = await getRedirectResult(auth);
    if (result?.user?.email) return result.user;
    return null; // user cancelled on the Google side, or result already consumed
  } catch (err) {
    // Real failures (unauthorized-domain, operation-not-allowed, …) propagate
    // so the app can surface a concise warning without treating them as fatal.
    throw err;
  }
}

/** Preserve the original error code shape while adding a friendly message. */
export interface GoogleAuthIssue {
  /** Firebase auth error code, or 'unknown' for generic errors. */
  code: string;
  /** Non-technical, actionable copy for the login screen. */
  friendlyMessage: string;
  /** The popup flow was refused → offer redirect/new-tab actions. */
  popupEnvironmentIssue: boolean;
  /** The domain itself is not authorized → redirect/new-tab cannot help. */
  needsProjectConfigFix: boolean;
}

/** Dev-only diagnostic; logs error codes only, never tokens. */
export function logGoogleAuthError(err: unknown, context: string): string {
  const code = (err as { code?: string })?.code || 'unknown';
  const message = (err as { message?: string })?.message || String(err);
  if (import.meta.env.DEV) {
    console.error(`[ClariAI Auth] ${context}: ${code} — ${message}`);
  } else {
    console.error(`[ClariAI Auth] ${context}: ${code}`);
  }
  return code;
}

/**
 * Map Firebase auth error codes to clear, actionable user-facing copy.
 * Never leaks raw protocol details; keeps codes available in dev logs.
 */
export function describeGoogleAuthIssue(err: unknown): GoogleAuthIssue {
  const code = (err as { code?: string })?.code || String((err as { message?: string })?.message || err);
  switch (code) {
    case 'auth/popup-blocked':
      return {
        code,
        friendlyMessage:
          'Your browser blocked the sign-in window. You can continue securely in this tab.',
        popupEnvironmentIssue: true,
        needsProjectConfigFix: false,
      };
    case 'auth/operation-not-supported-in-this-environment':
      return {
        code,
        friendlyMessage:
          "Sign-in windows can't open inside this embedded preview. Continue in this tab, or open ClariAI in a new browser tab.",
        popupEnvironmentIssue: true,
        needsProjectConfigFix: false,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        friendlyMessage: 'The sign-in window was closed before finishing. When you are ready, try again.',
        popupEnvironmentIssue: false,
        needsProjectConfigFix: false,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        friendlyMessage: 'Another sign-in window was already open. Please try again once it is closed.',
        popupEnvironmentIssue: false,
        needsProjectConfigFix: false,
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        friendlyMessage:
          'This website address needs to be authorized in the project\u2019s authentication settings before Google sign-in can work here.',
        popupEnvironmentIssue: false,
        needsProjectConfigFix: true,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        friendlyMessage:
          'Google sign-in is temporarily unavailable. Please try again.',
        popupEnvironmentIssue: false,
        needsProjectConfigFix: true,
      };
    case 'auth/auth-domain-config-required':
    case 'auth/invalid-api-key':
      return {
        code,
        friendlyMessage:
          "ClariAI's sign-in configuration looks incorrect. The app owner needs to verify the authentication settings.",
        popupEnvironmentIssue: false,
        needsProjectConfigFix: true,
      };
    case 'auth/network-request-failed':
      return {
        code,
        friendlyMessage:
          'A network problem interrupted sign-in. Check your connection and try again.',
        popupEnvironmentIssue: false,
        needsProjectConfigFix: false,
      };
    default:
      return {
        code,
        friendlyMessage: 'Google sign-in is temporarily unavailable. Please try again.',
        popupEnvironmentIssue: false,
        needsProjectConfigFix: false,
      };
  }
}
