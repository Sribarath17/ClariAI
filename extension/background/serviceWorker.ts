import { DetectedAgreement } from '../shared/types';
import { API_BASE_URL_STORAGE_KEY, resolveApiBaseUrl } from '../shared/config';

// Manifest V3 Background Service Worker
chrome.runtime.onInstalled.addListener(() => {
  console.log('ClariAI Automatic Agreement Detector Service Worker installed.');
});

// Immediately drop cached AI results whenever the backend URL is changed in Options
// so subsequent analyses, chat asks, and handoffs talk to the newly saved backend.
chrome.storage?.onChanged?.addListener((changes, areaName) => {
  if (areaName === 'local' && changes[API_BASE_URL_STORAGE_KEY]) {
    completedAI.clear();
    inFlightAI.clear();
  }
});

// ---------------------------------------------------------------------------
// Consent-based PDF analysis ("Analyze this PDF with ClariAI").
//
// Chrome's PDF viewer is privileged and content scripts cannot read its DOM,
// so PDF text extraction only happens after the user explicitly asks for it
// (toolbar icon on a PDF page, or the on-page pill). Extraction runs in a
// dedicated offscreen document (extension/offscreen/pdf.html + pdf.js), the
// text is POSTed to the trusted ClariAI backend, and ONLY a single-use
// handoff token is placed in the URL the user is sent to. On any failure the
// flow degrades to the existing manual-upload path — never synthetic text.
// ---------------------------------------------------------------------------
const PDF_PARSE_TIMEOUT_MS = 45000;
const MAX_HANDOFF_TEXT_CHARS = 50000;

const offscreenApi = (globalThis as any).chrome?.offscreen;

