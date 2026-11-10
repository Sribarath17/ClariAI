import { initAgreementObserver, stopAgreementObserver } from './observer';
import { renderCornerAssistant, removeCornerAssistant } from './widget';
import { markAgreementProcessed } from './detector';
import { maybeRenderPdfPill, maybeRenderPdfLinkHint } from './pdfHelper';

// Auto-run when injected into webpage
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initAgreementObserver();
      maybeRenderPdfPill();
      maybeRenderPdfLinkHint();
    });
  } else {
    initAgreementObserver();
    maybeRenderPdfPill();
    maybeRenderPdfLinkHint();
  }
}

// ---------------------------------------------------------------------------
// Top-frame display of agreements detected inside small embedded frames.
// The extension runs in every frame (all_frames); a <480px cross-origin iframe
// hosting, say, an embedded Terms template cannot show a usable corner widget,
// so it relays its detected agreement through the service worker, and the top
// frame renders it here. Hash-set guard keeps repeated relays identical.
// ---------------------------------------------------------------------------
const PRESENTED_FRAME_AGREEMENTS = new Set<string>();

if (typeof window !== 'undefined' && window.top === window) {
  const renderRelayedAgreement = (agreement: any): boolean => {
    hideFrameFallbackPill();
    if (!agreement || !agreement.contentHash) return true; // ACK: nothing to do
    // The page's own detection wins; never double-render over it.
    if (document.getElementById('clariai-assistant-root')) return true;
    if (PRESENTED_FRAME_AGREEMENTS.has(agreement.contentHash)) return true;
    PRESENTED_FRAME_AGREEMENTS.add(agreement.contentHash);

    renderCornerAssistant(agreement, {
      onDismiss: () => {
        markAgreementProcessed(agreement.contentHash);
        removeCornerAssistant();
      },
    });
    return true;
  };

  (globalThis as any).chrome?.runtime?.onMessage?.addListener((message: any, _sender: unknown, sendResponse: (r?: any) => void) => {
    if (message?.type !== 'AGREEMENT_DISPLAY_IN_FRAME') return;
    sendResponse({ rendered: renderRelayedAgreement(message?.payload) });
  });

  // Pull path (race-free): a relay broadcast may have fired while THIS content
  // script was still registering (content scripts inject at document_idle),
  // silently dropping it. The service worker stores the pending relay; pull it
  // once registration completes.
  try {
    (globalThis as any).chrome?.runtime?.sendMessage({ type: 'GET_FRAME_RELAY' })
      ?.then?.((res: any) => { if (res?.agreement) renderRelayedAgreement(res.agreement); })
      ?.catch?.(() => {});
  } catch { /* extension context unavailable */ }
}

/**
 * Exposed for testing / dev-tools cleanup.
 */
if (typeof window !== 'undefined') {
  (window as any).__clariaiStopObserver = stopAgreementObserver;
}

// ---------------------------------------------------------------------------
// Inaccessible embedded agreement frames — graceful fallback.
//
// With `all_frames: true` + `<all_urls>` host permissions the content script
// runs in ordinary cross-origin iframes, so those are covered (and they relay
// their agreement to this top frame). But Chrome never injects content scripts
// into frames that cannot execute scripts (e.g. `sandbox` without
// allow-scripts) and cannot read their DOM — a silently missed agreement.
//
// Detection strategy (top frame only, no page-business interaction):
//   - candidate: visible <iframe> whose src path reads like a legal document
//     and whose document we are NOT allowed to touch (same-origin frames are
//     self-handled).
//   - a legitimate relay from that frame within the grace window suppresses
//     the fallback (ordinary cross-origin frames relay almost immediately).
//   - fallback UI is a slim pill offering "Open in new tab" (the extension
//     will detect + analyze it there as a normal top-level page) and must be
//     explicitly dismissed; a later relay removes it automatically.
// ---------------------------------------------------------------------------
const FRAME_FALLBACK_DELAY_MS = 8000;
let frameFallbackRoot: HTMLElement | null = null;
let frameFallbackTimerSet = false;

function isFrameInaccessible(frame: HTMLIFrameElement): boolean {
  try {
    // Accessing contentDocument on a cross-origin frame throws; on a script-
    // disabled sandbox it is unreachable as well. Same-origin frames come back
    // valid and are skipped (their own content script handles detection).
    const doc = frame.contentDocument;
    if (doc) return false; // readable → the in-frame script covers it
    return true;
  } catch {
    return true; // SecurityError → genuinely inaccessible from here
  }
}

