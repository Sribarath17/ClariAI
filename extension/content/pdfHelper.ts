/**
 * PDF page helper.
 *
 * Chrome's PDF viewer renders PDFs through a privileged plugin: the document
 * text is NOT part of the page DOM and content scripts cannot read it. No
 * automatic extraction is attempted here — pretending otherwise would risk
 * fabricated analysis.
 *
 * What this DOES do (explicit, user-triggered consent only):
 * - Detects when the user is actually viewing a PDF (top-level .pdf URL, or
 *   a page embedding an application/x-pdf document).
 * - Renders a small dismissible pill in the familiar ClariAI style.
 * - Clicking it opens the ClariAI app, where the existing upload pipeline
 *   (inline PDF text extraction) handles the document. No page content upload,
 *   no silent fetching, no key exposure.
 */
import { resolveApiBaseUrl } from '../shared/config';

let pdfPillRoot: HTMLElement | null = null;
const PDF_PILL_DISMISSED_KEY = 'clariai_pdf_pill_dismissed';
const PDF_LINK_PILL_DISMISSED_KEY = 'clariai_pdf_link_pill_dismissed';

export function isPdfViewingContext(): boolean {
  try {
    if (window.top !== window) return false; // only the top frame
    if (!/^https?:/i.test(window.location.protocol)) return false;
    const path = window.location.pathname.toLowerCase();

    // Chrome's built-inPDF viewer pages: URL points straight at the .pdf file
    if (/\.pdf(\?|#|$)/.test(path)) return true;

    // Pages that embed a PDF viewer (e.g. document preview panes)
    const embeds = Array.from(document.querySelectorAll('embed, object, iframe'));
    return embeds.some((el) => {
      const type = (el as HTMLElement).getAttribute?.('type') || '';
      const src = (el as HTMLElement).getAttribute?.('src') || (el as HTMLElement).getAttribute?.('data') || '';
      return /pdf/i.test(type) || (/\.pdf(\?|#|$)/i.test(src) && el.tagName !== 'A');
    });
  } catch {
    return false;
  }
}

export function maybeRenderPdfPill(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (!isPdfViewingContext()) return;
  if (document.getElementById('clariai-pdf-pill-root')) return;

  // The user dismissed pill for this tab/browser session — respect it.
  try {
    if (window.sessionStorage.getItem(PDF_PILL_DISMISSED_KEY) === '1') return;
  } catch {
    /* sessionStorage unavailable — render anyway */
  }

  const root = document.createElement('div');
  root.id = 'clariai-pdf-pill-root';
  root.style.cssText =
    'all: initial; position: fixed; top: 12px; left: 50%; transform: translateX(-50%); z-index: 2147483646; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;';

  const shadow = root.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      .pill {
        display: flex;
        align-items: center;
        gap: 10px;
        background: #141417;
        color: #f4f4f5;
        border: 1px solid #3f3f46;
        border-radius: 12px;
        box-shadow: 0 10px 20px -6px rgba(0,0,0,0.55);
        padding: 8px 12px;
        font-size: 12px;
        max-width: min(92vw, 560px);
      }
      .emblem {
        width: 20px; height: 20px; flex: 0 0 20px;
        background: linear-gradient(135deg, #4f46e5, #06b6d4);
        border-radius: 5px;
        display: flex; align-items: center; justify-content: center;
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
      .err { color: #fca5a5; font-size: 11px; }
    </style>
    <div class="pill" role="status">
      <div class="emblem">C</div>
      <div class="msg" id="clariai-pdf-msg">This looks like a PDF agreement. ClariAI can analyze its text — nothing is read or sent without your click.</div>
      <button class="btn" id="clariai-pdf-analyze">Analyze PDF with ClariAI</button>
      <button class="btn-plain" id="clariai-pdf-open">Upload manually</button>
      <button class="close" id="clariai-pdf-close" title="Dismiss" aria-label="Dismiss ClariAI PDF hint">×</button>
    </div>
  `;

  shadow.getElementById('clariai-pdf-close')?.addEventListener('click', () => {
    removePdfPill();
    try {
      window.sessionStorage.setItem(PDF_PILL_DISMISSED_KEY, '1');
    } catch {
      /* ignore */
    }
  });

  // Manual-upload path (existing document-upload pipeline; unchanged behavior).
  shadow.getElementById('clariai-pdf-open')?.addEventListener('click', async () => {
    const runtime = (globalThis as any).chrome?.runtime;
    try {
      if (runtime?.id && typeof runtime.sendMessage === 'function') {
        const response = await runtime.sendMessage({ type: 'OPEN_PDF_IN_APP' });
        if (response?.success && response.url) {
          window.open(response.url, '_blank');
          return;
        }
      }
    } catch {
      /* fall through to plain open */
    }
    // Non-extension fallback: still never attaches page content or keys.
    const baseUrl = await resolveApiBaseUrl();
    window.open(baseUrl, '_blank');
  });

  // Consent-based extraction: the click is the user's explicit authorization.
  // The service worker fetches + parses (offscreen pdf.js) and hands the TEXT
  // to the ClariAI app via a single-use token. Failures are reported as-is.
  shadow.getElementById('clariai-pdf-analyze')?.addEventListener('click', async () => {
    const runtime = (globalThis as any).chrome?.runtime;
    const msg = shadow.getElementById('clariai-pdf-msg');
    const analyzeBtn = shadow.getElementById('clariai-pdf-analyze') as HTMLButtonElement | null;
    if (!analyzeBtn) return;

    const setBusy = (busy: boolean) => {
      analyzeBtn.disabled = busy;
      analyzeBtn.textContent = busy ? 'Analyzing…' : 'Analyze PDF with ClariAI';
    };
    setBusy(true);
    if (msg) msg.textContent = 'Reading the PDF text securely…';

    // The embedded document URL, or (top-level direct navigation) this page's
    // own URL. Chrome blocks content scripts in its PDF viewer, so the direct
    // case is handled by the toolbar icon instead — the pill link simply keeps
    // the same message types orthogonal.
    const embed = Array.from(document.querySelectorAll('embed, object, iframe'))
      .map((el) => el.getAttribute?.('src') || el.getAttribute?.('data') || '')
      .find((src) => /\.pdf(\?|#|$)/i.test(src || ''));
    const targetUrl = embed
      ? new URL(embed, window.location.href).toString()
      : window.location.href;

    try {
      if (runtime?.id && typeof runtime.sendMessage === 'function') {
        const response = await runtime.sendMessage({
          type: 'ANALYZE_PDF_URL',
          payload: { url: targetUrl },
        });
        if (response?.success) {
          if (msg) msg.textContent = 'Opening your analysis in the ClariAI app…';
          setBusy(false);
          if (!response.openedInApp) {
            const baseUrl = await resolveApiBaseUrl();
            window.open(response.appUrl || baseUrl, '_blank');
          }
          return;
        }
        throw new Error(response?.error || 'PDF analysis failed');
      }
      throw new Error('Extension runtime unavailable');
    } catch (err: any) {
      const detail = err?.message ? String(err.message).slice(0, 180) : 'unknown error';
      if (msg) {
        msg.innerHTML = '';
        const errBox = document.createElement('span');
        errBox.className = 'err';
        errBox.textContent = `Could not analyze the PDF: ${detail}`;
        msg.appendChild(errBox);
      }
      setBusy(false); // Retry stays available; upload path is untouched.
    }
  });

  (document.body || document.documentElement).appendChild(root);
  pdfPillRoot = root;
}

export function removePdfPill(): void {
  if (pdfPillRoot && pdfPillRoot.parentNode) {
    pdfPillRoot.parentNode.removeChild(pdfPillRoot);
  }
  pdfPillRoot = null;
}

// ---------------------------------------------------------------------------
// Direct PDF-agreement LINKS on ordinary pages.
// A page linking a document named like an agreement ("…/terms-and-conditions/"
// "loan-agreement.pdf") gets a small, user-consented hint: one click runs the
// explicit extract→handoff flow on that specific link's href. Nothing is
// fetched automatically; pages merely naming a PDF never show the hint.
// ---------------------------------------------------------------------------
const AGREEMENT_PDF_HREF_RE = /\.(pdf|PDF)(\?|#|$)/;
const AGREEMENT_NAME_RE = /terms|condit|agreement|contract|policy|loan|insurance|tos\b|eula/i;

export function findAgreementPdfLinks(scope: ParentNode = document): HTMLAnchorElement[] {
  try {
    return Array.from((scope as Document).querySelectorAll('a[href]')).filter((a) => {
      const href = a.getAttribute('href') || '';
      if (!AGREEMENT_PDF_HREF_RE.test(href)) return false;
      try {
        const url = new URL(href, window.location.href);
        if (!/^https?:$/.test(url.protocol)) return false;
        if (!AGREEMENT_NAME_RE.test(decodeURIComponent(url.pathname))) return false;
        return true;
      } catch {
        return false;
      }
    }) as HTMLAnchorElement[];
  } catch {
    return [];
  }
}

export function maybeRenderPdfLinkHint(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (!document.body) return;
  if (document.getElementById('clariai-pdf-link-pill-root')) return;
  try {
    if (window.sessionStorage.getItem(PDF_LINK_PILL_DISMISSED_KEY) === '1') return;
  } catch {
    /* sessionStorage unavailable — render anyway */
  }

  const links = findAgreementPdfLinks();
  if (links.length === 0) return;
  const target = links[0] as HTMLAnchorElement;
  const targetUrl = new URL(target.getAttribute('href')!, window.location.href).toString();
  const name = decodeURIComponent(targetUrl.split('/').pop()!.split(/[?#]/)[0]).replace(/\.pdf$/i, '');

  const root = document.createElement('div');
  root.id = 'clariai-pdf-link-pill-root';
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
        max-width: min(92vw, 560px);
      }
      .emblem {
        width: 20px; height: 20px; flex: 0 0 20px;
        background: linear-gradient(135deg, #4f46e5, #06b6d4);
        border-radius: 5px; display: flex; align-items: center; justify-content: center;
        color: white; font-weight: 900; font-size: 11px;
      }
      .msg { color: #d4d4d8; line-height: 1.35; min-width: 0; }
      .name { color: #a5b4fc; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block; max-width: 240px; }
      .btn {
        background: #4f46e5; color: #ffffff; border: none;
        padding: 6px 10px; border-radius: 8px;
        font-size: 11px; font-weight: 600; cursor: pointer; white-space: nowrap;
      }
      .btn:hover { background: #4338ca; }
      .btn:disabled { opacity: .6; cursor: default; }
      .close {
        background: transparent; border: none; color: #71717a;
        cursor: pointer; font-size: 14px; padding: 2px 4px; line-height: 1;
      }
      .close:hover { color: #ffffff; }
      .err { color: #fca5a5; font-size: 11px; }
    </style>
    <div class="pill" role="status">
      <div class="emblem">C</div>
      <div class="msg"><span class="name"></span><span id="clariai-pdf-link-text">This page links to a PDF agreement. ClariAI can analyze its text — only with your click.</span></div>
      <button class="btn" id="clariai-pdf-link-analyze">Analyze PDF</button>
      <button class="close" id="clariai-pdf-link-close" title="Dismiss" aria-label="Dismiss ClariAI PDF link hint">×</button>
    </div>
  `;
  (shadow.querySelector('.name') as HTMLElement).textContent = name;

  shadow.getElementById('clariai-pdf-link-close')?.addEventListener('click', () => {
    if (root.parentNode) root.parentNode.removeChild(root);
    try {
      window.sessionStorage.setItem(PDF_LINK_PILL_DISMISSED_KEY, '1');
    } catch {
      /* ignore */
    }
  });

  shadow.getElementById('clariai-pdf-link-analyze')?.addEventListener('click', async () => {
    const runtime = (globalThis as any).chrome?.runtime;
    const analysisText = shadow.getElementById('clariai-pdf-link-text');
    const analyzeBtn = shadow.getElementById('clariai-pdf-link-analyze') as HTMLButtonElement | null;
    if (!analyzeBtn) return;
    analyzeBtn.disabled = true;
    analyzeBtn.textContent = 'Analyzing…';
    try {
      if (runtime?.id && typeof runtime.sendMessage === 'function') {
        const response = await runtime.sendMessage({
          type: 'ANALYZE_PDF_URL',
          payload: { url: targetUrl },
        });
        if (response?.success) {
          if (analysisText) analysisText.textContent = 'Opening your analysis in the ClariAI app…';
          if (!response.openedInApp) {
            const appUrl = (response as any).appUrl || (await resolveApiBaseUrl());
            window.open(appUrl, '_blank');
          }
          return;
        }
        throw new Error(response?.error || 'PDF analysis failed');
      }
      throw new Error('Extension runtime unavailable');
    } catch (err: any) {
      const detail = err?.message ? String(err.message).slice(0, 180) : 'unknown error';
      if (analysisText) {
        analysisText.innerHTML = '';
        const errBox = document.createElement('span');
        errBox.className = 'err';
        errBox.textContent = `Could not analyze the PDF: ${detail}`;
        analysisText.appendChild(errBox);
      }
      analyzeBtn.disabled = false;
      analyzeBtn.textContent = 'Analyze PDF';
    }
  });

  document.body.appendChild(root);
}
