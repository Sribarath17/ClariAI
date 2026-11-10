import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  ChevronLeft,
  ChevronRight,
  Search,
  BookOpen,
  Copy,
  Check,
  Highlighter,
  Bookmark,
  Sparkles,
  X,
  Tag,
  CheckCircle2,
  Trash2,
  MessageSquare
} from 'lucide-react';
import { DocumentMetadata, SavedHighlight } from '../types/document';

interface DocumentViewerProps {
  document: DocumentMetadata;
  highlightedSection?: string | null;
  onClearHighlight?: () => void;
  savedHighlights?: SavedHighlight[];
  onSaveHighlight?: (highlight: {
    text: string;
    pageNumber: number;
    color: 'amber' | 'emerald' | 'rose' | 'indigo';
    note?: string;
    categoryTag: 'Important Clause' | 'Potential Risk' | 'Fee / Cost' | 'Question to Ask' | 'General';
  }) => void;
  onDeleteHighlight?: (id: string) => void;
  activeJumpTarget?: { page: number; text: string } | null;
}

export const DocumentViewer: React.FC<DocumentViewerProps> = ({
  document,
  highlightedSection,
  onClearHighlight,
  savedHighlights = [],
  onSaveHighlight,
  onDeleteHighlight,
  activeJumpTarget,
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);

  // Highlighting selection state
  const [selectedText, setSelectedText] = useState<string | null>(null);
  const [highlightColor, setHighlightColor] = useState<'amber' | 'emerald' | 'rose' | 'indigo'>('amber');
  const [highlightTag, setHighlightTag] = useState<'Important Clause' | 'Potential Risk' | 'Fee / Cost' | 'Question to Ask' | 'General'>('Important Clause');
  const [highlightNote, setHighlightNote] = useState('');
  const [sentenceClickMode, setSentenceClickMode] = useState(true);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  const pages = document.pages && document.pages.length > 0
    ? document.pages
    : [{ pageNumber: 1, text: document.rawText }];

  const totalPages = pages.length;
  const currentContent = pages.find((p) => p.pageNumber === currentPage)?.text || document.rawText;

  // Sync when activeJumpTarget is passed from report
  useEffect(() => {
    if (activeJumpTarget) {
      if (activeJumpTarget.page && activeJumpTarget.page <= totalPages) {
        setCurrentPage(activeJumpTarget.page);
      }
    }
  }, [activeJumpTarget, totalPages]);

  const handleCopyPage = () => {
    navigator.clipboard.writeText(currentContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Text selection listener for custom drag-to-select text
  const handleMouseUp = () => {
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 3) {
      const text = selection.toString().trim();
      setSelectedText(text);
    }
  };

  // Click on a specific sentence
  const handleSentenceClick = (sentence: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const clean = sentence.trim();
    if (clean.length > 3) {
      setSelectedText(clean);
    }
  };

  const handleSaveCurrentHighlight = () => {
    if (!selectedText || !onSaveHighlight) return;

    onSaveHighlight({
      text: selectedText,
      pageNumber: currentPage,
      color: highlightColor,
      note: highlightNote.trim() || undefined,
      categoryTag: highlightTag,
    });

    setSaveSuccessMsg(true);
    setTimeout(() => {
      setSaveSuccessMsg(false);
      setSelectedText(null);
      setHighlightNote('');
    }, 1200);
  };

  // Parse text into interactive sentences and apply saved highlights
  const renderInteractiveContent = (pageText: string) => {
    // Current page highlights
    const pageHighlights = savedHighlights.filter((h) => h.pageNumber === currentPage);

    // Split text into paragraphs
    const paragraphs = pageText.split('\n');

    return paragraphs.map((paragraph, pIdx) => {
      if (!paragraph.trim()) {
        return <div key={pIdx} className="h-3" />;
      }

      // Check if paragraph contains any saved highlight
      // We can split by sentences (periods followed by space or newline)
      const sentences = paragraph.split(/(?<=[.!?])\s+(?=[A-Z0-9])/);

      return (
        <p key={pIdx} className="mb-2 leading-relaxed text-[#F5F5F7]">
          {sentences.map((sentence, sIdx) => {
            const cleanSentence = sentence.trim();

            // Check if this sentence or part of it is a saved highlight
            const matchedHighlight = pageHighlights.find(
              (hl) => cleanSentence.includes(hl.text) || hl.text.includes(cleanSentence)
            );

            // Check if this matches active search query or jump target
            const isJumpTarget = activeJumpTarget && activeJumpTarget.text &&
              (cleanSentence.includes(activeJumpTarget.text) || activeJumpTarget.text.includes(cleanSentence));

            const isSearchMatch = searchQuery.trim() &&
              cleanSentence.toLowerCase().includes(searchQuery.trim().toLowerCase());

            const isSelected = selectedText && selectedText === cleanSentence;

            let bgClass = '';
            if (isSelected) {
              bgClass = 'bg-[#7C3AED]/40 text-white ring-1 ring-[#7C3AED] rounded-sm';
            } else if (matchedHighlight) {
              switch (matchedHighlight.color) {
                case 'rose':
                  bgClass = 'bg-rose-500/30 text-rose-100 border-b-2 border-rose-400 font-medium px-0.5 rounded-xs';
                  break;
                case 'emerald':
                  bgClass = 'bg-emerald-500/30 text-emerald-100 border-b-2 border-emerald-400 font-medium px-0.5 rounded-xs';
                  break;
                case 'indigo':
                  bgClass = 'bg-[#7C3AED]/30 text-purple-100 border-b-2 border-[#7C3AED] font-medium px-0.5 rounded-xs';
                  break;
                case 'amber':
                default:
                  bgClass = 'bg-amber-400/30 text-amber-100 border-b-2 border-amber-400 font-medium px-0.5 rounded-xs';
                  break;
              }
            } else if (isJumpTarget) {
              bgClass = 'bg-[#7C3AED]/50 text-white font-semibold animate-pulse px-1 rounded-sm ring-2 ring-[#7C3AED]';
            } else if (isSearchMatch) {
              bgClass = 'bg-amber-400/40 text-amber-100 px-0.5 rounded-xs';
            }

            return (
              <span
                key={sIdx}
                onClick={(e) => {
                  if (sentenceClickMode) {
                    handleSentenceClick(sentence, e);
                  }
                }}
                className={`transition-all duration-150 inline ${bgClass} ${
                  sentenceClickMode
                    ? 'cursor-pointer hover:bg-[#6D28D9]/20 hover:text-white rounded-xs'
                    : ''
                }`}
                title={
                  matchedHighlight
                    ? `Saved Highlight: ${matchedHighlight.categoryTag}${matchedHighlight.note ? ` - ${matchedHighlight.note}` : ''}`
                    : sentenceClickMode
                    ? 'Click to highlight and save this sentence to report'
                    : undefined
                }
              >
                {sentence}{' '}
              </span>
            );
          })}
        </p>
      );
    });
  };

  const currentPageHighlightsCount = savedHighlights.filter((h) => h.pageNumber === currentPage).length;

  return (
    <div
      ref={containerRef}
      onMouseUp={handleMouseUp}
      className="flex flex-col h-full bg-[#14141B] border border-[#30303A] rounded-2xl overflow-hidden shadow-xl relative"
    >
      {/* Top Toolbar */}
      <div className="p-3 bg-[#191920] border-b border-[#30303A] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-[#7C3AED]/15 text-[#C4B5FD]">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="truncate">
            <h4 className="text-xs font-bold text-white truncate">{document.name}</h4>
            <div className="flex items-center gap-2 text-[11px] text-[#A1A1AA]">
              <span>{document.category}</span>
              <span>·</span>
              <span>Source Preview</span>
              {currentPageHighlightsCount > 0 && (
                <>
                  <span>·</span>
                  <span className="text-amber-400 font-semibold">
                    {currentPageHighlightsCount} Saved Highlight(s)
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Page Switcher */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-[#20202A] disabled:opacity-30 disabled:cursor-not-allowed"
            title="Previous Page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="text-xs font-mono text-[#F5F5F7] px-2 py-0.5 rounded-md bg-[#20202A]">
            {currentPage} / {totalPages}
          </span>

          <button
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-[#20202A] disabled:opacity-30 disabled:cursor-not-allowed"
            title="Next Page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            onClick={handleCopyPage}
            className="p-1.5 ml-1 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-[#20202A] text-xs"
            title="Copy Page Text"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Secondary Bar: Mode & Search */}
      <div className="px-3 py-2 bg-zinc-950/70 border-b border-[#30303A]/80 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#A1A1AA]" />
          <input
            type="text"
            placeholder="Search keywords in document..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-xs text-white placeholder-zinc-400 focus:outline-hidden"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="text-[11px] text-[#A1A1AA] hover:text-white"
            >
              Clear
            </button>
          )}
        </div>

        {/* Sentence Click Toggle Button */}
        <button
          type="button"
          onClick={() => setSentenceClickMode(!sentenceClickMode)}
          className={`px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1.5 transition-colors ${
            sentenceClickMode
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              : 'bg-[#20202A] text-[#A1A1AA] border border-[#30303A]'
          }`}
          title="Toggle click-to-highlight sentence mode"
        >
          <Highlighter className="w-3 h-3 text-amber-400" />
          <span>Click to Highlight</span>
        </button>
      </div>

      {/* Floating Highlight & Save Modal/Toolbar when text is selected */}
      {selectedText && (
        <div className="absolute top-20 left-4 right-4 z-40 bg-[#1e1e1e] border border-indigo-500/50 rounded-xl p-4 shadow-2xl space-y-3 animate-in fade-in duration-150">
          <div className="flex items-center justify-between border-b border-[#30303A] pb-2">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Highlighter className="w-4 h-4 text-amber-400" />
              <span>Save Highlight to Report (Page {currentPage})</span>
            </div>
            <button
              onClick={() => setSelectedText(null)}
              className="text-[#A1A1AA] hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Selected Quote Preview */}
          <div className="p-2.5 rounded-lg bg-zinc-950 text-xs font-mono text-[#F5F5F7] line-clamp-3 italic border border-[#30303A]">
            "{selectedText}"
          </div>

          {/* Tag & Color Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-[#A1A1AA] block mb-1 text-[11px] font-semibold">
                Category Tag
              </label>
              <select
                value={highlightTag}
                onChange={(e) => setHighlightTag(e.target.value as any)}
                className="w-full bg-[#14141B] border border-[#30303A] rounded-lg p-1.5 text-white text-xs focus:border-[#7C3AED] focus:outline-hidden"
              >
                <option value="Important Clause">Important Clause</option>
                <option value="Potential Risk">Potential Risk</option>
                <option value="Fee / Cost">Fee / Cost</option>
                <option value="Question to Ask">Question to Ask</option>
                <option value="General">General Note</option>
              </select>
            </div>

            <div>
              <label className="text-[#A1A1AA] block mb-1 text-[11px] font-semibold">
                Highlight Color
              </label>
              <div className="flex items-center gap-2 pt-1">
                {[
                  { id: 'amber', label: 'Yellow/Amber', bg: 'bg-amber-400' },
                  { id: 'rose', label: 'Red/Rose', bg: 'bg-rose-400' },
                  { id: 'emerald', label: 'Green/Emerald', bg: 'bg-emerald-400' },
                  { id: 'indigo', label: 'Violet/Purple', bg: 'bg-[#7C3AED]' },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setHighlightColor(c.id as any)}
                    className={`w-6 h-6 rounded-full ${c.bg} transition-transform ${
                      highlightColor === c.id ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                    }`}
                    title={c.label}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Optional Note */}
          <div>
            <label className="text-[#A1A1AA] block mb-1 text-[11px] font-semibold">
              Optional Note / Question
            </label>
            <input
              type="text"
              placeholder="e.g., Ask lawyer about exit clause, check if 2.5% can be reduced..."
              value={highlightNote}
              onChange={(e) => setHighlightNote(e.target.value)}
              className="w-full bg-[#14141B] border border-[#30303A] rounded-lg px-3 py-1.5 text-xs text-white placeholder-zinc-400 focus:border-[#7C3AED] focus:outline-hidden"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSelectedText(null)}
              className="px-3 py-1.5 text-xs text-[#A1A1AA] hover:text-white"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSaveCurrentHighlight}
              className="px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold shadow-md shadow-[#7C3AED]/20 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              {saveSuccessMsg ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>Saved to Report!</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" />
                  <span>Save Highlight to Report</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Main Document Content Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 font-mono text-xs leading-relaxed selection:bg-[#7C3AED]/30">
        <div className="max-w-2xl mx-auto bg-zinc-950/80 p-5 rounded-xl border border-[#30303A]/90 shadow-inner min-h-full">
          <div className="flex items-center justify-between border-b border-[#30303A] pb-2 mb-4 text-[11px] text-[#A1A1AA]">
            <span>DOCUMENT SECTION / PAGE {currentPage} OF {totalPages}</span>
            <span className="text-[10px] text-[#C4B5FD] font-semibold">
              {sentenceClickMode ? '⚡ CLICK ANY SENTENCE TO SAVE' : 'AUTHENTIC EXTRACT'}
            </span>
          </div>

          <div className="text-[#F5F5F7]">
            {renderInteractiveContent(currentContent)}
          </div>
        </div>
      </div>

      {/* Bottom Citation Note */}
      <div className="p-3 bg-[#14141B]/60 border-t border-[#30303A] text-[11px] text-[#A1A1AA] flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span>Click any sentence to save highlights directly to analysis</span>
        </span>
        <span className="text-[#C4B5FD]">ClariAI Verification Protocol</span>
      </div>
    </div>
  );
};
