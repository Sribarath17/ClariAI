import { AgreementType } from './types';

export interface ScoreBreakdown {
  score: number;
  positiveSignals: string[];
  negativeSignals: string[];
  inferredType: AgreementType;
  title: string;
}

export interface PageScanInput {
  url: string;
  pageTitle: string;
  headings: string[];
  paragraphs: string[];
  bodyText: string;
  hasCheckboxWithAgreement: boolean;
  hasAcceptanceButton: boolean;
  checkboxLabelText?: string;
  isInsideModalOrDialog: boolean;
  isFooterOnly: boolean;
  isNavOnly: boolean;
  pageContext?: 'signup' | 'checkout' | 'payment' | 'standalone' | 'subscription' | 'other';
}

export const STRONG_AGREEMENT_HEADINGS = [
  /terms?\s*(&|and|[-–—/])\s*conditions?/i,
  /terms?[-–—]and[-–—]conditions?/i,
  /terms?\s*(&|and|[-–—/])\s*condition\b/i,
  /term\s*(&|and|[-–—/])\s*conditions?\b/i,
  /terms?\s*of\s*service/i,
  /terms?[-–—]of[-–—]service/i,
  /terms?\s*of\s*use/i,
  /terms?[-–—]of[-–—]use/i,
  /(user|customer|account|client|member)\s*(registration\s*)?agreement/i,
  /(user|customer|account|client|member)[-–—]agreement/i,
  /service\s*agreement/i,
  /service[-–—]agreement/i,
  /subscription\s*agreement/i,
  /purchase\s*terms/i,
  /payment\s*terms/i,
  /cancellation\s*terms/i,
  /membership\s*terms/i,
  /loan\s*(agreement|terms?)/i,
  /loan[-–—](agreement|terms?)/i,
  /insurance\s*(agreement|(policy\s*)?(terms?|wordings?|conditions?))/i,
  /insurance[-–—](agreement|policy[-–—]terms?)/i,
  /policy\s*terms?\s*(&|and|[-–—/])\s*conditions?/i,
  /financing\s*terms/i,
  /master\s*services?\s*agreement/i,
  /end\s*user\s*license\s*agreement/i,
  /\beula\b/i,
];

const ACCEPTANCE_PATTERNS = [
  /by\s+(clicking|accepting|submitting|proceeding|signing|checking|continuing)(\s+[^,.\n]{1,30})?,?\s*(you|i)?\s*(agree|accept|consent)/i,
  /i\s+(have\s+read\s+and\s+)?(agree|accept)\s+to\s+the/i,
  /subject\s+to\s+(the\s+)?terms/i,
  /legally\s+binding\s+agreement/i,
  /(you\s+)?(agree|accept)\s+to\s+be\s+bound/i,
  /accept\s+(our\s+)?(user\s+agreement|terms|service\s+terms)/i,
  /agree\s+to\s+all\s+terms/i,
  /conditions\s+of\s+use/i,
  /please\s+read\s+these\s+terms\s+carefully/i,
];

const CONTRACTUAL_CLAUSE_PATTERNS = [
  /limitation\s+of\s+liability/i,
  /indemnification|indemnity/i,
  /dispute\s+resolution|arbitration/i,
  /governing\s+law/i,
  /termination\s+of\s+service/i,
  /intellectual\s+property\s+rights/i,
  /warranties\s+and\s+disclaimers/i,
  /severability/i,
  /exclusions?\s+clause|what\s+is\s+not\s+covered/i,
];

const PAYMENT_RENEWAL_PATTERNS = [
  /automatic\s*(recurring\s*)?renewal/i,
  /cancellation\s*(policy|fee|penalty)/i,
  /refund\s*(policy|conditions)/i,
  /billing\s*cycle/i,
  /recurring\s*(charge|fee|payment)/i,
  /prepayment\s*penalty/i,
  /late\s*payment\s*(fee|interest|charge)/i,
  /non-refundable/i,
];

const LOAN_PATTERNS = [
  /loan\s+amount|principal\s+sum/i,
  /annual\s+percentage\s+rate|apr\b/i,
  /interest\s+rate\s+of/i,
  /equated\s+monthly\s+installment|emi\b/i,
  /loan\s+tenure|repayment\s+period/i,
  /processing\s+fee/i,
  /foreclosure\s+charges/i,
  /collateral\s+or\s+security/i,
  /event\s+of\s+default/i,
];

const INSURANCE_PATTERNS = [
  /sum\s+insured|coverage\s+amount/i,
  /annual\s+premium|premium\s+payable/i,
  /waiting\s+period\s+of/i,
  /co-payment|co-pay/i,
  /compulsory\s+deductible/i,
  /exclusions?\s+clause|what\s+is\s+not\s+covered/i,
  /cashless\s+hospitalization/i,
  /claim\s+settlement\s+procedure/i,
];

const PRIVACY_PATTERNS = [
  /privacy\s*policy/i,
  /privacy\s*notice/i,
  /how\s*we\s*use\s*your\s*personal\s*data/i,
  /data\s*protection\s*notice/i,
  /california\s*consumer\s*privacy\s*act|ccpa\b/i,
  /general\s*data\s*protection\s*regulation|gdpr\b/i,
];

