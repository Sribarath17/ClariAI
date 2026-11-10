import { scanPageDOM } from './pageScanner';
import { extractAgreementContent } from './extractor';
import { calculateAgreementConfidence, CONFIDENCE_THRESHOLDS } from '../shared/scoring';
import { computeContentHash } from '../shared/hashing';
import { DetectedAgreement, DetectionResult } from '../shared/types';
import { CLARIAI_CONFIG } from '../shared/config';

// Cache of dismissed or already processed agreement hashes to prevent duplicate popups.
// Hydrated from sessionStorage so a dismissed agreement is not repeatedly shown after a
// reload or SPA route change within the same tab.
const PROCESSED_HASHES_KEY = 'clariai_processed_hashes';

function loadProcessedHashes(): Set<string> {
  const set = new Set<string>();
  try {
    const raw = window.sessionStorage.getItem(PROCESSED_HASHES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) parsed.forEach((h) => typeof h === 'string' && set.add(h));
    }
  } catch {
    /* sessionStorage unavailable */
  }
  return set;
}

function persistProcessedHashes(): void {
  try {
    // Keep only the most recent hashes to bound storage usage.
    const recent = Array.from(processedHashes).slice(-100);
    window.sessionStorage.setItem(PROCESSED_HASHES_KEY, JSON.stringify(recent));
  } catch {
    /* sessionStorage unavailable */
  }
}

const processedHashes = loadProcessedHashes();
let lastDetectedAgreement: DetectedAgreement | null = null;

/**
 * Runs deterministic agreement detection on the page.
 */
export function detectPageAgreement(doc: Document = document): DetectionResult {
  // 1. Scan visible page DOM
  const scanInput = scanPageDOM(doc);

  // 2. Compute local deterministic confidence score
  const breakdown = calculateAgreementConfidence(scanInput);

  // 3. Evaluate threshold
  if (breakdown.score < CLARIAI_CONFIG.CONFIDENCE_THRESHOLD) {
    return {
      hasAgreement: false,
      confidence: breakdown.score,
      signals: {
        positive: breakdown.positiveSignals,
        negative: breakdown.negativeSignals,
      },
      reason: `Confidence score ${breakdown.score} is below threshold ${CLARIAI_CONFIG.CONFIDENCE_THRESHOLD}`,
    };
  }

  // 4. Extract clean agreement content
  const modalOrBody = doc.querySelector('dialog[open], [role="dialog"][aria-modal="true"], .modal.show') as HTMLElement;
  const { extractedText, sections } = extractAgreementContent(modalOrBody || doc.body);

  if (extractedText.length < CLARIAI_CONFIG.MIN_AGREEMENT_CHARS && !scanInput.hasCheckboxWithAgreement) {
    return {
      hasAgreement: false,
      confidence: breakdown.score,
      signals: {
        positive: breakdown.positiveSignals,
        negative: [...breakdown.negativeSignals, 'Extracted text below minimum agreement length'],
      },
      reason: 'Extracted content was insufficient to constitute an agreement',
    };
  }

  // 5. Compute content hash for duplicate prevention
  const contentHash = computeContentHash(extractedText, scanInput.url);

  // 6. Check duplicate prevention
  if (processedHashes.has(contentHash)) {
    return {
      hasAgreement: false,
      confidence: breakdown.score,
      signals: {
        positive: breakdown.positiveSignals,
        negative: ['Duplicate agreement: already detected or dismissed on this page'],
      },
      reason: 'Duplicate agreement content already acknowledged or dismissed',
    };
  }

  const detectedAgreement: DetectedAgreement = {
    type: breakdown.inferredType,
    title: breakdown.title,
    confidence: breakdown.score,
    sourceUrl: scanInput.url,
    extractedText,
    sections,
    detectedSignals: breakdown.positiveSignals,
    detectedAt: Date.now(),
    contentHash,
    metadata: {
      isModal: scanInput.isInsideModalOrDialog,
      isCheckboxPresent: scanInput.hasCheckboxWithAgreement,
      pageContext: scanInput.pageContext,
    },
  };

  lastDetectedAgreement = detectedAgreement;

  return {
    hasAgreement: true,
    confidence: breakdown.score,
    agreement: detectedAgreement,
    signals: {
      positive: breakdown.positiveSignals,
      negative: breakdown.negativeSignals,
    },
    reason: `Agreement detected with confidence score ${breakdown.score}/100`,
  };
}

/**
 * Marks a content hash as dismissed or acknowledged so it never repeatedly pops up.
 */
export function markAgreementProcessed(contentHash: string): void {
  processedHashes.add(contentHash);
  persistProcessedHashes();
}

/**
 * Gets the last detected agreement
 */
export function getLastDetectedAgreement(): DetectedAgreement | null {
  return lastDetectedAgreement;
}

/**
 * Clears processed hashes (e.g. for testing)
 */
export function clearProcessedHashes(): void {
  processedHashes.clear();
  lastDetectedAgreement = null;
  try {
    window.sessionStorage.removeItem(PROCESSED_HASHES_KEY);
  } catch {
    /* sessionStorage unavailable */
  }
}