const pendingPdfParses = new Map<string, { resolve: (t: string) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();

async function ensureOffscreenDocument(): Promise<void> {
  if (!offscreenApi) {
    throw new Error('PDF parsing is not supported by this browser');
  }
  try {
    if (await offscreenApi.hasDocument()) return;
  } catch {
    /* hasDocument may be unimplemented; fall through to create */
  }
  await offscreenApi.createDocument({
    url: 'offscreen/pdf.html',
    reasons: ['DOM_PARSER'],
    justification: 'Text extraction from a user-approved PDF agreement for analysis by ClariAI',
  });
  // Give the module a moment to register its listener — a parse request sent
  // before it loads would be dropped silently.
  await new Promise((r) => setTimeout(r, 300));
}

function looksLikePdfUrl(url: string): boolean {
  try {
    const path = new URL(url).pathname.toLowerCase();
    return /\.pdf(\?|#|$)/.test(path) ? true : false;
  } catch {
    return false;
  }
}

function pdfTitleFromUrl(url: string): string {
  try {
    const path = decodeURIComponent(new URL(url).pathname);
    const name = path.split('/').filter(Boolean).pop() || 'PDF Agreement';
    return /\.pdf$/i.test(name) ? name.replace(/\.pdf$/i, '') : name || 'PDF Agreement';
  } catch {
    return 'PDF Agreement';
  }
}

/**
 * Waits until the offscreen document's parser module is actually listening.
 * PING handshake with reply — unlike a blind send, this proves the endpoint
 * is live; without it a too-early parse request is silently dropped.
 */
async function ensureOffscreenReady(timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await chrome.runtime.sendMessage({
        target: 'offscreen',
        type: 'CLARIAI_PDF_PING',
      });
      if (res?.received) return; // parser module is up
    } catch {
      /* document not ready yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('The PDF parser failed to start — try again, or upload the file in the ClariAI app');
}

function parsePdfOffscreen(url: string): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const id = `pdf-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
    const timer = setTimeout(() => {
      pendingPdfParses.delete(id);
      reject(new Error('PDF parsing timed out — try again, or upload the file in the ClariAI app'));
    }, PDF_PARSE_TIMEOUT_MS);
    pendingPdfParses.set(id, { resolve, reject, timer });

    // Robust cold-start: MV3 gives no delivery guarantee for a message sent
    // while the offscreen document is still importing the ~860 KB pdf.js
    // module — a blind send is silently dropped (observed in real browser
    // testing). A PING handshake explicitly waits until the parser module
    // answers; only then is the parse request sent. Fast, honest failure if
    // it never comes up (error surfaces instead of a silent 45s timeout).
    (async () => {
      await ensureOffscreenDocument();
      await ensureOffscreenReady();
      chrome.runtime
        .sendMessage({ target: 'offscreen', type: 'CLARIAI_PARSE_PDF', id, url })
        .catch?.(() => {});
    })().catch((err) => {
      clearTimeout(timer);
      pendingPdfParses.delete(id);
      reject(err instanceof Error ? err : new Error(String(err)));
    });
  });
}

/** Consent pipeline: fetch+parse (offscreen) → handoff token → app URL. */
export async function analyzePdfAndOpenApp(
  rawUrl: string,
  opener?: (appUrl: string) => void
): Promise<{ ok: boolean; openedInApp: boolean; error?: string; appUrl?: string }> {
  try {
    const text = (await parsePdfOffscreen(rawUrl)).slice(0, MAX_HANDOFF_TEXT_CHARS);
    const baseUrl = await resolveApiBaseUrl();
    const res = await fetch(`${baseUrl}/api/agreement/handoff`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: pdfTitleFromUrl(rawUrl),
        text,
        sourceUrl: rawUrl,
      }),
    });
    if (!res.ok) {
      throw new Error(`ClariAI backend responded with ${res.status}`);
    }
    const data = await parseBackendJson(res);
    if (!data?.handoffToken) {
      throw new Error('Handoff token missing in backend response');
    }
    const appUrl = `${baseUrl}/?handoff=${data.handoffToken}&action=view-detected`;
    if (opener) opener(appUrl);
    return { ok: true, openedInApp: Boolean(opener), appUrl };
  } catch (err) {
    return {
      ok: false,
      openedInApp: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

// Test hook (browser tooling drives the exact production function; not used by
// any UI path — the toolbar click and pill both route through it).
(globalThis as any).__clariaiAnalyzePdf = analyzePdfAndOpenApp;

function releaseOffscreen(): void {
  try {
    offscreenApi?.closeDocument();
  } catch {
    /* no offscreen document alive */
  }
}

// Toolbar icon click: if the active tab IS a PDF, offer the consent flow.
// The click itself is the user's explicit authorization for text extraction.
chrome.action.onClicked.addListener((tab) => {
  const url = tab?.url || '';
  if (!looksLikePdfUrl(url)) return; // not a PDF: toolbar click is a no-op
  analyzePdfAndOpenApp(url, (appUrl) => {
    try {
      chrome.tabs.create({ url: appUrl, index: (tab.index ?? 0) + 1 });
    } catch {
      /* tab creation failed; the response already carries the app URL */
    }
  }).then(async (result) => {
    if (result.ok) {
      releaseOffscreen();
      return;
    }
    // Honest failure path: never fabricate analysis. Surface the real reason
    // via the badge and open the app's manual upload/analysis pipeline.
    if (tab?.id) {
      try {
        chrome.action.setBadgeText({ tabId: tab.id, text: 'PDF!' });
        chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: '#f43f5e' });
      } catch {
        /* tab may already be gone */
      }
    }
    try {
      const baseUrl = await resolveApiBaseUrl();
      chrome.tabs.create({ url: `${baseUrl}/?action=view-detected` });
    } catch {
      /* ignore */
    }
  });
});

// ---------------------------------------------------------------------------
// Single-flight + short-lived result cache for AI calls, keyed by agreement
// content hash. The same agreement that appears both in the main page AND in
// an embedded frame (or in several frames) must produce ONE AI request, not
// one per frame. Cached results expire so a failed/changed document can be
// re-analyzed intentionally.
// ---------------------------------------------------------------------------
/**
 * Parses a backend JSON response defensively. Cloud hosts commonly answer a
 * dead/misrouted API path with the site's HTML index (status 200 + `<!doctype`),
 * which previously surfaced as a cryptic "Unexpected token '<'" error. This
 * turns that into an actionable message pointing at the Options page.
 */
async function parseBackendJson(res: Response): Promise<any> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('json')) {
    const snippet = (await res.text()
      .then((t) => t.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80))
      .catch(() => '')) || 'empty response';
    throw new Error(
      `The configured Backend URL is not answering with the ClariAI API (it returned a web page: "${snippet}..."). ` +
      'Open the ClariAI extension Options and set Backend URL to your ClariAI server (e.g. http://localhost:3000), then Retry.'
    );
  }
  return res.json();
}

/**
 * Perform a JSON POST to the ClariAI backend. The service worker has the host
 * permissions, so this is the privileged place for cross-origin requests.
 */
async function postToBackend(path: string, body: any): Promise<any> {
  const baseUrl = await resolveApiBaseUrl();
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`ClariAI backend responded with ${res.status}`);
  }
  return parseBackendJson(res);
}

// ---------------------------------------------------------------------------
// Single-flight + short-lived result cache for AI calls, keyed by agreement
// content hash. The same agreement that appears both in the main page AND in
// an embedded frame (or in several frames) must produce ONE AI request, not
// one per frame. Cached results expire so a failed/changed document can be
// re-analyzed intentionally.
// ---------------------------------------------------------------------------
const AI_RESULT_TTL_MS = 5 * 60 * 1000; // 5 minutes
const AI_RESULT_CACHE_MAX = 24;

