import { DocumentMetadata, DocumentAnalysis } from '../types/document';

export const SAMPLE_DOCUMENTS: DocumentMetadata[] = [
  {
    id: 'doc-loan-apex-01',
    name: 'Apex_Horizon_Home_Loan_Agreement.pdf',
    category: 'Loan',
    fileType: 'application/pdf',
    fileSize: 420800,
    pageCount: 6,
    uploadedAt: '2026-10-01T14:30:00.000Z',
    status: 'completed',
    rawText: `APEX HORIZON HOUSING FINANCE LIMITED
HOME LOAN SANCTION & FACILITY AGREEMENT
LOAN ACCOUNT NUMBER: AHHF-HL-2026-984210

SECTION 1: SANCTION DETAILS & REPAYMENT
1.1 Sanctioned Principal Amount: INR 45,00,000/- (Rupees Forty-Five Lakhs Only).
1.2 Loan Tenure: 240 Calendar Months (20 Years) from the date of final disbursement.
1.3 Equated Monthly Installment (EMI): INR 39,490/- payable on or before the 5th calendar day of each successive month via National Automated Clearing House (NACH).
1.4 Applicable Rate of Interest: Variable / Floating Rate linked to Apex Horizon Benchmark Prime Lending Rate (AH-BPLR). Initial effective interest rate is 8.65% per annum (comprising Benchmark of 6.50% plus a variable spread of 2.15%). The Lender reserves the unilateral right to adjust the spread upon quarterly regulatory reviews.
1.5 Upfront Processing Fee: Non-refundable administrative fee of 0.50% of the sanctioned loan amount (INR 22,500/- plus applicable Goods and Services Tax of 18%, totaling INR 26,550/-), payable prior to document execution.

SECTION 2: PREPAYMENT, FORECLOSURE & CHARGES
2.1 Part-Prepayment: The Borrower may execute part-prepayment subject to a minimum amount equal to 3 (three) months' EMI. No prepayment penalty shall apply for individual borrowers under floating interest rate structures in compliance with regulatory mandates.
2.2 Balance Transfer / Refinance Surcharge: In the event of foreclosure through balance transfer to another financial institution within twenty-four (24) months from the initial disbursement date, an exit evaluation fee of 2.50% on the outstanding principal balance shall be levied.
2.3 Switch Over Fee: Conversion from floating interest rate to fixed interest rate structure shall incur a processing fee of 0.50% of the outstanding principal balance.

SECTION 3: PENAL PROVISIONS & DEFAULT CONSEQUENCES
3.1 Dishonor of NACH / Cheque: A penalty of INR 750/- per failed NACH mandate debit attempt or bounced instrument, in addition to bank charges.
3.2 Late Payment Default Interest: In the event of default in timely payment of any monthly installment, penal interest at the rate of 2.0% per month (equivalent to 24.0% per annum compounded monthly) shall be charged on the overdue sum from the due date until full realization.
3.3 Acceleration and Foreclosure: Default spanning two consecutive EMI cycles entitles the Lender to declare the entire outstanding principal together with accrued interest immediately due and payable, without prejudice to initiating recovery proceedings under the SARFAESI Act.

SECTION 4: SECURITY, INSURANCE & COVENANTS
4.1 Mortgaged Property: First and exclusive equitable mortgage by deposit of title deeds over Residential Apartment Unit No. 402, Tower B, Horizon Heights, Sector 82.
4.2 Mandatory Property & Life Insurance: The Borrower shall maintain continuous comprehensive property insurance covering fire and earthquake hazards with the Lender endorsed as sole loss payee. Borrower shall also maintain Term Life Insurance assigned to the Lender covering the full loan exposure. Failure to renew insurance permits the Lender to purchase insurance at Borrower's expense with a 15% administrative surcharge.
4.3 Restrictive Covenants: The Borrower covenants not to let, sub-lease, transfer possession, or alter the structural layout of the mortgaged property without prior written consent of the Lender.`,
    pages: [
      {
        pageNumber: 1,
        text: 'APEX HORIZON HOUSING FINANCE LIMITED\nHOME LOAN SANCTION & FACILITY AGREEMENT\nLoan Account Number: AHHF-HL-2026-984210\nPrincipal: INR 45,00,000 / Tenure: 240 Months\nEMI: INR 39,490 due 5th of each month\nInterest Rate: 8.65% per annum (Floating repo-linked spread)',
      },
      {
        pageNumber: 2,
        text: 'SECTION 1.4 & 1.5: INTEREST RATE VARIABILITY & PROCESSING FEES\nInitial rate 8.65% (Repo 6.50% + 2.15% spread). Bank reserves unilateral right to adjust spread.\nProcessing fee: 0.50% (INR 22,500 + GST = INR 26,550 non-refundable).',
      },
      {
        pageNumber: 3,
        text: 'SECTION 2: PREPAYMENT & FORECLOSURE TERMS\n2.1 Individual floating rate part-prepayment has zero charges (min 3 EMIs).\n2.2 Refinance / Balance Transfer Exit Fee: 2.50% penalty on principal if transferred to rival bank within 24 months.\n2.3 Rate switch fee: 0.50% of outstanding loan.',
      },
      {
        pageNumber: 4,
        text: 'SECTION 3: PENALTIES & DEFAULT CHARGES\nNACH Bounce fee: INR 750 per occurrence.\nLate payment default interest: 2.0% per month (24% per year compounded monthly) on overdue balance.\nDefault for 2 consecutive EMIs triggers immediate loan acceleration under SARFAESI Act.',
      },
      {
        pageNumber: 5,
        text: 'SECTION 4: COLLATERAL, SECURITY & INSURANCE MANDATE\nFirst equitable mortgage on Unit 402, Horizon Heights.\nMandatory Property & Life Insurance required at borrower cost. If unrenewed, lender buys insurance with 15% surcharge.\nNo sub-letting or structural alterations allowed without written bank consent.',
      },
      {
        pageNumber: 6,
        text: 'EXECUTION & ARBITRATION JURISDICTION\nSigned by Borrower and Authorised Officer. Dispute resolution governed by arbitration seated in Mumbai.',
      },
    ],
  },
  {
    id: 'doc-ins-starshield-02',
    name: 'StarShield_Health_Super_Care_Policy.pdf',
    category: 'Insurance',
    fileType: 'application/pdf',
    fileSize: 389200,
    pageCount: 5,
    uploadedAt: '2026-10-01T11:15:00.000Z',
    status: 'completed',
    rawText: `STARSHIELD GENERAL INSURANCE COMPANY LIMITED
SUPER CARE FAMILY COMPREHENSIVE HEALTH POLICY
POLICY NUMBER: SS-HEALTH-2026-559102

SCHEDULE OF INSURANCE
1. Proposer & Insured: Family Floater (2 Adults + 1 Dependent Child).
2. Base Sum Insured: INR 10,00,000/- (Rupees Ten Lakhs Only) per policy year.
3. Annual Policy Premium: INR 18,400/- (exclusive of taxes).
4. Policy Term: 12 Calendar Months (Renewable annually).
5. Cumulative Bonus: 10% increase in Base Sum Insured for every claim-free year, up to a maximum ceiling of 50%.

SECTION 1: IN-PATIENT HOSPITALIZATION COVERAGE
1.1 Room, Boarding and Nursing Expenses: Capped at 1.0% of Sum Insured per day (Maximum INR 10,000/- per day) for normal hospital rooms. ICU charges capped at 2.0% of Sum Insured per day (INR 20,000/- per day). Proportionate deductions shall apply to all associated medical expenses if higher room category is opted.
1.2 Pre-Hospitalization: Medical expenses incurred up to 30 days prior to admission.
1.3 Post-Hospitalization: Medical expenses incurred up to 60 days following discharge.
1.4 Day Care Procedures: All listed 405 day-care procedures requiring less than 24 hours hospitalization due to technological advancements.
1.5 Modern Treatments & Robotic Surgery: Capped at a sub-limit of 50% of Sum Insured or INR 1,00,000/- per procedure, whichever is lower.

SECTION 2: WAITING PERIODS & APPLICABLE EXCLUSIONS
2.1 Initial 30-Day Waiting Period: Any illness contracted during the initial thirty (30) days from policy commencement date is excluded, except accidental bodily injuries.
2.2 Specific Specified Ailments (24 Months Waiting): Conditions including cataract, hernia, joint replacements, kidney stones, benign prostatic hypertrophy, and hysterectomy are strictly excluded for the first twenty-four (24) consecutive months of coverage.
2.3 Pre-Existing Diseases (PED) Waiting Period: Any declared or diagnosed medical condition preexisting prior to policy inception shall have a strict waiting period of thirty-six (36) continuous months.
2.4 Permanent Exclusions: Cosmetic or aesthetic surgeries, weight control / bariatric treatment (unless BMI > 40 with life-threatening comorbidity), self-inflicted injuries, hazardous adventure sports, and maternity / child delivery expenses (unless separate Maternity Rider purchased).

SECTION 3: COST-SHARING, DEDUCTIBLES & CLAIM SETTLEMENT
3.1 Voluntary / Compulsory Annual Deductible: Policy applies a compulsory deductible of INR 25,000/- per policy year. The Company is liable only for eligible medical expenses in excess of this aggregate threshold.
3.2 Senior Citizen Co-Payment: A mandatory co-payment of 10% shall be levied on all approved claims where the treated insured member is aged 60 years or above at the time of hospitalization.
3.3 Network Hospital Cashless Facility: Available across 9,400+ empanelled network hospitals subject to pre-authorization request submitted at least 48 hours before planned admission or within 24 hours of emergency admission.
3.4 Grace Period and Renewal: 30-day grace period allowed for renewal premium remittance without loss of continuity benefits; however, medical events during the un-renewed gap period are strictly not covered.`,
    pages: [
      {
        pageNumber: 1,
        text: 'STARSHIELD HEALTH INSURANCE - SCHEDULE OF INSURANCE\nPolicy: Super Care Family Comprehensive\nSum Insured: INR 10,00,000 / Annual Premium: INR 18,400\nCumulative bonus: 10% per claim-free year up to 50% max.',
      },
      {
        pageNumber: 2,
        text: 'SECTION 1: IN-PATIENT HOSPITALIZATION BENEFITS\nRoom rent capped at 1% of Sum Insured (INR 10,000/day). ICU capped at 2% (INR 20,000/day).\nProportionate deductions apply across all fees if room limit exceeded.\nModern & Robotic treatments sub-limited to INR 1,00,000 max.',
      },
      {
        pageNumber: 3,
        text: 'SECTION 2: MANDATORY WAITING PERIODS & EXCLUSIONS\nInitial 30 days: No illness covered (only accidents).\n24 months: Specific illnesses (cataract, hernia, joint replacements, stones).\n36 months: Pre-existing diseases (PED).\nPermanent exclusions: Maternity (unless rider bought), cosmetic, adventure sports.',
      },
      {
        pageNumber: 4,
        text: 'SECTION 3: COST SHARING & DEDUCTIBLES\nCompulsory Annual Deductible: INR 25,000 per policy year.\n10% Co-payment applies on all claims for members aged 60+.\nCashless authorization requires 48hr prior notice for planned admissions.',
      },
      {
        pageNumber: 5,
        text: 'SECTION 4: CLAIMS PROCEDURE, GRACE PERIOD & OMBUDSMAN\nReimbursement claims must be submitted within 30 days of discharge.\nGrace period: 30 days for renewal (no coverage for illnesses occurring during gap).\nInsurance Ombudsman escalation process outlined.',
      },
    ],
  },
  {
    id: 'doc-loan-securefin-03',
    name: 'SecureFin_Personal_Express_Loan.pdf',
    category: 'Loan',
    fileType: 'application/pdf',
    fileSize: 312000,
    pageCount: 4,
    uploadedAt: '2026-09-28T09:40:00.000Z',
    status: 'completed',
    rawText: `SECUREFIN CAPITAL PRIVATE LIMITED
UNSECURED PERSONAL EXPRESS LOAN CONTRACT
CONTRACT REF: SF-PL-2026-440192

KEY FINANCIAL TERMS:
1. Loan Principal: INR 10,00,000/- (Rupees Ten Lakhs Only).
2. Interest Rate: 11.20% per annum (Fixed Interest Rate for entire tenure).
3. Repayment Tenure: 60 Months (5 Years).
4. Monthly Equated Installment: INR 21,840/-.
5. Upfront Processing Fee: Flat INR 4,999/- (inclusive of all administrative costs and taxes).
6. Late Payment Charges: 3% of the unpaid monthly installment per month of delay.
7. Prepayment / Foreclosure Terms:
   - Within first 12 months: Foreclosure fee of 3.0% on outstanding balance.
   - After 12 months: ZERO foreclosure fee / prepayment charge.
8. Security / Collateral: None required (Unsecured clean credit facility).
9. Auto-Debit NACH Failure Fee: INR 500/- per failed transaction.`,
    pages: [
      {
        pageNumber: 1,
        text: 'SECUREFIN CAPITAL - PERSONAL EXPRESS LOAN\nPrincipal: INR 10,00,000 / Tenure: 60 Months\nInterest Rate: 11.20% per annum (Fixed Rate)\nMonthly EMI: INR 21,840',
      },
      {
        pageNumber: 2,
        text: 'FEES AND CHARGES SCHEDULE\nProcessing Fee: Flat INR 4,999 (No hidden extras)\nLate fee: 3% of overdue EMI amount\nBounce charge: INR 500 per failed debit',
      },
      {
        pageNumber: 3,
        text: 'PREPAYMENT AND FORECLOSURE PROVISIONS\nMonth 1-12: 3.0% foreclosure charge on principal.\nMonth 13+: ZERO prepayment charges (can close anytime for free).',
      },
      {
        pageNumber: 4,
        text: 'UNSECURED STATUS AND ARBITRATION\nNo property or guarantor required. Governed under standard consumer credit jurisdiction.',
      },
    ],
  },
  {
    id: 'doc-ins-careplus-04',
    name: 'CarePlus_Comprehensive_Health_Shield.pdf',
    category: 'Insurance',
    fileType: 'application/pdf',
    fileSize: 345000,
    pageCount: 4,
    uploadedAt: '2026-09-25T16:20:00.000Z',
    status: 'completed',
    rawText: `CAREPLUS HEALTH INSURANCE LIMITED
COMPREHENSIVE HEALTH SHIELD POLICY
POLICY NO: CP-CHS-2026-118833

POLICY HIGHLIGHTS:
1. Sum Insured: INR 10,00,000/- per policy year.
2. Annual Premium: INR 23,800/-.
3. Co-Payment: ZERO Co-Payment across all hospital network tiers and age brackets (including senior citizens).
4. Annual Deductible: ZERO Deductible (First rupee claim coverage).
5. Room Rent Limit: No room rent capping (Any single private air-conditioned room eligible).
6. Pre-Existing Disease (PED) Waiting Period: 24 Months continuous coverage.
7. Specific Disease Waiting Period: 12 Months.
8. Modern and Robotic Surgeries: Covered up to 100% of Sum Insured with no sub-limits.
9. Network Hospitals: 11,200+ cashless network hospitals.`,
    pages: [
      {
        pageNumber: 1,
        text: 'CAREPLUS HEALTH INSURANCE - COMPREHENSIVE SHIELD\nSum Insured: INR 10,00,000 / Annual Premium: INR 23,800\nNo Room Rent Capping - Eligible for Single Private AC Room\nZero Deductible & Zero Co-payment for all ages.',
      },
      {
        pageNumber: 2,
        text: 'WAITING PERIOD PROVISIONS\nInitial wait: 30 days.\nSpecific ailments wait: 12 months.\nPre-existing disease wait: 24 months (1 year shorter than standard market policies).',
      },
      {
        pageNumber: 3,
        text: 'SURGERIES AND MODERN MEDICAL ADVANCEMENTS\nFull coverage for robotic surgery and cancer treatments up to 100% Sum Insured (No sub-limits).',
      },
      {
        pageNumber: 4,
        text: 'CLAIMS & RENEWAL POLICIES\nCashless settlement in under 45 minutes at 11,200+ network hospitals. Lifelong guaranteed renewability.',
      },
    ],
  },
  {
    id: 'doc-gen-saas-05',
    name: 'CloudSync_Enterprise_Master_Service_Agreement.pdf',
    category: 'General Document',
    fileType: 'application/pdf',
    fileSize: 298000,
    pageCount: 5,
    uploadedAt: '2026-09-20T10:00:00.000Z',
    status: 'completed',
    rawText: `CLOUDSYNC TECHNOLOGIES INC.
ENTERPRISE MASTER SERVICE AGREEMENT & PRIVACY POLICY
CONTRACT REF: CS-MSA-2026-881

SECTION 1: SUBSCRIPTION, TERM & AUTO-RENEWAL
1.1 Initial Term: 12 months commencing on the Effective Date.
1.2 Automatic Renewal: The Agreement automatically renews for successive 12-month periods unless either party provides written notice of non-renewal at least sixty (60) days prior to the expiration of the then-current term.
1.3 Fee Adjustments: CloudSync reserves the right to increase annual subscription fees by up to 8% upon renewal upon thirty (30) days notice.

SECTION 2: DATA RIGHTS & PRIVACY
2.1 Customer Data Ownership: Customer retains all intellectual property rights in Customer Data.
2.2 Telemetry & Derived Analytics: Customer grants CloudSync a royalty-free license to use aggregated, anonymized usage telemetry to train internal machine learning models and improve services.
2.3 Data Retention Post Termination: Upon contract termination, CloudSync shall retain customer data for thirty (30) days, after which data shall be permanently scrubbed.

SECTION 3: LIMITATION OF LIABILITY & INDEMNIFICATION
3.1 Cap on Liability: Under no circumstances shall either party's aggregate liability exceed the total fees paid by Customer in the six (6) months preceding the incident.
3.2 Consequential Damages Waiver: Neither party shall be liable for lost profits, loss of business, or punitive damages.`,
    pages: [
      {
        pageNumber: 1,
        text: 'CLOUDSYNC ENTERPRISE MASTER SERVICE AGREEMENT\nInitial Term: 12 Months\nAuto-Renewal: Renews automatically unless written notice given 60 days in advance.',
      },
      {
        pageNumber: 2,
        text: 'FEE ESCALATION & BILLING\nCloudSync can increase subscription fees up to 8% every year upon 30 days advance notice.',
      },
      {
        pageNumber: 3,
        text: 'DATA OWNERSHIP & AI TELEMETRY\nCustomer owns data, but CloudSync obtains license to use anonymized telemetry to train internal AI models.\nData is permanently deleted 30 days after termination.',
      },
      {
        pageNumber: 4,
        text: 'LIABILITY CAPS & EXCLUSIONS\nTotal liability is strictly capped at fees paid in the previous 6 months.\nLost profits and indirect damages are completely excluded.',
      },
      {
        pageNumber: 5,
        text: 'GOVERNING LAW & SEVERABILITY\nGoverned by the laws of Delaware. Standard severability clauses.',
      },
    ],
  },
];

