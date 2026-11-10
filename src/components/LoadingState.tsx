import React, { useEffect, useState } from 'react';
import { Scale, CheckCircle2, Loader2, Sparkles } from 'lucide-react';

interface LoadingStateProps {
  fileName: string;
  category: string;
}

const STAGES = [
  { id: 1, label: 'Reading document', desc: 'Parsing pages, text layout and structural sections...' },
  { id: 2, label: 'Understanding clauses', desc: 'Analyzing legal definitions, payment terms, and obligations...' },
  { id: 3, label: 'Finding important information', desc: 'Extracting exact rates, fees, limits, and timelines...' },
  { id: 4, label: 'Identifying risks', desc: 'Detecting potential penalties, auto-renewals, exclusions and lock-ins...' },
  { id: 5, label: 'Preparing simple explanation', desc: 'Translating complex legal language into everyday simple English...' },
];

export const LoadingState: React.FC<LoadingStateProps> = ({ fileName, category }) => {
  const [currentStep, setCurrentStep] = useState(1);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentStep((prev) => (prev < 5 ? prev + 1 : prev));
    }, 1600);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="max-w-xl mx-auto py-12 px-4 text-center space-y-8">
      {/* Animated Center Orb */}
      <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
        <div className="absolute inset-0 rounded-2xl bg-[#7C3AED]/20 blur-xl animate-pulse" />
        <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-tr from-[#7C3AED] to-[#9333EA] flex items-center justify-center shadow-lg shadow-purple-900/40 text-white">
          <Scale className="w-10 h-10 animate-pulse" />
        </div>
      </div>

      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C4B5FD] bg-[#7C3AED]/15 border border-[#7C3AED]/30 px-3.5 py-1 rounded-full">
          <Sparkles className="w-3.5 h-3.5 text-[#C4B5FD]" />
          <span>ClariAI Engine Active</span>
        </div>
        <h2 className="text-2xl font-bold text-[#F5F5F7] tracking-tight">
          Analyzing {fileName}
        </h2>
        <p className="text-xs text-[#A1A1AA]">
          Target Category: <span className="text-[#C4B5FD] font-semibold">{category}</span> · Checking for hidden terms and costly clauses
        </p>
      </div>

      {/* Progress Stages Card */}
      <div className="bg-[#191920] rounded-2xl border border-[#30303A] p-6 text-left space-y-4 shadow-xl">
        {STAGES.map((stage) => {
          const isDone = stage.id < currentStep;
          const isCurrent = stage.id === currentStep;

          return (
            <div
              key={stage.id}
              className={`flex items-start gap-3.5 transition-all duration-300 ${
                isCurrent
                  ? 'opacity-100 scale-[1.01]'
                  : isDone
                  ? 'opacity-85'
                  : 'opacity-35'
              }`}
            >
              <div className="mt-0.5">
                {isDone ? (
                  <CheckCircle2 className="w-5 h-5 text-[#10B981]" />
                ) : isCurrent ? (
                  <Loader2 className="w-5 h-5 text-[#C4B5FD] animate-spin" />
                ) : (
                  <div className="w-5 h-5 rounded-full border border-[#30303A] flex items-center justify-center text-[10px] text-[#71717A]">
                    {stage.id}
                  </div>
                )}
              </div>

              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span
                    className={`text-sm font-semibold ${
                      isCurrent
                        ? 'text-[#F5F5F7]'
                        : isDone
                        ? 'text-[#A1A1AA]'
                        : 'text-[#71717A]'
                    }`}
                  >
                    {stage.label}
                  </span>
                  {isCurrent && (
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#C4B5FD]">
                      Processing...
                    </span>
                  )}
                  {isDone && (
                    <span className="text-[10px] font-mono text-[#10B981]">
                      Done
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#71717A] mt-0.5 leading-snug">
                  {stage.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
