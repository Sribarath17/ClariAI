import * as pdfjsLib from 'pdfjs-dist';
// Text extraction runs pdf.js with its worker next to THIS module — the
// absolute URL keeps it correct no matter which page loads the module.
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.min.mjs', import.meta.url).href;
// Standard font data is copied next to the worker by build-extension.js.
// PDFs that use a NON-embedded base-14 font (plain Helvetica/Times/Courier —
// very common in ToS documents) make pdf.js fetch these substitution glyphs;
// without the URL pdf.js warns "Ensure that the `standardFontDataUrl` API
// parameter is provided" and degrades metrics for such fonts.
const STANDARD_FONTS_URL = new URL('./standard-fonts/', import.meta.url).href;

/**
 * PDF page helper.
 *
 * Chrome's PDF viewer renders PDFs through a privileged engine: the document
 * text is NOT part of the host page DOM, so content scripts cannot read it.
 * Automatic extraction would risk fabricated analysis, so parsing is strictly
 * OPT-IN: the user clicks "Analyze PDF with ClariAI" (toolbar icon or page
 * pill). The service worker then:
 *   1. fetches the PDF bytes (privileged context, existing host permissions),
 *   2. delegates parsing to this offscreen document running pdf.js
 *      (the documented MV3 pattern for DOM/library work in service workers),
 *   3. POSTs the extracted TEXT to the trusted ClariAI backend and opens the
 *      app with a single-use handoff token (never the raw URL/text).
 * No page content is analyzed without that explicit user click, and a PDF
 * with no extractable text (e.g. a scan) fails honestly with an upload hint.
 */

const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_PAGES = 60;
const MIN_TEXT_CHARS = 50;

function fail(id: string, error: unknown): void {
  const detail = error instanceof Error ? error.message : String(error);
  try {
    chrome.runtime.sendMessage({
      target: 'service-worker',
      type: 'CLARIAI_PDF_RESULT',
      id,
      ok: false,
      error: detail.slice(0, 300),
    });
  } catch {
    /* service worker may have gone idle; nothing more we can do */
  }
}

function succeed(id: string, text: string): void {
  try {
    chrome.runtime.sendMessage({
      target: 'service-worker',
      type: 'CLARIAI_PDF_RESULT',
      id,
      ok: true,
      text: text.slice(0, 50000),
    });
  } catch {
    /* same as above */
  }
}

export async function parsePdfText(rawUrl: string): Promise<string> {
  if (!/^https?:/i.test(rawUrl)) {
    throw new Error('Only http(s) PDF documents can be analyzed');
  }

  const res = await fetch(rawUrl, { credentials: 'include' });
  if (!res.ok) {
    throw new Error(`Fetching the PDF failed with status ${res.status}`);
  }
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength > MAX_PDF_BYTES) {
    throw new Error('This PDF exceeds the 25 MB processing limit — upload it in the ClariAI app instead');
  }

  // Verify it really is a PDF before spending a parse on it.
  const magic = String.fromCharCode(...new Uint8Array(bytes, 0, 8)).trim();
  if (!magic.startsWith('%PDF')) {
    throw new Error('This link does not point to a valid PDF document');
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(bytes),
    useWorkerFetch: false,
    useSystemFonts: false,
    disableAutoFetch: true,
    standardFontDataUrl: STANDARD_FONTS_URL,
  });
  const doc = await loadingTask.promise;

  try {
    const pageLimit = Math.min(doc.numPages, MAX_PAGES);
    const parts: string[] = [];
    for (let i = 1; i <= pageLimit; i++) {
      const page = await doc.getPage(i);
      try {
        const content = await page.getTextContent();
        const line = (content.items as Array<{ str?: string }>)
          .map((item) => (typeof item.str === 'string' ? item.str : ''))
          .join(' ')
          .replace(/[ \t]+/g, ' ')
          .trim();
        if (line) parts.push(line);
      } finally {
        page.cleanup();
      }
    }

    const text = parts.join('\n\n');
    if (text.replace(/\s+/g, ' ').trim().length < MIN_TEXT_CHARS) {
      throw new Error('No extractable text — this PDF looks like a scan or image. Upload it in the ClariAI app instead.');
    }
    return text;
  } finally {
    try {
      await loadingTask.destroy();
    } catch {
      /* ignore teardown races */
    }
  }
}

chrome.runtime.onMessage.addListener((message: any, _sender, sendResponse) => {
  if (message?.target !== 'offscreen') return;
  // Handshake so the service worker knows the parser module is loaded and
  // listening — MV3 gives no delivery guarantee for a request sent while the
  // document is still loading, so send-before-ready would be silently lost.
  if (message?.type === 'CLARIAI_PDF_PING') {
    sendResponse({ received: true });
    return;
  }
  if (message?.type !== 'CLARIAI_PARSE_PDF') return;

  const id = typeof message.id === 'string' ? message.id : '';
  const url = typeof message.url === 'string' ? message.url : '';
  if (!id || !url) {
    fail(id || 'unknown', 'Malformed parse request');
    return;
  }

  parsePdfText(url)
    .then((text) => succeed(id, text))
    .catch((err) => fail(id, err));

  sendResponse({ received: true });
  return true;
});
