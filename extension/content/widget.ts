import { DetectedAgreement, StructuredAgreementAnalysis } from '../shared/types';
import { resolveApiBaseUrl } from '../shared/config';

let widgetContainer: HTMLElement | null = null;
let shadowRoot: ShadowRoot | null = null;
let activeCallbacks: WidgetCallbacks | null = null;
// Global Escape-to-dismiss listener (registered while the widget is visible).
let escapeKeyListener: ((e: KeyboardEvent) => void) | null = null;

// --- Corner positioning with host-page collision avoidance -------------------
// The widget never blindly sits bottom-right: before rendering it samples the
// host page for floating banners (cookie/consent bars) and visible primary
// controls (Accept/Decline/checkout buttons etc.) and picks the corner with
// the least overlap. Hysteresis keeps the corner stable (no flicker): the
// corner only moves when the current one is genuinely blocked.

type Corner = 'br' | 'bl' | 'tr' | 'tl';
let currentCorner: Corner = 'br';
let resizeListenerAttached = false;
let resizeDebounceTimer: any = null;

interface RectBox { x: number; y: number; w: number; h: number }

// Elements whose visual presence matters when choosing a corner.
// Elements whose visual presence matters when choosing a corner.
const BLOCKING_SELECTOR = [
  'button',
  '[role="button"]',
  'input[type="submit"]',
  '[class*="cookie"]',
  '[id*="cookie"]',
  '[class*="consent"]',
  '[id*="consent"]',
  '[class*="gdpr"]',
  '[class*="checkout"]',
  '[id*="checkout"]',
  '[class*="payment-bar"]',
  '[class*="action-bar"]',
  '[class*="toolbar"]',
  '[class*="chat-dock"]',
  '[aria-label*="accept" i]',
  '[aria-label*="decline" i]',
  '[aria-label*="checkout" i]',
  '[aria-label*="chat" i]',
].join(',');

function overlapArea(a: RectBox, b: RectBox): number {
  const overlapW = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const overlapH = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return overlapW * overlapH;
}

function cornerRect(corner: Corner, vw: number, vh: number): RectBox {
  const W = 340; // collapsed card + margin
  const H = 220;
  const M = 12;
  switch (corner) {
    case 'br': return { x: Math.max(0, vw - W - M), y: Math.max(0, vh - H - M), w: W, h: H };
    case 'bl': return { x: M, y: Math.max(0, vh - H - M), w: W, h: H };
    case 'tr': return { x: Math.max(0, vw - W - M), y: M, w: W, h: H };
    case 'tl': return { x: M, y: M, w: W, h: H };
  }
}

function collectBlockingRects(): RectBox[] {
  const vw = window.innerWidth || 1024;
  const vh = window.innerHeight || 768;
  const rects: RectBox[] = [];
  try {
    const els = Array.from(document.querySelectorAll(BLOCKING_SELECTOR)).slice(0, 160);
    for (const el of els) {
      if (!(el instanceof HTMLElement)) continue;
      const style = window.getComputedStyle(el);
      const isFloating = style.position === 'fixed' || style.position === 'sticky';
      const isActionable = el.matches('button, [role="button"], input[type="submit"]');
      if (!isFloating && !isActionable) continue;
      const visible = style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
      if (!visible) continue;
      const r = el.getBoundingClientRect();
      // Real-world default-styled buttons can be as small as ~21px tall;
      // threshold below that risks filtering the very controls we must avoid.
      if (r.width < 40 || r.height < 16) continue;
      if (r.bottom <= 0 || r.right <= 0 || r.top >= vh || r.left >= vw) continue;
      rects.push({
        x: Math.max(0, r.left),
        y: Math.max(0, r.top),
        w: Math.min(vw, r.width),
        h: Math.min(vh, r.height),
      });
      if (rects.length >= 40) break;
    }
  } catch {
    return [];
  }
  return rects;
}

/**
 * Chooses the best corner. Order expresses the design preference; the overlap
 * score dominates it (px² overlap values dwarf the preference bonus).
 */
