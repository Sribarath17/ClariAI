import React, { useState, useRef } from 'react';
import {
  Upload,
  FileText,
  DollarSign,
  ShieldCheck,
  FileCode,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  SlidersHorizontal,
  Lock
} from 'lucide-react';
import { DocumentCategory, DocumentMetadata, LoanPreferences, InsurancePreferences, Language } from '../types/document';
import { SAMPLE_DOCUMENTS } from '../data/sampleDocuments';

interface UploadDropzoneProps {
  onDocumentReady: (doc: DocumentMetadata, userPrefs?: LoanPreferences | InsurancePreferences | null) => void;
  onQuickLoadSample: (sampleDoc: DocumentMetadata) => void;
  language: Language;
}

export const UploadDropzone: React.FC<UploadDropzoneProps> = ({
  onDocumentReady,
  onQuickLoadSample,
  language,
}) => {
  const [dragOver, setDragOver] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<DocumentCategory>('Loan');
  const [uploadedFile, setUploadedFile] = useState<{
    file: File;
    name: string;
    type: string;
    size: number;
    base64?: string;
    text?: string;
    pageCount: number;
  } | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showPreferences, setShowPreferences] = useState(false);

  // Optional financial requirements
  const [loanPrefs, setLoanPrefs] = useState<LoanPreferences>({
    requiredAmount: '',
    preferredTenure: '',
    maxMonthlyEMI: '',
    mainPriority: 'low_interest',
  });

  const [insurancePrefs, setInsurancePrefs] = useState<InsurancePreferences>({
    requiredCoverage: '',
    annualBudget: '',
    mainPriority: 'wider_coverage',
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileProcess = async (file: File) => {
    setErrorMessage(null);
    const validExtensions = ['.pdf', '.txt', '.png', '.jpg', '.jpeg', '.webp'];
    const lowerName = file.name.toLowerCase();
    const isSupported = validExtensions.some(ext => lowerName.endsWith(ext)) ||
      file.type.includes('pdf') ||
      file.type.includes('text') ||
      file.type.includes('image');

    // Word/Excel/PowerPoint files are ZIP/binary containers — reading them as
    // plain text would send unreadable garbage to the AI instead of real terms.
    if (/\.(docx?|xlsx?|pptx?)$/i.test(lowerName)) {
      setErrorMessage('This is a Word/Excel/PowerPoint file. Please export it as PDF or TXT and upload that instead — its contents cannot be read directly.');
      return;
    }

    if (!isSupported) {
      setErrorMessage('We couldn’t read this file format. Please upload a PDF, TXT, or scanned image.');
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      setErrorMessage('This file is very large (over 25MB). Please upload a smaller document or fewer pages.');
      return;
    }

    try {
      if (file.type.startsWith('image/') || file.name.endsWith('.pdf')) {
        // Read as base64 for Gemini vision/PDF processing
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          const base64Data = result.split(',')[1] || '';
          const estimatedPages = file.name.endsWith('.pdf') ? Math.max(1, Math.round(file.size / 60000)) : 1;
          setUploadedFile({
            file,
            name: file.name,
            type: file.type || (file.name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
            size: file.size,
            base64: base64Data,
            pageCount: estimatedPages,
          });
        };
        reader.onerror = () => {
          setErrorMessage('We couldn’t read this document. Please try another file or a clearer scan.');
        };
        reader.readAsDataURL(file);
      } else {
        // Read as text
        const reader = new FileReader();
        reader.onload = () => {
          const text = (reader.result as string) || '';
          if (!text.trim()) {
            setErrorMessage('The uploaded document appears to be empty. Please upload a document with text content.');
            return;
          }
          const estimatedPages = Math.max(1, Math.ceil(text.length / 2500));
          setUploadedFile({
            file,
            name: file.name,
            type: file.type || 'text/plain',
            size: file.size,
            text,
            pageCount: estimatedPages,
          });
        };
        reader.onerror = () => {
          setErrorMessage('Error reading text file. Please try another copy.');
        };
        reader.readAsText(file);
      }
    } catch (e: any) {
      setErrorMessage('We couldn’t process this document: ' + (e.message || 'Unknown error'));
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileProcess(e.dataTransfer.files[0]);
    }
  };

  const handleStartAnalysis = () => {
    if (!uploadedFile) return;

    const newDoc: DocumentMetadata = {
      id: 'doc-' + Date.now(),
      name: uploadedFile.name,
      category: selectedCategory,
      fileType: uploadedFile.type,
      fileSize: uploadedFile.size,
      pageCount: uploadedFile.pageCount,
      uploadedAt: new Date().toISOString(),
      status: 'ready',
      fileBase64: uploadedFile.base64,
      mimeType: uploadedFile.type,
      rawText: uploadedFile.text || `File: ${uploadedFile.name} (Uploaded ${uploadedFile.type})`,
      pages: [
        {
          pageNumber: 1,
          text: uploadedFile.text ? uploadedFile.text.slice(0, 3000) : `Document: ${uploadedFile.name}`,
        },
      ],
    };

    const userPrefs = selectedCategory === 'Loan' ? loanPrefs : selectedCategory === 'Insurance' ? insurancePrefs : null;
    onDocumentReady(newDoc, userPrefs);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Hero Welcome Message */}
      <div className="text-center space-y-3 pt-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#7C3AED]/15 border border-[#7C3AED]/30 text-[#C4B5FD] text-xs font-semibold tracking-wide">
          <Sparkles className="w-3.5 h-3.5 text-[#C4B5FD]" />
          <span>ClariAI Document Assistant</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
          Document Library & Analysis
        </h1>
        <p className="text-base sm:text-lg text-[#A1A1AA] max-w-2xl mx-auto leading-relaxed">
          Upload and understand important documents in simple English.
        </p>
      </div>

      {/* Main Upload Card */}
      <div className="bg-[#191920]/80 backdrop-blur-md rounded-2xl border border-[#30303A] p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex items-center justify-between border-b border-[#30303A]/80 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Upload className="w-5 h-5 text-[#C4B5FD]" />
              Upload Your Document
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              Manual document upload. No automatic page sniffing.
            </p>
          </div>
          <span className="text-xs text-[#A1A1AA]">
            PDF · DOCX · TXT · Scanned Images
          </span>
        </div>

        {/* Category Choice: Loan, Insurance, General */}
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
            What do you want to analyze?
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                id: 'Loan' as DocumentCategory,
                title: 'Loan',
                desc: 'Analyze loan documents, interest, fees, EMI, penalties and important conditions.',
                icon: DollarSign,
                color: 'border-[#7C3AED]/40 text-[#C4B5FD]',
              },
              {
                id: 'Insurance' as DocumentCategory,
                title: 'Insurance',
                desc: 'Analyze insurance policies, exclusions, waiting periods, coverage and important conditions.',
                icon: ShieldCheck,
                color: 'border-emerald-500/40 text-emerald-400',
              },
              {
                id: 'General Document' as DocumentCategory,
                title: 'General Document',
                desc: 'Summarize any document and explain the important points and key clauses.',
                icon: FileCode,
                color: 'border-violet-500/40 text-[#C4B5FD]',
              },
            ].map((cat) => {
              const Icon = cat.icon;
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-[#7C3AED]/15 border-[#7C3AED] ring-2 ring-[#7C3AED]/30 text-[#F5F5F7]'
                      : 'bg-[#14141B] border-[#30303A] hover:border-[#7C3AED]/40 text-[#A1A1AA] hover:text-[#F5F5F7]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="p-2 rounded-lg bg-[#20202A]">
                      <Icon className="w-5 h-5" />
                    </span>
                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-[#C4B5FD]" />
                    )}
                  </div>
                  <h3 className="font-semibold text-white text-sm mb-1">{cat.title}</h3>
                  <p className="text-xs text-[#A1A1AA] leading-snug">{cat.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Drag & Drop Area */}
        {!uploadedFile ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition-all ${
              dragOver
                ? 'border-[#7C3AED] bg-[#7C3AED]/10'
                : 'border-[#30303A] hover:border-[#7C3AED]/50 bg-[#14141B]/50 hover:bg-[#14141B]/80'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileProcess(e.target.files[0]);
                }
              }}
              accept=".pdf,.docx,.doc,.txt,image/*"
              className="hidden"
            />
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#7C3AED]/20 border border-[#7C3AED]/40 flex items-center justify-center text-[#C4B5FD] mb-4 group-hover:scale-105 transition-transform">
              <Upload className="w-7 h-7" />
            </div>
            <p className="text-base font-semibold text-white mb-1">
              Drag & Drop your document here
            </p>
            <p className="text-xs text-[#A1A1AA] mb-4">
              or click to browse from your device
            </p>
            <button
              type="button"
              className="px-5 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-medium text-xs shadow-md shadow-purple-900/30 transition-all inline-flex items-center gap-2"
            >
              Browse Files
            </button>
          </div>
        ) : (
          /* Uploaded Document Info Card */
          <div className="bg-[#14141B] rounded-xl border border-[#7C3AED]/40 p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-[#C4B5FD]">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-semibold text-white text-sm">{uploadedFile.name}</h4>
                  <div className="flex items-center gap-2 text-xs text-[#A1A1AA] mt-0.5">
                    <span>{uploadedFile.type}</span>
                    <span>·</span>
                    <span>{(uploadedFile.size / 1024).toFixed(1)} KB</span>
                    <span>·</span>
                    <span>~{uploadedFile.pageCount} page(s)</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setUploadedFile(null)}
                className="text-xs text-[#A1A1AA] hover:text-rose-400 transition-colors"
              >
                Change File
              </button>
            </div>

            {/* Document Details Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#30303A] text-xs">
              <div>
                <span className="text-[#A1A1AA] block">Category</span>
                <span className="font-semibold text-white">{selectedCategory}</span>
              </div>
              <div>
                <span className="text-[#A1A1AA] block">File Type</span>
                <span className="font-semibold text-white">
                  {uploadedFile.name.split('.').pop()?.toUpperCase() || 'DOC'}
                </span>
              </div>
              <div>
                <span className="text-[#A1A1AA] block">Number of Pages</span>
                <span className="font-semibold text-white">~{uploadedFile.pageCount}</span>
              </div>
              <div>
                <span className="text-[#A1A1AA] block">Upload Date</span>
                <span className="font-semibold text-white">
                  {new Date().toLocaleDateString()}
                </span>
              </div>
            </div>

            {/* Optional Financial Preferences Toggle */}
            {(selectedCategory === 'Loan' || selectedCategory === 'Insurance') && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowPreferences(!showPreferences)}
                  className="flex items-center gap-2 text-xs text-[#C4B5FD] hover:text-[#C4B5FD] font-medium"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>
                    {showPreferences ? 'Hide Optional Requirements' : '+ Add Your Stated Requirements for Personalized Evaluation'}
                  </span>
                </button>

                {showPreferences && (
                  <div className="mt-3 p-4 bg-zinc-950/70 rounded-xl border border-[#30303A] space-y-3">
                    <p className="text-xs text-[#F5F5F7] font-medium">
                      ClariAI uses your priorities to highlight relevant clauses and explain trade-offs:
                    </p>

                    {selectedCategory === 'Loan' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="text-[#A1A1AA] block mb-1">Required Loan Amount</label>
                          <input
                            type="text"
                            placeholder="e.g. ₹45,00,000"
                            value={loanPrefs.requiredAmount}
                            onChange={(e) => setLoanPrefs({ ...loanPrefs, requiredAmount: e.target.value })}
                            className="w-full bg-[#14141B] border border-[#30303A] rounded-lg px-3 py-2 text-white text-xs focus:border-[#7C3AED] focus:outline-hidden"
                          />
                        </div>
                        <div>
                          <label className="text-[#A1A1AA] block mb-1">Max Comfortable Monthly EMI</label>
                          <input
                            type="text"
                            placeholder="e.g. ₹40,000"
                            value={loanPrefs.maxMonthlyEMI}
                            onChange={(e) => setLoanPrefs({ ...loanPrefs, maxMonthlyEMI: e.target.value })}
                            className="w-full bg-[#14141B] border border-[#30303A] rounded-lg px-3 py-2 text-white text-xs focus:border-[#7C3AED] focus:outline-hidden"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[#A1A1AA] block mb-1">Main Priority</label>
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { id: 'low_interest', label: 'Lowest Interest Rate' },
                              { id: 'low_fees', label: 'Lowest Upfront Fees' },
                              { id: 'flexible_repayment', label: 'Flexible Prepayment & Exit' },
                            ].map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => setLoanPrefs({ ...loanPrefs, mainPriority: p.id as any })}
                                className={`p-2 rounded-lg border text-center transition-colors ${
                                  loanPrefs.mainPriority === p.id
                                    ? 'bg-[#7C3AED]/30 border-[#7C3AED] text-[#C4B5FD]'
                                    : 'bg-[#14141B] border-[#30303A] text-[#A1A1AA]'
                                }`}
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="text-[#A1A1AA] block mb-1">Required Health Coverage</label>
                          <input
                            type="text"
                            placeholder="e.g. ₹10,00,000"
                            value={insurancePrefs.requiredCoverage}
                            onChange={(e) => setInsurancePrefs({ ...insurancePrefs, requiredCoverage: e.target.value })}
                            className="w-full bg-[#14141B] border border-[#30303A] rounded-lg px-3 py-2 text-white text-xs focus:border-[#7C3AED] focus:outline-hidden"
                          />
                        </div>
                        <div>
                          <label className="text-[#A1A1AA] block mb-1">Annual Budget</label>
                          <input
                            type="text"
                            placeholder="e.g. ₹20,000 / year"
                            value={insurancePrefs.annualBudget}
                            onChange={(e) => setInsurancePrefs({ ...insurancePrefs, annualBudget: e.target.value })}
                            className="w-full bg-[#14141B] border border-[#30303A] rounded-lg px-3 py-2 text-white text-xs focus:border-[#7C3AED] focus:outline-hidden"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[#A1A1AA] block mb-1">Main Priority</label>
                          <div className="grid grid-cols-4 gap-1.5">
                            {[
                              { id: 'low_premium', label: 'Low Premium' },
                              { id: 'wider_coverage', label: 'Wider Coverage' },
                              { id: 'lower_deductible', label: 'Zero/Low Deductible' },
                              { id: 'fewer_exclusions', label: 'Fewer Exclusions' },
                            ].map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => setInsurancePrefs({ ...insurancePrefs, mainPriority: p.id as any })}
                                className={`p-2 rounded-lg border text-center transition-colors ${
                                  insurancePrefs.mainPriority === p.id
                                    ? 'bg-emerald-600/30 border-emerald-500 text-emerald-200'
                                    : 'bg-[#14141B] border-[#30303A] text-[#A1A1AA]'
                                }`}
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Analyze Document CTA Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={handleStartAnalysis}
                className="w-full py-3.5 px-6 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-sm shadow-lg shadow-[#7C3AED]/25 transition-all flex items-center justify-center gap-2 group cursor-pointer"
              >
                <span>Analyze Document</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        )}

        {/* Error message */}
        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-rose-300 text-xs">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-400 mt-0.5" />
            <div>
              <p className="font-semibold text-rose-200">Upload Issue</p>
              <p>{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Privacy Note */}
        <div className="p-4 rounded-xl bg-[#14141B] border border-[#30303A] flex items-start gap-3 text-[#A1A1AA] text-xs">
          <Lock className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-[#F5F5F7]">Privacy Notice:</strong> Your document is analyzed to provide this explanation. Do not upload highly sensitive information unless you are comfortable sharing it with the configured AI service.
          </p>
        </div>
      </div>

      {/* Quick-Try Realistic Sample Documents */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#F5F5F7] uppercase tracking-wider">
              Or Test With Realistic Preloaded Documents
            </h3>
            <p className="text-xs text-[#A1A1AA]">
              Immediate inspection of real-world clauses, interest rates, and insurance fine print
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {SAMPLE_DOCUMENTS.map((sample) => (
            <button
              key={sample.id}
              onClick={() => onQuickLoadSample(sample)}
              className="p-4 rounded-xl bg-[#191920] border border-[#30303A] hover:border-[#7C3AED]/50 hover:bg-[#20202A]/40 text-left transition-all group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                      sample.category === 'Loan'
                        ? 'bg-[#7C3AED]/20 text-[#C4B5FD] border border-[#7C3AED]/30'
                        : sample.category === 'Insurance'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-violet-500/20 text-[#C4B5FD] border border-violet-500/30'
                    }`}
                  >
                    {sample.category}
                  </span>
                  <span className="text-[11px] text-[#A1A1AA] font-mono">
                    {sample.pageCount} pages
                  </span>
                </div>
                <h4 className="font-semibold text-white text-sm group-hover:text-[#C4B5FD] transition-colors line-clamp-1">
                  {sample.name.replace('.pdf', '').replace(/_/g, ' ')}
                </h4>
                <p className="text-xs text-[#A1A1AA] mt-1 line-clamp-2 leading-relaxed">
                  {sample.category === 'Loan'
                    ? '8.65% floating repo-rate, 2.5% refinance penalty, 24% late fee, mandatory insurance.'
                    : sample.category === 'Insurance'
                    ? '₹10L sum insured, ₹25k annual deductible, 10% senior co-pay, 36m PED wait.'
                    : '12-month auto-renewal with 60-day notice, 8% yearly fee hike, liability cap.'}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-[#30303A]/80 flex items-center justify-between text-xs text-[#C4B5FD] group-hover:text-[#C4B5FD] font-medium">
                <span>Load & Inspect</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
