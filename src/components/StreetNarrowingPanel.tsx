import React, { useMemo } from 'react';
import { Card, Street, Player, NarrowingBucket } from '../types/poker';
import {
  analyzeRangeAgainstBoard,
  countAliveCombosFromComboWeights
} from '../utils/narrowingEngine';
import { calculateRangeMetrics } from '../utils/rangeMatrixUtils';
import { SUIT_SYMBOLS } from './CardView';
import { Sparkles, CheckSquare, Square, Layers, Sliders, Edit3 } from 'lucide-react';

interface StreetNarrowingPanelProps {
  currentStreet: Street;
  board: Card[];
  deadCards: Card[];
  selectedVillain: Player | null;
  activeVillains: Player[];
  onSelectVillain: (player: Player) => void;
  villainWeights: Record<string, number>;
  villainBaseWeights?: Record<string, number>;
  villainComboWeights?: Record<string, number>;
  villainBaseComboWeights?: Record<string, number>;
  bucketState: Record<string, boolean>;
  onToggleBucket: (bucketId: string) => void;
  onSetBucketStates: (newStates: Record<string, boolean>) => void;
  onOpenFullMatrix: () => void;
  onHoverBucket?: (info: { label: string; combos: string[] } | null) => void;
}

export const StreetNarrowingPanel: React.FC<StreetNarrowingPanelProps> = ({
  currentStreet,
  board,
  deadCards,
  selectedVillain,
  activeVillains,
  onSelectVillain,
  villainWeights,
  villainBaseWeights,
  villainComboWeights,
  villainBaseComboWeights,
  bucketState,
  onToggleBucket,
  onSetBucketStates,
  onOpenFullMatrix,
  onHoverBucket
}) => {
  // If preflop, prompt user to edit preflop range via matrix
  const isPreflop = currentStreet === 'preflop';

  // Analyze breakdown against incoming/base combo weights so unchecked buckets remain toggleable and un-diluted
  const breakdown = useMemo(() => {
    if (board.length === 0) {
      return { madeBuckets: [], drawBuckets: [], totalCombosInRange: 0, comboWeightMap: {} as Record<string, number> };
    }
    return analyzeRangeAgainstBoard(
      villainBaseWeights || villainWeights,
      board,
      deadCards,
      bucketState,
      villainBaseComboWeights
    );
  }, [villainBaseWeights, villainBaseComboWeights, villainWeights, board, deadCards, bucketState]);

  // Actual continuing combos after narrowing filters are applied (using exact per-combo weights when available)
  const continuingCombos = useMemo(() => {
    if (villainComboWeights) {
      return countAliveCombosFromComboWeights(villainComboWeights, deadCards);
    }
    return calculateRangeMetrics(villainWeights, deadCards).totalCombos;
  }, [villainComboWeights, villainWeights, deadCards]);

  // Count unique enabled combos per section (avoids floating-point noise & overlapping draw double-counts)
  const enabledMadeCombos = useMemo(() => {
    const seen = new Set<string>();
    let total = 0;
    for (const b of breakdown.madeBuckets) {
      if (!b.isEnabled) continue;
      for (const c of b.combos) {
        if (!seen.has(c)) {
          seen.add(c);
          total += (breakdown.comboWeightMap?.[c] ?? 100) / 100;
        }
      }
    }
    return Math.round(total * 10) / 10;
  }, [breakdown]);

  const enabledDrawCombos = useMemo(() => {
    const seen = new Set<string>();
    let total = 0;
    for (const b of breakdown.drawBuckets) {
      if (!b.isEnabled) continue;
      for (const c of b.combos) {
        if (!seen.has(c)) {
          seen.add(c);
          total += (breakdown.comboWeightMap?.[c] ?? 100) / 100;
        }
      }
    }
    return Math.round(total * 10) / 10;
  }, [breakdown]);

  // Board formatted string e.g. "8♠ 7♠ 8♣"
  const boardDisplay = board
    .map(c => `${c.rank}${SUIT_SYMBOLS[c.suit]}`)
    .join(' ');

  const villainName = selectedVillain?.name || 'Villain';
  const villainPos = selectedVillain?.position || 'BTN';

  // Quick preset toggles
  const handleSelectAll = () => {
    const next: Record<string, boolean> = {};
    for (const b of [...breakdown.madeBuckets, ...breakdown.drawBuckets]) {
      next[b.id] = true;
    }
    onSetBucketStates(next);
  };

  const handleClearAll = () => {
    const next: Record<string, boolean> = {};
    for (const b of [...breakdown.madeBuckets, ...breakdown.drawBuckets]) {
      next[b.id] = false;
    }
    onSetBucketStates(next);
  };

  const handleValueOnly = () => {
    const next: Record<string, boolean> = {};
    const valueBuckets = ['Straight Flush / Quads', 'Full House', 'Flush', 'Straight', 'Set / Trips', 'Two Pair', 'Overpair', 'Top Pair (Good Kicker)'];
    for (const b of breakdown.madeBuckets) {
      next[b.id] = valueBuckets.includes(b.id);
    }
    for (const b of breakdown.drawBuckets) {
      next[b.id] = false;
    }
    onSetBucketStates(next);
  };

  const handleDrawsOnly = () => {
    const next: Record<string, boolean> = {};
    for (const b of breakdown.madeBuckets) {
      next[b.id] = false;
    }
    for (const b of breakdown.drawBuckets) {
      next[b.id] = true;
    }
    onSetBucketStates(next);
  };

  return (
    <div className="flex flex-col h-full bg-[#12141A] text-gray-200">
      
      {/* Header with Villain Switcher */}
      <div className="p-4 border-b border-[#222631] bg-[#161820]">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-bold tracking-wider text-primary uppercase flex items-center space-x-1.5">
            <Sliders className="w-4 h-4" />
            <span>Range & Narrowing</span>
          </span>
          <button
            onClick={onOpenFullMatrix}
            className="flex items-center space-x-1.5 text-xs text-primary hover:text-primary-hover font-bold transition px-2.5 py-1 rounded bg-primary/10 border border-primary/30"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Open 13x13 Matrix</span>
          </button>
        </div>

        {/* Multiway Villain Selector Tabs */}
        {activeVillains.length > 1 && (
          <div className="flex space-x-1 mb-2.5 bg-[#0E1015] p-1 rounded-lg border border-[#222631] overflow-x-auto">
            {activeVillains.map(v => (
              <button
                key={v.id}
                onClick={() => onSelectVillain(v)}
                className={`shrink-0 py-1.5 px-3 text-xs font-bold rounded transition text-center whitespace-nowrap ${
                  selectedVillain?.id === v.id
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-gray-400 hover:text-white hover:bg-[#1A1D24]'
                }`}
              >
                {v.position} · {v.name}
              </button>
            ))}
          </div>
        )}

        {/* Prompt question (Larger fonts for clarity) */}
        {!isPreflop ? (
          <div className="bg-[#191D26] border border-[#282E3C] rounded-xl p-3.5 shadow-sm space-y-2">
            <p className="text-sm font-semibold text-gray-200 leading-snug">
              What do you think <span className="font-extrabold text-white">[{villainPos}]</span> is continuing with on <span className="font-extrabold text-amber-400 font-mono text-base">{boardDisplay}</span>?
            </p>
            <div className="flex items-center justify-between pt-2 border-t border-[#262B37] text-xs">
              <span className="text-gray-400 font-medium">Continuing combos in range:</span>
              <span className="font-mono font-black text-white text-sm">
                {continuingCombos} combos
              </span>
            </div>
          </div>
        ) : (
          <div className="bg-[#191D26] border border-[#282E3C] rounded-xl p-3.5 text-xs text-gray-300">
            <p className="text-sm font-medium text-gray-200">
              Preflop range assignment for <span className="font-bold text-white">{villainName} ({villainPos})</span>.
            </p>
            <button
              onClick={onOpenFullMatrix}
              className="mt-2.5 w-full py-2 bg-[#252A38] hover:bg-[#2F3547] text-white font-bold rounded-lg text-xs border border-[#3A4259] transition shadow-md"
            >
              Assign Preflop Range in 13x13 Grid
            </button>
          </div>
        )}
      </div>

      {/* Main Buckets Area with larger labels and combo counts */}
      {!isPreflop && (
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          
          {/* Quick Action Filter Pills */}
          <div className="flex items-center space-x-2 text-xs">
            <button
              onClick={handleSelectAll}
              onMouseEnter={() => {
                const combos = [...breakdown.madeBuckets, ...breakdown.drawBuckets].flatMap(b => b.combos);
                onHoverBucket?.({ label: 'All Combos', combos });
              }}
              onMouseLeave={() => onHoverBucket?.(null)}
              className="px-3 py-1.5 rounded-lg bg-[#1B1F2A] hover:bg-[#252A38] text-gray-200 font-semibold border border-[#2B3142] transition"
            >
              All
            </button>
            <button
              onClick={handleClearAll}
              onMouseEnter={() => onHoverBucket?.(null)}
              onMouseLeave={() => onHoverBucket?.(null)}
              className="px-3 py-1.5 rounded-lg bg-[#1B1F2A] hover:bg-[#252A38] text-gray-200 font-semibold border border-[#2B3142] transition"
            >
              None
            </button>
            <button
              onClick={handleValueOnly}
              onMouseEnter={() => {
                const valBuckets = ['Straight Flush / Quads', 'Full House', 'Flush', 'Straight', 'Set / Trips', 'Two Pair', 'Overpair', 'Top Pair (Good Kicker)'];
                const combos = breakdown.madeBuckets.filter(b => valBuckets.includes(b.id)).flatMap(b => b.combos);
                onHoverBucket?.({ label: 'Value Only', combos });
              }}
              onMouseLeave={() => onHoverBucket?.(null)}
              className="px-3 py-1.5 rounded-lg bg-[#1B1F2A] hover:bg-[#252A38] text-emerald-400 font-bold border border-[#2B3142] transition"
            >
              Value Only
            </button>
            <button
              onClick={handleDrawsOnly}
              onMouseEnter={() => {
                const combos = breakdown.drawBuckets.flatMap(b => b.combos);
                onHoverBucket?.({
                  label: currentStreet === 'river' ? 'Missed Draws / Bluffs' : 'Draws Only',
                  combos
                });
              }}
              onMouseLeave={() => onHoverBucket?.(null)}
              className="px-3 py-1.5 rounded-lg bg-[#1B1F2A] hover:bg-[#252A38] text-sky-400 font-bold border border-[#2B3142] transition"
            >
              {currentStreet === 'river' ? 'Missed Draws' : 'Draws Only'}
            </button>
          </div>

          {/* Made Hands Section */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
                Made Hands
              </span>
              <span className="text-xs text-gray-400 font-mono font-bold">
                {enabledMadeCombos} combos
              </span>
            </div>

            <div className="space-y-1.5">
              {breakdown.madeBuckets.length === 0 ? (
                <div className="text-xs text-gray-500 italic py-2">No matching made hands in current range.</div>
              ) : (
                breakdown.madeBuckets.map(bucket => {
                  const isChecked = bucketState[bucket.id] !== false;
                  return (
                    <button
                      key={bucket.id}
                      onClick={() => onToggleBucket(bucket.id)}
                      onMouseEnter={() => onHoverBucket?.({ label: bucket.label, combos: bucket.combos })}
                      onMouseLeave={() => onHoverBucket?.(null)}
                      className={`w-full text-left py-1.5 px-2.5 rounded-lg border transition-all flex items-center justify-between ${
                        isChecked
                          ? 'bg-[#18281F] border-emerald-500/70 text-white shadow-sm'
                          : 'bg-[#14161E] border-[#222631] text-gray-500 opacity-60 hover:opacity-85'
                      }`}
                    >
                      <div className="flex items-center space-x-2">
                        <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[9px] font-black ${
                          isChecked ? 'bg-emerald-600 border-emerald-500 text-white' : 'border-gray-600'
                        }`}>
                          {isChecked && '✓'}
                        </span>
                        <span className="font-bold text-[12.5px] leading-snug text-gray-100">{bucket.label}</span>
                      </div>
                      <div className="flex items-center space-x-1.5 font-mono text-[11px]">
                        <span className="text-gray-300 font-bold">{bucket.comboCount}c</span>
                        <span className="text-primary font-black">({bucket.percentageOfRange}%)</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Draws Section */}
          {breakdown.drawBuckets.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-black uppercase tracking-wider text-sky-400">
                  {currentStreet === 'river' ? 'Missed Draws & Bluffs' : 'Draws & Semi-Bluffs'}
                </span>
                <span className="text-xs text-gray-400 font-mono font-bold">
                  {enabledDrawCombos} combos
                </span>
              </div>

              <div className="space-y-1.5">
                {breakdown.drawBuckets.map(bucket => {
                  const isChecked = bucketState[bucket.id] !== false;
                  return (
                    <button
                      key={bucket.id}
                      onClick={() => onToggleBucket(bucket.id)}
                      onMouseEnter={() => onHoverBucket?.({ label: bucket.label, combos: bucket.combos })}
                      onMouseLeave={() => onHoverBucket?.(null)}
                      className={`w-full text-left py-1.5 px-2.5 rounded-lg border transition-all flex items-center justify-between ${
                        isChecked
                          ? 'bg-[#162533] border-sky-500/70 text-white shadow-sm'
                          : 'bg-[#14161E] border-[#222631] text-gray-500 opacity-60 hover:opacity-85'
                      }`}
                    >
                      <div className="flex items-center space-x-2">
                        <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[9px] font-black ${
                          isChecked ? 'bg-sky-600 border-sky-500 text-white' : 'border-gray-600'
                        }`}>
                          {isChecked && '✓'}
                        </span>
                        <span className="font-bold text-[12.5px] leading-snug text-gray-100">{bucket.label}</span>
                      </div>
                      <div className="flex items-center space-x-1.5 font-mono text-[11px]">
                        <span className="text-gray-300 font-bold">{bucket.comboCount}c</span>
                        <span className="text-primary font-black">({bucket.percentageOfRange}%)</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

        </div>
      )}

      {/* Footer info */}
      <div className="p-3.5 border-t border-[#222631] bg-[#14161E] flex items-center justify-between text-xs text-gray-400 font-medium">
        <span>Toggling filters carries forward to later streets</span>
        <span className="font-bold text-primary">Real-Time Sync</span>
      </div>

    </div>
  );
};
