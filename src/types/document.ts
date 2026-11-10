export type DocumentCategory = 'Loan' | 'Insurance' | 'General Document';

export type Language = 'English' | 'Tamil' | 'Hindi';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  preferredLanguage?: Language;
  primaryGoal?: string;
  role?: string;
  profileCompleted?: boolean;
  createdAt?: string;
}

export interface DocumentMetadata {
  id: string;
  name: string;
  category: DocumentCategory;
  fileType: string;
  fileSize: number;
  pageCount: number;
  uploadedAt: string;
  status: 'ready' | 'analyzing' | 'completed' | 'error';
  errorMessage?: string;
  fileBase64?: string;
  mimeType?: string;
  rawText: string;
  pages?: Array<{ pageNumber: number; text: string }>;
}

export interface ImportantPoint {
  label: string;
  value: string;
  sourceSection?: string;
  explanation: string;
  isStated: boolean;
}

export interface FeeOrCharge {
  name: string;
  amountOrPercentage: string;
  whenCharged: string;
  plainEnglishNote: string;
  sourceSection?: string;
}

export interface RiskWarning {
  title: string;
  severity: 'high' | 'medium' | 'low';
  whatTheDocumentSays: string;
  whatItMeans: string;
  whyItMatters: string;
  sourceSection?: string;
}

export interface SourceCitation {
  section: string;
  quoteOrSnippet: string;
  topic: string;
}

export interface LoanCategoryDetails {
  loanSummary: string;
  importantLoanConditions: string[];
  potentialCostlyClauses: Array<{
    clause: string;
    impact: string;
    source: string;
  }>;
  questionsYouShouldAsk: string[];
}

export interface InsuranceCategoryDetails {
  insuranceSummary: string;
  whatIsCovered: Array<{ item: string; detail: string }>;
  whatIsNotCovered: Array<{ item: string; reason: string }>;
  importantConditions: string[];
  potentialRisksAndExclusions: string[];
  waitingPeriodNotes: string;
}

export interface GeneralCategoryDetails {
  summary: string;
  obligations: string[];
  rightsAndRestrictions: string[];
  terminationRules: string;
}

export interface SavedHighlight {
  id: string;
  documentId: string;
  text: string;
  pageNumber: number;
  sectionContext?: string;
  createdAt: string;
  color: 'amber' | 'emerald' | 'rose' | 'indigo';
  note?: string;
  categoryTag?: 'Important Clause' | 'Potential Risk' | 'Fee / Cost' | 'Question to Ask' | 'General';
}

export interface DocumentAnalysis {
  documentId: string;
  language: Language;
  analyzedAt: string;
  savedHighlights?: SavedHighlight[];
  documentOverview: {
    title: string;
    category: DocumentCategory;
    detectedType: string;
    partiesInvolved: string[];
    effectiveDateOrTerm: string;
    primaryPurpose: string;
  };
  simpleEnglishSummary: {
    tldr: string;
    bulletPoints: string[];
    keyTakeaway: string;
  };
  importantPoints: ImportantPoint[];
  financialDetails?: {
    principalOrPremium?: string;
    rateOrDeductible?: string;
    tenureOrPeriod?: string;
    repaymentOrPayoutTerms?: string;
    totalEstimatedObligation?: string;
  };
  feesAndCharges: FeeOrCharge[];
  risksAndWarnings: RiskWarning[];
  thingsToCheckBeforeAgreeing: string[];
  categorySpecific: {
    loanDetails?: LoanCategoryDetails;
    insuranceDetails?: InsuranceCategoryDetails;
    generalDetails?: GeneralCategoryDetails;
  };
  sourceSections: SourceCitation[];
  disclaimer: string;
  userRequirementsEvaluation?: string | null;
  /** True when the analysis is bundled sample data, not a live AI response. */
  isSampleData?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  sourceCitation?: string;
  documentAttachment?: {
    name: string;
    category: DocumentCategory;
    pageCount: number;
    id: string;
  };
  searchSources?: Array<{ title: string; uri: string }>;
  webSearchQueries?: string[];
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  activeDocument?: DocumentMetadata | null;
}

export interface LoanPreferences {
  requiredAmount?: string;
  preferredTenure?: string;
  maxMonthlyEMI?: string;
  mainPriority: 'low_interest' | 'low_fees' | 'flexible_repayment' | 'fast_processing';
}

export interface InsurancePreferences {
  requiredCoverage?: string;
  annualBudget?: string;
  mainPriority: 'low_premium' | 'wider_coverage' | 'lower_deductible' | 'fewer_exclusions';
}

export interface ComparisonAttribute {
  attribute: string;
  values: Record<string, string>;
  plainEnglishInsight: string;
}

export interface ComparisonDocumentOverview {
  documentId: string;
  documentName: string;
  keyStrengths: string[];
  potentialDrawbacksOrRisks: string[];
  hiddenCostsOrRestrictions: string[];
}

export interface ComparisonResult {
  category: DocumentCategory;
  comparisonAttributes: ComparisonAttribute[];
  factualOverview: ComparisonDocumentOverview[];
  clariAIExplanation: {
    summaryOfDifferences: string;
    tradeOffAnalysis: string;
    watchOutClauses: string[];
  };
  userPreferenceSuggestion?: {
    suitableOption: string;
    reasons: string[];
    limitations: string;
  };
  disclaimer: string;
}
