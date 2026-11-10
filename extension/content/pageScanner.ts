import { PageScanInput } from '../shared/scoring';

/**
 * Robust page scanner that inspects the current document for meaningful agreement content.
 * Prioritizes visible modals, forms, accordions, and substantive text while ignoring headers, footers, and ads.
 */
export function scanPageDOM(doc: Document = document): PageScanInput {
  const url = window.location.href;
  const pageTitle = doc.title || '';

  // 1. Check for active open Modals or Dialogs
  const modalSelectors = [
    'dialog[open]',
    '[role="dialog"][aria-modal="true"]',
    '[role="dialog"]:not([aria-hidden="true"])',
    '.modal.show',
    '.modal.is-active',
    '.modal-open',
    '[class*="modal"][style*="display: block"]',
    '[class*="popup"]:not([style*="display: none"])',
  ];

  let modalElement: HTMLElement | null = null;
  for (const sel of modalSelectors) {
    const el = doc.querySelector(sel);
    if (el && el instanceof HTMLElement && isElementVisible(el)) {
      modalElement = el;
      break;
    }
  }

  const searchRoot: HTMLElement = modalElement || doc.body || doc.documentElement;
  const isInsideModalOrDialog = Boolean(modalElement);

  // 2. Identify Page Context (signup, checkout, payment, etc.)
  let pageContext: PageScanInput['pageContext'] = 'standalone';
  const urlLower = url.toLowerCase();
  const bodyTextLower = (doc.body?.innerText || '').slice(0, 5000).toLowerCase();

  if (/checkout|order|cart|pay\b|payment|billing/i.test(urlLower) || /order\s*summary|place\s*order|pay\s*now/i.test(bodyTextLower)) {
    pageContext = 'checkout';
  } else if (/signup|register|create-account|join\b/i.test(urlLower) || /create\s*(your\s*)?account|sign\s*up/i.test(bodyTextLower)) {
    pageContext = 'signup';
  } else if (/subscription|pricing|plans/i.test(urlLower)) {
    pageContext = 'subscription';
  }

  // 3. Scan for Agreement Checkboxes & Buttons
  let hasCheckboxWithAgreement = false;
  let checkboxLabelText = '';
  const checkboxes = searchRoot.querySelectorAll('input[type="checkbox"]');

  for (const cb of Array.from(checkboxes)) {
    if (cb instanceof HTMLInputElement && isElementVisible(cb)) {
      // Find associated label or parent container text
      let labelText = '';
      if (cb.id) {
        const label = doc.querySelector(`label[for="${cb.id}"]`);
        if (label) labelText = label.textContent || '';
      }
      if (!labelText && cb.parentElement) {
        labelText = cb.parentElement.textContent || '';
      }

      if (/terms|conditions|agreement|agree|accept|tos\b|privacy/i.test(labelText)) {
        hasCheckboxWithAgreement = true;
        checkboxLabelText = labelText.trim();
        break;
      }
    }
  }

  // 4. Scan Headings (excluding nav, footer, header)
  const headings: string[] = [];
  const headingElements = searchRoot.querySelectorAll('h1, h2, h3, h4, [role="heading"]');

  for (const el of Array.from(headingElements)) {
    if (el instanceof HTMLElement && isElementVisible(el) && !isInsideIgnoredRegion(el)) {
      const text = (el.innerText || el.textContent || '').trim();
      if (text.length >= 3 && text.length <= 160) {
        headings.push(text);
      }
    }
  }

  // 5. Scan Paragraphs & Clauses (excluding nav, footer, header, cookie banners)
  const paragraphs: string[] = [];
  const textElements = searchRoot.querySelectorAll('p, li, article, section, [class*="clause"], [class*="term"]');

  for (const el of Array.from(textElements)) {
    if (el instanceof HTMLElement && isElementVisible(el) && !isInsideIgnoredRegion(el)) {
      // Avoid counting parents of already collected text
      if (el.tagName === 'SECTION' || el.tagName === 'ARTICLE') continue;
      const text = (el.innerText || el.textContent || '').trim();
      if (text.length >= 25) {
        paragraphs.push(text);
      }
    }
  }

  // 6. Check if occurrence is isolated strictly to Footer or Navigation
  // (CRITICAL REQUIREMENT: A footer-only link must NOT trigger the popup)
  const agreementKeywordsRegex = /terms?\s*(&|and|[-–—/])\s*conditions?|term\s*and\s*condition|terms?[-–—\s]+of[-–—\s]+(service|use)|user[-–—\s]+agreement|service[-–—\s]+agreement|loan[-–—\s]+(agreement|terms?)|insurance[-–—\s]+(policy[-–—\s]+)?terms?|end\s*user\s*license\s*agreement|\beula\b/i;

  const allAgreementMatches = Array.from(doc.querySelectorAll('a, span, p')).filter((el) =>
    agreementKeywordsRegex.test(el.textContent || '')
  );

  let isFooterOnly = false;
  let isNavOnly = false;

  if (allAgreementMatches.length > 0) {
    const onlyInFooter = allAgreementMatches.every((el) => Boolean(el.closest('footer, [id*="footer"], [class*="footer"]')));
    const onlyInNav = allAgreementMatches.every((el) => Boolean(el.closest('nav, [id*="nav"], [class*="nav"], header')));

    if (onlyInFooter && paragraphs.length < 3 && !hasCheckboxWithAgreement && !isInsideModalOrDialog) {
      isFooterOnly = true;
    }
    if (onlyInNav && paragraphs.length < 3 && !hasCheckboxWithAgreement && !isInsideModalOrDialog) {
      isNavOnly = true;
    }
  }

  const bodyText = (modalElement ? modalElement.innerText : doc.body?.innerText || '').slice(0, 30000);

  // Scan specifically for interactive acceptance buttons/controls
  const actionButtons = Array.from(searchRoot.querySelectorAll('button, input[type="submit"], input[type="button"], [role="button"], a.btn, a.button'));
  let hasAcceptanceButton = false;
  for (const btn of actionButtons) {
    if (btn instanceof HTMLElement && isElementVisible(btn) && !isInsideIgnoredRegion(btn)) {
      const btnText = (btn.innerText || btn.textContent || (btn as HTMLInputElement).value || '').trim();
      if (/^(i\s+)?(accept|agree|confirm|complete\s*order|place\s*order|submit\s*order|proceed\s*to\s*checkout|create\s*(my\s*)?account|sign\s*up)(\s+.*)?$/i.test(btnText) ||
          /^(accept|agree|continue|submit|proceed|sign\s*up)$/i.test(btnText)) {
        hasAcceptanceButton = true;
        break;
      }
    }
  }
  if (!hasAcceptanceButton) {
    hasAcceptanceButton = /by\s+(clicking|continuing|signing\s*up|proceeding).*you\s+(agree|accept)/i.test(bodyText.slice(0, 2000));
  }

  return {
    url,
    pageTitle,
    headings,
    paragraphs,
    bodyText,
    hasCheckboxWithAgreement,
    hasAcceptanceButton,
    checkboxLabelText,
    isInsideModalOrDialog,
    isFooterOnly,
    isNavOnly,
    pageContext,
  };
}

/**
 * Checks if an element is currently visible in the DOM
 */
function isElementVisible(el: HTMLElement): boolean {
  if (typeof window === 'undefined') return true;
  if (!el.offsetParent && el.tagName !== 'BODY' && el.tagName !== 'HTML') {
    // position:fixed and position:sticky elements legitimately have a null
    // offsetParent (most modern modal dialogs are fixed). Fall back to layout
    // geometry instead of wrongly treating them as hidden.
    const rect =
      typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
    if (!rect || (rect.width === 0 && rect.height === 0)) return false;
  }
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
  return true;
}

/**
 * Checks if an element resides inside headers, footers, navs, or cookie banners
 */
function isInsideIgnoredRegion(el: HTMLElement): boolean {
  return Boolean(
    el.closest(
      'footer, [id*="footer"], [class*="footer"], nav, [role="navigation"], header, aside, [id*="ad-"], [class*="ad-"], [class*="cookie"], [id*="cookie"]'
    )
  );
}
