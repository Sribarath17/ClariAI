import { API_BASE_URL_STORAGE_KEY, DEFAULT_CLARIAI_API_BASE_URL } from '../shared/config';

/**
 * Options page: lets the user point the extension at their ClariAI backend.
 * Stored in chrome.storage.local (no secrets — the backend URL is a public origin).
 */
function normalizeUrl(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

function setStatus(message: string, isError = false): void {
  const el = document.getElementById('status');
  if (!el) return;
  el.textContent = message;
  el.style.color = isError ? '#fca5a5' : '#6ee7b7';
}

function getBackendInputElement(): HTMLInputElement | null {
  return (document.getElementById('backend-url') || document.getElementById('backend')) as HTMLInputElement | null;
}

async function load(): Promise<void> {
  const input = getBackendInputElement();
  if (!input) return;
  try {
    const stored = await chrome.storage.local.get(API_BASE_URL_STORAGE_KEY);
    const override = stored?.[API_BASE_URL_STORAGE_KEY] as string | undefined;
    input.value = override || DEFAULT_CLARIAI_API_BASE_URL;
  } catch {
    input.value = DEFAULT_CLARIAI_API_BASE_URL;
  }
}

async function save(): Promise<void> {
  const input = getBackendInputElement();
  if (!input) return;
  const url = normalizeUrl(input.value);

  if (!/^https?:\/\/.+/i.test(url)) {
    setStatus('Please enter a valid URL starting with http:// or https://', true);
    return;
  }

  // Accept only HTTPS origins — or localhost/127.0.0.1 over http for
  // local development. Arbitrary http:// origins would silently send
  // detected agreement text over an unencrypted connection.
  const isLocalhost = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/i.test(url);
  if (!/^https:\/\//i.test(url) && !isLocalhost) {
    setStatus(
      'Refusing to save: production backends must use https:// (plain http:// is only allowed for localhost/127.0.0.1 development).',
      true
    );
    return;
  }

  try {
    await chrome.storage.local.set({ [API_BASE_URL_STORAGE_KEY]: url });
    input.value = url;
    setStatus('Saved. Reload any open tabs for the change to apply.');
  } catch (err: any) {
    setStatus('Could not save settings: ' + (err?.message || 'unknown error'), true);
  }
}

async function reset(): Promise<void> {
  try {
    await chrome.storage.local.remove(API_BASE_URL_STORAGE_KEY);
    await load();
    setStatus('Reset to the default ClariAI backend.');
  } catch (err: any) {
    setStatus('Could not reset settings: ' + (err?.message || 'unknown error'), true);
  }
}

document.getElementById('save')?.addEventListener('click', save);
document.getElementById('reset')?.addEventListener('click', reset);
load();
