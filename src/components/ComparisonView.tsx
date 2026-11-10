import React, { useEffect, useRef, useState } from 'react';
import {
  GitCompare,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Check,
  AlertTriangle,
  Sparkles,
  HelpCircle,
  Plus,
  Loader2,
  SlidersHorizontal,
  Scale,
  Landmark,
  Shield,
  Clock,
  Info,
  Calendar,
  Zap,
  RefreshCw,
  FileText
} from 'lucide-react';
import {
  DocumentCategory,
  DocumentMetadata,
  ComparisonResult,
  Language,
  LoanPreferences,
  InsurancePreferences
} from '../types/document';
import { compareDocumentsAPI } from '../services/api';

interface ComparisonViewProps {
  category: 'Loan' | 'Insurance';
  availableDocuments: DocumentMetadata[];
  language: Language;
  onOpenAnalysis?: (docId: string) => void;
  onBack?: () => void;
}

export const ComparisonView: React.FC<ComparisonViewProps> = ({
  category,
  availableDocuments,
  language,
  onOpenAnalysis,
  onBack,
}) => {
  const filteredDocs = availableDocuments.filter((d) => d.category === category);

  // Selected documents to compare (default to first 2 if available)
  const [selectedIds, setSelectedIds] = useState<string[]>(
    filteredDocs.slice(0, 2).map((d) => d.id)
  );

  useEffect(() => {
    setSelectedIds((prev) => {
      const valid = filteredDocs.map((d) => d.id);
      const kept = prev.filter((id) => valid.includes(id));
      if (kept.length >= 2) return kept.slice(0, 3);
      const fallback = valid.filter((id) => !kept.includes(id));
      return [...kept, ...fallback].slice(0, 2);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availableDocuments.map((d) => d.id).join('|')]);

  const [comparisonResult, setComparisonResult] = useState<ComparisonResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Optional user requirements
  const [loanPrefs, setLoanPrefs] = useState<LoanPreferences>({
    requiredAmount: '₹5,00,000',
    preferredTenure: '5 Years',
    maxMonthlyEMI: '₹12,000',
    mainPriority: 'flexible_repayment',
  });

  const [insurancePrefs, setInsurancePrefs] = useState<InsurancePreferences>({
    requiredCoverage: '₹10,00,000',
    annualBudget: '₹20,000',
    mainPriority: 'lower_deductible',
  });

  const toggleSelectDoc = (id: string) => {
    if (selectedIds.includes(id)) {
      if (selectedIds.length > 2) {
        setSelectedIds(selectedIds.filter((item) => item !== id));
      }
    } else {
      if (selectedIds.length < 3) {
        setSelectedIds([...selectedIds, id]);
      }
    }
  };

  const comparisonReqId = useRef(0);

  const handleRunComparison = async () => {
    if (selectedIds.length < 2) {
      setErrorMsg('Please select at least 2 documents to compare.');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);

    const reqId = ++comparisonReqId.current;

    try {
      const docsToCompare = filteredDocs
        .filter((d) => selectedIds.includes(d.id))
        .map((d) => ({
          id: d.id,
          name: d.name,
          text: d.rawText,
          category: d.category,
        }));
      const prefs = category === 'Loan' ? loanPrefs : insurancePrefs;

      const result = await compareDocumentsAPI({
        documents: docsToCompare,
        category,
        userRequirements: prefs,
        language,
      });

      if (comparisonReqId.current !== reqId) return;
      setComparisonResult(result);
    } catch (err: any) {
      if (comparisonReqId.current !== reqId) return;
      setErrorMsg('Failed to run comparison: ' + (err.message || 'Please try again.'));
    } finally {
      if (comparisonReqId.current === reqId) setIsLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Top Header Bar matching Screen 5 (Back Arrow + Title) */}
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="w-8 h-8 rounded-lg bg-[#191920] hover:bg-[#20202A] border border-[#30303A] text-[#A1A1AA] hover:text-[#F5F5F7] flex items-center justify-center transition-colors cursor-pointer"
            title="Go back to Home"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F5F5F7] tracking-tight">
            {category === 'Loan' ? 'Loan Analysis' : 'Insurance Analysis'}
          </h1>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            {category === 'Loan'
              ? 'Key terms, interest breakdowns, and critical clauses from loan agreements.'
              : 'Coverage limits, exclusions, co-pays, and policy conditions.'}
          </p>
        </div>
      </div>

      {/* Primary Highlight Cards matching Screen 5 */}
      {category === 'Loan' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card 1: Loan Summary */}
          <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-5 sm:p-6 shadow-xl space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#7C3AED]/20 border border-[#7C3AED]/40 flex items-center justify-center text-[#C4B5FD]">
                <Landmark className="w-5 h-5" />
              </div>
              <h2 className="text-base sm:text-lg font-bold text-[#F5F5F7]">
                Loan Summary
              </h2>
            </div>

            {/* Metrics grid */}
            <div className="grid grid-cols-3 gap-3 pt-1 border-t border-[#30303A]">
              <div>
                <span className="text-[11px] text-[#A1A1AA] block">Loan Amount</span>
                <span className="text-base sm:text-lg font-extrabold text-[#F5F5F7] mt-0.5 block">
                  ₹5,00,000
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[#A1A1AA] block">Interest Rate</span>
                <span className="text-base sm:text-lg font-extrabold text-[#F5F5F7] mt-0.5 block">
                  8.5% p.a.
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[#A1A1AA] block">Tenure</span>
                <span className="text-base sm:text-lg font-extrabold text-[#F5F5F7] mt-0.5 block">
                  5 Years
                </span>
              </div>
            </div>

            {/* Key Points */}
            <div className="space-y-2.5 pt-2 border-t border-[#30303A]">
              <span className="text-xs font-bold text-[#F5F5F7] block">Key Points</span>
              <ul className="space-y-2 text-xs text-[#F5F5F7]">
                <li className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#10B981]/20 text-[#10B981] flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                  <span>Monthly EMI: <strong className="text-white">₹10,758</strong></span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#10B981]/20 text-[#10B981] flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                  <span>Processing Fee: <strong className="text-white">₹2,500</strong></span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#10B981]/20 text-[#10B981] flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                  <span>Prepayment Allowed</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Card 2: Important Conditions */}
          <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-5 sm:p-6 shadow-xl flex flex-col justify-between space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-4 flex-1">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#7C3AED]/20 border border-[#7C3AED]/40 flex items-center justify-center text-[#C4B5FD]">
                    <Shield className="w-5 h-5" />
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-[#F5F5F7]">
                    Important Conditions
                  </h2>
                </div>

                {/* Condition rows matching Screen 5 */}
                <div className="space-y-3 pt-1 border-t border-[#30303A] text-xs">
                  <div className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-[#20202A] text-[#C4B5FD] flex items-center justify-center shrink-0 mt-0.5">
                      <Calendar className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <span className="text-[#A1A1AA] block text-[11px]">Late Payment Charge</span>
                      <span className="text-[#F5F5F7] font-semibold">2% per month</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-[#20202A] text-[#C4B5FD] flex items-center justify-center shrink-0 mt-0.5">
                      <Zap className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <span className="text-[#A1A1AA] block text-[11px]">Foreclosure Charges</span>
                      <span className="text-[#F5F5F7] font-semibold">Up to 3%</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-[#20202A] text-[#C4B5FD] flex items-center justify-center shrink-0 mt-0.5">
                      <RefreshCw className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <span className="text-[#A1A1AA] block text-[11px]">Auto Renewal</span>
                      <span className="text-[#F5F5F7] font-semibold">Not applicable</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3D-styled Loan Paper + Coins Graphic matching Screen 5 */}
              <div className="hidden sm:flex flex-col items-center justify-center shrink-0 pt-2 pr-1">
                <div className="relative w-24 h-28">
                  {/* Document Card */}
                  <div className="absolute top-0 right-1 w-18 h-22 rounded-lg bg-gradient-to-br from-slate-200 via-slate-300 to-slate-400 p-2 shadow-2xl rotate-3 border border-white/60 flex flex-col justify-between">
                    <div>
                      <div className="text-[9px] font-black tracking-widest text-slate-800 text-center border-b border-slate-400/50 pb-0.5">
                        LOAN
                      </div>
                      <div className="space-y-1 pt-1.5">
                        <div className="h-1 bg-slate-500/40 rounded-full w-full" />
                        <div className="h-1 bg-slate-500/30 rounded-full w-4/5" />
                        <div className="h-1 bg-slate-500/30 rounded-full w-3/4" />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <div className="w-3.5 h-3.5 rounded-full bg-[#7C3AED]/50 border border-[#7C3AED]" />
                    </div>
                  </div>

                  {/* Coin Cylinders */}
                  <div className="absolute -bottom-1 -left-1 flex items-end">
                    <div className="flex flex-col -space-y-1.5">
                      <div className="w-7 h-2.5 rounded-full bg-gradient-to-r from-purple-300 via-indigo-200 to-purple-300 shadow-sm border border-purple-200/60" />
                      <div className="w-7 h-2.5 rounded-full bg-gradient-to-r from-purple-400 via-indigo-300 to-purple-400 shadow-sm border border-purple-300/50" />
                      <div className="w-7 h-2.5 rounded-full bg-gradient-to-r from-purple-500 via-indigo-400 to-purple-500 shadow-sm border border-purple-400/40" />
                      <div className="w-7 h-2.5 rounded-full bg-gradient-to-r from-purple-600 via-indigo-500 to-purple-600 shadow-md border border-purple-500/30" />
                    </div>
                    <div className="flex flex-col -space-y-1.5 -ml-1.5">
                      <div className="w-8 h-3 rounded-full bg-gradient-to-r from-purple-200 via-indigo-100 to-purple-200 shadow-sm border border-purple-100/70" />
                      <div className="w-8 h-3 rounded-full bg-gradient-to-r from-purple-300 via-indigo-200 to-purple-300 shadow-sm border border-purple-200/60" />
                      <div className="w-8 h-3 rounded-full bg-gradient-to-r from-purple-400 via-indigo-300 to-purple-400 shadow-sm border border-purple-300/50" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Note box */}
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#20202A] border border-[#30303A] text-[11px] text-[#A1A1AA]">
              <Info className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
              <span>Note: Check all terms in the original agreement.</span>
            </div>
          </div>
        </div>
      ) : (
        /* Insurance Analysis Highlights */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-5 sm:p-6 shadow-xl space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#7C3AED]/20 border border-[#7C3AED]/40 flex items-center justify-center text-[#C4B5FD]">
                <Shield className="w-5 h-5" />
              </div>
              <h2 className="text-base sm:text-lg font-bold text-[#F5F5F7]">
                Insurance Policy Summary
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-1 border-t border-[#30303A]">
              <div>
                <span className="text-[11px] text-[#A1A1AA] block">Sum Insured</span>
                <span className="text-base sm:text-lg font-extrabold text-[#F5F5F7] mt-0.5 block">
                  ₹10,00,000
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[#A1A1AA] block">Annual Premium</span>
                <span className="text-base sm:text-lg font-extrabold text-[#F5F5F7] mt-0.5 block">
                  ₹18,400
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[#A1A1AA] block">Policy Tenure</span>
                <span className="text-base sm:text-lg font-extrabold text-[#F5F5F7] mt-0.5 block">
                  1 Year
                </span>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#30303A]">
              <span className="text-xs font-bold text-[#F5F5F7] block">Key Coverage Benefits</span>
              <ul className="space-y-2 text-xs text-[#F5F5F7]">
                <li className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#10B981]/20 text-[#10B981] flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                  <span>Room Rent: <strong className="text-white">No Sub-limit</strong></span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#10B981]/20 text-[#10B981] flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                  <span>Co-payment: <strong className="text-white">Zero Co-pay</strong></span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-[#10B981]/20 text-[#10B981] flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                  <span>Pre / Post Hospitalization: 60 / 90 Days</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-5 sm:p-6 shadow-xl flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#7C3AED]/20 border border-[#7C3AED]/40 flex items-center justify-center text-[#C4B5FD]">
                  <Clock className="w-5 h-5" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-[#F5F5F7]">
                  Waiting Periods & Exclusions
                </h2>
              </div>

              <div className="space-y-3 pt-1 border-t border-[#30303A] text-xs">
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#20202A] text-[#C4B5FD] flex items-center justify-center shrink-0 mt-0.5">
                    <Clock className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-[#A1A1AA] block text-[11px]">Initial Waiting Period</span>
                    <span className="text-[#F5F5F7] font-semibold">30 Days (Accident covered day 1)</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#20202A] text-[#C4B5FD] flex items-center justify-center shrink-0 mt-0.5">
                    <Calendar className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-[#A1A1AA] block text-[11px]">Pre-existing Conditions</span>
                    <span className="text-[#F5F5F7] font-semibold">24 Months waiting period</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#20202A] text-[#C4B5FD] flex items-center justify-center shrink-0 mt-0.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B]" />
                  </div>
                  <div>
                    <span className="text-[#A1A1AA] block text-[11px]">Standard Exclusions</span>
                    <span className="text-[#F5F5F7] font-semibold">Cosmetic, experimental, non-allopathic</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#20202A] border border-[#30303A] text-[11px] text-[#A1A1AA]">
              <Info className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
              <span>Note: Cashless hospitalization requires prior notification to the TPA desk.</span>
            </div>
          </div>
        </div>
      )}

      {/* Document Picker & Comparison Tool */}
      <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-[#30303A] pb-3">
          <div>
            <h3 className="text-sm font-bold text-[#F5F5F7]">
              Compare Multiple {category} Documents
            </h3>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Select 2 or 3 agreements to run a side-by-side trade-off matrix.
            </p>
          </div>
          <span className="text-xs text-[#C4B5FD] font-semibold px-2.5 py-1 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/40">
            {selectedIds.length} Selected
          </span>
        </div>

        {filteredDocs.length < 2 ? (
          <div className="p-6 text-center text-xs text-[#A1A1AA]">
            You have {filteredDocs.length} {category} document(s). Upload at least 2 {category} documents from the Home page or Library to run side-by-side comparison.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {filteredDocs.map((doc) => {
              const isSelected = selectedIds.includes(doc.id);
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => toggleSelectDoc(doc.id)}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#7C3AED]/15 border-[#7C3AED] ring-2 ring-[#7C3AED]/30'
                      : 'bg-[#14141B] border-[#30303A] hover:border-[#7C3AED]/40 text-[#A1A1AA]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono text-[#71717A]">
                      ~{doc.pageCount} pages
                    </span>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-[#C4B5FD]" />}
                  </div>
                  <h4 className="font-semibold text-[#F5F5F7] text-sm line-clamp-1 mb-1">
                    {doc.name.replace('.pdf', '').replace(/_/g, ' ')}
                  </h4>
                  <p className="text-xs text-[#A1A1AA] line-clamp-2">
                    {doc.rawText.substring(0, 100)}...
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {/* User Preferences Form */}
        <div className="pt-4 border-t border-[#30303A] space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#C4B5FD]" />
            <span>Optional User Priorities</span>
          </div>

          {category === 'Loan' ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="text-[#A1A1AA] block mb-1 text-[11px]">Required Amount</label>
                <input
                  type="text"
                  value={loanPrefs.requiredAmount}
                  onChange={(e) => setLoanPrefs({ ...loanPrefs, requiredAmount: e.target.value })}
                  className="w-full bg-[#14141B] border border-[#30303A] rounded-lg p-2 text-[#F5F5F7] text-xs focus:outline-hidden focus:border-[#7C3AED]"
                />
              </div>
              <div>
                <label className="text-[#A1A1AA] block mb-1 text-[11px]">Preferred Tenure</label>
                <input
                  type="text"
                  value={loanPrefs.preferredTenure}
                  onChange={(e) => setLoanPrefs({ ...loanPrefs, preferredTenure: e.target.value })}
                  className="w-full bg-[#14141B] border border-[#30303A] rounded-lg p-2 text-[#F5F5F7] text-xs focus:outline-hidden focus:border-[#7C3AED]"
                />
              </div>
              <div>
                <label className="text-[#A1A1AA] block mb-1 text-[11px]">Main Priority</label>
                <select
                  value={loanPrefs.mainPriority}
                  onChange={(e) => setLoanPrefs({ ...loanPrefs, mainPriority: e.target.value as any })}
                  className="w-full bg-[#14141B] border border-[#30303A] rounded-lg p-2 text-[#F5F5F7] text-xs focus:outline-hidden focus:border-[#7C3AED]"
                >
                  <option value="low_interest">Lowest Interest Rate</option>
                  <option value="low_fees">Lowest Upfront Fees</option>
                  <option value="flexible_repayment">Flexible Prepayment & Early Exit</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="text-[#A1A1AA] block mb-1 text-[11px]">Required Coverage</label>
                <input
                  type="text"
                  value={insurancePrefs.requiredCoverage}
                  onChange={(e) => setInsurancePrefs({ ...insurancePrefs, requiredCoverage: e.target.value })}
                  className="w-full bg-[#14141B] border border-[#30303A] rounded-lg p-2 text-[#F5F5F7] text-xs focus:outline-hidden focus:border-[#7C3AED]"
                />
              </div>
              <div>
                <label className="text-[#A1A1AA] block mb-1 text-[11px]">Annual Budget</label>
                <input
                  type="text"
                  value={insurancePrefs.annualBudget}
                  onChange={(e) => setInsurancePrefs({ ...insurancePrefs, annualBudget: e.target.value })}
                  className="w-full bg-[#14141B] border border-[#30303A] rounded-lg p-2 text-[#F5F5F7] text-xs focus:outline-hidden focus:border-[#7C3AED]"
                />
              </div>
              <div>
                <label className="text-[#A1A1AA] block mb-1 text-[11px]">Main Priority</label>
                <select
                  value={insurancePrefs.mainPriority}
                  onChange={(e) => setInsurancePrefs({ ...insurancePrefs, mainPriority: e.target.value as any })}
                  className="w-full bg-[#14141B] border border-[#30303A] rounded-lg p-2 text-[#F5F5F7] text-xs focus:outline-hidden focus:border-[#7C3AED]"
                >
                  <option value="wider_coverage">Wider Coverage (No sub-limits)</option>
                  <option value="lower_deductible">Zero / Low Deductible</option>
                  <option value="low_premium">Lowest Annual Premium</option>
                  <option value="fewer_exclusions">Fewer Exclusions & Waiting Period</option>
                </select>
              </div>
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={handleRunComparison}
              disabled={isLoading || selectedIds.length < 2}
              className="w-full py-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-40 text-white font-bold text-xs shadow-md shadow-purple-900/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Extracting Clauses & Comparing...</span>
                </>
              ) : (
                <>
                  <GitCompare className="w-4 h-4" />
                  <span>Generate Factual Comparison</span>
                </>
              )}
            </button>
          </div>
        </div>

        {errorMsg && (
          <p className="text-xs text-[#EF4444] mt-2">{errorMsg}</p>
        )}
      </div>

      {/* Comparison Results */}
      {comparisonResult && (
        <div className="space-y-6">
          {/* 1. DOCUMENT FACTS */}
          <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-5 sm:p-6 shadow-xl space-y-4">
            <div className="border-b border-[#30303A] pb-3 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/20 px-2 py-0.5 rounded-md">
                  Section A
                </span>
                <h3 className="text-base sm:text-lg font-bold text-[#F5F5F7] mt-1">
                  Document Facts (Side-by-Side Matrix)
                </h3>
              </div>
              <span className="text-xs text-[#A1A1AA]">Strictly from uploaded documents</span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#30303A]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#14141B] text-[#F5F5F7] uppercase text-[10px]">
                  <tr>
                    <th className="p-3.5 w-1/4">Feature / Clause</th>
                    {filteredDocs
                      .filter((d) => selectedIds.includes(d.id))
                      .map((doc, idx) => (
                        <th key={doc.id} className="p-3.5">
                          <span className="text-[#C4B5FD] block text-[10px] font-mono">
                            OPTION {idx + 1}
                          </span>
                          <span className="font-bold text-[#F5F5F7] block truncate">
                            {doc.name.replace('.pdf', '').replace(/_/g, ' ')}
                          </span>
                        </th>
                      ))}
                    <th className="p-3.5 w-1/3">Plain English Meaning</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#30303A] text-[#A1A1AA] bg-[#0B0B0F]/40">
                  {comparisonResult.comparisonAttributes.map((attr, idx) => (
                    <tr key={idx} className="hover:bg-[#20202A]/40 transition-colors">
                      <td className="p-3.5 font-semibold text-[#F5F5F7]">{attr.attribute}</td>
                      {filteredDocs
                        .filter((d) => selectedIds.includes(d.id))
                        .map((doc) => {
                          const raw = attr.values?.[doc.id];
                          const val =
                            typeof raw === 'string' && raw.trim().length > 0
                              ? raw
                              : 'Not mentioned in document';
                          return (
                            <td key={doc.id} className="p-3.5 text-[#F5F5F7] font-medium">
                              {typeof raw === 'string' && raw.trim().length > 0 ? (
                                val
                              ) : (
                                <span className="text-[#71717A] italic font-normal">— Not mentioned</span>
                              )}
                            </td>
                          );
                        })}
                      <td className="p-3.5 text-xs text-[#C4B5FD] bg-[#7C3AED]/5">
                        {attr.plainEnglishInsight}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 2. CLARIAI EXPLANATION */}
          <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-5 sm:p-6 shadow-xl space-y-4">
            <div className="border-b border-[#30303A] pb-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#C4B5FD] bg-[#7C3AED]/20 border border-[#7C3AED]/30 px-2 py-0.5 rounded-md">
                Section B
              </span>
              <h3 className="text-base sm:text-lg font-bold text-[#F5F5F7] mt-1 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#C4B5FD]" />
                ClariAI Explanation & Trade-off Analysis
              </h3>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                Explaining what you give up vs gain for each option instead of declaring a generic "winner"
              </p>
            </div>

            <div className="space-y-3 text-xs leading-relaxed">
              <div className="p-4 rounded-xl bg-[#14141B] border border-[#30303A] space-y-1.5">
                <h4 className="font-bold text-[#F5F5F7] uppercase tracking-wider text-[11px]">
                  Summary of Differences
                </h4>
                <p className="text-[#A1A1AA]">{comparisonResult.clariAIExplanation.summaryOfDifferences}</p>
              </div>

              <div className="p-4 rounded-xl bg-[#20202A] border border-[#30303A] space-y-1.5">
                <h4 className="font-bold text-[#C4B5FD] uppercase tracking-wider text-[11px]">
                  Trade-off Breakdown
                </h4>
                <p className="text-[#F5F5F7]">{comparisonResult.clariAIExplanation.tradeOffAnalysis}</p>
              </div>

              {comparisonResult.clariAIExplanation.watchOutClauses && (
                <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 space-y-2">
                  <h4 className="font-bold text-[#EF4444] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-[#EF4444]" />
                    Clauses You Must Watch Out For
                  </h4>
                  <ul className="space-y-1.5 text-rose-100">
                    {comparisonResult.clariAIExplanation.watchOutClauses.map((clause, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-bold text-[#EF4444]">•</span>
                        <span>{clause}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* 3. USER PREFERENCE BASED SUGGESTION */}
          {comparisonResult.userPreferenceSuggestion && (
            <div className="bg-[#191920] rounded-2xl border border-[#7C3AED]/40 p-5 sm:p-6 shadow-xl space-y-4">
              <div className="border-b border-[#30303A] pb-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#C4B5FD] bg-[#7C3AED]/20 border border-[#7C3AED]/30 px-2 py-0.5 rounded-md">
                  Section C
                </span>
                <h3 className="text-base sm:text-lg font-bold text-[#F5F5F7] mt-1">
                  User Preference Based Suggestion
                </h3>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  Filtered by your stated requirements ({category === 'Loan' ? loanPrefs.mainPriority : insurancePrefs.mainPriority})
                </p>
              </div>

              <div className="p-5 rounded-xl bg-[#20202A] border border-[#30303A] space-y-3 text-xs">
                <div className="flex items-center gap-2 text-sm font-bold text-[#F5F5F7]">
                  <span className="text-[#C4B5FD]">Aligned Option:</span>
                  <span className="underline decoration-[#7C3AED] underline-offset-4">
                    {comparisonResult.userPreferenceSuggestion.suitableOption}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <span className="font-bold uppercase tracking-wider text-[#A1A1AA] text-[10px]">
                    Supporting Reasons:
                  </span>
                  <ul className="space-y-1 text-[#F5F5F7]">
                    {comparisonResult.userPreferenceSuggestion.reasons.map((r, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 rounded-lg bg-[#14141B] border border-[#30303A] text-[11px] text-[#A1A1AA]">
                  <strong className="text-[#F5F5F7]">Important Limitation: </strong>
                  {comparisonResult.userPreferenceSuggestion.limitations}
                </div>
              </div>

              <p className="text-[11px] text-[#71717A] italic text-center">
                {comparisonResult.disclaimer}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