const inFlightAI = new Map<string, Promise<any>>();
/**
 * Deduplicates concurrent identical AI requests WITHOUT caching results: the
 * promise is only kept while the request is in-flight. Used for "ask" flows
 * where a retried question must produce a fresh answer, unlike one-time
 * structured analyses (`runAICached`).
 */
async function runAISingleFlight(
  key: string,
  work: () => Promise<any>
): Promise<any> {
  const running = inFlightAI.get(key);
  if (running) return running;

  const promise = work()
    .catch((err) => {
      inFlightAI.delete(key);
      throw err;
    })
    .finally(() => {
      // Only clear if this attempt is still the registered one, so a newer
      // re-issue of the same key is never cancelled by an older completion.
      if (inFlightAI.get(key) === promise) inFlightAI.delete(key);
    });

  inFlightAI.set(key, promise);
  return promise;
}

const completedAI = new Map<string, { data: any; expiresAt: number }>();

function aiCacheKey(kind: 'analyze' | 'ask', agreementHash: string, extra: string): string {
  return `${kind}::${agreementHash}::${extra}`;
}

async function runAICached(
  key: string,
  work: () => Promise<any>
): Promise<any> {
  const now = Date.now();
  const cached = completedAI.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const running = inFlightAI.get(key);
  if (running) return running;

  const promise = work()
    .then((data) => {
      completedAI.set(key, { data, expiresAt: Date.now() + AI_RESULT_TTL_MS });
      // Prune oldest completed entries beyond the cap.
      if (completedAI.size > AI_RESULT_CACHE_MAX) {
        const oldest = [...completedAI.entries()].sort(
          (a, b) => a[1].expiresAt - b[1].expiresAt
        )[0];
        if (oldest) completedAI.delete(oldest[0]);
      }
      inFlightAI.delete(key);
      return data;
    })
    .catch((err) => {
      inFlightAI.delete(key);
      throw err;
    });

  inFlightAI.set(key, promise);
  return promise;
}

/**
 * Durable relay: the top frame's content script registers at document_idle —
 * often AFTER the first broadcast — so the message is stored in per-tab session
 * storage and PULLED via GET_FRAME_RELAY once the top frame registers. A short
 * retry loop covers the common case; the pull covers the race reliably.
 */