const COOKIE_PATTERNS = [
  /cookie\s*policy/i,
  /cookie\s*preferences/i,
  /manage\s*cookies/i,
  /we\s*use\s*cookies/i,
  /cookie\s*banner/i,
];

/**
 * Calculates a programmatic confidence score (0 to 100) based on real multi-signal evaluation.
 */
export function calculateAgreementConfidence(input: PageScanInput): ScoreBreakdown {
  let score = 0;
  const positiveSignals: string[] = [];
  const negativeSignals: string[] = [];
  let inferredType: AgreementType = 'terms';
  let title = input.pageTitle || 'Terms and Conditions';

  const combinedHeadings = input.headings.join(' ');
  const combinedText = (input.headings.join(' ') + ' ' + input.paragraphs.join(' ') + ' ' + input.bodyText).slice(0, 30000);
  const urlLower = input.url.toLowerCase();

  // 1. Strong Agreement Heading (+30)
  for (const pattern of STRONG_AGREEMENT_HEADINGS) {
    if (pattern.test(combinedHeadings) || pattern.test(input.pageTitle)) {
      score += 30;
      positiveSignals.push('Strong agreement heading detected');
      const match = combinedHeadings.match(pattern) || input.pageTitle.match(pattern);
      if (match) title = match[0].trim();
      break;
    }
  }

  // 2. Substantial Agreement Text Length (+25)
  // At least 400 characters of structured paragraph/clause text
  const substantialLength = input.paragraphs.reduce((sum, p) => sum + p.length, 0);
  if (substantialLength >= 400) {
    score += 25;
    positiveSignals.push(`Substantial agreement content (${substantialLength} chars)`);
  } else if (substantialLength >= 200) {
    score += 15;
    positiveSignals.push(`Moderate text content (${substantialLength} chars)`);
  }

  // 3. Agreement-Related Acceptance Language (+20)
  for (const pattern of ACCEPTANCE_PATTERNS) {
    if (pattern.test(combinedText)) {
      score += 20;
      positiveSignals.push('Acceptance/binding commitment language found');
      break;
    }
  }

  // 4. Legal / Contractual Clauses (+15)
  let clauseMatches = 0;
  for (const pattern of CONTRACTUAL_CLAUSE_PATTERNS) {
    if (pattern.test(combinedText)) {
      clauseMatches++;
    }
  }
  if (clauseMatches >= 2) {
    score += 15;
    positiveSignals.push(`Standard contractual clauses present (${clauseMatches} found)`);
  } else if (clauseMatches === 1) {
    score += 8;
    positiveSignals.push('Contractual clause present');
  }

  // 5. Payment / Renewal / Cancellation Conditions (+15)
  for (const pattern of PAYMENT_RENEWAL_PATTERNS) {
    if (pattern.test(combinedText)) {
      score += 15;
      positiveSignals.push('Payment, renewal, or cancellation conditions detected');
      break;
    }
  }

  // 6. Agreement Checkbox or Acceptance Button (+15 / +10)
  if (input.hasCheckboxWithAgreement) {
    score += 15;
    positiveSignals.push('Agreement acceptance checkbox present');
  }

  if (input.hasAcceptanceButton) {
    score += 10;
    positiveSignals.push('Acceptance button present');
  }

  if (input.checkboxLabelText) {
    for (const pattern of STRONG_AGREEMENT_HEADINGS) {
      if (pattern.test(input.checkboxLabelText)) {
        score += 15;
        positiveSignals.push('Agreement referenced directly in checkbox label');
        break;
      }
    }
  }

  // 7. Relevant URL / Path (+10)
  if (
    /terms|agreement|legal|tos|terms-of-service|terms-and-conditions|user-agreement|contract|checkout|signup/i.test(
      urlLower
    )
  ) {
    score += 10;
    positiveSignals.push('Relevant agreement/checkout URL path');
  }

  // 8. Loan Contractual Terminology (+15)
  let loanMatches = 0;
  for (const pattern of LOAN_PATTERNS) {
    if (pattern.test(combinedText)) loanMatches++;
  }
  if (loanMatches >= 2) {
    score += 15;
    positiveSignals.push(`Loan agreement terms detected (${loanMatches} terms)`);
    inferredType = 'loan';
  }

  // 9. Insurance Contractual Terminology (+15)
  let insuranceMatches = 0;
  for (const pattern of INSURANCE_PATTERNS) {
    if (pattern.test(combinedText)) insuranceMatches++;
  }
  if (insuranceMatches >= 2) {
    score += 15;
    positiveSignals.push(`Insurance policy terms detected (${insuranceMatches} terms)`);
    inferredType = 'insurance';
  }

  // Modal context boost (+5)
  if (input.isInsideModalOrDialog) {
    score += 5;
    positiveSignals.push('Displayed inside active agreement modal/dialog');
  }

  // ==========================================
  // NEGATIVE SIGNALS (PENALTIES & GUARDS)
  // ==========================================

  // CRITICAL REQUIREMENT: Privacy Policy must NOT be treated as automatic detection target (-30)
  // But a page or checkbox that explicitly references Terms & Conditions alongside
  // Privacy Policy (e.g. "I agree to the Terms of Service and Privacy Policy")
  // is a real agreement and must NOT be penalized as privacy-only.
  const hasStrongAgreementHeading = STRONG_AGREEMENT_HEADINGS.some((p) => p.test(combinedHeadings));
  const checkboxHasTerms = Boolean(
    input.checkboxLabelText && /terms|conditions?|agreement|tos\b|eula\b/i.test(input.checkboxLabelText)
  );

  const isPrivacyOnlyCheckbox = Boolean(
    input.checkboxLabelText &&
    PRIVACY_PATTERNS.some((p) => p.test(input.checkboxLabelText!)) &&
    !checkboxHasTerms
  );

  const isPrivacyPage =
    (PRIVACY_PATTERNS.some((p) => p.test(input.pageTitle)) ||
     /privacy-policy|privacy_policy|\/privacy\b|\/data-protection\b/i.test(urlLower) ||
     isPrivacyOnlyCheckbox);

  if (isPrivacyPage && !hasStrongAgreementHeading && !checkboxHasTerms) {
    score -= 30;
    negativeSignals.push('Privacy Policy detected (excluded from automatic detection)');
  }

  // Cookie Policy (-25)
  const isCookiePage = COOKIE_PATTERNS.some(
    (p) => p.test(input.pageTitle) || p.test(combinedHeadings) || /cookie-policy|\/cookies\b/i.test(urlLower)
  );
  if (isCookiePage && !STRONG_AGREEMENT_HEADINGS.some((p) => p.test(combinedHeadings))) {
    score -= 25;
    negativeSignals.push('Cookie banner / policy detected (excluded)');
  }

  // CRITICAL REQUIREMENT: Footer-Only Occurrence (-20)
  // Having Terms & Conditions in the footer does NOT automatically mean the page contains an agreement
  if (input.isFooterOnly) {
    score -= 20;
    negativeSignals.push('Mention isolated to footer link only');
  }

  // Navigation-Only Occurrence (-20)
  if (input.isNavOnly) {
    score -= 20;
    negativeSignals.push('Mention isolated to navigation link only');
  }

  // Unrelated Content / News / Articles (-25)
  // An article or blog discussing "Terms & Conditions" is not an enforceable contract
  // unless accompanied by an active acceptance mechanism and contractual clauses.
  const isArticleOrBlog = /news|blog|article|review|search-results|comment/i.test(urlLower);
  const isEnforceableContract =
    (input.hasCheckboxWithAgreement || input.hasAcceptanceButton) &&
    (clauseMatches >= 1 || input.pageContext === 'checkout' || input.pageContext === 'signup');

  if (isArticleOrBlog && !isEnforceableContract) {
    score -= 25;
    negativeSignals.push('Editorial / blog article context (not an active agreement)');
  }

  // If text is extremely short and there is no checkbox (< 100 characters)
  if (substantialLength < 100 && !input.hasCheckboxWithAgreement && !input.isInsideModalOrDialog) {
    score -= 25;
    negativeSignals.push('Insufficient agreement text length');
  }

  // Bound score strictly between 0 and 100
  const normalizedScore = Math.max(0, Math.min(100, score));

  // Determine specific agreement type.
  // Only specialize when the evidence is CONSISTENT (>= 2 independent signals),
  // mirroring the >= 2 evidence gate used for loan/insurance above. Real-site
  // testing showed single generic word matches mislabel ordinary ToU pages
  // (e.g. any page whose headings mention "purchases" rendered as
  // "Purchase Terms" even though it is a general Terms & Conditions page).
  let subscriptionEvidence = 0;
  if (/subscription/i.test(combinedHeadings)) subscriptionEvidence++;
  if (/recurring|billing\s*cycle/i.test(combinedText)) subscriptionEvidence++;
  let purchaseEvidence = 0;
  if (/purchase|order\s*terms/i.test(combinedHeadings)) purchaseEvidence++;
  if (input.pageContext === 'checkout') purchaseEvidence += 2;
  if (inferredType === 'terms') {
    if (subscriptionEvidence >= 2) {
      inferredType = 'subscription';
    } else if (purchaseEvidence >= 2) {
      inferredType = 'purchase';
    } else if (/user\s*agreement/i.test(combinedHeadings)) {
      inferredType = 'user_agreement';
    } else if (/terms\s*of\s*service/i.test(combinedHeadings)) {
      inferredType = 'terms_of_service';
    } else if (/terms\s*of\s*use/i.test(combinedHeadings)) {
      inferredType = 'terms_of_use';
    }
  }

  return {
    score: normalizedScore,
    positiveSignals,
    negativeSignals,
    inferredType,
    title,
  };
}

export const CONFIDENCE_THRESHOLDS = {
  IGNORE_MAX: 39,
  MONITOR_MIN: 40,
  MONITOR_MAX: 69,
  TRIGGER_MIN: 70, // Default 70+ triggers assistant
  STRONG_MIN: 85,
};
