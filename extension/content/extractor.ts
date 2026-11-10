import { AgreementSection } from '../shared/types';
import { CLARIAI_CONFIG } from '../shared/config';

function formatTableNode(tableEl: Element): string {
  const rows = Array.from(tableEl.querySelectorAll('tr'));
  if (rows.length === 0) return '';
  const lines: string[] = [];
  for (const row of rows) {
    const cells = Array.from(row.querySelectorAll('th, td')).map((c) =>
      (c.textContent || '').trim().replace(/\s+/g, ' ')
    );
    if (cells.length > 0 && cells.some(Boolean)) {
      lines.push('| ' + cells.join(' | ') + ' |');
    }
  }
  return lines.join('\n');
}

/**
 * Extracts and cleans agreement content from the current page or modal element.
 * Retains clauses, headings, and legal terms while stripping navigation, headers, and advertisements.
 * Formats financial tables properly and cleanly excludes unrelated Privacy Policy sections in combined documents.
 */
export function extractAgreementContent(rootElement: HTMLElement = document.body): {
  extractedText: string;
  sections: AgreementSection[];
} {
  // Clone element to safely sanitize without affecting live DOM
  const clone = rootElement.cloneNode(true) as HTMLElement;

  // 1. Remove unwanted elements (nav, footer, ads, cookie banners, scripts, styles)
  const ignoredSelectors = [
    'script',
    'style',
    'noscript',
    'iframe',
    'svg',
    'nav',
    'header',
    'footer',
    'aside',
    '[role="navigation"]',
    '[class*="cookie"]',
    '[id*="cookie"]',
    '[class*="advertisement"]',
    '[id*="ad-"]',
    '[class*="ad-"]',
    '.social-share',
    '.comments',
    '.sidebar',
    '#clariai-assistant-root',
  ];

  ignoredSelectors.forEach((sel) => {
    clone.querySelectorAll(sel).forEach((el) => el.remove());
  });

  // 2. Identify sections based on headings (h1, h2, h3, h4, or bold titles).
  // `table` is handled explicitly to preserve tabular data for fee schedules, EMI,
  // interest rates, deductibles and penalties.
  const sections: AgreementSection[] = [];
  const nodes = Array.from(clone.querySelectorAll('h1, h2, h3, h4, [role="heading"], p, ul, ol, li, table'));

  let currentHeading = 'Agreement Overview';
  let currentContent: string[] = [];
  let isCurrentSectionExcluded = false;

  for (const node of nodes) {
    // Avoid double-processing paragraphs/lists that are inside a table already being formatted
    if (node.tagName !== 'TABLE' && node.closest('table')) {
      continue;
    }

    if (node.tagName === 'TABLE') {
      const tableFormatted = formatTableNode(node);
      if (tableFormatted && !isCurrentSectionExcluded) {
        currentContent.push(tableFormatted);
      }
      continue;
    }

    const text = (node.textContent || '').trim().replace(/\s+/g, ' ');
    if (!text) continue;

    const isHeading =
      /^H[1-4]$/.test(node.tagName) ||
      node.getAttribute('role') === 'heading' ||
      /^(section|\d+(\.\d+)*\.?|\([a-z0-9]+\)|article|clause)\s+/i.test(text);

    if (isHeading && text.length < 140) {
      if (currentContent.length > 0 && !isCurrentSectionExcluded) {
        sections.push({
          heading: currentHeading,
          content: currentContent.join('\n\n'),
        });
        currentContent = [];
      }

      currentHeading = text;

      // CRITICAL REQUIREMENT: In combined documents (e.g. Terms & Privacy together),
      // detect the actual Terms sections and exclude unrelated Privacy Policy sections.
      isCurrentSectionExcluded = /^(privacy\s*policy|privacy\s*notice|how\s*we\s*use\s*your\s*data|data\s*protection\s*notice|cookie\s*policy)\b/i.test(text);
    } else if (text.length >= 20 && !isCurrentSectionExcluded) {
      currentContent.push(text);
    }
  }

  if (currentContent.length > 0 && !isCurrentSectionExcluded) {
    sections.push({
      heading: currentHeading,
      content: currentContent.join('\n\n'),
    });
  }

  // 3. Fallback if no structured headings were found
  if (sections.length === 0) {
    const rawParagraphs = Array.from(clone.querySelectorAll('p, li'))
      .map((el) => (el.textContent || '').trim().replace(/\s+/g, ' '))
      .filter((t) => t.length > 25);

    if (rawParagraphs.length > 0) {
      sections.push({
        heading: 'General Terms',
        content: rawParagraphs.join('\n\n'),
      });
    }
  }

  // 4. Build compiled readable text
  let extractedText = sections
    .map((s) => `### ${s.heading}\n${s.content}`)
    .join('\n\n')
    .slice(0, CLARIAI_CONFIG.MAX_EXTRACT_CHARS);

  if (!extractedText.trim()) {
    extractedText = (clone.innerText || clone.textContent || '').slice(0, CLARIAI_CONFIG.MAX_EXTRACT_CHARS);
  }

  return {
    extractedText,
    sections,
  };
}
