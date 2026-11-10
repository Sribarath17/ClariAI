import { calculateAgreementConfidence, CONFIDENCE_THRESHOLDS } from '../extension/shared/scoring';
import { computeContentHash } from '../extension/shared/hashing';

export interface TestCaseResult {
  testId: string | number;
  name: string;
  expected: string;
  actual: string;
  score: number;
  passed: boolean;
  notes?: string;
}

export function runAllAgreementTests(): TestCaseResult[] {
  const results: TestCaseResult[] = [];

  // ==========================================
  // T01 — Terms & Conditions heading and full agreement
  // Expected: Detect (Score >= 70)
  // ==========================================
  {
    const scan = {
      url: 'https://app.example.com/legal/terms-and-conditions',
      pageTitle: 'Terms & Conditions — CloudService',
      headings: ['Terms & Conditions', '1. Scope of Service', '2. Limitation of Liability', '3. Dispute Resolution'],
      paragraphs: [
        'Please review these Terms & Conditions carefully before using our software. By continuing to use the service, you agree to be bound by this legally binding agreement.',
        'In no event shall CloudService be liable for indirect, punitive, or consequential damages. All disputes shall be resolved through binding arbitration in accordance with governing law.',
        'We reserve the right to modify these terms upon 30 days notice to active subscribers.'
      ],
      bodyText: 'Complete terms and conditions with liability limits, binding arbitration, and user obligations.',
      hasCheckboxWithAgreement: false,
      hasAcceptanceButton: true,
      isInsideModalOrDialog: false,
      isFooterOnly: false,
      isNavOnly: false,
    };
    const res = calculateAgreementConfidence(scan);
    const passed = res.score >= CONFIDENCE_THRESHOLDS.TRIGGER_MIN;
    results.push({
      testId: 'T01',
      name: 'Terms & Conditions heading and full agreement',
      expected: 'Detect (Score >= 70)',
      actual: `Score ${res.score}/100 (Type: ${res.inferredType})`,
      score: res.score,
      passed,
    });
  }

  // ==========================================
  // T02 — Terms and Conditions (spelled out "and", singular/plural variations)
  // Expected: Detect (Score >= 70)
  // ==========================================
  {
    const scan = {
      url: 'https://platform.example.com/legal',
      pageTitle: 'Term and Condition Agreement',
      headings: ['Terms and Conditions', 'General Term and Condition Provisions', 'Cancellation Policy'],
      paragraphs: [
        'By clicking accept, you agree to all terms and conditions set forth herein.',
        'Subscriptions are subject to automatic renewal each billing cycle unless cancelled prior to the renewal date. A cancellation fee of $25 applies to early termination.',
        'User obligations include maintaining confidentiality of account credentials.'
      ],
      bodyText: 'Terms and condition text with cancellation policy, automatic renewal, and user obligations.',
      hasCheckboxWithAgreement: true,
      hasAcceptanceButton: true,
      isInsideModalOrDialog: false,
      isFooterOnly: false,
      isNavOnly: false,
    };
    const res = calculateAgreementConfidence(scan);
    const passed = res.score >= CONFIDENCE_THRESHOLDS.TRIGGER_MIN;
    results.push({
      testId: 'T02',
      name: 'Terms and Conditions',
      expected: 'Detect (Score >= 70)',
      actual: `Score ${res.score}/100`,
      score: res.score,
      passed,
    });
  }

  // ==========================================
  // T03 — Terms of Service
  // Expected: Detect (Score >= 70)
  // ==========================================
  {
    const scan = {
      url: 'https://saasplatform.com/terms-of-service',
      pageTitle: 'Terms of Service — SaaSPlatform',
      headings: ['Terms of Service', 'User Account Terms', 'Indemnification Clause', 'Termination of Service'],
      paragraphs: [
        'These Terms of Service govern your access to and use of SaaSPlatform APIs and client SDKs.',
        'You agree to indemnify and hold harmless SaaSPlatform against any third-party claims arising from unauthorized use.',
        'Either party may terminate service with 30 days written notice.'
      ],
      bodyText: 'Contractual terms of service with indemnification, termination clauses, and user responsibilities.',
      hasCheckboxWithAgreement: false,
      hasAcceptanceButton: true,
      isInsideModalOrDialog: false,
      isFooterOnly: false,
      isNavOnly: false,
    };
    const res = calculateAgreementConfidence(scan);
    const passed = res.score >= CONFIDENCE_THRESHOLDS.TRIGGER_MIN && (res.inferredType === 'terms_of_service' || res.inferredType === 'terms');
    results.push({
      testId: 'T03',
      name: 'Terms of Service',
      expected: 'Detect (Score >= 70, type: terms_of_service)',
      actual: `Score ${res.score}/100 (Type: ${res.inferredType})`,
      score: res.score,
      passed,
    });
  }

  // ==========================================
  // T04 — Terms of Use (including hyphenated terms-of-use)
  // Expected: Detect (Score >= 70)
  // ==========================================
  {
    const scan = {
      url: 'https://media.example.com/terms-of-use',
      pageTitle: 'Website Terms of Use',
      headings: ['terms-of-use', 'Permitted Use and Intellectual Property Rights', 'Disclaimers and Warranties'],
      paragraphs: [
        'Please read these terms of use carefully. By continuing to use this website, you agree to be bound by all conditions of use.',
        'All intellectual property rights in the content belong to media company. Unauthorized reproduction is strictly prohibited.',
        'The services are provided as is without warranties of any kind.'
      ],
      bodyText: 'Website terms of use with intellectual property clauses and warranty disclaimers.',
      hasCheckboxWithAgreement: false,
      hasAcceptanceButton: true,
      isInsideModalOrDialog: false,
      isFooterOnly: false,
      isNavOnly: false,
    };
    const res = calculateAgreementConfidence(scan);
    const passed = res.score >= CONFIDENCE_THRESHOLDS.TRIGGER_MIN;
    results.push({
      testId: 'T04',
      name: 'Terms of Use',
      expected: 'Detect (Score >= 70)',
      actual: `Score ${res.score}/100 (Type: ${res.inferredType})`,
      score: res.score,
      passed,
    });
  }

  // ==========================================
  // T05 — User Agreement with clauses
  // Expected: Detect (Score >= 70)
  // ==========================================
  {
    const scan = {
      url: 'https://community.example.com/user-agreement',
      pageTitle: 'User Agreement — Community Portal',
      headings: ['User Agreement', 'Member Code of Conduct', 'Account Termination and Severability'],
      paragraphs: [
        'By completing registration, you accept our User Agreement and agree to be bound by our member standards.',
        'If any provision of this user agreement is found invalid, the remaining severability clause maintains the validity of other terms.',
        'Violations of user conduct rules may result in immediate account termination without refund.'
      ],
      bodyText: 'User agreement binding terms for registration and account use.',
      hasCheckboxWithAgreement: true,
      hasAcceptanceButton: true,
      isInsideModalOrDialog: false,
      isFooterOnly: false,
      isNavOnly: false,
      pageContext: 'signup' as const,
    };
    const res = calculateAgreementConfidence(scan);
    const passed = res.score >= CONFIDENCE_THRESHOLDS.TRIGGER_MIN;
    results.push({
      testId: 'T05',
      name: 'User Agreement with clauses',
      expected: 'Detect (Score >= 70)',
      actual: `Score ${res.score}/100 (Type: ${res.inferredType})`,
      score: res.score,
      passed,
    });
  }

  // ==========================================
  // T06 — Loan Agreement
  // Expected: Detect as loan (Score >= 70, type: "loan")
  // ==========================================
  {
    const scan = {
      url: 'https://banklending.example.com/loan-sanction-letter',
      pageTitle: 'Personal Loan Agreement & Sanction Terms',
      headings: ['Loan Agreement & Repayment Terms', 'Sanctioned Loan Amount and APR', 'Prepayment and Default Interest Clauses'],
      paragraphs: [
        'This Loan Agreement governs the principal sum of INR 500,000 sanctioned at an interest rate of 11.50% APR with an Equated Monthly Installment (EMI) of INR 10,990 over a 60-month loan tenure.',
        'A processing fee of 1.0% plus tax is payable upfront. Late payment charges of 2.0% per month compounded apply on default. Prepayment penalty of 2.5% shall be levied if foreclosed within 24 months.'
      ],
      bodyText: 'Full loan agreement with tenure, EMI, interest rate, and foreclosure penalties.',
      hasCheckboxWithAgreement: true,
      hasAcceptanceButton: true,
      isInsideModalOrDialog: false,
      isFooterOnly: false,
      isNavOnly: false,
    };
    const res = calculateAgreementConfidence(scan);
    const passed = res.score >= CONFIDENCE_THRESHOLDS.TRIGGER_MIN && res.inferredType === 'loan';
    results.push({
      testId: 'T06',
      name: 'Loan Agreement',
      expected: 'Detect as Loan (Score >= 70, type: "loan")',
      actual: `Score ${res.score}/100, Inferred Type: "${res.inferredType}"`,
      score: res.score,
      passed,
    });
  }

  // ==========================================
  // T07 — Insurance Policy Terms
  // Expected: Detect as insurance (Score >= 70, type: "insurance")
  // ==========================================
  {
    const scan = {
      url: 'https://healthinsure.example.com/policy-wordings',
      pageTitle: 'Comprehensive Health Insurance Policy Terms',
      headings: ['Health Insurance Policy Terms', 'Sum Insured & Annual Premium', 'Waiting Period and Exclusions Clause'],
      paragraphs: [
        'This Insurance Policy provides a sum insured of INR 1,000,000 subject to annual premium payment of INR 18,500.',
        'Compulsory deductible of INR 25,000 per policy year applies before coverage commences. 10% co-payment applies for insured members aged 60+. Specific waiting period of 36 months applies to pre-existing conditions as detailed in the exclusions clause.'
      ],
      bodyText: 'Insurance contract with deductible, co-payment, waiting period, and exclusion terms.',
      hasCheckboxWithAgreement: false,
      hasAcceptanceButton: true,
      isInsideModalOrDialog: false,
      isFooterOnly: false,
      isNavOnly: false,
    };
    const res = calculateAgreementConfidence(scan);
    const passed = res.score >= CONFIDENCE_THRESHOLDS.TRIGGER_MIN && res.inferredType === 'insurance';
    results.push({
      testId: 'T07',
      name: 'Insurance Policy Terms',
      expected: 'Detect as Insurance (Score >= 70, type: "insurance")',
      actual: `Score ${res.score}/100, Inferred Type: "${res.inferredType}"`,
      score: res.score,
      passed,
    });
  }

  // ==========================================
  // T08 — Privacy Policy only
  // Expected: Ignore (Score < 70, privacy penalty applied)
  // ==========================================
  {
    const scan = {
      url: 'https://example.com/privacy-policy',
      pageTitle: 'Privacy Policy — Example Corp',
      headings: ['Privacy Policy', 'How We Collect and Use Personal Information', 'Your Data Rights Under GDPR and CCPA'],
      paragraphs: [
        'This Privacy Notice describes how we handle personal information collected through our website.',
        'We do not sell your personal data. We use cookies and analytics to improve user experience.',
        'You have the right to request deletion of your information under California Consumer Privacy Act.'
      ],
      bodyText: 'Privacy policy text details concerning data protection, cookies, and privacy rights.',
      hasCheckboxWithAgreement: false,
      hasAcceptanceButton: false,
      isInsideModalOrDialog: false,
      isFooterOnly: false,
      isNavOnly: false,
    };
    const res = calculateAgreementConfidence(scan);
    const passed = res.score < CONFIDENCE_THRESHOLDS.TRIGGER_MIN && res.negativeSignals.some(s => s.includes('Privacy Policy'));
    results.push({
      testId: 'T08',
      name: 'Privacy Policy only',
      expected: 'Ignore (Score < 70, privacy penalty applied)',
      actual: `Score ${res.score}/100 (Negative signals: ${res.negativeSignals.join('; ')})`,
      score: res.score,
      passed,
    });
  }

  // ==========================================
  // T09 — Data Protection Policy only
  // Expected: Ignore (Score < 70)
  // ==========================================
  {
    const scan = {
      url: 'https://example.org/data-protection-policy',
      pageTitle: 'Data Protection Notice and GDPR Framework',
      headings: ['Data Protection Notice', 'Personal Data Processing Principles', 'Subprocessors and Data Retention'],
      paragraphs: [
        'This notice outlines data protection measures taken to safeguard customer records in accordance with GDPR Article 28.',
        'Data retention schedules dictate that transactional data is purged after 7 years of inactivity.',
        'All data is encrypted in transit using TLS 1.3 and at rest using AES-256.'
      ],
      bodyText: 'Data protection and GDPR compliance policies without agreement or financial terms.',
      hasCheckboxWithAgreement: false,
      hasAcceptanceButton: false,
      isInsideModalOrDialog: false,
      isFooterOnly: false,
      isNavOnly: false,
    };
    const res = calculateAgreementConfidence(scan);
    const passed = res.score < CONFIDENCE_THRESHOLDS.TRIGGER_MIN;
    results.push({
      testId: 'T09',
      name: 'Data Protection Policy only',
      expected: 'Ignore (Score < 70)',
      actual: `Score ${res.score}/100 (Ignored)`,
      score: res.score,
      passed,
    });
  }

  // ==========================================
  // T10 — Footer Terms link only
  // Expected: Ignore (Score < 70, footer penalty applied)
  // ==========================================
  {
    const scan = {
      url: 'https://shop.example.com/shoes',
      pageTitle: 'Running Shoes & Footwear Store',
      headings: ['Men Running Shoes', 'Featured Best Sellers', 'Customer Reviews'],
      paragraphs: [
        'Lightweight running shoes designed for marathon endurance and daily training.',
        'Free shipping on all orders over $50 with easy 30-day returns.'
      ],
      bodyText: 'Product catalog page. Footer contains copyright and link to Terms & Conditions.',
      hasCheckboxWithAgreement: false,
      hasAcceptanceButton: false,
      isInsideModalOrDialog: false,
      isFooterOnly: true, // Isolated strictly to footer link!
      isNavOnly: false,
    };
    const res = calculateAgreementConfidence(scan);
    const passed = res.score < CONFIDENCE_THRESHOLDS.TRIGGER_MIN;
    results.push({
      testId: 'T10',
      name: 'Footer Terms link only',
      expected: 'Ignore (Score < 70, footer penalty applied)',
      actual: `Score ${res.score}/100 (${res.score < 70 ? 'Ignored / No popup' : 'Triggered'})`,
      score: res.score,
      passed,
    });
  }

  // ==========================================
  // T11 — Blog article mentioning Terms & Conditions
  // Expected: Ignore unless it is an actual agreement
  // ==========================================
  {
    const scan = {
      url: 'https://legalblog.example.com/understanding-terms-and-conditions-in-2026',
      pageTitle: 'How to Understand SaaS Terms & Conditions in Plain English',
      headings: ['Why Terms & Conditions Are Hard to Read', 'Common Traps in Modern Contracts', 'Five Tips for Consumers'],
      paragraphs: [
        'In this blog post, we analyze why most people click agree without reading the fine print in terms and conditions.',
        'According to recent research, the average user would need 250 hours per year to read every terms of service document they agree to.',
        'Always check for automatic renewal clauses before submitting payment information.'
      ],
      bodyText: 'Educational blog article discussing legal agreements and contract terminology.',
      hasCheckboxWithAgreement: false,
      hasAcceptanceButton: false,
      isInsideModalOrDialog: false,
      isFooterOnly: false,
      isNavOnly: false,
    };
    const res = calculateAgreementConfidence(scan);
    const passed = res.score < CONFIDENCE_THRESHOLDS.TRIGGER_MIN;
    results.push({
      testId: 'T11',
      name: 'Blog article mentioning Terms & Conditions',
      expected: 'Ignore (Score < 70)',
      actual: `Score ${res.score}/100 (${res.score < 70 ? 'Ignored' : 'Triggered'})`,
      score: res.score,
      passed,
    });
  }

  // ==========================================
  // T12 — Dynamic agreement modal
  // Expected: Detect after content appears (Score >= 70)
  // ==========================================
  {
    const scan = {
      url: 'https://app.example.com/dashboard',
      pageTitle: 'User Dashboard — Example App',
      headings: ['Updated Service Agreement', 'Accept New Terms to Continue'],
      paragraphs: [
        'We have updated our Service Agreement. By clicking I Accept, you agree to be bound by these updated terms and conditions.',
        'Continued use of the service constitutes legal acceptance of all modified clauses and limitation of liability provisions.'
      ],
      bodyText: 'Modal popup dialog containing mandatory agreement acceptance.',
      hasCheckboxWithAgreement: true,
      hasAcceptanceButton: true,
      isInsideModalOrDialog: true, // Inside active modal!
      isFooterOnly: false,
      isNavOnly: false,
    };
    const res = calculateAgreementConfidence(scan);
    const passed = res.score >= CONFIDENCE_THRESHOLDS.TRIGGER_MIN;
    results.push({
      testId: 'T12',
      name: 'Dynamic agreement modal',
      expected: 'Detect in modal (Score >= 70)',
      actual: `Score ${res.score}/100 (Modal detected boost applied)`,
      score: res.score,
      passed,
    });
  }

  // ==========================================
  // T13 — Agreement containing financial tables
  // Expected: Detect and extract (Score >= 70)
  // ==========================================
  {
    const scan = {
      url: 'https://fintech.example.com/repayment-schedule',
      pageTitle: 'Loan Repayment & Fee Schedule Agreement',
      headings: ['Loan Agreement & Fee Schedule', 'Equated Monthly Installment Schedule', 'Prepayment Penalty Rates'],
      paragraphs: [
        'This Loan Agreement specifies sanctioned principal of ₹5,00,000 at 8.5% interest rate per annum over 5 years tenure.',
        'Fee schedule: Processing fee ₹2,500 non-refundable; Late payment fee 2% per month; Prepayment penalty up to 3% if closed within 24 months.'
      ],
      bodyText: 'Financial agreement containing EMI calculations, penalty percentages, and interest rate tables.',
      hasCheckboxWithAgreement: true,
      hasAcceptanceButton: true,
      isInsideModalOrDialog: false,
      isFooterOnly: false,
      isNavOnly: false,
    };
    const res = calculateAgreementConfidence(scan);
    const passed = res.score >= CONFIDENCE_THRESHOLDS.TRIGGER_MIN && res.inferredType === 'loan';
    results.push({
      testId: 'T13',
      name: 'Agreement containing financial tables',
      expected: 'Detect and extract (Score >= 70, type: loan)',
      actual: `Score ${res.score}/100, Inferred Type: "${res.inferredType}"`,
      score: res.score,
      passed,
    });
  }

  // ==========================================
  // T14 — Agreement with numbered clauses
  // Expected: Detect and extract (Score >= 70)
  // ==========================================
  {
    const scan = {
      url: 'https://enterprise.example.com/master-agreement',
      pageTitle: 'Master Services Agreement — Enterprise Portal',
      headings: ['Master Services Agreement', '1.1 Provision of Services', '1.2 Customer Obligations', '2.1 Payment and Invoicing', '3.1 Limitation of Liability'],
      paragraphs: [
        '1.1 Provision of Services: Vendor shall provide access to the platform pursuant to the applicable order form.',
        '1.2 Customer Obligations: Customer agrees to pay all fees in accordance with Section 2.1 and abide by all user rules.',
        '2.1 Payment and Invoicing: Invoices are due within thirty (30) days from billing date. Late payments incur 1.5% interest per month.',
        '3.1 Limitation of Liability: In no event shall either party aggregate liability exceed the total amounts paid in the preceding twelve months.'
      ],
      bodyText: 'Master services contract structured with numbered clauses, liability caps, and payment rules.',
      hasCheckboxWithAgreement: false,
      hasAcceptanceButton: true,
      isInsideModalOrDialog: false,
      isFooterOnly: false,
      isNavOnly: false,
    };
    const res = calculateAgreementConfidence(scan);
    const passed = res.score >= CONFIDENCE_THRESHOLDS.TRIGGER_MIN;
    results.push({
      testId: 'T14',
      name: 'Agreement with numbered clauses',
      expected: 'Detect and extract (Score >= 70)',
      actual: `Score ${res.score}/100 (Signals: ${res.positiveSignals.length} positive signals)`,
      score: res.score,
      passed,
    });
  }

  // ==========================================
  // T15 — Combined Terms and Privacy document
  // Expected: Detect Terms section only (Score >= 70)
  // ==========================================
  {
    const scan = {
      url: 'https://saas.example.com/legal-hub',
      pageTitle: 'Terms of Service and Privacy Policy',
      headings: ['Terms of Service', 'User Obligations and Restrictions', 'Limitation of Liability and Arbitration', 'Privacy Policy Section'],
      paragraphs: [
        'By using this service, you agree to these Terms of Service. In no event shall we be liable for indirect damages.',
        'Disputes will be settled via binding arbitration under governing law. Recurring billing renews automatically.',
        'Privacy Policy Section: We collect your email address for account maintenance and do not sell data to third parties.'
      ],
      bodyText: 'Combined legal document containing both enforceable Terms of Service and informational Privacy Policy.',
      hasCheckboxWithAgreement: true,
      hasAcceptanceButton: true,
      checkboxLabelText: 'I agree to the Terms of Service and acknowledge the Privacy Policy',
      isInsideModalOrDialog: false,
      isFooterOnly: false,
      isNavOnly: false,
    };
    const res = calculateAgreementConfidence(scan);
    // CRITICAL: Terms section must be detected and not penalized by the mere presence of the privacy section!
    const passed = res.score >= CONFIDENCE_THRESHOLDS.TRIGGER_MIN;
    results.push({
      testId: 'T15',
      name: 'Combined Terms and Privacy document',
      expected: 'Detect Terms section only (Score >= 70)',
      actual: `Score ${res.score}/100 (Detected without false privacy penalty)`,
      score: res.score,
      passed,
    });
  }

  return results;
}

// Backwards-compatible alias (the detector view + CLI runner import this name).
export const runAll12AgreementTests = runAllAgreementTests;
