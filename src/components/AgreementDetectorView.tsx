import React, { useState, useEffect } from 'react';
import {
  Shield,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ArrowRight,
  ExternalLink,
  RefreshCw,
  Copy,
  Check,
  Zap,
  Info,
  Code,
  Send,
  X,
  Download,
  ScanSearch
} from 'lucide-react';
import { ClariAIEmblem } from './ClariAILogo';
import {
  analyzeAgreementAPI,
  detectAgreementAPI,
  sendChatMessageAPI,
} from '../services/api';
import { getApiBase } from '../services/apiBase';

interface AgreementDetectorViewProps {
  onOpenInViewer?: (docData: { name: string; rawText: string; category: string; analysis?: any }) => void;
  handoffToken?: string | null;
}

export const AgreementDetectorView: React.FC<AgreementDetectorViewProps> = ({
  onOpenInViewer,
  handoffToken,
}) => {
  const [activeTab, setActiveTab] = useState<'analyzer' | 'extension' | 'api'>('analyzer');

  // Agreement Analyzer input state
  const [pageUrl, setPageUrl] = useState<string>('');
  const [pageTitle, setPageTitle] = useState<string>('');
  const [agreementText, setAgreementText] = useState<string>('');
  const [hasCheckbox, setHasCheckbox] = useState<boolean>(true);
  const [isModal, setIsModal] = useState<boolean>(false);

  // Detection & Analysis state
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [detectionResult, setDetectionResult] = useState<any>(null);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [analysisWarning, setAnalysisWarning] = useState<string | null>(null);
  const [assistantDismissed, setAssistantDismissed] = useState<boolean>(false);
  const [assistantExpanded, setAssistantExpanded] = useState<boolean>(false);

  // Interactive Assistant Chat
  const [chatQuestion, setChatQuestion] = useState<string>('');
  const [isChatLoading, setIsChatLoading] = useState<boolean>(false);
  const [chatAnswers, setChatAnswers] = useState<Array<{ q: string; a: string }>>([]);

  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [handoffNotice, setHandoffNotice] = useState<boolean>(false);

  const runDetectionPipeline = async (payload: {
    url: string;
    pageTitle: string;
    text: string;
    hasCheckbox: boolean;
    isModal: boolean;
  }) => {
    const trimmedText = payload.text.trim();
    if (trimmedText.length < 30) {
      setScanError('Please paste at least a short agreement or Terms & Conditions excerpt (minimum 30 characters).');
      return;
    }

    setScanError(null);
    setAnalysisWarning(null);
    setIsScanning(true);
    setAnalysisResult(null);
    setAssistantDismissed(false);
    setAssistantExpanded(false);
    setChatAnswers([]);

    const paragraphs = trimmedText
      .split(/\n+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    const inferredHeadings = paragraphs
      .filter((p) => p.length <= 120 && (/^(section|\d+\.|article|terms|agreement|loan|insurance)/i.test(p) || p === payload.pageTitle))
      .slice(0, 12);
    if (payload.pageTitle.trim()) {
      inferredHeadings.unshift(payload.pageTitle.trim());
    }

    try {
      const res = await detectAgreementAPI({
        url: payload.url.trim() || 'https://agreement-input.local',
        pageTitle: payload.pageTitle.trim() || 'Terms & Conditions',
        headings: inferredHeadings,
        paragraphs,
        bodyText: trimmedText,
        hasCheckbox: payload.hasCheckbox,
        isModal: payload.isModal,
        isFooterOnly: false,
        isNavOnly: false,
        pageContext: payload.isModal ? 'checkout' : 'standalone',
      });

      setDetectionResult(res);

      if (res.hasAgreement || trimmedText.length >= 150) {
        setIsAnalyzing(true);
        try {
          const analysis = await analyzeAgreementAPI({
            text: trimmedText,
            title: res.title || payload.pageTitle || 'Terms & Conditions',
            agreement: {
              type: res.inferredType,
              title: res.title,
              extractedText: trimmedText,
              sourceUrl: payload.url,
            },
          });
          setAnalysisResult(analysis);
        } catch (analysisErr: any) {
          setAnalysisWarning(
            analysisErr?.message ||
              'Detection succeeded, but AI explanation is currently unavailable. Connect a ClariAI backend in Settings to generate the plain-English summary.'
          );
        } finally {
          setIsAnalyzing(false);
        }
      }
    } catch (err: any) {
      setScanError(err?.message || 'Failed to evaluate agreement.');
    } finally {
      setIsScanning(false);
    }
  };

  // Extension handoff: redeem the one-time token and feed the transferred
  // agreement through the detection + Gemini analysis pipeline.
  useEffect(() => {
    if (!handoffToken) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${getApiBase()}/api/agreement/handoff/${handoffToken}`);
        if (!res.ok) {
          if (!cancelled) {
            setScanError('The transferred extension agreement token has expired or was already used.');
          }
          return;
        }
        const data = await res.json();
        const agr = data?.agreement;
        if (cancelled || !agr?.text || String(agr.text).trim().length === 0) return;

        setHandoffNotice(true);
        setPageUrl(agr.sourceUrl || '');
        setPageTitle(agr.title || 'Detected Agreement');
        setAgreementText(String(agr.text));
        setHasCheckbox(false);
        setIsModal(false);

        await runDetectionPipeline({
          url: agr.sourceUrl || 'https://clariai-handoff.local',
          pageTitle: agr.title || 'Detected Agreement',
          text: String(agr.text),
          hasCheckbox: false,
          isModal: false,
        });
      } catch (err: any) {
        if (!cancelled) {
          setScanError(err?.message || 'Failed to load agreement from extension handoff.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [handoffToken]);

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runDetectionPipeline({
      url: pageUrl,
      pageTitle,
      text: agreementText,
      hasCheckbox,
      isModal,
    });
  };

  const handleAskAssistant = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatQuestion.trim() || isChatLoading) return;

    const currentQ = chatQuestion.trim();
    setChatQuestion('');
    setIsChatLoading(true);

    try {
      const res = await sendChatMessageAPI({
        message: currentQ,
        documentText: agreementText,
        fileName: detectionResult?.title || pageTitle || 'Detected Agreement',
        language: 'English',
      });
      setChatAnswers((prev) => [...prev, { q: currentQ, a: res.answer || 'No direct answer found.' }]);
    } catch (err: any) {
      setChatAnswers((prev) => [
        ...prev,
        { q: currentQ, a: `Unable to answer right now: ${err?.message || 'Please check backend connection.'}` },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleOpenInFullViewer = () => {
    if (!onOpenInViewer || !agreementText.trim()) return;
    onOpenInViewer({
      name: detectionResult?.title || pageTitle || 'Detected Agreement',
      rawText: agreementText,
      category:
        detectionResult?.inferredType === 'loan'
          ? 'Loan'
          : detectionResult?.inferredType === 'insurance'
          ? 'Insurance'
          : 'General Document',
      analysis: analysisResult,
    });
  };

  const apiDisplayBase =
    getApiBase() ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://your-clariai-server.com');

  const downloadHref = `${getApiBase()}/api/extension/download`;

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
                Automatic Agreement &amp; T&amp;C Detector
                <span className="text-[11px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                  Active
                </span>
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-2xl">
              Detects, extracts, and explains Terms &amp; Conditions, loan terms, and policy agreements while automatically excluding standalone Privacy Policies.
              <span className="text-[#C4B5FD] font-semibold ml-1.5">"Understand Before You Agree."</span>
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('analyzer')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'analyzer'
                  ? 'bg-[#7C3AED] text-white shadow-sm'
                  : 'bg-[#20202A] text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#242430]'
              }`}
            >
              Agreement Analyzer
            </button>
            <button
              type="button"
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
              type="button"
              onClick={() => setActiveTab('api')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'api'
                  ? 'bg-[#7C3AED] text-white shadow-sm'
                  : 'bg-[#20202A] text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#242430]'
              }`}
            >
              Integration API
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
        {/* TAB 1: REAL AGREEMENT ANALYZER */}
        {/* ============================================================ */}
        {activeTab === 'analyzer' && (
          <div className="space-y-8">
            {/* Input Card */}
            <form onSubmit={handleScanSubmit} className="bg-[#14141B] border border-[#30303A] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <ScanSearch className="w-4 h-4 text-[#C4B5FD]" />
                    Inspect Terms &amp; Conditions or Contract Text
                  </h2>
                  <p className="text-xs text-[#A1A1AA]">
                    Paste agreement text from any webpage or open a page directly via the ClariAI Chrome Extension.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={isScanning || agreementText.trim().length < 30}
                  className="flex items-center gap-1.5 px-4 py-2 bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-40 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer self-start sm:self-auto"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                  <span>{isScanning ? 'Scanning Agreement...' : 'Scan & Explain Agreement'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[#A1A1AA] mb-1 text-[11px]">Agreement / Page Title (optional)</label>
                  <input
                    type="text"
                    value={pageTitle}
                    onChange={(e) => setPageTitle(e.target.value)}
                    placeholder="e.g. Terms of Service & User Agreement"
                    className="w-full bg-[#0B0B0F] border border-[#30303A] rounded-xl px-3 py-2 text-[#F5F5F7] placeholder-[#71717A] focus:outline-hidden focus:border-[#7C3AED]"
                  />
                </div>
                <div>
                  <label className="block text-[#A1A1AA] mb-1 text-[11px]">Source URL (optional)</label>
                  <input
                    type="text"
                    value={pageUrl}
                    onChange={(e) => setPageUrl(e.target.value)}
                    placeholder="https://example.com/terms"
                    className="w-full bg-[#0B0B0F] border border-[#30303A] rounded-xl px-3 py-2 text-[#F5F5F7] placeholder-[#71717A] focus:outline-hidden focus:border-[#7C3AED]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#A1A1AA] mb-1 text-[11px]">Agreement Content</label>
                <textarea
                  rows={6}
                  value={agreementText}
                  onChange={(e) => setAgreementText(e.target.value)}
                  placeholder="Paste Terms & Conditions, User Agreement, Loan Terms, or Insurance Policy clauses here..."
                  className="w-full bg-[#0B0B0F] border border-[#30303A] rounded-xl p-3 text-xs text-[#F5F5F7] placeholder-[#71717A] focus:outline-hidden focus:border-[#7C3AED] leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap items-center gap-5 text-xs text-[#A1A1AA]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasCheckbox}
                    onChange={(e) => setHasCheckbox(e.target.checked)}
                    className="accent-[#7C3AED]"
                  />
                  <span>Agreement checkbox / consent prompt on page</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isModal}
                    onChange={(e) => setIsModal(e.target.checked)}
                    className="accent-[#7C3AED]"
                  />
                  <span>Displayed inside modal or checkout dialog</span>
                </label>
              </div>

              {scanError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                  {scanError}
                </div>
              )}
              {analysisWarning && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                  {analysisWarning}
                </div>
              )}
            </form>

            {/* Pipeline Stage Bar */}
            <div className="bg-[#14141B] border border-[#30303A] rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-semibold text-[#A1A1AA] uppercase tracking-wider mb-3">
                6-Stage Detection &amp; Extraction Pipeline
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                {[
                  { stage: '1. Detect', label: 'Multi-Signal Scan', done: Boolean(detectionResult) },
                  { stage: '2. Verify', label: 'Confidence Score', done: Boolean(detectionResult) },
                  { stage: '3. Extract', label: 'Clean Sanitization', done: Boolean(detectionResult?.hasAgreement) },
                  { stage: '4. Analyze', label: 'Gemini AI Insights', done: Boolean(analysisResult) },
                  { stage: '5. Notify', label: 'Assistant Card', done: Boolean(detectionResult?.hasAgreement && !assistantDismissed) },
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

            {/* Results Split View */}
            {detectionResult && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column (5 cols): Detection Confidence & Signals */}
                <div className="lg:col-span-5 space-y-5">
                  <div className="bg-[#14141B] border border-[#30303A] rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">Detection Score</span>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                          detectionResult.hasAgreement
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                            : 'bg-zinc-800 text-[#A1A1AA] border-[#30303A]'
                        }`}
                      >
                        {detectionResult.hasAgreement ? 'Triggered (>= 70)' : 'Ignored (< 70)'}
                      </span>
                    </div>

                    <div className="flex items-end gap-3">
                      <span className="text-4xl font-extrabold text-white">
                        {detectionResult.confidence}
                      </span>
                      <span className="text-sm text-[#A1A1AA] mb-1">/ 100 confidence</span>
                    </div>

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

                    {detectionResult?.signals?.negative?.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-[#30303A]/80">
                        <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                          Negative Penalties &amp; Guards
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

                    <div className="pt-2 border-t border-[#30303A]/80 grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <span className="text-[#71717A] block">Inferred Type</span>
                        <span className="text-[#F5F5F7] font-medium capitalize">
                          {detectionResult?.inferredType?.replace(/_/g, ' ') || '--'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#71717A] block">Extracted Length</span>
                        <span className="text-[#F5F5F7] font-medium">
                          {agreementText.trim().length} chars
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column (7 cols): Assistant Card & Breakdown */}
                <div className="lg:col-span-7 space-y-5">
                  {detectionResult.hasAgreement && !assistantDismissed && (
                    <div className="bg-[#191920] border border-[#7C3AED]/40 rounded-2xl p-5 shadow-2xl space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-[#30303A]">
                        <div className="flex items-center gap-2">
                          <ClariAIEmblem size={20} idSuffix="assistant-live" />
                          <span className="text-xs font-bold text-white">ClariAI</span>
                          <span className="text-[9px] font-semibold bg-[#7C3AED]/20 text-[#C4B5FD] px-2 py-0.5 rounded-full border border-[#7C3AED]/40">
                            Agreement Detected
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAssistantDismissed(true)}
                          className="text-[#71717A] hover:text-white p-1 rounded-md text-xs cursor-pointer"
                          title="Dismiss"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {!assistantExpanded ? (
                        <div className="space-y-3">
                          <p className="text-xs font-semibold text-white">
                            {detectionResult.title || pageTitle || 'Agreement Ready for Review'}
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setAssistantExpanded(true)}
                              className="flex-1 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold py-2 px-3 rounded-lg transition-colors cursor-pointer"
                            >
                              View Plain-English Breakdown
                            </button>
                            {onOpenInViewer && (
                              <button
                                type="button"
                                onClick={handleOpenInFullViewer}
                                className="bg-[#20202A] hover:bg-[#242430] text-[#F5F5F7] text-xs py-2 px-3 rounded-lg transition-colors cursor-pointer"
                              >
                                Full Reader
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {isAnalyzing ? (
                            <div className="py-6 text-center space-y-2">
                              <RefreshCw className="w-5 h-5 text-[#C4B5FD] animate-spin mx-auto" />
                              <div className="text-xs font-medium text-[#F5F5F7]">Analyzing Agreement with ClariAI...</div>
                            </div>
                          ) : (
                            <>
                              {analysisResult?.summary?.tldr && (
                                <div className="bg-[#7C3AED]/15 border border-[#30303A] p-3 rounded-xl space-y-1">
                                  <div className="text-[10px] font-bold text-[#C4B5FD] uppercase tracking-wider">
                                    Summary / TL;DR
                                  </div>
                                  <p className="text-xs text-[#F5F5F7] leading-relaxed">
                                    {analysisResult.summary.tldr}
                                  </p>
                                </div>
                              )}

                              {analysisResult?.keyRisks?.length > 0 && (
                                <div className="space-y-1.5">
                                  <div className="text-[10px] font-bold text-rose-400 uppercase tracking-wider">
                                    Key Risks to Pay Attention To
                                  </div>
                                  {analysisResult.keyRisks.slice(0, 3).map((risk: any, i: number) => (
                                    <div key={i} className="p-2.5 bg-rose-500/10 border border-rose-500/20 rounded-lg text-xs space-y-0.5">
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
                                    <div className="p-2.5 bg-[#101016] border border-[#30303A] rounded-lg text-[#C4B5FD]">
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
                                    className="flex-1 bg-[#0B0B0F] border border-[#30303A]/80 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#7C3AED]"
                                  />
                                  <button
                                    type="submit"
                                    disabled={isChatLoading || !chatQuestion.trim()}
                                    aria-label="Send question"
                                    className="bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-colors"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                  </button>
                                </form>
                              </div>

                              {onOpenInViewer && (
                                <div className="pt-2 flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={handleOpenInFullViewer}
                                    className="flex-1 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold py-2 px-3 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                                  >
                                    <span>Open in Full ClariAI</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {analysisResult && (
                    <div className="bg-[#14141B] border border-[#30303A] rounded-2xl p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                          <FileText className="w-4 h-4 text-[#C4B5FD]" />
                          Agreement Breakdown &amp; Clauses
                        </h3>
                        {onOpenInViewer && (
                          <button
                            type="button"
                            onClick={handleOpenInFullViewer}
                            className="text-xs text-[#C4B5FD] hover:text-white font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            Deep Document Viewer
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {analysisResult.importantPoints?.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          {analysisResult.importantPoints.slice(0, 4).map((pt: any, idx: number) => (
                            <div key={idx} className="p-3 bg-[#191922] border border-[#30303A]/80 rounded-xl space-y-1">
                              <span className="text-[10px] font-bold text-[#C4B5FD] uppercase tracking-wide block">
                                {pt.label}
                              </span>
                              <span className="text-white font-medium block">{pt.value}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {analysisResult.feesAndCharges?.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-[#30303A]">
                          <span className="text-xs font-bold text-[#A1A1AA] uppercase tracking-wider block">
                            Financial Obligations &amp; Fees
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
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 2: CHROME EXTENSION (MANIFEST V3) */}
        {/* ============================================================ */}
        {activeTab === 'extension' && (
          <div className="space-y-6">
            <div className="bg-[#14141B] border border-[#30303A] rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Zap className="w-5 h-5 text-[#C4B5FD]" />
                    ClariAI Chrome Extension (Manifest V3)
                  </h2>
                  <p className="text-xs text-[#A1A1AA]">
                    Automatically scans visited signup, checkout, loan, and agreement pages in Chrome / Edge and opens a dark floating summary widget.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={downloadHref}
                    download="clariai-extension.zip"
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Extension (.zip)</span>
                  </a>
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                    MV3 Ready
                  </span>
                </div>
              </div>

              <div className="p-3 bg-[#7C3AED]/15 border border-[#7C3AED]/40 rounded-xl text-xs text-[#C4B5FD] flex items-start gap-2.5">
                <Info className="w-4 h-4 text-[#C4B5FD] shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <strong className="text-white">Installation:</strong> Extract the downloaded zip archive (or run <code className="text-white">npm run build:extension</code> locally to build <code className="text-white">dist-extension/</code>). Open <code className="text-white">chrome://extensions</code>, enable <strong>Developer mode</strong>, click <strong>Load unpacked</strong>, and configure your ClariAI backend URL in Extension Options.
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div className="p-4 bg-[#181822] border border-[#30303A] rounded-xl space-y-2">
                  <span className="w-6 h-6 rounded-full bg-[#7C3AED] text-white font-bold text-xs flex items-center justify-center">
                    1
                  </span>
                  <h4 className="text-xs font-bold text-white">Open Browser Extensions</h4>
                  <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                    Navigate to <code className="text-[#C4B5FD]">chrome://extensions</code> in Chrome or <code className="text-[#C4B5FD]">edge://extensions</code> in Edge.
                  </p>
                </div>

                <div className="p-4 bg-[#181822] border border-[#30303A] rounded-xl space-y-2">
                  <span className="w-6 h-6 rounded-full bg-[#7C3AED] text-white font-bold text-xs flex items-center justify-center">
                    2
                  </span>
                  <h4 className="text-xs font-bold text-white">Enable Developer Mode</h4>
                  <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                    Toggle <strong>Developer mode</strong> in the top-right corner of the Extensions page.
                  </p>
                </div>

                <div className="p-4 bg-[#181822] border border-[#30303A] rounded-xl space-y-2">
                  <span className="w-6 h-6 rounded-full bg-[#7C3AED] text-white font-bold text-xs flex items-center justify-center">
                    3
                  </span>
                  <h4 className="text-xs font-bold text-white">Load Unpacked Folder</h4>
                  <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                    Click <strong>Load unpacked</strong> and choose your extracted <code className="text-[#C4B5FD]">clariai-extension</code> directory.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: INTEGRATION API */}
        {/* ============================================================ */}
        {activeTab === 'api' && (
          <div className="space-y-6">
            <div className="bg-[#14141B] border border-[#30303A] rounded-2xl p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Code className="w-5 h-5 text-[#C4B5FD]" />
                  Supported Application &amp; WebView Ingestion API
                </h2>
                <p className="text-xs text-[#A1A1AA]">
                  Submit extracted Terms &amp; Conditions payloads from mobile WebViews or external apps directly to your ClariAI backend.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#F5F5F7] uppercase tracking-wider">
                    Endpoint: POST /api/agreement/ingest
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(
                        `curl -X POST ${apiDisplayBase}/api/agreement/ingest \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "source": "android-webview",\n    "title": "Terms of Service",\n    "text": "By continuing, you agree to these terms...",\n    "sourceUrl": "https://example.com/tos"\n  }'`,
                        'curl'
                      )
                    }
                    className="text-xs text-[#C4B5FD] hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    {copiedCode === 'curl' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode === 'curl' ? 'Copied' : 'Copy cURL'}</span>
                  </button>
                </div>

                <div className="p-3.5 bg-[#0d0d12] border border-[#30303A] rounded-xl font-mono text-xs text-[#F5F5F7] overflow-x-auto">
                  <pre>{`curl -X POST ${apiDisplayBase}/api/agreement/ingest \\
  -H "Content-Type: application/json" \\
  -d '{
    "source": "android-webview",
    "title": "Terms of Service",
    "text": "By continuing, you agree to these terms...",
    "sourceUrl": "https://example.com/tos"
  }'`}</pre>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