function findInaccessibleAgreementFrames(): URL[] {
  const urls: URL[] = [];
  try {
    for (const frame of Array.from(document.querySelectorAll('iframe'))) {
      const src = frame.getAttribute('src') || '';
      if (!src) continue;
      let url: URL;
      try {
        url = new URL(src, window.location.href);
      } catch {
        continue;
      }
      if (!/^https?:$/.test(url.protocol)) continue;
      if (!/terms|condit|agree|contract|legal|policy|tos\b|eula|\btnc\b/i.test(decodeURIComponent(url.pathname))) continue;
      if (frame.getClientRects().length === 0) continue; // not rendered
      if (!isFrameInaccessible(frame as HTMLIFrameElement)) continue;
      urls.push(url);
      if (urls.length >= 1) break; // one focused fallback is enough
    }
  } catch {
    return [];
  }
  return urls;
}

function hideFrameFallbackPill(): void {
  if (frameFallbackRoot && frameFallbackRoot.parentNode) {
    frameFallbackRoot.parentNode.removeChild(frameFallbackRoot);
  }
  frameFallbackRoot = null;
}

const FRAME_FALLBACK_KEY_PREFIX = 'clariai_frame_fallback_';

function frameFallbackDismissKey(url: URL): string {
  // sessionStorage is per-origin; including the origin keeps the key global.
  return FRAME_FALLBACK_KEY_PREFIX + url.origin + url.pathname;
}

function renderFrameFallbackPill(url: URL): void {
  if (document.getElementById('clariai-assistant-root')) return; // real widget wins
  if (document.getElementById('clariai-frame-fallback-root')) return;
  if (document.getElementById('clariai-pdf-pill-root')) return; // PDF flow owns the top slot
  const key = frameFallbackDismissKey(url);
  try {
    if (window.sessionStorage.getItem(key) === '1') return;
  } catch {
    /* sessionStorage unavailable — still show once */
  }

  const root = document.createElement('div');
  root.id = 'clariai-frame-fallback-root';
  root.style.cssText =
    'all: initial; position: fixed; top: 12px; left: 50%; transform: translateX(-50%); z-index: 2147483645; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;';

  const shadow = root.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      .pill {
        display: flex; align-items: center; gap: 10px;
        background: #141417; color: #f4f4f5;
        border: 1px solid #3f3f46; border-radius: 12px;
        box-shadow: 0 10px 20px -6px rgba(0,0,0,0.55);
        padding: 8px 12px; font-size: 12px;
        max-width: min(92vw, 600px);
      }
      .emblem {
        width: 20px; height: 20px; flex: 0 0 20px;
        background: linear-gradient(135deg, #4f46e5, #06b6d4);
        border-radius: 5px; display: flex; align-items: center; justify-content: center;
        color: white; font-weight: 900; font-size: 11px;
      }
      .msg { color: #d4d4d8; line-height: 1.35; }
      .btn {
        background: #4f46e5; color: #ffffff; border: none;
        padding: 6px 10px; border-radius: 8px;
        font-size: 11px; font-weight: 600; cursor: pointer; white-space: nowrap;
      }
      .btn:hover { background: #4338ca; }
      .btn-plain {
        background: #27272a; color: #a1a1aa; border: 1px solid #3f3f46;
        padding: 6px 10px; border-radius: 8px;
        font-size: 11px; cursor: pointer; white-space: nowrap;
      }
      .btn-plain:hover { color: #ffffff; }
      .close {
        background: transparent; border: none; color: #71717a;
        cursor: pointer; font-size: 14px; padding: 2px 4px; line-height: 1;
      }
      .close:hover { color: #ffffff; }
    </style>
    <div class="pill" role="status">
      <div class="emblem">C</div>
      <div class="msg">This page embeds what looks like terms in a frame ClariAI is not allowed to read.</div>
      <button class="btn" id="clariai-frame-open">Open in new tab</button>
      <button class="btn-plain" id="clariai-frame-dismiss">Not now</button>
    </div>
  `;

  shadow.getElementById('clariai-frame-open')?.addEventListener('click', () => {
    // Top-level tab: the extension runs there like on any page and can detect
    // + analyze the embedded agreement normally.
    try {
      window.sessionStorage.setItem(key, '1');
    } catch {
      /* ignore */
    }
    window.open(url.toString(), '_blank', 'noopener');
    hideFrameFallbackPill();
  });

  shadow.getElementById('clariai-frame-dismiss')?.addEventListener('click', () => {
    try {
      window.sessionStorage.setItem(key, '1');
    } catch {
      /* ignore */
    }
    hideFrameFallbackPill();
  });

  (document.body || document.documentElement).appendChild(root);
  frameFallbackRoot = root;
}

function armFrameFallbackCheck(): void {
  if (frameFallbackTimerSet || typeof window === 'undefined' || window.top !== window) return;
  frameFallbackTimerSet = true;
  window.setTimeout(() => {
    try {
      const [url] = findInaccessibleAgreementFrames();
      if (url) renderFrameFallbackPill(url);
    } catch {
      /* never break the host page over a hint */
    }
  }, FRAME_FALLBACK_DELAY_MS);
}

if (typeof window !== 'undefined' && window.top === window && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => armFrameFallbackCheck());
  } else {
    armFrameFallbackCheck();
  }
}