export const SAMPLE_ANALYSES: Record<string, DocumentAnalysis> = {
  'doc-loan-apex-01': {
    documentId: 'doc-loan-apex-01',
    language: 'English',
    analyzedAt: '2026-10-01T14:31:12.000Z',
    documentOverview: {
      title: 'Apex Horizon Home Loan Facility Agreement',
      category: 'Loan',
      detectedType: 'Secured Housing Finance Loan Agreement',
      partiesInvolved: ['Apex Horizon Housing Finance Limited (Lender)', 'Individual Home Buyer (Borrower)'],
      effectiveDateOrTerm: '240 Months (20 Years)',
      primaryPurpose: 'Financing purchase of residential property with equitable mortgage security.',
    },
    simpleEnglishSummary: {
      tldr: 'You are borrowing ₹45,00,000 for 20 years to buy a home. You will pay ₹39,490 every month, but because the interest rate is floating, your monthly payment can increase whenever the benchmark rate goes up.',
      bulletPoints: [
        'You pay an upfront fee of ₹26,550 before receiving the loan money.',
        'Your monthly payment is ₹39,490, due on the 5th of every month.',
        'You can pay off extra amounts with zero penalty under normal floating terms.',
        'If you switch to another bank within 2 years, you must pay a heavy 2.5% penalty.',
        'If you miss payments, the bank charges a severe 24% annual penalty and can take your home.',
      ],
      keyTakeaway: 'This is a standard long-term home loan with competitive initial rates, but contains a strict 24-month exit lock-in penalty and mandatory insurance requirements.',
    },
    importantPoints: [
      {
        label: 'Loan Amount',
        value: '₹45,00,000',
        sourceSection: 'Page 1 — Section 1.1',
        explanation: 'The total amount of money the bank is lending you.',
        isStated: true,
      },
      {
        label: 'Interest Rate',
        value: '8.65% p.a. (Floating)',
        sourceSection: 'Page 1 — Section 1.4',
        explanation: 'This rate is not fixed. It will go up or down based on regulatory benchmark rate changes.',
        isStated: true,
      },
      {
        label: 'Monthly EMI',
        value: '₹39,490',
        sourceSection: 'Page 1 — Section 1.3',
        explanation: 'Your fixed monthly repayment amount due by the 5th of each month.',
        isStated: true,
      },
      {
        label: 'Loan Duration',
        value: '240 Months (20 Years)',
        sourceSection: 'Page 1 — Section 1.2',
        explanation: 'You will repay this loan over 20 years.',
        isStated: true,
      },
      {
        label: 'Processing Fee',
        value: '₹26,550 (0.5% + 18% GST)',
        sourceSection: 'Page 2 — Section 1.5',
        explanation: 'One-time upfront fee deducted by the bank. Non-refundable even if you cancel.',
        isStated: true,
      },
      {
        label: 'Prepayment Charge',
        value: 'Nil for personal floating; 2.5% on balance transfer within 24 months',
        sourceSection: 'Page 3 — Section 2.1 & 2.2',
        explanation: 'No charge to pay off extra from personal funds, but moving loan to another bank within 2 years costs a 2.5% penalty.',
        isStated: true,
      },
      {
        label: 'Late Payment Fee',
        value: '2% per month (24% per year) + ₹750 per bounce',
        sourceSection: 'Page 4 — Section 3.1 & 3.2',
        explanation: 'A very steep penalty added to overdue amounts every month you are late.',
        isStated: true,
      },
      {
        label: 'Collateral / Security',
        value: 'Apartment Unit 402, Horizon Heights',
        sourceSection: 'Page 5 — Section 4.1',
        explanation: 'The bank holds your property deed until the loan is 100% repaid.',
        isStated: true,
      },
    ],
    financialDetails: {
      principalOrPremium: '₹45,00,000',
      rateOrDeductible: '8.65% per annum (Repo 6.50% + 2.15% Spread)',
      tenureOrPeriod: '240 Months (20 Years)',
      repaymentOrPayoutTerms: '₹39,490 monthly via automated NACH debit on the 5th',
      totalEstimatedObligation: '₹94,77,600 (Principal ₹45 Lakhs + Estimated Interest ₹49.77 Lakhs)',
    },
    feesAndCharges: [
      {
        name: 'Processing Fee',
        amountOrPercentage: '₹22,500 + GST (Total ₹26,550)',
        whenCharged: 'Before document execution / disbursement',
        plainEnglishNote: 'Upfront administrative fee. Non-refundable.',
        sourceSection: 'Page 2 — Section 1.5',
      },
      {
        name: 'Refinance / Takeover Exit Fee',
        amountOrPercentage: '2.50% of outstanding loan balance',
        whenCharged: 'If you move this loan to another bank within 24 months',
        plainEnglishNote: 'You pay about ₹1,10,000 extra if you refinance to another lender early.',
        sourceSection: 'Page 3 — Section 2.2',
      },
      {
        name: 'NACH / Cheque Bounce Fee',
        amountOrPercentage: '₹750 per failed mandate attempt',
        whenCharged: 'When automated monthly debit fails due to low bank balance',
        plainEnglishNote: 'Make sure your account has funds before the 5th to avoid this charge.',
        sourceSection: 'Page 4 — Section 3.1',
      },
      {
        name: 'Default Penal Interest',
        amountOrPercentage: '2% per month (24% per year compounded monthly)',
        whenCharged: 'On any delayed EMI installment',
        plainEnglishNote: 'Very expensive late charge that compounds rapidly.',
        sourceSection: 'Page 4 — Section 3.2',
      },
      {
        name: 'Rate Switch Fee',
        amountOrPercentage: '0.50% of outstanding balance',
        whenCharged: 'If you request switching from floating to fixed interest',
        plainEnglishNote: 'Costs money to freeze your interest rate later.',
        sourceSection: 'Page 3 — Section 2.3',
      },
    ],
    risksAndWarnings: [
      {
        title: '24-Month Balance Transfer Lock-in Penalty',
        severity: 'high',
        whatTheDocumentSays: 'Section 2.2 imposes an exit evaluation fee of 2.50% on outstanding principal if refinanced to another institution within 24 months.',
        whatItMeans: 'You cannot move this loan to a cheaper competitor bank during the first two years without paying an extra ~₹1,10,000 fee.',
        whyItMatters: 'If interest rates drop elsewhere, you will be penalized for trying to save money by switching banks.',
        sourceSection: 'Page 3 — Section 2.2',
      },
      {
        title: 'Unilateral Spread Adjustment by Lender',
        severity: 'high',
        whatTheDocumentSays: 'Section 1.4 allows the Lender unilateral right to adjust the 2.15% spread upon quarterly regulatory reviews.',
        whatItMeans: 'The bank can increase your interest rate margin even if the central bank benchmark rate stays the same.',
        whyItMatters: 'Your monthly EMI or loan duration could unexpectedly rise at the bank’s sole discretion.',
        sourceSection: 'Page 2 — Section 1.4',
      },
      {
        title: 'Mandatory Dual Insurance with 15% Surcharge Penalty',
        severity: 'medium',
        whatTheDocumentSays: 'Section 4.2 obligates borrower to maintain Property and Life Insurance assigned to the bank. If you miss renewing, the bank buys it and charges a 15% fee.',
        whatItMeans: 'You must pay for two separate insurance policies on top of your loan EMI every single year.',
        whyItMatters: 'Adds recurring annual costs; failure to renew triggers an inflated premium charged by the lender.',
        sourceSection: 'Page 5 — Section 4.2',
      },
      {
        title: 'Severe Default Acceleration After 2 Missed EMIs',
        severity: 'high',
        whatTheDocumentSays: 'Section 3.3 allows the bank to demand the entire ₹45 Lakhs immediately after 2 consecutive unpaid EMIs and invoke SARFAESI foreclosure.',
        whatItMeans: 'If you face a temporary 60-day financial hardship, the bank can move directly to seize and auction your home.',
        whyItMatters: 'You have very little buffer time if you lose your job or face an emergency.',
        sourceSection: 'Page 4 — Section 3.3',
      },
    ],
    thingsToCheckBeforeAgreeing: [
      'Confirm the initial 8.65% rate cannot be unilaterally increased in the first 12 months.',
      'Check if the 2.5% refinance penalty can be waived or reduced to 12 months.',
      'Clarify if you can buy property insurance from your own chosen insurer rather than the bank’s affiliated partner.',
      'Ensure your bank account has sufficient buffer on the 4th of every month to avoid the ₹750 bounce fee.',
    ],
    categorySpecific: {
      loanDetails: {
        loanSummary: 'A 20-year floating home loan of ₹45,00,000 at 8.65% p.a., with monthly EMI of ₹39,490, secured by apartment mortgage.',
        importantLoanConditions: [
          'Monthly EMI of ₹39,490 auto-debited via NACH on the 5th of each month.',
          'Part-prepayment is free for individuals, but each lump sum must be at least 3 months’ EMI (~₹1,18,470).',
          'Title deeds held exclusively by the lender until the final rupee is cleared.',
          'No structural modifications or sub-leasing permitted without written consent.',
        ],
        potentialCostlyClauses: [
          {
            clause: '2.50% Refinance exit penalty within 24 months',
            impact: 'Costs ~₹1,10,000 if you transfer to a cheaper bank within 2 years.',
            source: 'Section 2.2',
          },
          {
            clause: '24% annual default penal interest (2% per month)',
            impact: 'Late payments snowball dramatically into thousands of rupees in penalty fees.',
            source: 'Section 3.2',
          },
          {
            clause: '15% surcharge if bank forces insurance renewal',
            impact: 'Forced insurance purchase will cost significantly more than market rates.',
            source: 'Section 4.2',
          },
        ],
        questionsYouShouldAsk: [
          'Can the 2.5% balance transfer penalty clause be removed or relaxed?',
          'Under what exact conditions does the bank review and alter the 2.15% spread?',
          'What happens to my EMI if the RBI repo rate increases by 0.50%?',
          'Will the bank accept term life insurance policies already held by the borrower?',
        ],
      },
    },
    sourceSections: [
      {
        section: 'Page 1, Section 1.3',
        quoteOrSnippet: 'Equated Monthly Installment (EMI): INR 39,490/- payable on or before the 5th calendar day of each successive month via NACH.',
        topic: 'Monthly Payment & Due Date',
      },
      {
        section: 'Page 2, Section 1.4',
        quoteOrSnippet: 'Initial effective interest rate is 8.65% per annum... The Lender reserves the unilateral right to adjust the spread upon quarterly regulatory reviews.',
        topic: 'Floating Interest Rate & Spread',
      },
      {
        section: 'Page 3, Section 2.2',
        quoteOrSnippet: 'In the event of foreclosure through balance transfer within 24 months... an exit evaluation fee of 2.50% on outstanding principal shall be levied.',
        topic: 'Refinance Penalty Clause',
      },
      {
        section: 'Page 4, Section 3.2',
        quoteOrSnippet: 'Penal interest at the rate of 2.0% per month (equivalent to 24.0% per annum compounded monthly) shall be charged on overdue sums.',
        topic: 'Late Payment Penal Interest',
      },
    ],
    disclaimer: 'This explanation is generated to help you understand the document. It is not legal or licensed financial advice.',
  },
  'doc-ins-starshield-02': {
    documentId: 'doc-ins-starshield-02',
    language: 'English',
    analyzedAt: '2026-10-01T11:16:30.000Z',
    documentOverview: {
      title: 'StarShield Super Care Family Health Policy',
      category: 'Insurance',
      detectedType: 'Comprehensive Family Floater Health Insurance Policy',
      partiesInvolved: ['StarShield General Insurance Company Limited (Insurer)', 'Insured Family (Proposer & Dependents)'],
      effectiveDateOrTerm: '12 Months (Annual Renewal)',
      primaryPurpose: 'Health and hospitalization expense reimbursement and cashless treatment for a family of 3.',
    },
    simpleEnglishSummary: {
      tldr: 'You have a ₹10 Lakh family health insurance policy costing ₹18,400 per year. You must pay the first ₹25,000 of medical bills yourself every year, and any senior family members must pay 10% of their hospital bills out of pocket.',
      bulletPoints: [
        'Room rent is capped at ₹10,000 per day; staying in an expensive room reduces all claim payouts proportionally.',
        'There is a ₹25,000 yearly deductible you must pay before insurance pays anything.',
        'Senior citizens (age 60+) have a mandatory 10% co-payment on every hospital bill.',
        'Existing medical conditions are not covered for the first 3 years (36-month waiting period).',
        'Normal illnesses are not covered during the first 30 days after buying the policy.',
        'Maternity and cosmetic surgeries are completely excluded unless you buy an extra rider.',
      ],
      keyTakeaway: 'Good baseline coverage for young families, but requires careful attention to the ₹25,000 annual deductible, room rent limit, and the 10% co-pay on senior parents.',
    },
    importantPoints: [
      {
        label: 'Coverage Amount (Sum Insured)',
        value: '₹10,00,000 per policy year',
        sourceSection: 'Page 1 — Schedule Item 2',
        explanation: 'Maximum amount the insurer will pay for hospital bills in a single year for the family.',
        isStated: true,
      },
      {
        label: 'Annual Premium',
        value: '₹18,400 + Taxes',
        sourceSection: 'Page 1 — Schedule Item 3',
        explanation: 'The annual price you pay to keep the insurance active.',
        isStated: true,
      },
      {
        label: 'Room Rent Limit',
        value: '1.0% of Sum Insured (₹10,000/day); ICU ₹20,000/day',
        sourceSection: 'Page 2 — Section 1.1',
        explanation: 'If you choose a hospital room costing more than ₹10,000/day, the insurer cuts all doctor and treatment payouts proportionally.',
        isStated: true,
      },
      {
        label: 'Annual Deductible',
        value: '₹25,000 per policy year',
        sourceSection: 'Page 4 — Section 3.1',
        explanation: 'You must pay the first ₹25,000 of medical bills out of your own pocket before insurance begins to pay.',
        isStated: true,
      },
      {
        label: 'Co-Payment',
        value: '10% on claims for members aged 60 and above',
        sourceSection: 'Page 4 — Section 3.2',
        explanation: 'If a parent aged 60+ is hospitalized, you must pay 10% of the approved bill yourself.',
        isStated: true,
      },
      {
        label: 'Pre-Existing Disease Waiting Period',
        value: '36 Months (3 Years)',
        sourceSection: 'Page 3 — Section 2.3',
        explanation: 'Any illness you had before buying the policy will not be covered until you have maintained this policy for 3 full years.',
        isStated: true,
      },
      {
        label: 'Specific Illness Waiting Period',
        value: '24 Months (2 Years)',
        sourceSection: 'Page 3 — Section 2.2',
        explanation: 'Common conditions like cataract, hernia, and kidney stones are excluded for the first 2 years.',
        isStated: true,
      },
      {
        label: 'Initial Waiting Period',
        value: '30 Days',
        sourceSection: 'Page 3 — Section 2.1',
        explanation: 'No illnesses are covered during the first month. Only accidents are covered immediately.',
        isStated: true,
      },
    ],
    financialDetails: {
      principalOrPremium: '₹18,400 per year (+ GST)',
      rateOrDeductible: '₹25,000 compulsory annual deductible + 10% senior co-pay',
      tenureOrPeriod: '12 Months renewable',
      repaymentOrPayoutTerms: 'Direct cashless at 9,400+ hospitals or reimbursement within 30 days',
      totalEstimatedObligation: '₹10,00,000 Maximum Sum Insured protection per year',
    },
    feesAndCharges: [
      {
        name: 'Annual Policy Premium',
        amountOrPercentage: '₹18,400',
        whenCharged: 'Upon annual renewal',
        plainEnglishNote: 'Standard premium to maintain coverage.',
        sourceSection: 'Page 1 — Schedule Item 3',
      },
      {
        name: 'Compulsory Annual Deductible',
        amountOrPercentage: '₹25,000 per policy year',
        whenCharged: 'On the first claim of each policy year',
        plainEnglishNote: 'You pay the first ₹25,000 of medical bills yourself before the insurance pays anything.',
        sourceSection: 'Page 4 — Section 3.1',
      },
      {
        name: 'Senior Co-Payment',
        amountOrPercentage: '10% of total approved bill',
        whenCharged: 'For patients aged 60 or above',
        plainEnglishNote: 'Example: On a ₹3,00,000 bill for your parent, you must pay ₹30,000 from your own pocket.',
        sourceSection: 'Page 4 — Section 3.2',
      },
      {
        name: 'Proportionate Room Rent Penalty',
        amountOrPercentage: 'Proportionate percentage reduction',
        whenCharged: 'If you pick a room costing over ₹10,000/day',
        plainEnglishNote: 'Upgrading your room can reduce your overall insurance payout by 20% to 40%.',
        sourceSection: 'Page 2 — Section 1.1',
      },
    ],
    risksAndWarnings: [
      {
        title: '₹25,000 Annual Deductible Out-of-Pocket Expense',
        severity: 'high',
        whatTheDocumentSays: 'Section 3.1 states the policy applies a compulsory deductible of INR 25,000/- per policy year before insurer liability begins.',
        whatItMeans: 'You cannot get insurance money for minor hospital stays under ₹25,000.',
        whyItMatters: 'If you have a hospital bill of ₹40,000, the insurance company only pays ₹15,000.',
        sourceSection: 'Page 4 — Section 3.1',
      },
      {
        title: 'Proportionate Deduction Room Rent Clause',
        severity: 'high',
        whatTheDocumentSays: 'Section 1.1 caps normal rooms at 1.0% (₹10,000/day) and enforces proportionate deductions on all associated medical expenses if exceeded.',
        whatItMeans: 'If you take a suite or deluxe room costing ₹15,000/day, the insurer will reduce payouts on doctor fees, surgeries, and diagnostics by one-third.',
        whyItMatters: 'You could end up with tens of thousands in unexpected hospital bills at discharge.',
        sourceSection: 'Page 2 — Section 1.1',
      },
      {
        title: '36-Month Pre-Existing Disease Waiting Period',
        severity: 'medium',
        whatTheDocumentSays: 'Section 2.3 enforces a 36-month waiting period on any declared or diagnosed preexisting medical conditions.',
        whatItMeans: 'If you already have diabetes, hypertension, or thyroid issues, related treatments are not covered for 3 full years.',
        whyItMatters: 'You cannot rely on this policy for existing health concerns during the first 36 months.',
        sourceSection: 'Page 3 — Section 2.3',
      },
      {
        title: 'Robotic Surgery & Modern Treatments Capped at ₹1,00,000',
        severity: 'medium',
        whatTheDocumentSays: 'Section 1.5 caps robotic surgery and modern treatments to 50% or INR 1,00,000/-, whichever is lower.',
        whatItMeans: 'Advanced precision surgeries that cost ₹4-5 Lakhs will only receive ₹1 Lakh from this insurer.',
        whyItMatters: 'You will have to pay the rest of the cost for modern procedures yourself.',
        sourceSection: 'Page 2 — Section 1.5',
      },
    ],
    thingsToCheckBeforeAgreeing: [
      'Ensure everyone understands that the first ₹25,000 of hospital expenses each year are your responsibility.',
      'Check if you want to buy a Maternity Rider if planning for a baby, as standard delivery is 100% excluded.',
      'Always request a Standard Single Room within the ₹10,000/day cap to avoid proportionate penalty deductions.',
      'Confirm whether elderly parents should be on a separate policy to avoid the 10% co-payment affecting everyone.',
    ],
    categorySpecific: {
      insuranceDetails: {
        insuranceSummary: 'A family health floater offering ₹10 Lakh coverage for ₹18,400/year, featuring a ₹25,000 annual deductible, 10% senior co-pay, and 3-year pre-existing disease waiting period.',
        whatIsCovered: [
          { item: 'In-Patient Hospitalization', detail: 'Hospital stays over 24 hours up to ₹10 Lakhs' },
          { item: 'Pre and Post Hospitalization', detail: 'Doctor visits, tests 30 days before and 60 days after hospital discharge' },
          { item: 'Day Care Surgeries', detail: '405 listed procedures requiring less than 24 hours stay' },
          { item: 'Cumulative Bonus', detail: '10% sum insured boost per claim-free year up to ₹15 Lakhs max' },
        ],
        whatIsNotCovered: [
          { item: 'Maternity & Childbirth', reason: 'Completely excluded under base policy unless rider purchased' },
          { item: 'Cosmetic or Aesthetic Surgery', reason: 'Permanent exclusion unless post-accident reconstruction' },
          { item: 'First 30 Days Illnesses', reason: 'Only accidental emergencies covered during the first month' },
          { item: 'First 2 Years Specific Illnesses', reason: 'Cataract, hernia, joint replacement, kidney stones excluded for 24 months' },
        ],
        importantConditions: [
          'Compulsory ₹25,000 deductible must be satisfied every policy year before payouts begin.',
          'Mandatory 10% co-pay on all claims where the treated member is 60 years or older.',
          'Cashless hospitalization requires 48 hours notice for planned admissions.',
          '30-day grace period for renewals; illnesses during the gap are not covered.',
        ],
        potentialRisksAndExclusions: [
          'High out-of-pocket spending on minor hospital stays due to the ₹25k deductible.',
          'Proportionate deduction penalty if hospital room costs over ₹10,000/day.',
          'Robotic surgery sub-limit of only ₹1,00,000.',
        ],
        waitingPeriodNotes: '30-day initial waiting period; 24 months for common surgeries (cataract, hernia); 36 months for pre-existing conditions.',
      },
    },
    sourceSections: [
      {
        section: 'Page 2, Section 1.1',
        quoteOrSnippet: 'Room, Boarding and Nursing Expenses: Capped at 1.0% of Sum Insured per day (Maximum INR 10,000/- per day)... Proportionate deductions shall apply.',
        topic: 'Room Rent Capping & Proportionate Deductions',
      },
      {
        section: 'Page 3, Section 2.3',
        quoteOrSnippet: 'Any declared or diagnosed medical condition preexisting prior to policy inception shall have a strict waiting period of thirty-six (36) continuous months.',
        topic: 'Pre-Existing Disease Waiting Period',
      },
      {
        section: 'Page 4, Section 3.1',
        quoteOrSnippet: 'Policy applies a compulsory deductible of INR 25,000/- per policy year. The Company is liable only for eligible medical expenses in excess of this aggregate threshold.',
        topic: 'Annual Deductible Clause',
      },
      {
        section: 'Page 4, Section 3.2',
        quoteOrSnippet: 'A mandatory co-payment of 10% shall be levied on all approved claims where the treated insured member is aged 60 years or above.',
        topic: 'Senior Citizen Co-Payment',
      },
    ],
    disclaimer: 'This explanation is generated to help you understand the document. It is not legal or licensed insurance advice.',
  },
};
