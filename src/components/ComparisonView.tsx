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
    requiredAmount: '',
    preferredTenure: '',
    maxMonthlyEMI: '',
    mainPriority: 'flexible_repayment',
  });

  const [insurancePrefs, setInsurancePrefs] = useState<InsurancePreferences>({
    requiredCoverage: '',
    annualBudget: '',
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

      {/* Real Uploaded Documents Overview (replaces static placeholder figures) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#7C3AED]/20 border border-[#7C3AED]/40 flex items-center justify-center text-[#C4B5FD]">
                {category === 'Loan' ? <Landmark className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="text-base font-bold text-[#F5F5F7]">
                  {category} Documents Ready
                </h2>
                <p className="text-[11px] text-[#A1A1AA]">
                  Real files uploaded to your library
                </p>
              </div>
            </div>
            <span className="text-2xl font-extrabold text-[#F5F5F7]">
              {filteredDocs.length}
            </span>
          </div>

          {filteredDocs.length > 0 ? (
            <div className="space-y-2 pt-2 border-t border-[#30303A]">
              {filteredDocs.slice(0, 3).map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#14141B] border border-[#30303A] text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
                    <span className="font-medium text-[#F5F5F7] truncate">
                      {doc.name.replace('.pdf', '').replace(/_/g, ' ')}
                    </span>
                  </div>
                  {onOpenAnalysis && (
                    <button
                      type="button"
                      onClick={() => onOpenAnalysis(doc.id)}
                      className="text-[11px] text-[#C4B5FD] hover:text-white font-semibold shrink-0 cursor-pointer"
                    >
                      Inspect →
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-[#14141B] border border-[#30303A] text-xs text-[#A1A1AA]">
              No {category.toLowerCase()} documents uploaded yet. Upload {category.toLowerCase()} agreements in <strong className="text-[#F5F5F7]">Documents</strong> to extract real terms and compare them here.
            </div>
          )}
        </div>

        <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-5 sm:p-6 shadow-xl flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#7C3AED]/20 border border-[#7C3AED]/40 flex items-center justify-center text-[#C4B5FD]">
                <Scale className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#F5F5F7]">
                  What ClariAI Compares
                </h2>
                <p className="text-[11px] text-[#A1A1AA]">
                  Strictly factual terms extracted from your files
                </p>
              </div>
            </div>

            <ul className="space-y-2 pt-2 border-t border-[#30303A] text-xs text-[#A1A1AA]">
              {category === 'Loan' ? (
                <>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" /><span>Principal amount, APR / interest rate, tenure &amp; monthly EMI</span></li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" /><span>Processing fees, late-payment penalties &amp; foreclosure charges</span></li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" /><span>Prepayment conditions, collateral &amp; default risks</span></li>
                </>
              ) : (
                <>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" /><span>Sum insured, annual premium, tenure &amp; room-rent limits</span></li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" /><span>Deductibles, co-payment rules &amp; pre/post hospitalization</span></li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" /><span>Waiting periods, standard exclusions &amp; claim conditions</span></li>
                </>
              )}
            </ul>
          </div>

          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#20202A] border border-[#30303A] text-[11px] text-[#A1A1AA]">
            <Info className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
            <span>ClariAI never invents values absent from your uploaded agreements.</span>
          </div>
        </div>
      </div>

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
                  placeholder="e.g. ₹5,00,000"
                  value={loanPrefs.requiredAmount}
                  onChange={(e) => setLoanPrefs({ ...loanPrefs, requiredAmount: e.target.value })}
                  className="w-full bg-[#14141B] border border-[#30303A] rounded-lg p-2 text-[#F5F5F7] placeholder-[#71717A] text-xs focus:outline-hidden focus:border-[#7C3AED]"
                />
              </div>
              <div>
                <label className="text-[#A1A1AA] block mb-1 text-[11px]">Preferred Tenure</label>
                <input
                  type="text"
                  placeholder="e.g. 5 Years"
                  value={loanPrefs.preferredTenure}
                  onChange={(e) => setLoanPrefs({ ...loanPrefs, preferredTenure: e.target.value })}
                  className="w-full bg-[#14141B] border border-[#30303A] rounded-lg p-2 text-[#F5F5F7] placeholder-[#71717A] text-xs focus:outline-hidden focus:border-[#7C3AED]"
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
                  placeholder="e.g. ₹10,00,000"
                  value={insurancePrefs.requiredCoverage}
                  onChange={(e) => setInsurancePrefs({ ...insurancePrefs, requiredCoverage: e.target.value })}
                  className="w-full bg-[#14141B] border border-[#30303A] rounded-lg p-2 text-[#F5F5F7] placeholder-[#71717A] text-xs focus:outline-hidden focus:border-[#7C3AED]"
                />
              </div>
              <div>
                <label className="text-[#A1A1AA] block mb-1 text-[11px]">Annual Budget</label>
                <input
                  type="text"
                  placeholder="e.g. ₹20,000"
                  value={insurancePrefs.annualBudget}
                  onChange={(e) => setInsurancePrefs({ ...insurancePrefs, annualBudget: e.target.value })}
                  className="w-full bg-[#14141B] border border-[#30303A] rounded-lg p-2 text-[#F5F5F7] placeholder-[#71717A] text-xs focus:outline-hidden focus:border-[#7C3AED]"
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
