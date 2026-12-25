import {
  API_BASE_URL_STORAGE_KEY,
  DEFAULT_CLARIAI_API_BASE_URL,
  isPermittedBackendUrl,
} from '../shared/config';

/**
 * Options page: lets the user point the extension at their ClariAI backend.
 * Stored in chrome.storage.local (no secrets — the backend URL is a public origin).
 * Keeps the Options page open after Save/Reset with clear status feedback.
 */
function normalizeUrl(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

function setStatus(message: string, isError = false): void {
  const el = document.getElementById('status');
  if (!el) return;
  el.textContent = message;
  el.classList.remove('is-success', 'is-error');
  if (message) {
    el.classList.add(isError ? 'is-error' : 'is-success');
  }
}

function getBackendInputElement(): HTMLInputElement | null {
  return (document.getElementById('backend-url') ||
    document.getElementById('backend')) as HTMLInputElement | null;
}

function getStorageLocal(): chrome.storage.LocalStorageArea {
  const storage = (globalThis as any).chrome?.storage?.local;
  if (!storage) {
    throw new Error('Chrome extension storage API is unavailable in this context.');
  }
  return storage;
}

async function storageGet(key: string): Promise<Record<string, unknown>> {
  const storage = getStorageLocal();
  const result = await storage.get(key);
  const lastError = (globalThis as any).chrome?.runtime?.lastError;
  if (lastError) {
    throw new Error(lastError.message || 'Storage read failed.');
  }
  return (result || {}) as Record<string, unknown>;
}

async function storageSet(items: Record<string, unknown>): Promise<void> {
  const storage = getStorageLocal();
  await storage.set(items);
  const lastError = (globalThis as any).chrome?.runtime?.lastError;
  if (lastError) {
    throw new Error(lastError.message || 'Storage write failed.');
  }
}

async function storageRemove(key: string): Promise<void> {
  const storage = getStorageLocal();
  await storage.remove(key);
  const lastError = (globalThis as any).chrome?.runtime?.lastError;
  if (lastError) {
    throw new Error(lastError.message || 'Storage remove failed.');
  }
}

function notifyExtensionBackendUpdated(url: string): void {
  try {
    const runtime = (globalThis as any).chrome?.runtime;
    if (runtime?.sendMessage) {
      Promise.resolve(
        runtime.sendMessage({ type: 'CLARIAI_BACKEND_URL_UPDATED', url })
      ).catch(() => {
        /* service worker may be idle; chrome.storage.onChanged also handles updates */
      });
    }
  } catch {
    /* runtime messaging unavailable outside extension context */
  }
}

async function load(): Promise<void> {
  const input = getBackendInputElement();
  if (!input) return;
  try {
    const stored = await storageGet(API_BASE_URL_STORAGE_KEY);
    const override = stored?.[API_BASE_URL_STORAGE_KEY];
    if (typeof override === 'string' && isPermittedBackendUrl(override)) {
      input.value = normalizeUrl(override);
    } else {
      input.value = DEFAULT_CLARIAI_API_BASE_URL;
    }
  } catch (err: any) {
    input.value = DEFAULT_CLARIAI_API_BASE_URL;
    setStatus(
      `Could not load saved settings from storage: ${err?.message || 'unknown error'}. Using default backend URL.`,
      true
    );
  }
}

async function save(event?: Event): Promise<void> {
  if (event) event.preventDefault();
  const input = getBackendInputElement();
  if (!input) return;

  const url = normalizeUrl(input.value);

  if (!url) {
    setStatus('Please enter a ClariAI Backend URL.', true);
    input.focus();
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    setStatus('Please enter a valid URL starting with https:// or http://localhost.', true);
    input.focus();
    return;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    setStatus('Please enter a valid URL starting with https:// or http://localhost.', true);
    input.focus();
    return;
  }

  if (!isPermittedBackendUrl(url)) {
    setStatus(
      'Refusing to save: production backends must use https:// (plain http:// is only allowed for localhost or 127.0.0.1 development).',
      true
    );
    input.focus();
    return;
  }

  const saveBtn = document.getElementById('save') as HTMLButtonElement | null;
  if (saveBtn) saveBtn.disabled = true;

  try {
    await storageSet({ [API_BASE_URL_STORAGE_KEY]: url });
    input.value = url;
    notifyExtensionBackendUpdated(url);
    setStatus(`Settings saved successfully (${url}).`);
  } catch (err: any) {
    setStatus(`Could not save settings: ${err?.message || 'Chrome storage error'}`, true);
  } finally {
    if (saveBtn) saveBtn.disabled = false;
  }
}

async function reset(): Promise<void> {
  const input = getBackendInputElement();
  const resetBtn = document.getElementById('reset') as HTMLButtonElement | null;
  if (resetBtn) resetBtn.disabled = true;

  try {
    await storageRemove(API_BASE_URL_STORAGE_KEY);
    if (input) {
      input.value = DEFAULT_CLARIAI_API_BASE_URL;
    }
    notifyExtensionBackendUpdated(DEFAULT_CLARIAI_API_BASE_URL);
    setStatus(
      `Reset to default production backend (${DEFAULT_CLARIAI_API_BASE_URL}).`
    );
  } catch (err: any) {
    setStatus(`Could not reset settings: ${err?.message || 'Chrome storage error'}`, true);
  } finally {
    if (resetBtn) resetBtn.disabled = false;
  }
}

function initOptionsPage(): void {
  const form = document.getElementById('options-form');
  form?.addEventListener('submit', (e) => {
    void save(e);
  });

  // Fallback click handler in case button is triggered outside form submission.
  const saveBtn = document.getElementById('save');
  if (!form && saveBtn) {
    saveBtn.addEventListener('click', () => {
      void save();
    });
  }

  document.getElementById('reset')?.addEventListener('click', () => {
    void reset();
  });

  void load();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initOptionsPage);
} else {
  initOptionsPage();
}
