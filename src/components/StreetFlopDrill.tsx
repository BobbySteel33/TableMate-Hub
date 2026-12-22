import React, { useState } from 'react';
import { FlopDrill, HandObjective } from '../types/poker';
import { CheckCircle2, XCircle, ArrowRight, Target, Shield, HelpCircle, Layers } from 'lucide-react';

interface StreetFlopDrillProps {
  drill: FlopDrill;
  onComplete: (success: boolean) => void;
}

const OBJECTIVE_OPTIONS: { id: HandObjective; label: string; desc: string }[] = [
  { id: 'Pure Value Bet', label: 'Pure Value Bet', desc: 'Extract chips from worse calling hands' },
  { id: 'Deny Equity / Protection', label: 'Deny Equity / Protection', desc: 'Charge live overcards, flush draws, and gutshots' },
  { id: 'Pot Control / Realize Equity', label: 'Pot Control / Realize Equity', desc: 'Keep pot small & realize equity safely' },
  { id: 'Semi-Bluff / Bluff', label: 'Semi-Bluff / Bluff', desc: 'Apply fold equity & build pot for turns' },
  { id: 'Induce / Trap', label: 'Induce / Trap', desc: 'Under-represent strength to let aggro villains bluff' }
];

export const StreetFlopDrill: React.FC<StreetFlopDrillProps> = ({ drill, onComplete }) => {
  const [selectedAssessment, setSelectedAssessment] = useState<string | null>(null);
  const [selectedObjective, setSelectedObjective] = useState<HandObjective | null>(null);
  const [selectedActionIndex, setSelectedActionIndex] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const isAssessmentCorrect = selectedAssessment === drill.correctRangeAssessment;
  const isObjectiveCorrect = selectedObjective === drill.correctHandObjective;
  const isActionCorrect = selectedActionIndex !== null && drill.actionOptions[selectedActionIndex]?.isOptimal;

  const allCorrect = isAssessmentCorrect && isObjectiveCorrect && isActionCorrect;

  const handleSubmit = () => {
    if (selectedAssessment === null || selectedObjective === null || selectedActionIndex === null) return;
    setSubmitted(true);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6 shadow-xl">
      {/* Title */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs">
            1
          </span>
          <h3 className="font-bold text-slate-100 text-base sm:text-lg">
            Flop — Range Interaction & Hand Objective
          </h3>
        </div>
        <span className="text-xs text-slate-400 font-mono">Repeatable Thought Process</span>
      </div>

      {/* Action Context Box */}
      <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 text-sm space-y-1">
        <div className="text-xs text-amber-400 font-semibold uppercase tracking-wider">
          Action Taken:
        </div>
        <div className="font-bold text-white text-sm sm:text-base">{drill.villainAction}</div>
        <p className="text-xs text-slate-400 pt-1">Board Context: {drill.textureDescription}</p>
      </div>

      {/* QUESTION 1: RANGE ASSESSMENT UPON ACTION */}
      <div className="space-y-2.5">
        <label className="text-xs font-semibold tracking-wider text-slate-300 uppercase flex items-center gap-1.5">
          <HelpCircle className="w-4 h-4 text-emerald-400" />
          <span>Step 1: {drill.actionContextQuestion}</span>
        </label>
        <div className="space-y-2">
          {drill.rangeAssessmentOptions.map((opt) => {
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

      {/* QUESTION 2: WHAT DOES OUR HAND WANT TO DO IN THIS SPOT? */}
      <div className="space-y-2.5">
        <label className="text-xs font-semibold tracking-wider text-slate-300 uppercase flex items-center gap-1.5">
          <Target className="w-4 h-4 text-amber-400" />
          <span>Step 2: What does our hand want to do in this spot?</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {OBJECTIVE_OPTIONS.map((item) => {
            const isSelected = selectedObjective === item.id;
            return (
              <button
                key={item.id}
                disabled={submitted}
                onClick={() => setSelectedObjective(item.id)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'bg-indigo-600 border-indigo-400 text-white shadow-md'
                    : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800'
                } ${submitted ? 'cursor-default' : ''}`}
              >
                <div className="font-bold text-xs sm:text-sm">{item.label}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* QUESTION 3: CHOOSE HERO ACTION & SIZING */}
      <div className="space-y-2.5">
        <label className="text-xs font-semibold tracking-wider text-slate-300 uppercase flex items-center gap-1.5">
          <Shield className="w-4 h-4 text-indigo-400" />
          <span>Step 3: Choose Hero Action & Sizing:</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {drill.actionOptions.map((act, idx) => {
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
          disabled={selectedAssessment === null || selectedObjective === null || selectedActionIndex === null}
          className={`w-full py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
            selectedAssessment !== null && selectedObjective !== null && selectedActionIndex !== null
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          <span>Lock In Flop Decision & Filter Range</span>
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
                  <span className="text-emerald-300">Flop Analysis Mastered!</span>
                </>
              ) : (
                <>
                  <XCircle className="w-5 h-5 text-rose-400" />
                  <span className="text-rose-300">Review Strategic Thought Process</span>
                </>
              )}
            </div>

            <div className="space-y-2 text-xs sm:text-sm text-slate-200 leading-relaxed">
              <div className="p-2.5 bg-slate-900/80 rounded-lg">
                <span className="font-semibold text-emerald-400">Range Assessment: </span>
                {drill.rangeAssessmentExplanation}
              </div>

              <div className="p-2.5 bg-slate-900/80 rounded-lg">
                <span className="font-semibold text-amber-400">Hand Objective: </span>
                {drill.objectiveExplanation}
              </div>
            </div>
          </div>

          <button
            onClick={() => onComplete(allCorrect)}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg flex items-center justify-center gap-2"
          >
            <span>Proceed to Turn (Range Filter Active)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
