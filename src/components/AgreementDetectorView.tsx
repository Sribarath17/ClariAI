import React, { useState, useEffect } from 'react';
import {
  Shield,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Search,
  ArrowRight,
  ExternalLink,
  RefreshCw,
  Copy,
  Check,
  Zap,
  Info,
  Layers,
  Code,
  Sliders,
  DollarSign,
  ShieldCheck,
  Send,
  X,
  Play,
  RotateCcw,
  Download
} from 'lucide-react';
import { ClariAIEmblem } from './ClariAILogo';
import { analyzeAgreementAPI, detectAgreementAPI } from '../services/api';
import { API_BASE } from '../services/apiBase';
import { runAll12AgreementTests } from '../../server/agreementTestSuite';

interface ScenarioPreset {
  id: string;
  name: string;
  category: string;
  url: string;
  pageTitle: string;
  headings: string[];
  paragraphs: string[];
  bodyText: string;
  hasCheckbox: boolean;
  hasAcceptanceButton: boolean;
  checkboxLabelText?: string;
  isModal: boolean;
  isFooterOnly: boolean;
  isNavOnly: boolean;
  pageContext: string;
  description: string;
  expectedResult: 'TRIGGER' | 'IGNORE';
}

const PRESET_SCENARIOS: ScenarioPreset[] = [
  {
    id: 'saas_signup',
    name: 'SaaS Platform Signup',
    category: 'Subscription / Terms of Service',
    url: 'https://cloudflow.io/signup',
    pageTitle: 'Create Your CloudFlow Account — Terms of Service & User Agreement',
    headings: ['Create Your Account', 'Terms of Service & User Agreement', 'Recurring Subscription Terms'],
    paragraphs: [
      'By clicking Create Account, you accept our User Agreement and agree to be bound by our Service Terms.',
      'Subscriptions will automatically renew each billing cycle at $49/month unless cancelled at least 48 hours prior to renewal date. All payments are non-refundable after the 7-day initial evaluation period.',
      'We reserve the unilateral right to modify these terms upon 14 days notice. Any disputes shall be settled exclusively via binding individual arbitration in Delaware, waiving class action rights.'
    ],
    bodyText: 'Create Account registration form with agreement acceptance checkbox, billing details, and arbitration clause.',
    hasCheckbox: true,
    hasAcceptanceButton: true,
    checkboxLabelText: 'I have read and agree to the Terms of Service and User Agreement',
    isModal: false,
    isFooterOnly: false,
    isNavOnly: false,
    pageContext: 'signup',
    description: 'Signup page with mandatory checkbox, recurring monthly billing, auto-renewal, and dispute arbitration clause.',
    expectedResult: 'TRIGGER'
  },
  {
    id: 'ecommerce_checkout',
    name: 'E-Commerce Checkout & Order Terms',
    category: 'Purchase / Cancellation Policy',
    url: 'https://nordicgear.shop/checkout/step-2',
    pageTitle: 'Review and Place Order — Purchase Terms and Cancellation Policy',
    headings: ['Review Order Details', 'Purchase Terms & Cancellation Policy', 'Automatic Membership Terms'],
    paragraphs: [
      'By clicking Place Order, you authorize recurring billing and agree to the Purchase Terms and Cancellation Policy.',
      'Your VIP membership renews automatically every 30 days at $29.99 unless cancelled through account settings. In case of cancellation after shipment, a 15% restocking fee and non-refundable processing charge applies.',
      'Governing law shall be the State of New York. Limitation of liability is capped at the total amount paid in the preceding three months.'
    ],
    bodyText: 'Checkout step with recurring charge rules, cancellation fee, and purchase conditions.',
    hasCheckbox: true,
    hasAcceptanceButton: true,
    checkboxLabelText: 'I agree to the Purchase Terms and auto-renewal conditions',
    isModal: false,
    isFooterOnly: false,
    isNavOnly: false,
    pageContext: 'checkout',
    description: 'Checkout page with VIP auto-renewal, restocking fees, and limitation of liability.',
    expectedResult: 'TRIGGER'
  },
  {
    id: 'loan_agreement',
    name: 'Personal Loan Sanction Agreement',
    category: 'Loan / Financial Agreement',
    url: 'https://apexcred.bank/sanction-letter-review',
    pageTitle: 'Personal Loan Agreement & Sanction Terms — Apex Credit Bank',
    headings: ['Loan Agreement & Repayment Terms', 'Sanctioned Loan Amount and APR', 'Prepayment and Default Interest Clauses'],
    paragraphs: [
      'This Loan Agreement governs the principal sum of INR 500,000 sanctioned at an interest rate of 11.50% APR with an Equated Monthly Installment (EMI) of INR 10,990 over a 60-month loan tenure.',
      'A non-refundable processing fee of 1.0% plus tax is payable upfront. Late payment charges of 2.0% per month compounded apply on default. Prepayment penalty of 2.5% shall be levied if foreclosed within 24 months from initial disbursement.',
      'The Borrower agrees that failure to remit EMI within five days of the due date constitutes an Event of Default, entitling the Lender to recall the total outstanding balance immediately.'
    ],
    bodyText: 'Full loan agreement with tenure, EMI, interest rate, and foreclosure penalties.',
    hasCheckbox: true,
    hasAcceptanceButton: true,
    checkboxLabelText: 'I accept all terms and conditions of the Loan Agreement',
    isModal: false,
    isFooterOnly: false,
    isNavOnly: false,
    pageContext: 'standalone',
    description: 'Loan sanction letter containing 11.5% APR, EMI schedule, 2.5% foreclosure penalty, and default conditions.',
    expectedResult: 'TRIGGER'
  },
  {
    id: 'insurance_policy',
    name: 'Comprehensive Health Insurance Terms',
    category: 'Insurance Policy',
    url: 'https://starshield-insure.com/policy-wordings-gold',
    pageTitle: 'Comprehensive Health Insurance Policy Terms & Conditions',
    headings: ['Health Insurance Policy Terms', 'Sum Insured & Annual Premium', 'Waiting Period and Exclusions Clause'],
    paragraphs: [
      'This Insurance Policy provides a sum insured of INR 1,000,000 subject to annual premium payment of INR 18,500.',
      'Compulsory deductible of INR 25,000 per policy year applies before coverage commences. A mandatory 10% co-payment applies for insured members aged 60+. Specific waiting period of 36 months applies to pre-existing conditions as detailed in the exclusions clause.',
      'Robotic surgeries and modern treatments are subject to a sub-limit of INR 100,000. Cashless hospitalization is valid only at recognized network hospitals with 48 hours pre-authorization.'
    ],
    bodyText: 'Insurance contract with deductible, co-payment, waiting period, and exclusion terms.',
    hasCheckbox: false,
    hasAcceptanceButton: true,
    isModal: false,
    isFooterOnly: false,
    isNavOnly: false,
    pageContext: 'standalone',
    description: 'Health insurance policy wordings with ₹25k deductible, 10% senior co-pay, and 36-month pre-existing wait.',
    expectedResult: 'TRIGGER'
  },
  {
    id: 'privacy_policy_negative',
    name: 'Privacy Notice / GDPR (Negative Test)',
    category: 'Privacy Policy (Excluded from Auto-T&C)',
    url: 'https://globaltech.corp/privacy-policy',
    pageTitle: 'Privacy Policy & Cookie Notice — GlobalTech Corporation',
    headings: ['Privacy Policy', 'How We Collect and Use Personal Information', 'Your Data Rights Under GDPR and CCPA'],
    paragraphs: [
      'This Privacy Notice describes how we collect, store, and process personal data when you visit our website.',
      'We do not sell your personal data. We use industry-standard encryption and cookies to improve browsing performance.',
      'You have the right to request deletion of your information under the California Consumer Privacy Act and European GDPR regulations.'
    ],
    bodyText: 'Standard corporate privacy notice regarding data rights and analytics cookies. No contractual agreement terms.',
    hasCheckbox: false,
    hasAcceptanceButton: false,
    isModal: false,
    isFooterOnly: false,
    isNavOnly: false,
    pageContext: 'standalone',
    description: 'CRITICAL RULE DEMO: ClariAI detects that this is Privacy Policy and does NOT trigger the T&C popup (-30 penalty).',
    expectedResult: 'IGNORE'
  },
  {
    id: 'normal_news_negative',
    name: 'Tech News Article (Normal Web Page)',
    category: 'News / Informational Content',
    url: 'https://technews.daily/article/quantum-computing-leap',
    pageTitle: 'Scientists Announce Major Milestone in Quantum Coherence',
    headings: ['Breakthrough in Quantum Stability', 'Recent Lab Milestones'],
    paragraphs: [
      'Researchers at the Institute of Science today published benchmark results regarding room-temperature qubits.',
      'The experimental system maintained coherence for over three seconds under standard laboratory conditions.',
      'Commercial deployment across scientific research facilities is anticipated within the decade.'
    ],
    bodyText: 'Ordinary technology news article content with no contractual terms or agreements.',
    hasCheckbox: false,
    hasAcceptanceButton: false,
    isModal: false,
    isFooterOnly: false,
    isNavOnly: false,
    pageContext: 'standalone',
    description: 'General article. Confidence score is 0. Ignored completely without false alarms.',
    expectedResult: 'IGNORE'
  }
];