function chooseWidgetCorner(): Corner {
  const vw = window.innerWidth || 1024;
  const vh = window.innerHeight || 768;
  const rects = collectBlockingRects();
  const candidates: Corner[] = ['br', 'bl', 'tr', 'tl'];
  let best: Corner = currentCorner;
  let bestOverlap = computeOverlapFor(currentCorner, rects, vw, vh);
  for (const corner of candidates) {
    const overlap = computeOverlapFor(corner, rects, vw, vh);
    // Strictly better than current / best → move. Equal scores keep current
    // corner (hysteresis, prevents two-position flicker while scrolling).
    if (overlap < bestOverlap - 1) {
      best = corner;
      bestOverlap = overlap;
    }
  }
  return best;
}

function computeOverlapFor(corner: Corner, rects: RectBox[], vw: number, vh: number): number {
  const box = cornerRect(corner, vw, vh);
  return rects.reduce((sum, r) => sum + overlapArea(box, r), 0);
}

function applyWidgetCorner(corner: Corner): void {
  if (!widgetContainer) return;
  currentCorner = corner;
  const vw = window.innerWidth || 1024;
  const vh = window.innerHeight || 768;
  const M = 20;
  const W = Math.min(
    380,
    vw >= 560 ? 380 : Math.max(260, vw - M * 2)
  );
  const style = widgetContainer.style;
  style.right = 'auto';
  style.left = 'auto';
  style.top = 'auto';
  style.bottom = 'auto';
  // Reset any previous transform so growing past the small-viewport threshold
  // never leaves the widget stranded at 50% horizontal offset.
  style.transform = '';
  // On very small viewports, center horizontally to stay fully visible.
  if (vw < 420) {
    style.left = '50%';
    style.transform = 'translateX(-50%)';
    style.bottom = `${M}px`;
  } else if (corner === 'br' || corner === 'tr') {
    style.right = `${M}px`;
    if (corner === 'br') style.bottom = `${M}px`;
    else style.top = `${M}px`;
  } else {
    style.left = `${M}px`;
    if (corner === 'bl') style.bottom = `${M}px`;
    else style.top = `${M}px`;
  }
  void W;
  // Keep card width responsive within the shadow root.
  const card = shadowRoot?.getElementById('clari-card');
  if (card instanceof HTMLElement) {
    card.style.maxWidth = `${Math.max(240, vw - M * 2)}px`;
  }
}

function attachResizeRepositioning(): void {
  if (resizeListenerAttached || typeof window === 'undefined') return;
  resizeListenerAttached = true;
  window.addEventListener('resize', () => {
    if (resizeDebounceTimer) clearTimeout(resizeDebounceTimer);
    resizeDebounceTimer = setTimeout(() => {
      if (!widgetContainer) return;
      // Re-apply even when the corner is unchanged: the vertical-viewport-size
      // branch (small-viewports centering) can switch without a corner change.
      applyWidgetCorner(chooseWidgetCorner());
    }, 300);
  });
}

interface WidgetCallbacks {
  onDismiss?: () => void;
  onViewAnalysis?: (agreement: DetectedAgreement) => void;
}

/**
 * Per-agreement analysis cache (sessionStorage, keyed by content hash).
 * Repeated scans of the same unchanged agreement must not re-post identical
 * AI analysis requests (duplicate-request requirement).
 */
const ANALYSIS_CACHE_PREFIX = 'clariai_analysis_cache_';
const ANALYSIS_CACHE_MAX = 6;

function getCachedAnalysis(contentHash: string): StructuredAgreementAnalysis | null {
  try {
    const raw = window.sessionStorage.getItem(ANALYSIS_CACHE_PREFIX + contentHash);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.summary && Array.isArray(parsed.keyRisks)) return parsed;
  } catch {
    /* sessionStorage unavailable or corrupt entry */
  }
  return null;
}

function cacheAnalysis(contentHash: string, analysis: StructuredAgreementAnalysis): void {
  try {
    window.sessionStorage.setItem(ANALYSIS_CACHE_PREFIX + contentHash, JSON.stringify(analysis));
    // Prune oldest entries beyond the cap
    const keys = Object.keys(window.sessionStorage)
      .filter((k) => k.startsWith(ANALYSIS_CACHE_PREFIX))
      .slice(0, -ANALYSIS_CACHE_MAX);
    keys.forEach((k) => window.sessionStorage.removeItem(k));
  } catch {
    /* sessionStorage unavailable */
  }
}

