import React from 'react';
import { Trophy, CheckCircle, Flame, RotateCcw, ArrowRight, Zap, Target } from 'lucide-react';

interface ScorecardModalProps {
  isOpen: boolean;
  score: {
    totalSpots: number;
    completedSpots: number;
    perfectSpots: number;
    flopAccuracy: number;
    turnAccuracy: number;
    riverAccuracy: number;
  };
  onClose: () => void;
  onNextSpot: () => void;
  onResetSession: () => void;
}

export const ScorecardModal: React.FC<ScorecardModalProps> = ({
  isOpen,
  score,
  onClose,
  onNextSpot,
  onResetSession
}) => {
  if (!isOpen) return null;

  const totalAttempted = Math.max(score.completedSpots, 1);
  const overallAcc = Math.round((score.perfectSpots / totalAttempted) * 100);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-2xl text-center space-y-6">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shadow-lg">
          <Trophy className="w-8 h-8 text-amber-400" />
        </div>

        <div>
          <h3 className="text-xl sm:text-2xl font-bold text-white">Drill Session Scorecard</h3>
          <p className="text-xs text-slate-400 mt-1">Repeatable Range Mastery Assessment</p>
        </div>

        {/* METRICS GRID */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-2xl">
            <div className="text-3xl font-black text-emerald-400 font-mono">{overallAcc}%</div>
            <div className="text-xs text-slate-400 mt-1">Perfect Spots Accuracy</div>
          </div>

          <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-2xl">
            <div className="text-3xl font-black text-amber-400 font-mono">
              {score.perfectSpots}/{score.completedSpots}
            </div>
            <div className="text-xs text-slate-400 mt-1">Spots Mastered</div>
          </div>
        </div>

        {/* STREET ACCURACY BREAKDOWN */}
        <div className="space-y-2 text-left bg-slate-950/60 p-4 rounded-2xl border border-slate-800 text-xs">
          <div className="flex justify-between items-center text-slate-300">
            <span className="flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
              <span>Flop (Binary + SPR Commitment)</span>
            </span>
            <span className="font-mono font-bold text-emerald-400">{score.flopAccuracy}%</span>
          </div>

          <div className="flex justify-between items-center text-slate-300">
            <span className="flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-amber-400" />
              <span>Turn (6-Bucket Elimination)</span>
            </span>
            <span className="font-mono font-bold text-amber-400">{score.turnAccuracy}%</span>
          </div>

          <div className="flex justify-between items-center text-slate-300">
            <span className="flex items-center gap-1.5">
              <CheckCircle className="w-3.5 h-3.5 text-indigo-400" />
              <span>River (Inverse Sizing + RTP Jam)</span>
            </span>
            <span className="font-mono font-bold text-indigo-400">{score.riverAccuracy}%</span>
          </div>
        </div>

        {/* ACTIONS */}
        <div className="space-y-2 pt-2">
          <button
            onClick={() => {
              onClose();
              onNextSpot();
            }}
            className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg flex items-center justify-center gap-2"
          >
            <span>Train Next Spot</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              onResetSession();
              onClose();
            }}
            className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-xl text-xs flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Session Statistics</span>
          </button>
        </div>
      </div>
    </div>
  );
};
