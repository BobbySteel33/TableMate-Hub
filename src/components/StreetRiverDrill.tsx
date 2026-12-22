import React, { useState } from 'react';
import { RiverDrill } from '../types/poker';
import { CheckCircle2, XCircle, ArrowRight, DollarSign, Target, Trophy, HelpCircle } from 'lucide-react';
import confetti from 'canvas-confetti';

interface StreetRiverDrillProps {
  drill: RiverDrill;
  onComplete: (success: boolean) => void;
}

export const StreetRiverDrill: React.FC<StreetRiverDrillProps> = ({ drill, onComplete }) => {
  const [selectedActionIndex, setSelectedActionIndex] = useState<number | null>(null);
  const [customDollar, setCustomDollar] = useState<number | ''>('');
  const [submitted, setSubmitted] = useState(false);

  const selectedOpt = selectedActionIndex !== null ? drill.riverActionOptions[selectedActionIndex] : null;
  const isActionOptimal = selectedOpt?.isOptimal ?? false;

  const handleSubmit = () => {
    if (selectedActionIndex === null) return;
    setSubmitted(true);
    if (isActionOptimal) {
      try {
        confetti({
          particleCount: 90,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch (e) {
        // confetti fallback
      }
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6 shadow-xl">
      {/* Title */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs">
            3
          </span>
          <h3 className="font-bold text-slate-100 text-base sm:text-lg">
            River — Final Range Polarization & Sizing Execution
          </h3>
        </div>
        <span className="text-xs text-slate-400 font-mono">River Street Drill</span>
      </div>

      {/* Action Summary */}
      <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 text-sm space-y-1.5">
        <div className="text-xs text-slate-400">Previous Action: {drill.actionOnTurn}</div>
        <div className="text-xs text-amber-400 font-semibold uppercase tracking-wider">
          River Action:
        </div>
        <div className="font-bold text-white text-sm sm:text-base">{drill.villainRiverAction}</div>
      </div>

      {/* QUESTION: RIVER SIZING & LINE SELECTION */}
      <div className="space-y-3">
        <label className="text-xs font-semibold tracking-wider text-slate-300 uppercase flex items-center gap-1.5">
          <HelpCircle className="w-4 h-4 text-emerald-400" />
          <span>Strategic Decision: {drill.riverThoughtQuestion}</span>
        </label>

        <div className="grid grid-cols-1 gap-2.5">
          {drill.riverActionOptions.map((opt, idx) => {
            const isSelected = selectedActionIndex === idx;
            return (
              <button
                key={idx}
                disabled={submitted}
                onClick={() => setSelectedActionIndex(idx)}
                className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'bg-indigo-600 border-indigo-400 text-white shadow-md ring-2 ring-indigo-400/30'
                    : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white'
                } ${submitted ? 'cursor-default' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs sm:text-sm">{opt.label}</span>
                  {opt.dollarAmount > 0 && (
                    <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-slate-900/60 border border-slate-700/60">
                      ${opt.dollarAmount} ({opt.sizingPct}% pot)
                    </span>
                  )}
                </div>

                {submitted && (
                  <div className={`text-[11px] mt-2 pt-2 border-t border-white/10 ${
                    opt.isOptimal ? 'text-emerald-300' : 'text-slate-300'
                  }`}>
                    {opt.reasoning}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* COMBOS IN VILLAIN'S RANGE */}
      <div className="space-y-2 bg-slate-950/60 p-4 rounded-xl border border-slate-800">
        <label className="text-xs font-semibold tracking-wider text-slate-400 uppercase flex items-center gap-1.5">
          <Target className="w-3.5 h-3.5 text-indigo-400" />
          <span>Narrowed Combos Remaining at Showdown:</span>
        </label>
        <div className="flex flex-wrap gap-1.5">
          {drill.remainingCombosPreview.map((combo) => (
            <span
              key={combo}
              className="px-2.5 py-1 bg-slate-900 border border-slate-700/80 text-emerald-300 rounded-lg text-xs font-mono font-bold"
            >
              {combo}
            </span>
          ))}
        </div>
        <p className="text-xs text-slate-400 pt-1 leading-relaxed">{drill.rangeNarrowingSummary}</p>
      </div>

      {/* SUBMIT BUTTON */}
      {!submitted ? (
        <button
          onClick={handleSubmit}
          disabled={selectedActionIndex === null}
          className={`w-full py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
            selectedActionIndex !== null
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          <span>Confirm River Play & Evaluate Sizing</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      ) : (
        /* FEEDBACK CARD */
        <div className="space-y-4 pt-2">
          <div
            className={`p-4 rounded-xl border ${
              isActionOptimal ? 'bg-emerald-950/60 border-emerald-500/50' : 'bg-rose-950/60 border-rose-500/50'
            }`}
          >
            <div className="flex items-center gap-2 mb-2 font-bold text-base">
              {isActionOptimal ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span className="text-emerald-300">Optimal River Execution!</span>
                </>
              ) : (
                <>
                  <XCircle className="w-5 h-5 text-rose-400" />
                  <span className="text-rose-300">Review Sizing Alignment</span>
                </>
              )}
            </div>

            <div className="p-3 bg-slate-900/80 rounded-lg text-xs sm:text-sm text-slate-200 leading-relaxed">
              <span className="font-semibold text-emerald-400">Strategic Sizing Rule: </span>
              {drill.rangeNarrowingSummary}
            </div>
          </div>

          <button
            onClick={() => onComplete(isActionOptimal)}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg flex items-center justify-center gap-2"
          >
            <Trophy className="w-4 h-4 text-amber-300" />
            <span>Complete Drill & View Scorecard</span>
          </button>
        </div>
      )}
    </div>
  );
};