interface AgreementDetectorViewProps {
  onOpenInViewer?: (docData: { name: string; rawText: string; category: string; analysis?: any }) => void;
  handoffToken?: string | null;
}

export const AgreementDetectorView: React.FC<AgreementDetectorViewProps> = ({ onOpenInViewer, handoffToken }) => {
  const [activeTab, setActiveTab] = useState<'simulator' | 'tests' | 'extension' | 'api'>('simulator');
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('saas_signup');
  
  // Custom input state
  const [customUrl, setCustomUrl] = useState<string>('');
  const [customTitle, setCustomTitle] = useState<string>('');
  const [customHeadings, setCustomHeadings] = useState<string>('');
  const [customParagraphs, setCustomParagraphs] = useState<string>('');
  const [customHasCheckbox, setCustomHasCheckbox] = useState<boolean>(true);
  const [customIsModal, setCustomIsModal] = useState<boolean>(false);

  // Detection & Analysis state
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [detectionResult, setDetectionResult] = useState<any>(null);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [assistantDismissed, setAssistantDismissed] = useState<boolean>(false);
  const [assistantExpanded, setAssistantExpanded] = useState<boolean>(false);

  // Interactive Assistant Chat
  const [chatQuestion, setChatQuestion] = useState<string>('');
  const [isChatLoading, setIsChatLoading] = useState<boolean>(false);
  const [chatAnswers, setChatAnswers] = useState<Array<{ q: string; a: string }>>([]);

  // Automated Tests state
  const [testResults, setTestResults] = useState<any[]>([]);
  const [isRunningTests, setIsRunningTests] = useState<boolean>(false);

  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Extension handoff state (shows a notice that content arrived via the extension)
  const [handoffNotice, setHandoffNotice] = useState<boolean>(false);

  const activeScenario = PRESET_SCENARIOS.find((s) => s.id === selectedScenarioId) || PRESET_SCENARIOS[0];

  // Auto-scan whenever scenario changes
  useEffect(() => {
    if (selectedScenarioId !== 'custom') {
      handleRunDetection(activeScenario);
    }
  }, [selectedScenarioId]);

  const handleRunDetection = async (scenario: any) => {
    setIsScanning(true);
    setAnalysisResult(null);
    setAssistantDismissed(false);
    setAssistantExpanded(false);
    setChatAnswers([]);

    try {
      const res = await detectAgreementAPI({
        url: scenario.url,
        pageTitle: scenario.pageTitle,
        headings: scenario.headings,
        paragraphs: scenario.paragraphs,
        bodyText: scenario.paragraphs.join('\n\n') + '\n\n' + scenario.bodyText,
        hasCheckbox: scenario.hasCheckbox,
        isModal: scenario.isModal,
        isFooterOnly: scenario.isFooterOnly,
        isNavOnly: scenario.isNavOnly,
        pageContext: scenario.pageContext,
      });

      setDetectionResult(res);

      // If detected (score >= 70), automatically request structured Gemini AI analysis
      if (res.hasAgreement) {
        setIsAnalyzing(true);
        const combinedText = scenario.paragraphs.join('\n\n') + '\n\n' + scenario.bodyText;
        try {
          const analysis = await analyzeAgreementAPI({
            text: combinedText,
            title: res.title || scenario.pageTitle,
            agreement: {
              type: res.inferredType,
              title: res.title,
              extractedText: combinedText,
              sourceUrl: scenario.url,
            },
          });
          setAnalysisResult(analysis);
        } catch (analysisErr) {
          console.error('Failed to run AI agreement analysis:', analysisErr);
        } finally {
          setIsAnalyzing(false);
        }
      }
    } catch (err) {
      console.error('Detection failed:', err);
    } finally {
      setIsScanning(false);
    }
  };

  // Extension handoff: redeem the one-time token and feed the transferred
  // agreement through the existing detection + Gemini analysis pipeline.
  // No data is retained in the URL (App.tsx strips it) and redemption is
  // single-use server-side.
  useEffect(() => {
    if (!handoffToken) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/agreement/handoff/${handoffToken}`);
        if (!res.ok) {
          // Unknown/expired/replayed tokens: leave the default view untouched.
          console.error('Agreement handoff redemption failed with status', res.status);
          return;
        }
        const data = await res.json();
        const agr = data?.agreement;
        if (cancelled || !agr?.text || String(agr.text).trim().length === 0) return;
        setHandoffNotice(true);
        await handleRunDetection({
          id: 'handoff',
          url: agr.sourceUrl || 'https://clariai-handoff.local',
          pageTitle: agr.title || 'Detected Agreement',
          headings: [],
          paragraphs: String(agr.text)
            .split(/\n+/)
            .filter((p: string) => p.trim().length > 0),
          bodyText: '# Detected in the ClariAI browser extension\n\n' + agr.text,
          hasCheckbox: false,
          isModal: false,
          isFooterOnly: false,
          isNavOnly: false,
          pageContext: 'standalone',
        });
      } catch (err) {
        if (!cancelled) console.error('Agreement handoff redemption failed:', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [handoffToken]);

  const handleAskAssistant = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatQuestion.trim() || isChatLoading) return;

    const currentQ = chatQuestion.trim();
    setChatQuestion('');
    setIsChatLoading(true);

    try {
      const combinedText =
        selectedScenarioId === 'custom'
          ? customParagraphs
          : activeScenario.paragraphs.join('\n\n');

      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: currentQ,
          documentText: combinedText,
          fileName: detectionResult?.title || activeScenario.pageTitle,
        }),
      });

      const data = await res.json();
      setChatAnswers((prev) => [...prev, { q: currentQ, a: data.answer || 'No direct answer found.' }]);
    } catch (err) {
      setChatAnswers((prev) => [
        ...prev,
        { q: currentQ, a: 'ClariAI was unable to answer right now. Please try again.' },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleRunAllTests = () => {
    setIsRunningTests(true);
    setTimeout(() => {
      const results = runAll12AgreementTests();
      setTestResults(results);
      setIsRunningTests(false);
    }, 400);
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleOpenInFullViewer = () => {
    if (!onOpenInViewer) return;
    const combinedText =
      selectedScenarioId === 'custom'
        ? customParagraphs
        : activeScenario.paragraphs.join('\n\n') + '\n\n' + activeScenario.bodyText;

    onOpenInViewer({
      name: detectionResult?.title || activeScenario.pageTitle,
      rawText: combinedText,
      category:
        detectionResult?.inferredType === 'loan'
          ? 'Loan'
          : detectionResult?.inferredType === 'insurance'
          ? 'Insurance'
          : 'General Document',
      analysis: analysisResult,
    });
  };

  return (
    <div className="flex-1 overflow-y-auto text-[#F5F5F7] min-h-screen">
      {/* Header Banner */}
      <div className="border-b border-[#30303A] bg-[#14141B] px-6 py-6 sm:px-10">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[#7C3AED]/15 border border-[#7C3AED]/40 text-[#C4B5FD]">
                <Sparkles className="w-5 h-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                Automatic Agreement & T&C Detector
                <span className="text-[11px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                  Active Feature
                </span>
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-2xl">
              Inspects websites, checkout dialogs, and registration flows to automatically detect, verify, extract, and explain contracts and Terms & Conditions.
              <span className="text-[#C4B5FD] font-semibold ml-1.5">"Understand Before You Agree."</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('simulator')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'simulator'
                  ? 'bg-[#7C3AED] text-white shadow-sm'
                  : 'bg-[#20202A] text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#242430]'
              }`}
            >
              Live Simulator
            </button>
            <button
              onClick={() => {
                setActiveTab('tests');
                if (testResults.length === 0) handleRunAllTests();
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'tests'
                  ? 'bg-[#7C3AED] text-white shadow-sm'
                  : 'bg-[#20202A] text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#242430]'
              }`}
            >
              15 Automated Tests
            </button>
            <button
              onClick={() => setActiveTab('extension')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'extension'
                  ? 'bg-[#7C3AED] text-white shadow-sm'
                  : 'bg-[#20202A] text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#242430]'
              }`}
            >
              Chrome Extension (MV3)
            </button>
            <button
              onClick={() => setActiveTab('api')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'api'
                  ? 'bg-[#7C3AED] text-white shadow-sm'
                  : 'bg-[#20202A] text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#242430]'
              }`}
            >
              WebView API
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8">
        {handoffNotice && (
          <div className="mb-6 flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#7C3AED]/40 bg-[#7C3AED]/15 text-xs text-[#C4B5FD]">
            <Sparkles className="w-4 h-4 text-[#C4B5FD]" />
            Agreement received securely from the ClariAI browser extension — analyzed below.
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 1: LIVE SIMULATOR & REAL-TIME DETECTOR */}
        {/* ============================================================ */}
        {activeTab === 'simulator' && (
          <div className="space-y-8">
            {/* Scenario Chooser Bar */}
            <div className="bg-[#14141B] border border-[#30303A] rounded-2xl p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[#C4B5FD]" />
                    Select Web Page / Agreement Scenario
                  </h2>
                  <p className="text-xs text-[#A1A1AA]">
                    Choose from standard real-world cases or paste custom content to evaluate local confidence scoring and AI analysis.
                  </p>
                </div>

                <button
                  onClick={() => handleRunDetection(activeScenario)}
                  disabled={isScanning}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer self-start sm:self-auto"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                  {isScanning ? 'Scanning DOM...' : 'Re-scan Page'}
                </button>
              </div>

              {/* Grid of Preset Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {PRESET_SCENARIOS.map((scenario) => {
                  const isSelected = selectedScenarioId === scenario.id;
                  const isNegative = scenario.expectedResult === 'IGNORE';

                  return (
                    <button
                      key={scenario.id}
                      onClick={() => setSelectedScenarioId(scenario.id)}
                      className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#7C3AED]/15 border-[#7C3AED]/80 shadow-md ring-1 ring-[#7C3AED]/30'
                          : 'bg-[#1a1a20]/60 border-[#30303A]/80 hover:bg-[#1f1f26] hover:border-[#30303A]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-bold text-[#F5F5F7] line-clamp-1">{scenario.name}</span>
                        <span
                          className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full ${
                            isNegative
                              ? 'bg-zinc-800 text-[#A1A1AA] border border-[#30303A]'
                              : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          }`}
                        >
                          {scenario.expectedResult === 'TRIGGER' ? 'Detects' : 'Ignored'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#A1A1AA] line-clamp-2 leading-relaxed">
                        {scenario.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pipeline Stage Bar */}
            <div className="bg-[#14141B] border border-[#30303A] rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-semibold text-[#A1A1AA] uppercase tracking-wider mb-3">
                Deterministic 6-Stage Detection Pipeline
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                {[
                  { stage: '1. Detect', label: 'Multi-Signal Scan', done: true },
                  { stage: '2. Verify', label: 'Confidence Score', done: Boolean(detectionResult) },
                  { stage: '3. Extract', label: 'Clean Sanitization', done: Boolean(detectionResult?.hasAgreement) },
                  { stage: '4. Analyze', label: 'Gemini AI Insights', done: Boolean(analysisResult) },
                  { stage: '5. Notify', label: 'Corner Assistant', done: Boolean(detectionResult?.hasAgreement && !assistantDismissed) },
                  { stage: '6. Explain', label: 'Plain English', done: Boolean(analysisResult) },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      item.done
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                        : 'bg-zinc-900/40 border-[#30303A]/80 text-[#71717A]'
                    }`}
                  >
                    <div className="text-[11px] font-bold">{item.stage}</div>
                    <div className="text-[10px] text-[#A1A1AA]">{item.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Split View: Left = Inspected Page Details & Scoring; Right = Live Floating Assistant & AI Analysis */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column (5 cols): Inspection Signals & Extracted DOM */}
              <div className="lg:col-span-5 space-y-5">
                {/* Confidence Card */}
                <div className="bg-[#14141B] border border-[#30303A] rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">Detection Score</span>
                    {detectionResult && (
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                          detectionResult.hasAgreement
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                            : 'bg-zinc-800 text-[#A1A1AA] border-[#30303A]'
                        }`}
                      >
                        {detectionResult.hasAgreement ? 'Triggered (>= 70)' : 'Silently Ignored (< 70)'}
                      </span>
                    )}
                  </div>

                  <div className="flex items-end gap-3">
                    <span className="text-4xl font-extrabold text-white">
                      {detectionResult ? detectionResult.confidence : '--'}
                    </span>
                    <span className="text-sm text-[#A1A1AA] mb-1">/ 100 confidence</span>
                  </div>

                  {/* Progress bar */}
                  <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${
                        (detectionResult?.confidence || 0) >= 70
                          ? 'bg-linear-to-r from-[#7C3AED] to-[#10B981]'
                          : 'bg-zinc-600'
                      }`}
                      style={{ width: `${detectionResult?.confidence || 0}%` }}
                    />
                  </div>

                  {/* Positive signals */}
                  {detectionResult?.signals?.positive?.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[#30303A]/80">
                      <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
                        Positive Signals Detected
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {detectionResult.signals.positive.map((sig: string, idx: number) => (
                          <span
                            key={idx}
                            className="text-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-md flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            {sig}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Negative signals */}
                  {detectionResult?.signals?.negative?.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[#30303A]/80">
                      <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                        Negative Penalties & Guards
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {detectionResult.signals.negative.map((sig: string, idx: number) => (
                          <span
                            key={idx}
                            className="text-[10px] bg-amber-500/10 border border-amber-500/20 text-amber-300 px-2 py-0.5 rounded-md flex items-center gap-1"
                          >
                            <AlertTriangle className="w-2.5 h-2.5" />
                            {sig}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Metadata items */}
                  <div className="pt-2 border-t border-[#30303A]/80 grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-[#71717A] block">Inferred Type</span>
                      <span className="text-[#F5F5F7] font-medium capitalize">
                        {detectionResult?.inferredType?.replace(/_/g, ' ') || '--'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#71717A] block">Source Target</span>
                      <span className="text-[#F5F5F7] font-medium truncate block" title={activeScenario.url}>
                        {activeScenario.url.replace('https://', '')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Inspected Page Snippet */}
                <div className="bg-[#14141B] border border-[#30303A] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
                      Extracted Page Text (Sanitized)
                    </span>
                    <span className="text-[11px] text-[#71717A]">
                      {activeScenario.paragraphs.join(' ').length} chars
                    </span>
                  </div>

                  <div className="p-3 bg-[#0d0d10] border border-[#30303A]/80 rounded-xl max-h-56 overflow-y-auto text-xs text-[#F5F5F7] font-mono leading-relaxed space-y-2">
                    {activeScenario.paragraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-[#71717A]">
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Navigation bars, footer links, ads, and cookie banners automatically stripped.</span>
                  </div>
                </div>
              </div>

              {/* Right Column (7 cols): ClariAI Assistant Corner Simulation & Deep AI Analysis */}
              <div className="lg:col-span-7 space-y-5">
                {/* Simulated Web Page Frame with Floating Assistant */}
                <div className="bg-[#14141B] border border-[#30303A] rounded-2xl overflow-hidden shadow-2xl relative min-h-[460px] flex flex-col justify-between">
                  {/* Browser Chrome Top Bar */}
                  <div className="bg-[#191920] px-4 py-2.5 border-b border-[#30303A] flex items-center justify-between gap-4">
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full bg-rose-500/70" />
                      <div className="w-3 h-3 rounded-full bg-amber-500/70" />
                      <div className="w-3 h-3 rounded-full bg-emerald-500/70" />
                    </div>

                    <div className="flex-1 max-w-md bg-[#0B0B0F] text-[11px] text-[#A1A1AA] font-mono px-3 py-1 rounded-md border border-[#30303A] truncate text-center">
                      {activeScenario.url}
                    </div>

                    <div className="text-[10px] text-[#71717A] font-medium">Simulated View</div>
                  </div>

                  {/* Mock Page Content Body */}
                  <div className="p-6 space-y-4 text-[#F5F5F7] flex-1">
                    <div className="border-b border-[#30303A]/80 pb-3">
                      <h3 className="text-lg font-bold text-white tracking-tight">{activeScenario.pageTitle}</h3>
                      <p className="text-xs text-[#A1A1AA] mt-1">Review contractual provisions before continuing.</p>
                    </div>

                    <div className="space-y-3 text-xs leading-relaxed text-[#F5F5F7] bg-[#0B0B0F]/60 p-4 rounded-xl border border-[#30303A]/60 max-h-40 overflow-y-auto">
                      {activeScenario.paragraphs.map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                    </div>

                    {activeScenario.hasCheckbox && (
                      <div className="flex items-center gap-2 p-2.5 bg-[#7C3AED]/15 border border-[#30303A] rounded-lg text-xs text-[#F5F5F7]">
                        <input type="checkbox" defaultChecked className="rounded accent-[#7C3AED]" />
                        <span>{activeScenario.checkboxLabelText || 'I accept all terms and conditions'}</span>
                      </div>
                    )}
                  </div>

                  {/* Corner Assistant Preview Overlay (Floating in bottom-right) */}
                  <div className="p-4 flex justify-end">
                    {detectionResult?.hasAgreement && !assistantDismissed ? (
                      <div className="w-full sm:max-w-sm bg-[#191920] border border-[#7C3AED]/40 rounded-2xl p-4 shadow-2xl space-y-3 animate-in fade-in slide-in-from-bottom-4 duration-300">
                        {/* Header */}
                        <div className="flex items-center justify-between pb-2 border-b border-[#30303A]">
                          <div className="flex items-center gap-2">
                            <ClariAIEmblem size={20} idSuffix="assistant-preview" />
                            <span className="text-xs font-bold text-white">ClariAI</span>
                            <span className="text-[9px] font-semibold bg-[#7C3AED]/20 text-[#C4B5FD] px-2 py-0.5 rounded-full border border-[#7C3AED]/40">
                              T&C Detected
                            </span>
                          </div>
                          <button
                            onClick={() => setAssistantDismissed(true)}
                            className="text-[#71717A] hover:text-white p-1 rounded-md text-xs cursor-pointer"
                            title="Dismiss widget (Suppresses duplicate popups)"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Body */}
                        {!assistantExpanded ? (
                          <>
                            <div className="space-y-1">
                              <p className="text-[11px] text-[#A1A1AA]">
                                I found Terms &amp; Conditions on this page.
                              </p>
                              <p className="text-xs font-semibold text-white line-clamp-1">
                                {detectionResult.title || activeScenario.pageTitle}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                              <button
                                onClick={() => setAssistantExpanded(true)}
                                className="flex-1 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold py-1.5 px-3 rounded-lg transition-colors cursor-pointer text-center"
                              >
                                Simplify
                              </button>
                              <button
                                onClick={() => setAssistantDismissed(true)}
                                className="bg-zinc-800 hover:bg-zinc-700 text-[#F5F5F7] text-xs py-1.5 px-3 rounded-lg transition-colors cursor-pointer"
                              >
                                Dismiss
                              </button>
                            </div>
                          </>
                        ) : (
                          /* Expanded Analysis View */
                          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                            {isAnalyzing ? (
                              <div className="py-6 text-center space-y-2">
                                <RefreshCw className="w-5 h-5 text-[#C4B5FD] animate-spin mx-auto" />
                                <div className="text-xs font-medium text-[#F5F5F7]">Analyzing Agreement with ClariAI...</div>
                                <div className="text-[10px] text-[#71717A]">
                                  Extracting risks, fees, cancellation terms, and obligations.
                                </div>
                              </div>
                            ) : (
                              <>
                                {/* TL;DR */}
                                <div className="bg-[#7C3AED]/15 border border-[#30303A] p-2.5 rounded-xl space-y-1">
                                  <div className="text-[10px] font-bold text-[#C4B5FD] uppercase tracking-wider">
                                    Summary / TL;DR
                                  </div>
                                  <p className="text-xs text-[#F5F5F7] leading-relaxed">
                                    {analysisResult?.summary?.tldr || 'Agreement analyzed successfully.'}
                                  </p>
                                </div>

                                {/* Key Risks */}
                                {analysisResult?.keyRisks?.length > 0 && (
                                  <div className="space-y-1.5">
                                    <div className="text-[10px] font-bold text-rose-400 uppercase tracking-wider">
                                      Key Risks to Pay Attention To
                                    </div>
                                    {analysisResult.keyRisks.slice(0, 2).map((risk: any, i: number) => (
                                      <div
                                        key={i}
                                        className="p-2 bg-rose-500/10 border border-rose-500/20 rounded-lg text-xs space-y-0.5"
                                      >
                                        <div className="font-semibold text-rose-300">{risk.title}</div>
                                        <div className="text-[#F5F5F7] text-[11px]">{risk.whatItMeans}</div>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {/* Interactive Q&A */}
                                <div className="space-y-2 pt-2 border-t border-[#30303A]">
                                  <div className="text-[10px] font-bold text-[#A1A1AA] uppercase tracking-wider">
                                    Ask ClariAI About This Agreement
                                  </div>

                                  {chatAnswers.map((item, idx) => (
                                    <div key={idx} className="space-y-1 text-[11px]">
                                      <div className="text-[#A1A1AA] font-medium">Q: {item.q}</div>
                                      <div className="p-2 bg-[#101016] border border-[#30303A] rounded-lg text-[#C4B5FD]">
                                        {item.a}
                                      </div>
                                    </div>
                                  ))}

                                  <form onSubmit={handleAskAssistant} className="flex gap-1.5">
                                    <input
                                      type="text"
                                      value={chatQuestion}
                                      onChange={(e) => setChatQuestion(e.target.value)}
                                      placeholder="e.g. Can I cancel anytime?"
                                      className="flex-1 bg-[#0B0B0F] border border-[#30303A]/80 rounded-lg px-2.5 py-1 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#7C3AED]"
                                    />
                                    <button
                                      type="submit"
                                      disabled={isChatLoading || !chatQuestion.trim()}
                                      aria-label="Send question"
                                      className="bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 disabled:cursor-not-allowed text-white p-1.5 rounded-lg text-xs cursor-pointer transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#7C3AED]/80"
                                    >
                                      <Send className="w-3 h-3" />
                                    </button>
                                  </form>
                                </div>

                                {/* Open in full viewer */}
                                <div className="pt-2 flex items-center gap-2">
                                  <button
                                    onClick={handleOpenInFullViewer}
                                    className="flex-1 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold py-1.5 px-3 rounded-lg transition-colors cursor-pointer text-center flex items-center justify-center gap-1.5"
                                  >
                                    <span>Open in Full ClariAI</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => setAssistantExpanded(false)}
                                    className="bg-[#20202A] hover:bg-[#242430] text-[#F5F5F7] text-xs py-1.5 px-2.5 rounded-lg cursor-pointer transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#7C3AED]/60"
                                  >
                                    Minimize
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        )}

                        <div className="text-[9px] text-[#71717A] text-center">
                          Understand Before You Agree.
                        </div>
                      </div>
                    ) : (
                      /* Dismissed or not triggered state */
                      <div className="p-3 bg-zinc-900/80 border border-[#30303A] rounded-xl text-xs text-[#A1A1AA] flex items-center gap-2">
                        {assistantDismissed ? (
                          <>
                            <Info className="w-4 h-4 text-[#A1A1AA]" />
                            <span>Corner assistant dismissed. ClariAI avoids repeated popups on the same page.</span>
                            <button
                              onClick={() => setAssistantDismissed(false)}
                              className="text-[#C4B5FD] underline hover:text-[#C4B5FD] ml-auto cursor-pointer"
                            >
                              Show again
                            </button>
                          </>
                        ) : (
                          <>
                            <Info className="w-4 h-4 text-[#71717A]" />
                            <span>No agreement detected above threshold. Corner assistant remained quiet.</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Deep Analysis View Card (if analyzed) */}
                {analysisResult && (
                  <div className="bg-[#14141B] border border-[#30303A] rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#C4B5FD]" />
                        AI Agreement Breakdown & Gotchas
                      </h3>
                      <button
                        onClick={handleOpenInFullViewer}
                        className="text-xs text-[#C4B5FD] hover:text-[#C4B5FD] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        Deep Document Viewer
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {analysisResult.importantPoints?.slice(0, 4).map((pt: any, idx: number) => (
                        <div key={idx} className="p-3 bg-[#191922] border border-[#30303A]/80 rounded-xl space-y-1">
                          <span className="text-[10px] font-bold text-[#C4B5FD] uppercase tracking-wide block">
                            {pt.label}
                          </span>
                          <span className="text-white font-medium block">{pt.value}</span>
                        </div>
                      ))}
                    </div>

                    {analysisResult.feesAndCharges?.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-[#30303A]">
                        <span className="text-xs font-bold text-[#A1A1AA] uppercase tracking-wider block">
                          Financial Obligations & Fees
                        </span>
                        <div className="space-y-1.5">
                          {analysisResult.feesAndCharges.map((f: any, i: number) => (
                            <div
                              key={i}
                              className="p-2.5 bg-[#171720] border border-[#30303A] rounded-lg flex items-center justify-between text-xs"
                            >
                              <span className="text-[#F5F5F7] font-medium">{f.name}</span>
                              <span className="text-amber-300 font-bold">{f.amountOrRate}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 2: 15 AUTOMATED TEST SUITES RUNNER (T01 - T15) */}
        {/* ============================================================ */}
        {activeTab === 'tests' && (
          <div className="space-y-6">
            <div className="bg-[#14141B] border border-[#30303A] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  15 Agreement Detection & Content Verification Suites (T01 - T15)
                </h2>
                <p className="text-xs text-[#A1A1AA] max-w-xl">
                  Runs the full deterministic test matrix: T&C full agreements, spelled-out terms, terms of service, terms of use, user agreements, loans, insurance, privacy exclusion, data protection, footer links, blog articles, dynamic modals, financial tables, numbered clauses, and combined documents.
                </p>
              </div>

              <button
                onClick={handleRunAllTests}
                disabled={isRunningTests}
                className="flex items-center gap-2 px-4 py-2 bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all cursor-pointer self-start sm:self-auto shadow-md"
              >
                <Play className={`w-3.5 h-3.5 ${isRunningTests ? 'animate-spin' : ''}`} />
                {isRunningTests ? 'Executing 15 Tests...' : 'Run All 15 Tests'}
              </button>
            </div>

            {/* Test Results Table / Cards */}
            <div className="space-y-3">
              {testResults.length === 0 ? (
                <div className="p-8 text-center bg-[#14141B] border border-[#30303A] rounded-2xl text-[#A1A1AA] text-xs">
                  Click "Run All 15 Tests" above to execute the verification suite.
                </div>
              ) : (
                testResults.map((t) => (
                  <div
                    key={t.testId}
                    className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                      t.passed
                        ? 'bg-[#121614] border-emerald-500/30'
                        : 'bg-[#181313] border-rose-500/40'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#A1A1AA]">Test #{t.testId}</span>
                        <span className="text-xs font-bold text-white">{t.name}</span>
                        <span
                          className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                            t.passed
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          }`}
                        >
                          {t.passed ? 'PASSED' : 'FAILED'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#A1A1AA] flex flex-wrap gap-x-4">
                        <span>Expected: <strong className="text-[#F5F5F7]">{t.expected}</strong></span>
                        <span>Actual: <strong className="text-[#F5F5F7]">{t.actual}</strong></span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-xs text-[#71717A] block">Calculated Score</span>
                        <span className="text-sm font-extrabold text-white">{t.score}/100</span>
                      </div>
                      <div className="p-2 rounded-lg bg-zinc-800/80">
                        {t.passed ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <X className="w-5 h-5 text-rose-400" />
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: CHROME EXTENSION (MANIFEST V3) GUIDE */}
        {/* ============================================================ */}
        {activeTab === 'extension' && (
          <div className="space-y-6">
            <div className="bg-[#14141B] border border-[#30303A] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Zap className="w-5 h-5 text-[#C4B5FD]" />
                    ClariAI Chrome Extension (Manifest V3)
                  </h2>
                  <p className="text-xs text-[#A1A1AA]">
                    Production-ready Chrome / Edge / Brave extension package bundled in <code className="text-[#C4B5FD]">/dist-extension</code>.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`${API_BASE}/api/extension/download`}
                    download="clariai-extension.zip"
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download for Windows (.zip)</span>
                  </a>
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                    Ready to Load
                  </span>
                </div>
              </div>

              {/* Windows Instructions Notice */}
              <div className="p-3 bg-[#7C3AED]/15 border border-[#7C3AED]/40 rounded-xl text-xs text-[#C4B5FD] flex items-start gap-2.5">
                <Info className="w-4 h-4 text-[#C4B5FD] shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <strong className="text-white">Windows Users:</strong> Click <strong>"Download for Windows (.zip)"</strong> above. Once downloaded to your <code className="text-white">Downloads</code> folder, right-click the zip file, select <strong>"Extract All..."</strong>, and choose a folder. In Chrome or Microsoft Edge, go to <code className="text-white">chrome://extensions</code> (or <code className="text-white">edge://extensions</code>), toggle <strong>Developer mode</strong> on, and click <strong>"Load unpacked"</strong> targeting that extracted folder.
                </div>
              </div>

              {/* Install Steps */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div className="p-4 bg-[#181822] border border-[#30303A] rounded-xl space-y-2">
                  <span className="w-6 h-6 rounded-full bg-[#7C3AED] text-white font-bold text-xs flex items-center justify-center">
                    1
                  </span>
                  <h4 className="text-xs font-bold text-white">Open Browser Extensions</h4>
                  <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                    Navigate to <code className="text-[#C4B5FD]">chrome://extensions</code> in Chrome or <code className="text-[#C4B5FD]">edge://extensions</code> in Microsoft Edge.
                  </p>
                </div>

                <div className="p-4 bg-[#181822] border border-[#30303A] rounded-xl space-y-2">
                  <span className="w-6 h-6 rounded-full bg-[#7C3AED] text-white font-bold text-xs flex items-center justify-center">
                    2
                  </span>
                  <h4 className="text-xs font-bold text-white">Enable Developer Mode</h4>
                  <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                    Toggle the <strong>Developer mode</strong> switch in the top right corner of the Extensions page.
                  </p>
                </div>

                <div className="p-4 bg-[#181822] border border-[#30303A] rounded-xl space-y-2">
                  <span className="w-6 h-6 rounded-full bg-[#7C3AED] text-white font-bold text-xs flex items-center justify-center">
                    3
                  </span>
                  <h4 className="text-xs font-bold text-white">Load Unpacked</h4>
                  <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                    Click <strong>"Load unpacked"</strong> and select your extracted <code className="text-[#C4B5FD]">clariai-extension</code> folder.
                  </p>
                </div>
              </div>
            </div>

            {/* Architecture Details */}
            <div className="bg-[#14141B] border border-[#30303A] rounded-2xl p-6 space-y-4">
              <h3 className="text-sm font-bold text-white">Extension Architecture</h3>
              <div className="p-4 bg-[#0d0d12] border border-[#30303A] rounded-xl font-mono text-xs text-[#F5F5F7] space-y-2 overflow-x-auto">
                <p className="text-[#C4B5FD] font-bold">// Manifest V3 Pipeline</p>
                <p>Website / Web App</p>
                <p className="text-[#71717A]">  ↓ Content Script (extension/content/index.ts)</p>
                <p className="text-[#71717A]">  ↓ Page Scanner (DOM, Headings, Checkboxes, Modals)</p>
                <p className="text-[#71717A]">  ↓ Agreement Detection Engine (Deterministic Multi-Signal Scoring)</p>
                <p className="text-[#71717A]">  ↓ Confidence Scoring & Negative Penalties</p>
                <p className="text-[#71717A]">  ↓ Duplicate Suppression via SHA-256 / FNV Content Hash</p>
                <p className="text-[#71717A]">  ↓ Background Service Worker (extension/background/serviceWorker.ts)</p>
                <p className="text-[#71717A]">  ↓ ClariAI Backend & Gemini AI Analysis</p>
                <p className="text-emerald-400 font-bold">  ↓ Isolated Shadow DOM Corner Assistant Widget</p>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: WEBVIEW / EXTERNAL APP INGESTION API */}
        {/* ============================================================ */}
        {activeTab === 'api' && (
          <div className="space-y-6">
            <div className="bg-[#14141B] border border-[#30303A] rounded-2xl p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Code className="w-5 h-5 text-[#C4B5FD]" />
                  Supported Application & WebView Ingestion API
                </h2>
                <p className="text-xs text-[#A1A1AA]">
                  Allows native mobile apps, desktop wrappers, and WebViews to pass agreement text directly to ClariAI through the integration layer without manual copy-paste.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#F5F5F7] uppercase tracking-wider">
                    Endpoint: POST /api/agreement/ingest
                  </span>
                  <button
                    onClick={() =>
                      copyToClipboard(
                        `curl -X POST https://your-clariai-domain/api/agreement/ingest \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "source": "android-webview",\n    "title": "Terms of Service",\n    "text": "By continuing, you agree...",\n    "sourceUrl": "https://example.com/tos"\n  }'`,
                        'curl'
                      )
                    }
                    className="text-xs text-[#C4B5FD] hover:text-[#C4B5FD] flex items-center gap-1 cursor-pointer"
                  >
                    {copiedCode === 'curl' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode === 'curl' ? 'Copied' : 'Copy cURL'}</span>
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-[#C4B5FD] uppercase tracking-wider">
                        Windows PowerShell (Native)
                      </span>
                      <button
                        onClick={() =>
                          copyToClipboard(
                            `Invoke-RestMethod -Uri "https://ais-dev-22qhk4t3evavjjhosmb3ty-948912754658.asia-southeast1.run.app/api/agreement/ingest" \`\n  -Method Post \`\n  -ContentType "application/json" \`\n  -Body '{"source": "windows-app", "title": "Software License Terms", "text": "By installing, you agree to these terms..."}'`,
                            'ps'
                          )
                        }
                        className="text-xs text-[#C4B5FD] hover:text-[#C4B5FD] flex items-center gap-1 cursor-pointer"
                      >
                        {copiedCode === 'ps' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedCode === 'ps' ? 'Copied' : 'Copy PowerShell'}</span>
                      </button>
                    </div>

                    <div className="p-3.5 bg-[#0d0d12] border border-[#30303A] rounded-xl font-mono text-xs text-[#F5F5F7] overflow-x-auto">
                      <pre>{`Invoke-RestMethod -Uri "https://ais-dev-22qhk4t3evavjjhosmb3ty-948912754658.asia-southeast1.run.app/api/agreement/ingest" \`
  -Method Post \`
  -ContentType "application/json" \`
  -Body '{"source": "windows-app", "title": "Software License Terms", "text": "By installing, you agree to these terms..."}'`}</pre>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-[#A1A1AA] uppercase tracking-wider">
                        Windows CMD / curl.exe (Explicit)
                      </span>
                      <button
                        onClick={() =>
                          copyToClipboard(
                            `curl.exe -X POST https://ais-dev-22qhk4t3evavjjhosmb3ty-948912754658.asia-southeast1.run.app/api/agreement/ingest -H "Content-Type: application/json" -d "{\\"source\\": \\"windows-app\\", \\"title\\": \\"Software License Terms\\", \\"text\\": \\"By installing, you agree to these terms...\\"}"`,
                            'curlexe'
                          )
                        }
                        className="text-xs text-[#C4B5FD] hover:text-[#C4B5FD] flex items-center gap-1 cursor-pointer"
                      >
                        {copiedCode === 'curlexe' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedCode === 'curlexe' ? 'Copied' : 'Copy curl.exe'}</span>
                      </button>
                    </div>

                    <div className="p-3.5 bg-[#0d0d12] border border-[#30303A] rounded-xl font-mono text-xs text-[#F5F5F7] overflow-x-auto">
                      <pre>{`curl.exe -X POST https://ais-dev-22qhk4t3evavjjhosmb3ty-948912754658.asia-southeast1.run.app/api/agreement/ingest ^
  -H "Content-Type: application/json" ^
  -d "{\\"source\\": \\"windows-app\\", \\"title\\": \\"Software License Terms\\", \\"text\\": \\"By installing, you agree to these terms...\\"}"`}</pre>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