// Human-readable label for the detected agreement type (used in the popup copy).
const AGREEMENT_TYPE_LABELS: Record<string, string> = {
  terms: 'Terms & Conditions',
  terms_of_service: 'Terms of Service',
  terms_of_use: 'Terms of Use',
  user_agreement: 'User Agreement',
  service_agreement: 'Service Agreement',
  subscription: 'Subscription Terms',
  purchase: 'Purchase Terms',
  cancellation: 'Cancellation Terms',
  membership: 'Membership Terms',
  loan: 'Loan Agreement',
  insurance: 'Insurance Terms',
  financing: 'Financing Terms',
  other: 'Agreement',
};

/**
 * Sends a message to the background service worker, which performs the privileged
 * cross-origin request to the ClariAI backend. Content scripts cannot make trusted
 * cross-origin requests themselves, so this is the correct MV3 path. Falls back to a
 * direct fetch only when the extension runtime is unavailable (e.g. unit testing).
 */
async function requestFromBackground<T = any>(
  type: 'ANALYZE_AGREEMENT' | 'ASK_QUESTION',
  payload: any
): Promise<T> {
  const runtime = (globalThis as any).chrome?.runtime;
  if (runtime?.id && typeof runtime.sendMessage === 'function') {
    const response = await runtime.sendMessage({ type, payload });
    if (response && response.success === false) {
      throw new Error(response.error || 'Background request failed');
    }
    if (type === 'ANALYZE_AGREEMENT') {
      return (response?.data ?? response) as T;
    }
    return response as T;
  }

  // Fallback (non-extension context)
  const baseUrl = await resolveApiBaseUrl();
  if (type === 'ANALYZE_AGREEMENT') {
    const res = await fetch(`${baseUrl}/api/agreement/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as T;
  }
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  return { success: true, answer: data.answer } as T;
}

/**
 * Injects the ClariAI corner assistant using Shadow DOM to guarantee zero CSS collision with host websites.
 */
export function renderCornerAssistant(
  agreement: DetectedAgreement,
  callbacks?: WidgetCallbacks
): void {
  // If already displayed, don't duplicate
  if (document.getElementById('clariai-assistant-root')) return;

  activeCallbacks = callbacks || null;

  widgetContainer = document.createElement('div');
  widgetContainer.id = 'clariai-assistant-root';
  widgetContainer.style.cssText =
    'all: initial; position: fixed; z-index: 2147483647; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;';

  shadowRoot = widgetContainer.attachShadow({ mode: 'open' });

  // Inject scoped styles and HTML into Shadow DOM
  shadowRoot.innerHTML = `
    <style>
      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }
      .clari-card {
        width: 330px;
        background: #191920;
        color: #F5F5F7;
        border: 1px solid #30303A;
        border-radius: 18px;
        box-shadow: 0 20px 30px -5px rgba(0, 0, 0, 0.7), 0 10px 15px -5px rgba(0, 0, 0, 0.5);
        padding: 16px 18px;
        font-size: 13px;
        line-height: 1.45;
        animation: clariSlideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      }
      @keyframes clariSlideUp {
        from { opacity: 0; transform: translateY(16px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .clari-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 12px;
        padding-bottom: 0;
        border-bottom: none;
      }
      .clari-brand {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .clari-emblem {
        width: 24px;
        height: 24px;
        background: linear-gradient(135deg, #7C3AED, #9333EA);
        border-radius: 7px;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 900;
        font-size: 13px;
        box-shadow: 0 2px 6px rgba(124, 58, 237, 0.4);
      }
      .clari-title {
        font-weight: 700;
        font-size: 14px;
        color: #F5F5F7;
        letter-spacing: -0.01em;
      }
      .clari-badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11px;
        background: rgba(16, 185, 129, 0.12);
        color: #10B981;
        padding: 3px 10px;
        border-radius: 9999px;
        border: 1px solid rgba(16, 185, 129, 0.3);
        font-weight: 600;
      }
      .clari-badge-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #10B981;
      }
      .clari-close {
        background: transparent;
        border: none;
        color: #71717A;
        cursor: pointer;
        padding: 4px;
        font-size: 18px;
        line-height: 1;
        border-radius: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .clari-close:hover {
        color: #F5F5F7;
        background: #20202A;
      }
      .clari-close:focus-visible {
        outline: 1px solid #7C3AED;
        outline-offset: 1px;
      }
      .clari-body {
        margin-bottom: 14px;
      }
      .clari-found-title {
        font-size: 15px;
        font-weight: 700;
        color: #F5F5F7;
        margin-bottom: 4px;
        letter-spacing: -0.01em;
      }
      .clari-found-subtitle {
        font-size: 12px;
        color: #A1A1AA;
        line-height: 1.4;
      }
      .clari-actions {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .clari-btn-primary {
        width: 100%;
        background: #7C3AED;
        color: #ffffff;
        border: none;
        padding: 10px 16px;
        border-radius: 9999px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        transition: background 0.15s, transform 0.1s;
        text-align: center;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        box-shadow: 0 4px 12px rgba(124, 58, 237, 0.35);
      }
      .clari-btn-primary:hover {
        background: #6D28D9;
      }
      .clari-btn-primary:active {
        transform: scale(0.98);
      }
      .clari-btn-primary:focus-visible {
        outline: 2px solid #C4B5FD;
        outline-offset: 1px;
      }
      .clari-btn-dismiss {
        background: transparent;
        color: #A1A1AA;
        border: none;
        padding: 6px 12px;
        font-size: 12px;
        cursor: pointer;
        transition: color 0.15s;
        text-align: center;
      }
      .clari-btn-dismiss:hover {
        color: #F5F5F7;
        text-decoration: underline;
      }
      .clari-btn-secondary {
        background: #20202A;
        color: #A1A1AA;
        border: 1px solid #30303A;
        padding: 8px 12px;
        border-radius: 9999px;
        font-size: 12px;
        cursor: pointer;
        transition: background 0.15s, color 0.15s;
      }
      .clari-btn-secondary:hover {
        color: #F5F5F7;
        background: #242430;
      }
      .clari-btn-secondary:focus-visible {
        outline: 1px solid #C4B5FD;
        outline-offset: 1px;
      }
      button:disabled {
        cursor: not-allowed;
        opacity: 0.55;
      }

      /* Expanded Analysis View — Screen 4 Reference Match */
      .clari-expanded {
        width: 380px;
        max-height: 540px;
        display: flex;
        flex-direction: column;
      }
      .clari-summary-heading {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 10px;
        background: #14141B;
        border: 1px solid #30303A;
        border-radius: 12px;
        margin-bottom: 12px;
        font-size: 12px;
        font-weight: 600;
        color: #F5F5F7;
      }
      .clari-scrollable {
        overflow-y: auto;
        max-height: 340px;
        padding-right: 4px;
        margin-bottom: 12px;
      }
      .clari-scrollable::-webkit-scrollbar {
        width: 4px;
      }
      .clari-scrollable::-webkit-scrollbar-thumb {
        background: #30303A;
        border-radius: 4px;
      }
      .clari-section-label {
        font-size: 11px;
        font-weight: 700;
        color: #A1A1AA;
        margin-bottom: 6px;
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .clari-key-point {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        font-size: 12px;
        color: #F5F5F7;
        margin-bottom: 6px;
        line-height: 1.4;
      }
      .clari-check-icon {
        color: #10B981;
        font-weight: 900;
        font-size: 12px;
        line-height: 1.3;
        flex-shrink: 0;
      }
      .clari-risk-card {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        background: rgba(239, 68, 68, 0.12);
        border: 1px solid rgba(239, 68, 68, 0.35);
        color: #EF4444;
        padding: 10px 12px;
        border-radius: 12px;
        font-size: 12px;
        margin: 10px 0;
        line-height: 1.4;
      }
      .clari-risk-icon {
        font-size: 14px;
        flex-shrink: 0;
      }
      .clari-risk-title {
        font-weight: 700;
        color: #FCA5A5;
      }
      .clari-chat-box {
        display: flex;
        gap: 6px;
        margin-top: 8px;
      }
      .clari-chat-input {
        flex: 1;
        background: #14141B;
        border: 1px solid #30303A;
        border-radius: 8px;
        color: #F5F5F7;
        font-size: 11px;
        padding: 7px 10px;
        outline: none;
      }
      .clari-chat-input:focus {
        border-color: #7C3AED;
      }
      .clari-chat-submit {
        background: #7C3AED;
        border: none;
        color: white;
        border-radius: 8px;
        padding: 7px 12px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s;
      }
      .clari-chat-submit:hover {
        background: #6D28D9;
      }
      .clari-chat-submit:focus-visible {
        outline: 1px solid #C4B5FD;
        outline-offset: 1px;
      }
      .clari-answer-box {
        background: #14141B;
        border: 1px solid rgba(124, 58, 237, 0.4);
        border-radius: 8px;
        padding: 8px;
        font-size: 11px;
        color: #C4B5FD;
        margin-top: 6px;
        line-height: 1.4;
      }
      .clari-tagline {
        font-size: 9px;
        color: #71717A;
        text-align: center;
        margin-top: 6px;
      }
      .clari-open-app-link {
        all: unset;
        display: block;
        margin-top: 8px;
        font-size: 10px;
        color: #C4B5FD;
        cursor: pointer;
        text-align: center;
      }
      .clari-open-app-link:hover {
        color: #F5F5F7;
        text-decoration: underline;
      }
      .clari-open-app-link:focus-visible {
        outline: 1px solid #7C3AED;
        border-radius: 4px;
      }
    </style>

    <div class="clari-card" id="clari-card" role="dialog" aria-label="ClariAI agreement assistant">
      <div class="clari-header">
        <div class="clari-brand">
          <div class="clari-emblem" aria-hidden="true">C</div>
          <span class="clari-title">ClariAI</span>
        </div>
        <span class="clari-badge">
          <span class="clari-badge-dot"></span>
          Agreement Detected
        </span>
        <button class="clari-close" id="clari-close" title="Dismiss" aria-label="Dismiss ClariAI assistant">×</button>
      </div>

      <div class="clari-body" id="clari-body">
        <h3 class="clari-found-title">${escapeHtml(
          agreement.type === 'loan'
            ? 'Loan Agreement Found!'
            : agreement.type === 'insurance'
            ? 'Insurance Policy Found!'
            : agreement.type === 'terms_of_service'
            ? 'Service Agreement Found!'
            : agreement.title && !/terms\s*(&|and)\s*conditions/i.test(agreement.title)
            ? `${agreement.title} Found!`
            : 'Terms & Conditions Found!'
        )}</h3>
        <p class="clari-found-subtitle">${escapeHtml(agreement.title || 'Key points are ready for analysis.')}</p>
      </div>

      <div class="clari-actions" id="clari-actions">
        <button class="clari-btn-primary" id="clari-simplify-btn">
          <span>View Analysis</span>
          <span>→</span>
        </button>
        <button class="clari-btn-dismiss" id="clari-dismiss-btn">Dismiss</button>
      </div>

      <!-- Quick Full App handoff link -->
      <button class="clari-open-app-link" id="clari-open-app-collapsed">Open in Full App ↗</button>
    </div>
  `;

  document.body.appendChild(widgetContainer);

  // Collision-aware placement: pick the least-occupied corner of the host page
  // (prefers bottom-right, avoids cookie banners / checkout controls).
  currentCorner = chooseWidgetCorner();
  applyWidgetCorner(currentCorner);
  attachResizeRepositioning();

  // Attach event listeners
  const closeBtn = shadowRoot.getElementById('clari-close');
  const dismissBtn = shadowRoot.getElementById('clari-dismiss-btn');
  const simplifyBtn = shadowRoot.getElementById('clari-simplify-btn');
  shadowRoot.getElementById('clari-open-app-collapsed')?.addEventListener('click', () => openInFullApp(agreement));

  const handleDismiss = () => {
    removeCornerAssistant();
    callbacks?.onDismiss?.();
  };

  closeBtn?.addEventListener('click', handleDismiss);
  dismissBtn?.addEventListener('click', handleDismiss);
  simplifyBtn?.addEventListener('click', () => {
    handleSimplify(agreement);
  });

  // Keyboard accessibility: Escape dismisses the assistant exactly like the
  // Close/Dismiss buttons. The listener is removed on unmount so it neither
  // leaks nor acts after the widget has gone.
  escapeKeyListener = (e: KeyboardEvent) => {
    if (e.key === 'Escape') handleDismiss();
  };
  window.addEventListener('keydown', escapeKeyListener);
}

/**
 * Expands the assistant card to display the plain-English analysis & "Ask ClariAI"
 */
async function handleSimplify(agreement: DetectedAgreement): Promise<void> {
  if (!shadowRoot) return;

  const card = shadowRoot.getElementById('clari-card');
  const body = shadowRoot.getElementById('clari-body');
  const actions = shadowRoot.getElementById('clari-actions');

  if (!card || !body || !actions) return;

  // Serve a previously produced analysis for this exact agreement content
  // instead of re-posting a duplicate AI request.
  const cached = getCachedAnalysis(agreement.contentHash);
  if (cached) {
    renderExpandedAnalysis(cached, agreement);
    return;
  }

  card.classList.add('clari-expanded');
  body.innerHTML = `
    <div style="text-align: center; padding: 20px 0; color: #a1a1aa; font-size: 12px;">
      <div style="margin-bottom: 8px; font-weight: 600; color: #ffffff;">Simplifying with ClariAI...</div>
      <span>Extracting risks, fees, cancellation terms, and user obligations.</span>
    </div>
  `;
  actions.innerHTML = '';

  try {
    const analysis: StructuredAgreementAnalysis = await requestFromBackground(
      'ANALYZE_AGREEMENT',
      {
        agreement,
        text: agreement.extractedText,
        title: agreement.title,
        sourceUrl: agreement.sourceUrl,
      }
    );

    cacheAnalysis(agreement.contentHash, analysis);
    renderExpandedAnalysis(analysis, agreement);
  } catch (err: any) {
    const baseUrl = await resolveApiBaseUrl();
    const detail = err?.message ? escapeHtml(String(err.message).slice(0, 200)) : 'unknown error';
    body.innerHTML = `
      <div style="color: #fca5a5; font-size: 11px; padding: 10px 0;">
        Unable to simplify this agreement right now.
        <div style="margin-top: 6px; color: #a1a1aa;">${detail}</div>
        <div style="margin-top: 4px; color: #71717a;">Backend: ${escapeHtml(baseUrl)}</div>
        <div style="margin-top: 8px; color: #d4d4d8;">Tip: open the ClariAI extension <strong>Options</strong> page and check the Backend URL is correct (e.g. <span style="font-family: monospace;">http://localhost:3000</span> for local testing), then press Retry.</div>
      </div>
    `;
    actions.innerHTML = `
      <button class="clari-btn-secondary" id="clari-retry-btn" style="width: 100%;">Retry</button>
    `;
    shadowRoot.getElementById('clari-retry-btn')?.addEventListener('click', () => handleSimplify(agreement));
  }
}

/**
 * Renders the full structured analysis and conversation box inside Shadow DOM
 */
function renderExpandedAnalysis(analysis: StructuredAgreementAnalysis, agreement: DetectedAgreement): void {
  if (!shadowRoot) return;

  const body = shadowRoot.getElementById('clari-body');
  const actions = shadowRoot.getElementById('clari-actions');
  if (!body || !actions) return;

  // Extract primary key points (Screen 4 reference match)
  const keyPoints: string[] = [];
  if (analysis.importantPoints && analysis.importantPoints.length > 0) {
    analysis.importantPoints.slice(0, 4).forEach((p) => {
      keyPoints.push(p.label + (p.value && p.value !== p.label ? `: ${p.value}` : ''));
    });
  } else if (analysis.summary?.bulletPoints && analysis.summary.bulletPoints.length > 0) {
    analysis.summary.bulletPoints.slice(0, 3).forEach((bp) => keyPoints.push(bp));
  } else {
    keyPoints.push('Automatic renewal policy', 'Cancellation terms & notice', 'Fee & charge schedule');
  }

  const keyPointsHtml = keyPoints
    .map(
      (pt) => `
      <div class="clari-key-point">
        <span class="clari-check-icon">✔</span>
        <span>${escapeHtml(pt)}</span>
      </div>
    `
    )
    .join('');

  // Top identified risk (Screen 4 reference match)
  const topRisk = analysis.keyRisks && analysis.keyRisks.length > 0 ? analysis.keyRisks[0] : null;
  const riskText = topRisk ? (topRisk.whatItMeans || topRisk.title) : 'May incur extra charges or auto-renewal commitments.';

  body.innerHTML = `
    <div class="clari-scrollable">
      <div class="clari-summary-heading">
        <span style="font-size: 14px;">📄</span>
        <span>${escapeHtml(analysis.title || 'Terms & Conditions Summary')}</span>
      </div>

      <div class="clari-section-label">Key Points:</div>
      ${keyPointsHtml}

      <div class="clari-risk-card">
        <span class="clari-risk-icon">⚠️</span>
        <div>
          <span class="clari-risk-title">Potential Risk: </span>
          <span>${escapeHtml(riskText)}</span>
        </div>
      </div>

      <div class="clari-section-label" style="margin-top: 10px;">Quick Question:</div>
      <div class="clari-chat-box">
        <input type="text" class="clari-chat-input" id="clari-question-input" placeholder="e.g. Can I cancel anytime?" />
        <button class="clari-chat-submit" id="clari-question-btn">Ask</button>
      </div>
      <div id="clari-question-output"></div>
    </div>
  `;

  actions.innerHTML = `
    <button class="clari-btn-primary" id="clari-open-app-btn">
      <span>View Full Analysis</span>
      <span>→</span>
    </button>
    <button class="clari-btn-dismiss" id="clari-close-modal-btn">Minimize</button>
  `;

  shadowRoot.getElementById('clari-close-modal-btn')?.addEventListener('click', () => {
    const callbacks = activeCallbacks;
    removeCornerAssistant();
    callbacks?.onDismiss?.();
  });

  shadowRoot.getElementById('clari-open-app-btn')?.addEventListener('click', () => openInFullApp(agreement));

  // Handle "Ask ClariAI" questions inside Shadow DOM
  const questionInput = shadowRoot.getElementById('clari-question-input') as HTMLInputElement;
  const questionBtn = shadowRoot.getElementById('clari-question-btn');
  const questionOutput = shadowRoot.getElementById('clari-question-output');

  const askQuestion = async () => {
    const q = questionInput?.value.trim();
    if (!q || !questionOutput) return;
    // Guard against duplicate in-flight questions while one is being answered
    if (questionBtn instanceof HTMLButtonElement && questionBtn.disabled) return;

    questionOutput.innerHTML = `<div class="clari-answer-box" style="opacity: 0.7;">Thinking...</div>`;
    if (questionBtn instanceof HTMLButtonElement) questionBtn.disabled = true;

    try {
      const data: any = await requestFromBackground('ASK_QUESTION', {
        question: q,
        agreementText: agreement.extractedText,
        agreementTitle: agreement.title,
        agreementHash: agreement.contentHash,
      });

      questionOutput.innerHTML = `
        <div class="clari-answer-box">
          <strong>ClariAI:</strong> ${escapeHtml(data.answer || 'I could not find an answer in this agreement.')}
        </div>
      `;
    } catch (e: any) {
      questionOutput.innerHTML = `
        <div class="clari-answer-box" style="color: #fca5a5;">
          Unable to generate answer right now.
        </div>
      `;
    } finally {
      if (questionBtn instanceof HTMLButtonElement) questionBtn.disabled = false;
    }
  };

  questionBtn?.addEventListener('click', askQuestion);
  questionInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') askQuestion();
  });
}

/**
 * Removes the corner assistant from the page
 */
export function removeCornerAssistant(): void {
  if (widgetContainer && widgetContainer.parentNode) {
    widgetContainer.parentNode.removeChild(widgetContainer);
  }
  widgetContainer = null;
  shadowRoot = null;
  activeCallbacks = null;
  if (resizeDebounceTimer) {
    clearTimeout(resizeDebounceTimer);
    resizeDebounceTimer = null;
  }
  if (escapeKeyListener) {
    try {
      window.removeEventListener('keydown', escapeKeyListener);
    } catch {
      /* window unavailable during teardown */
    }
    escapeKeyListener = null;
  }
}

/**
 * "Open in Full ClariAI App" — preferred path: secure one-time backend handoff.
 * The agreement text is POSTed by the background service worker and ONLY an
 * opaque single-use token appears in the navigation URL. Falls back to the
 * plain detector view if the extension runtime or the handoff endpoint is
 * unavailable (e.g. an older backend). Full agreement text is never placed in
 * any URL.
 */
async function openInFullApp(agreement: DetectedAgreement): Promise<void> {
  const runtime = (globalThis as any).chrome?.runtime;
  if (runtime?.id && typeof runtime.sendMessage === 'function') {
    try {
      const response = await runtime.sendMessage({
        type: 'HANDOFF_OPEN_APP',
        payload: { agreement },
      });
      if (response && response.success && response.url) {
        window.open(response.url, '_blank');
        return;
      }
    } catch {
      /* fall through to plain handoff-free open below */
    }
  }
  const baseUrl = await resolveApiBaseUrl();
  window.open(`${baseUrl}/?action=view-detected`, '_blank');
}

function escapeHtml(str: string): string {  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
