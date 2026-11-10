import { detectPageAgreement, markAgreementProcessed } from './detector';
import { renderCornerAssistant, removeCornerAssistant } from './widget';
import { CLARIAI_CONFIG } from '../shared/config';

let observerInstance: MutationObserver | null = null;
let debounceTimer: any = null;
let lastObservedUrl = typeof window !== 'undefined' ? window.location.href : '';

/**
 * Initializes dynamic observation for SPAs, dynamic modals, and route changes.
 */
export function initAgreementObserver(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  // 1. Initial scan on page load
  runScan();

  // 2. Set up MutationObserver for dynamic modals, accordions, and checkout steps
  if (!observerInstance && window.MutationObserver) {
    observerInstance = new MutationObserver((mutations) => {
      // Check if mutations occurred outside ClariAI's own Shadow DOM
      const hasMeaningfulChange = mutations.some((m) => {
        if (m.target instanceof HTMLElement) {
          if (m.target.closest('#clariai-assistant-root')) return false;
          // Check for dialog/modal or substantial node insertion
          if (
            m.type === 'childList' &&
            m.addedNodes.length > 0 &&
            Array.from(m.addedNodes).some((n) => n instanceof HTMLElement && (n.innerText || '').length > 40)
          ) {
            return true;
          }
          if (m.type === 'attributes' && (m.attributeName === 'class' || m.attributeName === 'open' || m.attributeName === 'aria-hidden')) {
            return true;
          }
          // Visibility toggles via inline style (e.g. modal.style.display='block'):
          // common way of revealing pre-existing agreement markup that childList
          // events alone would never catch.
          if (m.type === 'attributes' && m.attributeName === 'style') {
            const oldValue = typeof (m as MutationRecord & { oldValue?: string }).oldValue === 'string'
              ? (m as MutationRecord & { oldValue?: string }).oldValue!
              : '';
            const newValue = m.target.getAttribute('style') || '';
            const visibilityToggle =
              /display|visibility/i.test(oldValue) || /display|visibility/i.test(newValue);
            if (visibilityToggle) return true;
          }
        }
        return false;
      });

      if (hasMeaningfulChange) {
        debouncedScan();
      }
    });

    observerInstance.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ['class', 'open', 'aria-hidden', 'style'],
    });
  }

  // 3. SPA Route Navigation Hook (pushState, replaceState, popstate)
  hookSpaNavigation();
}

/**
 * Debounces DOM inspection to avoid freezing the browser
 */
function debouncedScan(): void {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    runScan();
  }, CLARIAI_CONFIG.DEBOUNCE_MS);
}

/**
 * Executes a detection scan and triggers the ClariAI corner assistant if confidence >= 70
 */
function runScan(): void {
  const result = detectPageAgreement(document);

  if (result.hasAgreement && result.agreement) {
    const agreement = result.agreement;
    // Notify the background service worker so it can update the toolbar badge.
    // Best-effort: ignore failures when the extension runtime is unavailable.
    try {
      const runtime = (globalThis as any).chrome?.runtime;
      if (runtime?.id && typeof runtime.sendMessage === 'function') {
        runtime.sendMessage({ type: 'AGREEMENT_DETECTED', payload: agreement })?.catch?.(() => {});
      }
    } catch {
      /* no-op */
    }

    // Cross-origin/small embedded frames: a corner widget would be unusable
    // (and unreadable) inside a tiny iframe viewport. Relay the agreement to
    // the page's top frame, which renders the widget instead. The background
    // service worker dedupes AI analysis by content hash so a page embedding
    // the same agreement inline AND in a frame triggers only one AI request.
    if (window.top !== window && (window.innerWidth < 480 || window.innerHeight < 400)) {
      try {
        const runtime = (globalThis as any).chrome?.runtime;
        if (runtime?.id && typeof runtime.sendMessage === 'function') {
          runtime.sendMessage({ type: 'AGREEMENT_IN_FRAME', payload: agreement })?.catch?.(() => {});
        }
      } catch {
        /* no-op */
      }
      return;
    }

    // Render the isolated Shadow DOM corner widget
    renderCornerAssistant(agreement, {
      onDismiss: () => {
        markAgreementProcessed(agreement!.contentHash);
        removeCornerAssistant();
      },
    });
  }
}

/**
 * Hooks into SPA navigation to detect route changes in React, Next.js, Vue, Angular
 */
function hookSpaNavigation(): void {
  const handleUrlChange = () => {
    const currentUrl = window.location.href;
    if (currentUrl !== lastObservedUrl) {
      lastObservedUrl = currentUrl;
      // When route changes, remove any stale widget and run a fresh scan
      removeCornerAssistant();
      setTimeout(runScan, 200);
    }
  };

  window.addEventListener('popstate', handleUrlChange);

  // Monkey-patch pushState & replaceState for seamless SPA tracking
  const originalPush = history.pushState;
  history.pushState = function (...args) {
    const res = originalPush.apply(this, args);
    handleUrlChange();
    return res;
  };

  const originalReplace = history.replaceState;
  history.replaceState = function (...args) {
    const res = originalReplace.apply(this, args);
    handleUrlChange();
    return res;
  };
}

/**
 * Stops observation (cleanup)
 */
export function stopAgreementObserver(): void {
  if (observerInstance) {
    observerInstance.disconnect();
    observerInstance = null;
  }
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
}
