import React from 'react';
import { BookOpen, X, ShieldCheck, Layers, DollarSign, Target, UserCheck } from 'lucide-react';

interface CheatsheetModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CheatsheetModal: React.FC<CheatsheetModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-emerald-400" />
            <div>
              <h3 className="font-bold text-lg text-white">Repeatable Poker Thought Framework</h3>
              <p className="text-xs text-slate-400">
                Disciplined Street-by-Street Range Assignment & Exploitative Heuristics
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-6 text-sm text-slate-300">
          {/* STEP 1: PREFLOP */}
          <div className="space-y-3 bg-slate-950/60 p-4 rounded-2xl border border-slate-800">
            <div className="flex items-center gap-2 font-bold text-indigo-400">
              <UserCheck className="w-4 h-4" />
              <span>1. Preflop Range Assignment by Archetype</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Always assign a starting 13x13 range grid based on Villain\'s position and player tendency:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-xl">
                <strong className="text-emerald-400">Nit / OMC: </strong>
                <span>Top ~12% (Pocket pairs, suited broadways, AK/AQ). Almost zero offsuit garbage.</span>
              </div>
              <div className="p-2.5 bg-slate-900 border border-slate-800 rounded-xl">
                <strong className="text-amber-400">Calling Station: </strong>
                <span>Wide ~42% (All pocket pairs, suited aces, suited gappers, offsuit broadways).</span>
              </div>
            </div>
          </div>

          {/* STEP 2: FLOP */}
          <div className="space-y-3 bg-slate-950/60 p-4 rounded-2xl border border-slate-800">
            <div className="flex items-center gap-2 font-bold text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span>2. Flop: Action Context & Hand Objective</span>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 mt-1.5" />
                <div>
                  <strong className="text-white">Action Context: </strong>
                  Out-of-position checks are standard and include wide ranges. An out-of-position multiway lead
                  into uncapped players, however, is heavily weighted toward monsters and two pairs.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 mt-1.5" />
                <div>
                  <strong className="text-white">What Does Our Hand Want to Do? </strong>
                  Identify our specific objective: <em>Pure Value</em> (extract from worse pairs), <em>Deny Equity</em> (charge gutshots & overs), <em>Pot Control</em> (take free cards in flow), or <em>Bluff</em>.
                </div>
              </li>
            </ul>
          </div>

          {/* STEP 3: TURN */}
          <div className="space-y-3 bg-slate-950/60 p-4 rounded-2xl border border-slate-800">
            <div className="flex items-center gap-2 font-bold text-amber-400">
              <Layers className="w-4 h-4" />
              <span>3. Turn: 6-Bucket Elimination & Active Bet/Check Execution</span>
            </div>
            <p className="text-xs text-slate-300">
              Narrow ranges using the 6 continuance categories: <em>Monsters & Sets, Top Pair, Middle Pair, Strong Draws, Weak Draws, Air</em>. Filter out buckets that would have folded to the flop bet or raised earlier.
            </p>
          </div>

          {/* STEP 4: RIVER */}
          <div className="space-y-3 bg-slate-950/60 p-4 rounded-2xl border border-slate-800">
            <div className="flex items-center gap-2 font-bold text-indigo-400">
              <DollarSign className="w-4 h-4" />
              <span>4. River: Elasticity Threshold & Polarized Sizing</span>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0 mt-1.5" />
                <div>
                  <strong className="text-white">The Elasticity Threshold: </strong>
                  Find the maximum bet size one-pair showdown value can stomach before folding (typically 40%-55% pot in live cash).
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 mt-1.5" />
                <div>
                  <strong className="text-white">Exploiting Capped Ranges: </strong>
                  When Villain checks flop and bets small turn/river, they are capped at thin value. If calling is -$EV, check-raising or bluff-jamming forces folds from 80%+ of their range!
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
