export type AgreementType =
  | 'terms'
  | 'terms_of_service'
  | 'terms_of_use'
  | 'user_agreement'
  | 'service_agreement'
  | 'subscription'
  | 'purchase'
  | 'cancellation'
  | 'membership'
  | 'loan'
  | 'insurance'
  | 'financing'
  | 'other';

export interface AgreementSection {
  heading: string;
  content: string;
}

export interface DetectedAgreement {
  type: AgreementType;
  title: string;
  confidence: number;
  sourceUrl: string;
  extractedText: string;
  sections: AgreementSection[];
  detectedSignals: string[];
  detectedAt: number;
  contentHash: string;
  metadata?: {
    isModal?: boolean;
    isCheckboxPresent?: boolean;
    isAccordion?: boolean;
    pageContext?: 'signup' | 'checkout' | 'payment' | 'standalone' | 'subscription' | 'other';
  };
}

export interface DetectionResult {
  hasAgreement: boolean;
  confidence: number;
  agreement?: DetectedAgreement;
  signals: {
    positive: string[];
    negative: string[];
  };
  reason: string;
}

export interface StructuredAgreementAnalysis {
  agreementType: string;
  title: string;
  confidence: number;
  summary: {
    tldr: string;
    bulletPoints: string[];
  };
  importantPoints: Array<{
    label: string;
    value: string;
    sourceSection?: string;
  }>;
  keyRisks: Array<{
    title: string;
    severity: 'high' | 'medium' | 'low';
    whatItMeans: string;
    sourceSection?: string;
  }>;
  feesAndCharges: Array<{
    name: string;
    amountOrRate: string;
    conditions: string;
    sourceSection?: string;
  }>;
  paymentConditions: string[];
  cancellationConditions: string[];
  renewalConditions: string[];
  restrictions: string[];
  userObligations: string[];
  loanSpecific?: {
    loanAmount?: string;
    interestRate?: string;
    interestType?: string;
    emi?: string;
    tenure?: string;
    processingFee?: string;
    latePaymentCharges?: string;
    prepaymentOrForeclosure?: string;
    collateral?: string;
    defaultConditions?: string;
  };
  insuranceSpecific?: {
    premium?: string;
    coverage?: string;
    waitingPeriod?: string;
    exclusions?: string[];
    deductible?: string;
    coPay?: string;
    claimConditions?: string;
    renewalAndCancellation?: string;
  };
  sourceSections: Array<{
    section: string;
    quoteOrSnippet: string;
  }>;
  safetyDisclaimer: string;
}

export interface IngestedAgreementPayload {
  source: string;
  title: string;
  text: string;
  sourceUrl?: string;
  documentType?: 'loan' | 'insurance' | 'terms' | 'other';
  timestamp?: string;
}
