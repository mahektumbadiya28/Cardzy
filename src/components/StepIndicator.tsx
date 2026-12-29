import React from 'react';
import { Check } from 'lucide-react';

export type ScanStep = 1 | 2 | 3 | 4;

interface StepIndicatorProps {
  currentStep: ScanStep;
}

const STEPS: Array<{ step: ScanStep; label: string }> = [
  { step: 1, label: 'Scan Front' },
  { step: 2, label: 'Scan Back' },
  { step: 3, label: 'Verify' },
  { step: 4, label: 'Saved & Sent' },
];

export const StepIndicator: React.FC<StepIndicatorProps> = ({ currentStep }) => {
  return (
    <nav aria-label="Progress" className="w-full">
      <ol className="grid grid-cols-4 gap-2 sm:gap-3">
        {STEPS.map(({ step, label }) => {
          const isCompleted = currentStep > step;
          const isCurrent = currentStep === step;

          return (
            <li
              key={step}
              className={`relative flex items-center gap-2 rounded-xl border px-2.5 py-2 sm:px-3.5 sm:py-2.5 transition-all ${
                isCurrent
                  ? 'border-indigo-500/70 bg-indigo-500/15 text-white shadow-sm shadow-indigo-500/10'
                  : isCompleted
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400'
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  isCurrent
                    ? 'bg-indigo-500 text-white'
                    : isCompleted
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-400'
                }`}
              >
                {isCompleted ? <Check className="h-3.5 w-3.5 stroke-[2.5]" /> : step}
              </span>
              <span className="truncate text-xs sm:text-sm font-medium">{label}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
