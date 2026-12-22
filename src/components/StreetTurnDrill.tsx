import React, { useState } from 'react';
import { TurnDrill } from '../types/poker';
import { CheckCircle2, XCircle, ArrowRight, Layers, HelpCircle, ShieldAlert } from 'lucide-react';

interface StreetTurnDrillProps {
  drill: TurnDrill;
  onComplete: (success: boolean) => void;
}

export const StreetTurnDrill: React.FC<StreetTurnDrillProps> = ({ drill, onComplete }) => {
  const [selectedAssessment, setSelectedAssessment] = useState<string | null>(null);
  const [selectedActionIndex, setSelectedActionIndex] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const isAssessmentCorrect = selectedAssessment === drill.correctTurnAssessment;
  const isActionCorrect = selectedActionIndex !== null && drill.turnActionOptions[selectedActionIndex]?.isOptimal;
  const allCorrect = isAssessmentCorrect && isActionCorrect;

  const handleSubmit = () => {
    if (selectedAssessment === null || selectedActionIndex === null) return;
    setSubmitted(true);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6 shadow-xl">
      {/* Title */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs">
            2
          </span>
          <h3 className="font-bold text-slate-100 text-base sm:text-lg">
            Turn — Range Interaction & Action Execution
          </h3>
        </div>
        <span className="text-xs text-slate-400 font-mono">Turn Street Drill</span>
      </div>

      {/* Action Summary */}
      <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 text-sm space-y-1.5">
        <div className="text-xs text-slate-400">Previous Action: {drill.actionBeforeTurn}</div>
        <div className="text-xs text-amber-400 font-semibold uppercase tracking-wider">
          Turn Action Taken:
        </div>
        <div className="font-bold text-white text-sm sm:text-base">{drill.villainTurnAction}</div>
      </div>

      {/* QUESTION 1: TURN RANGE NARROWING */}
      <div className="space-y-2.5">
        <label className="text-xs font-semibold tracking-wider text-slate-300 uppercase flex items-center gap-1.5">
          <HelpCircle className="w-4 h-4 text-emerald-400" />
          <span>Step 1: {drill.turnThoughtQuestion}</span>
        </label>
        <div className="space-y-2">
          {drill.turnAssessmentOptions.map((opt) => {
            const isSelected = selectedAssessment === opt;
            return (
              <button
                key={opt}
                disabled={submitted}
                onClick={() => setSelectedAssessment(opt)}
                className={`w-full p-3 rounded-xl border text-left text-xs sm:text-sm transition-all ${
                  isSelected
                    ? 'bg-indigo-600 border-indigo-400 text-white shadow-md'
                    : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white'
                } ${submitted ? 'cursor-default' : ''}`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>

      {/* QUESTION 2: HERO TURN ACTION & BET/CHECK SIZING */}
      <div className="space-y-2.5">
        <label className="text-xs font-semibold tracking-wider text-slate-300 uppercase flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-amber-400" />
          <span>Step 2: Choose Hero Turn Action:</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {drill.turnActionOptions.map((act, idx) => {
            const isSelected = selectedActionIndex === idx;
            return (
              <button
                key={idx}
                disabled={submitted}
                onClick={() => setSelectedActionIndex(idx)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'bg-indigo-600 border-indigo-400 text-white shadow-md'
                    : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800'
                } ${submitted ? 'cursor-default' : ''}`}
              >
                <div className="font-bold text-xs sm:text-sm">{act.label}</div>
                {submitted && (
                  <div className={`text-[11px] mt-1 ${act.isOptimal ? 'text-emerald-300' : 'text-slate-400'}`}>
                    {act.reasoning}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* SUBMIT BUTTON */}
      {!submitted ? (
        <button
          onClick={handleSubmit}
          disabled={selectedAssessment === null || selectedActionIndex === null}
          className={`w-full py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
            selectedAssessment !== null && selectedActionIndex !== null
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          <span>Confirm Turn Action & Narrow Range</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      ) : (
        /* FEEDBACK CARD */
        <div className="space-y-4 pt-2">
          <div
            className={`p-4 rounded-xl border ${
              allCorrect ? 'bg-emerald-950/60 border-emerald-500/50' : 'bg-rose-950/60 border-rose-500/50'
            }`}
          >
            <div className="flex items-center gap-2 mb-2 font-bold text-base">
              {allCorrect ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span className="text-emerald-300">Turn Line Executed Correctly!</span>
                </>
              ) : (
                <>
                  <XCircle className="w-5 h-5 text-rose-400" />
                  <span className="text-rose-300">Review Turn Thought Process</span>
                </>
              )}
            </div>

            <div className="p-3 bg-slate-900/80 rounded-lg text-xs sm:text-sm text-slate-200 leading-relaxed">
              <span className="font-semibold text-emerald-400">Coaching Note: </span>
              {drill.turnAssessmentExplanation}
            </div>
          </div>

          <button
            onClick={() => onComplete(allCorrect)}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg flex items-center justify-center gap-2"
          >
            <span>Proceed to River (Final Sizing & Combo Range)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
