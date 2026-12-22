import React from 'react';
import { Card, PlayerArchetype, Street } from '../types/poker';
import { PlayingCard } from './PlayingCard';
import { DollarSign, ShieldAlert, User, Zap } from 'lucide-react';

interface PokerTableProps {
  heroHand: [Card, Card];
  boardCards: Card[];
  currentStreet: Street;
  pot: number;
  villainStack: number;
  heroPosition: string;
  villainPosition: string;
  villainArchetype: PlayerArchetype;
  currentAction: string;
  stakes: string;
  venue: string;
}

export const PokerTable: React.FC<PokerTableProps> = ({
  heroHand,
  boardCards,
  currentStreet,
  pot,
  villainStack,
  heroPosition,
  villainPosition,
  villainArchetype,
  currentAction,
  stakes,
  venue
}) => {
  const spr = (villainStack / Math.max(pot, 1)).toFixed(1);
  const isLowSpr = parseFloat(spr) <= 3.5;

  return (
    <div className="relative w-full bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-2xl overflow-hidden">
      {/* Top Bar: Venue & Stakes */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-800 text-xs sm:text-sm">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-semibold text-emerald-400">{venue}</span>
          <span className="text-slate-500">•</span>
          <span className="text-slate-300 font-mono font-medium">{stakes}</span>
        </div>

        <div className="flex items-center gap-2">
          <div className={`px-2.5 py-1 rounded-full text-xs font-bold font-mono flex items-center gap-1 ${
            isLowSpr ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-slate-800 text-slate-300'
          }`}>
            <span>SPR: {spr}</span>
            {isLowSpr && <Zap className="w-3.5 h-3.5 text-amber-400" />}
          </div>
          <div className="bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 px-3 py-1 rounded-full font-mono font-bold text-xs flex items-center gap-1">
            <DollarSign className="w-3 h-3 text-emerald-400" />
            Pot: ${pot}
          </div>
        </div>
      </div>

      {/* Felt Canvas */}
      <div className="relative rounded-[120px] bg-gradient-to-b from-emerald-900 via-emerald-850 to-emerald-950 border-8 border-amber-950/70 p-6 sm:p-10 shadow-inner flex flex-col items-center justify-between min-h-[380px]">
        {/* Subtle Watermark on felt */}
        <div className="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none select-none">
          <span className="text-8xl font-black tracking-widest text-white">DEEPSTACK</span>
        </div>

        {/* TOP: Villain Seat */}
        <div className="flex flex-col items-center gap-1.5 z-10">
          <div className="flex items-center gap-2">
            <div className="flex -space-x-4">
              <PlayingCard hidden size="sm" />
              <PlayingCard hidden size="sm" />
            </div>
            
            <div className="bg-slate-900/90 backdrop-blur border border-slate-700/80 px-3 py-1.5 rounded-xl shadow-lg text-center">
              <div className="flex items-center gap-1.5 justify-center">
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
                  {villainPosition}
                </span>
                <span className="text-xs font-bold text-slate-200">Villain</span>
              </div>
              <div className="text-[11px] font-mono text-emerald-400 font-semibold">
                ${villainStack} stack
              </div>
            </div>
          </div>

          {/* Archetype Badge */}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-950/80 border border-slate-700 text-[11px] text-slate-300">
            <User className="w-3 h-3 text-cyan-400" />
            <span className="font-medium">{villainArchetype}</span>
          </div>

          {/* Live Action Bubble */}
          <div className="bg-amber-400 text-slate-950 font-bold px-3 py-1 rounded-full text-xs shadow-lg animate-bounce mt-1 flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Action: {currentAction}</span>
          </div>
        </div>

        {/* CENTER: Community Cards & Pot Chip Tray */}
        <div className="flex flex-col items-center gap-3 my-4 z-10">
          <div className="flex items-center justify-center gap-1.5 sm:gap-2">
            {/* Flop cards (index 0, 1, 2) */}
            <PlayingCard card={boardCards[0]} size="md" />
            <PlayingCard card={boardCards[1]} size="md" />
            <PlayingCard card={boardCards[2]} size="md" />
            
            {/* Turn card (index 3) */}
            <div className="ml-1 sm:ml-2">
              <PlayingCard
                card={boardCards[3]}
                hidden={currentStreet === 'preflop' || currentStreet === 'flop'}
                size="md"
              />
            </div>

            {/* River card (index 4) */}
            <div className="ml-0.5 sm:ml-1">
              <PlayingCard
                card={boardCards[4]}
                hidden={currentStreet !== 'river'}
                size="md"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-950/60 border border-emerald-500/30 px-3 py-1 rounded-full text-xs text-emerald-300 font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Street: <strong className="uppercase text-white">{currentStreet}</strong></span>
          </div>
        </div>

        {/* BOTTOM: Hero Seat */}
        <div className="flex flex-col items-center gap-1.5 z-10">
          <div className="flex items-center gap-3">
            <div className="bg-slate-900/90 backdrop-blur border border-indigo-500/40 px-3 py-1.5 rounded-xl shadow-lg text-center">
              <div className="flex items-center gap-1.5 justify-center">
                <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono text-[10px] font-bold">
                  {heroPosition}
                </span>
                <span className="text-xs font-bold text-white">HERO</span>
              </div>
              <div className="text-[10px] text-slate-400 font-medium">In Position</div>
            </div>

            <div className="flex items-center gap-1.5">
              <PlayingCard card={heroHand[0]} size="md" className="ring-2 ring-indigo-500 shadow-xl" />
              <PlayingCard card={heroHand[1]} size="md" className="ring-2 ring-indigo-500 shadow-xl" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
