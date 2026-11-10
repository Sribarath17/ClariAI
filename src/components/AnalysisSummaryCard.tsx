import React from 'react';
import { FileText, ShieldAlert, BadgeIndianRupee, ListChecks, Sparkles, X } from 'lucide-react';
import { DocumentAnalysis } from '../types/document';

interface AnalysisSummaryCardProps {
  analysis: DocumentAnalysis;
  onJumpToSection?: (text: string) => void;
  onDismiss: () => void;
}

/**
 * Renders the structured analysis returned by /api/analyze-document.
 * The chat assistant is the primary analysis surface; this card exposes the
 * already-computed structured result so it is never silently discarded.
 * All document-derived strings are rendered as plain text nodes (never HTML),
 * so untrusted agreement content cannot inject markup.
 */
export const AnalysisSummaryCard: React.FC<AnalysisSummaryCardProps> = ({
  analysis,
  onJumpToSection,
  onDismiss,
}) => {
  const risks = analysis.risksAndWarnings || [];
  const fees = analysis.feesAndCharges || [];
  const checks = analysis.thingsToCheckBeforeAgreeing || [];
  const overview = analysis.documentOverview;

  return (
    <div className="space-y-4">
      {/* Sample-data honesty banner (never presented as a live AI response) */}
      {analysis.isSampleData && (
        <div className="rounded-xl border border-amber-700/60 bg-amber-950/40 px-4 py-2.5 text-xs text-amber-100 flex items-start gap-2">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>
            Sample document walkthrough — bundled demonstration data, not a live AI analysis.
          </span>
        </div>
      )}

      {/* Simple-English TL;DR */}
      <div className="rounded-2xl border border-[#30303A] bg-[#191920] p-5 space-y-3">
        <div className="flex items-center justify-between gap-3 border-b border-[#30303A] pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="h-4 w-4 text-[#C4B5FD] shrink-0" />
            <h3 className="text-sm font-bold text-white truncate">
              {overview?.title || analysis.documentId || 'Document Analysis'}
            </h3>
            {overview?.detectedType && (
              <span className="shrink-0 rounded-md bg-[#7C3AED]/15 border border-[#7C3AED]/40 px-2 py-0.5 text-[10px] font-mono uppercase text-[#C4B5FD]">
                {overview.detectedType}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss analysis summary"
            className="shrink-0 rounded-lg p-1.5 text-[#71717A] hover:bg-zinc-800 hover:text-[#F5F5F7] transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#7C3AED]/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-sm leading-relaxed text-[#F5F5F7]">
          {analysis.simpleEnglishSummary?.tldr}
        </p>

        {analysis.simpleEnglishSummary?.bulletPoints?.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-sm text-[#F5F5F7] marker:text-[#C4B5FD]">
            {analysis.simpleEnglishSummary.bulletPoints.map((bp, i) => (
              <li key={i} className="break-words">{bp}</li>
            ))}
          </ul>
        )}

        {analysis.simpleEnglishSummary?.keyTakeaway && (
          <p className="rounded-xl bg-emerald-950/40 border border-emerald-800/50 px-3.5 py-2.5 text-sm text-emerald-100 break-words">
            <span className="font-semibold">Key takeaway: </span>
            {analysis.simpleEnglishSummary.keyTakeaway}
          </p>
        )}
      </div>

      {/* Key risks */}
      {risks.length > 0 && (
        <div className="rounded-2xl border border-[#30303A] bg-[#191920] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
            <h3 className="text-sm font-bold text-white">Key Risks</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {risks.slice(0, 6).map((r, i) => (
              <div
                key={i}
                className="rounded-xl border border-[#30303A] bg-[#14141B] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white break-words">{r.title}</span>
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-mono uppercase font-bold ${
                      r.severity === 'high'
                        ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                        : r.severity === 'medium'
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          : 'bg-zinc-700/40 text-[#F5F5F7] border border-zinc-600/40'
                    }`}
                  >
                    {r.severity || 'low'}
                  </span>
                </div>
                <p className="text-xs text-[#F5F5F7] break-words">{r.whatItMeans}</p>
                {r.sourceSection && (
                  <p
                    className={`text-[10px] text-[#C4B5FD]/80 font-mono break-all ${
                      onJumpToSection ? 'cursor-pointer hover:text-[#C4B5FD] hover:underline underline-offset-2' : ''
                    }`}
                    onClick={(e) => {
                      if (onJumpToSection && r.sourceSection) {
                        e.stopPropagation();
                        onJumpToSection(r.sourceSection);
                      }
                    }}
                    title={onJumpToSection ? 'Jump to this part of the document' : undefined}
                  >
                    Source: {r.sourceSection}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Fees & charges */}
      {fees.length > 0 && (
        <div className="rounded-2xl border border-[#30303A] bg-[#191920] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <BadgeIndianRupee className="h-4 w-4 text-emerald-400 shrink-0" />
            <h3 className="text-sm font-bold text-white">Fees & Charges</h3>
          </div>
          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full min-w-[420px] text-left text-xs border border-[#30303A] rounded-xl overflow-hidden">
              <thead className="bg-[#14141B] text-[#A1A1AA]">
                <tr>
                  <th className="p-2.5 font-semibold">Fee</th>
                  <th className="p-2.5 font-semibold">Amount</th>
                  <th className="p-2.5 font-semibold">When charged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#30303A] text-[#F5F5F7]">
                {fees.slice(0, 8).map((f, i) => (
                  <tr key={i} className="hover:bg-[#20202A]/40 transition-colors">
                    <td className="p-2.5 font-medium text-white break-words">{f.name}</td>
                    <td className="p-2.5 break-words">{f.amountOrPercentage}</td>
                    <td className="p-2.5 break-words">{f.whenCharged}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Things to check before agreeing */}
      {checks.length > 0 && (
        <div className="rounded-2xl border border-[#30303A] bg-[#191920] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-[#C4B5FD] shrink-0" />
            <h3 className="text-sm font-bold text-white">Check Before Agreeing</h3>
          </div>
          <ul className="space-y-2">
            {checks.slice(0, 6).map((c, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm text-[#F5F5F7]">
                <CheckIcon />
                <span className="break-words">{c}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

function CheckIcon() {
  return (
    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#7C3AED]/20">
      <span className="h-1.5 w-1.5 rounded-full bg-[#C4B5FD]" />
    </span>
  );
}