async function relayAgreementToTopFrame(tabId: number | undefined, agreement: unknown): Promise<void> {
  if (!tabId) return;
  try {
    await chrome.storage.session.set({
      [`clariai_relay_${tabId}`]: { agreement, ts: Date.now() },
    });
  } catch { /* session quota/failure — retries still run */ }
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const ack: any = await chrome.tabs.sendMessage(tabId, {
        type: 'AGREEMENT_DISPLAY_IN_FRAME',
        payload: agreement,
      });
      if ((ack as any)?.rendered) break; // top frame got it
    } catch {
      /* not listening yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
}

/** One-time pull of a stored frame relay (30s TTL). */
async function respondFrameRelay(tabId: number, key: string): Promise<unknown> {
  const store = await chrome.storage.session.get(key);
  const record: any = store?.[key];
  if (record?.agreement && Date.now() - Number(record.ts) < 30_000) {
    await chrome.storage.session.remove(key);
    return record.agreement;
  }
  return null;
}

// Handle messages from content script and options page
chrome.runtime.onMessage.addListener((message: any, sender: chrome.runtime.MessageSender, sendResponse: (response?: any) => void) => {
  if (message?.type === 'CLARIAI_BACKEND_URL_UPDATED') {
    completedAI.clear();
    inFlightAI.clear();
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === 'AGREEMENT_DETECTED') {
    const agreement: DetectedAgreement = message.payload;
    console.log(`ClariAI: Agreement detected on ${sender.tab?.url || 'tab'} (${agreement.title}) with score ${agreement.confidence}`);

    // Update extension badge
    if (sender.tab?.id) {
      chrome.action.setBadgeText({ tabId: sender.tab.id, text: 'T&C' });
      chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#4f46e5' });
    }

    sendResponse({ status: 'received' });
    return true;
  }

  if (message.type === 'AGREEMENT_IN_FRAME') {
    // A small embed/iframe frame detected an agreement and cannot display a
    // usable widget inside its tiny viewport. Relay it to the page's top frame,
    // which owns the corner widget. Delivered to ALL frames; the top frame
    // filters itself (window.top === window).
    relayAgreementToTopFrame(sender.tab?.id, message.payload).catch(() => {});
    sendResponse({ status: 'relayed' });
    return true;
  }

  if (message.type === 'GET_FRAME_RELAY') {
    // Top frame content script pulls the pending relaid agreement for its tab.
    const tabId = sender.tab?.id;
    if (!tabId) { sendResponse({ agreement: null }); return; }
    const key = `clariai_relay_${tabId}`;
    respondFrameRelay(tabId, key)
      .then((agreement) => sendResponse({ agreement }))
      .catch(() => sendResponse({ agreement: null }));
    return true;
  }

  if (message.type === 'ANALYZE_AGREEMENT') {
    const { agreement, text, title, sourceUrl } = message.payload;
    const hash = agreement?.contentHash || String(text || '').slice(0, 200);
    runAICached(`analyze::${hash}`, () =>
      postToBackend('/api/agreement/analyze', {
        agreement,
        text: text ?? agreement?.extractedText,
        title,
        sourceUrl,
      })
    )
      .then((data) => sendResponse({ success: true, data }))
      .catch((err) => sendResponse({ success: false, error: err?.message || 'Analysis failed' }));

    return true; // Asynchronous sendResponse
  }

  if (message.type === 'ASK_QUESTION') {
    const { question, agreementText, agreementTitle, agreementHash } = message.payload;
    const hash = agreementHash || String(agreementText || '').slice(0, 200);
    // Questions are single-flight per (agreement, question) but NOT result-
    // cached: a retried question intentionally generates a fresh ask.
    runAISingleFlight(`ask::${hash}::${question}`, () =>
      postToBackend('/api/chat', {
        message: question,
        documentText: agreementText,
        fileName: agreementTitle,
      })
    )
      .then((data) => sendResponse({ success: true, answer: data.answer }))
      .catch((err) => sendResponse({ success: false, error: err?.message || 'Chat failed' }));

    return true;
  }

  if (message.type === 'CLARIAI_PDF_RESULT' && message.target === 'service-worker') {
    // Result from the offscreen parser for a pending consent-based extraction.
    const pending = pendingPdfParses.get(message.id);
    if (pending) {
      clearTimeout(pending.timer);
      pendingPdfParses.delete(message.id);
      if (message.ok) pending.resolve(String(message.text || ''));
      else pending.reject(new Error(message.error || 'PDF parsing failed'));
    }
    return; // no response needed
  }

  if (message.type === 'ANALYZE_PDF_URL') {
    // Explicit user click on the page's PDF pill ("Analyze this PDF with
    // ClariAI" i.e. consent-based extraction). The receiver may be ALL frames;
    // only the frame that owns the pill (the one that sent it) needs to act.
    const url = String(message.payload?.url || '');
    if (!looksLikePdfUrl(url)) {
      sendResponse({ success: false, error: 'The provided URL is not a PDF document' });
      return;
    }
    analyzePdfAndOpenApp(url, (appUrl) => {
      try {
        chrome.tabs.create({ url: appUrl });
      } catch {
        /* opening failed; response carries the URL so the content script can */
      }
    })
      .then((result) => {
        sendResponse(result.ok ? { success: true, openedInApp: result.openedInApp } : { success: false, error: result.error });
        releaseOffscreen();
      })
      .catch(() => sendResponse({ success: false, error: 'PDF analysis failed unexpectedly' }));
    return true; // async sendResponse
  }

  if (message.type === 'OPEN_PDF_IN_APP') {
    // Explicit user click on the PDF pill: open the ClariAI app home, where
    // the existing document-upload pipeline processes the PDF. The PDF URL
    // or content is never transmitted automatically.
    (async () => {
      const baseUrl = await resolveApiBaseUrl();
      sendResponse({ success: true, url: baseUrl });
    })().catch(() => sendResponse({ success: false }));
    return true;
  }

  if (message.type === 'HANDOFF_OPEN_APP') {
    // Secure "Open in Full ClariAI App": the service worker (privileged
    // context) uploads the extracted agreement to the ClariAI backend in
    // exchange for a single-use short-lived token. ONLY the token is placed in
    // the URL. On any failure the widget falls back to the plain detector view.
    const agreement = message.payload?.agreement;
    (async () => {
      const baseUrl = await resolveApiBaseUrl();
      const res = await fetch(`${baseUrl}/api/agreement/handoff`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: agreement?.title || 'Detected Agreement',
          text: agreement?.extractedText || '',
          sourceUrl: agreement?.sourceUrl || '',
        }),
      });
      if (!res.ok) {
        throw new Error(`ClariAI backend responded with ${res.status}`);
      }
      const data = await res.json();
      if (!data?.handoffToken) {
        throw new Error('Handoff token missing in backend response');
      }
      sendResponse({
        success: true,
        url: `${baseUrl}/?handoff=${data.handoffToken}&action=view-detected`,
      });
    })().catch(() => {
      sendResponse({ success: false });
    });
    return true;
  }
});
