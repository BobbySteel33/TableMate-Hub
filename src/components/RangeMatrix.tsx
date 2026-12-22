import React from 'react';
import { Card, PlayerArchetype } from '../types/poker';
import { 
  RANKS, 
  getMatrixHandName, 
  categorizeHandAgainstBoard, 
  ContinuanceCategory, 
  CATEGORY_COLORS 
} from '../utils/rangeHelper';
import { Filter, Eye, EyeOff, Layers, Sparkles } from 'lucide-react';

interface RangeMatrixProps {
  preflopSet: Set<string>;
  boardCards: Card[];
  activeCategories: Set<ContinuanceCategory>;
  onToggleCategory: (cat: ContinuanceCategory) => void;
  villainArchetype: PlayerArchetype;
  villainPosition: string;
}

const ALL_CATEGORIES: ContinuanceCategory[] = [
  'Monsters & Sets',
  'Top Pair',
  'Middle & Weak Pair',
  'Pair + Draw',
  'Strong Draws (FD/OESD)',
  'Gutshots & Overcards',
  'Air & Missed'
];

export const RangeMatrix: React.FC<RangeMatrixProps> = ({
  preflopSet,
  boardCards,
  activeCategories,
  onToggleCategory,
  villainArchetype,
  villainPosition
}) => {
  // Build cells and calculate metrics
  let totalPreflopCombos = 0;
  let remainingCombos = 0;
  const categoryCombos: Record<ContinuanceCategory, number> = {
    'Monsters & Sets': 0,
    'Top Pair': 0,
    'Middle & Weak Pair': 0,
    'Pair + Draw': 0,
    'Strong Draws (FD/OESD)': 0,
    'Gutshots & Overcards': 0,
    'Air & Missed': 0
  };

  // 13x13 matrix calculation
  const gridCells: {
    name: string;
    combos: number;
    inPreflop: boolean;
    category: ContinuanceCategory;
    isRetained: boolean;
  }[][] = [];

  for (let r = 0; r < 13; r++) {
    const row = [];
    for (let c = 0; c < 13; c++) {
      const { name, combos } = getMatrixHandName(r, c);
      const inPreflop = preflopSet.has(name);
      const category = categorizeHandAgainstBoard(name, boardCards);
      const isRetained = inPreflop && activeCategories.has(category);

      if (inPreflop) {
        totalPreflopCombos += combos;
        if (activeCategories.has(category)) {
          remainingCombos += combos;
          categoryCombos[category] += combos;
        }
      }

      row.push({
        name,
        combos,
        inPreflop,
        category,
        isRetained
      });
    }
    gridCells.push(row);
  }

  const retainedPercentage = totalPreflopCombos > 0 
    ? Math.round((remainingCombos / totalPreflopCombos) * 100) 
    : 0;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
      {/* Header & Range Metrics */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-indigo-400" />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm sm:text-base text-slate-100">
                Villain Range Matrix ({villainPosition})
              </h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-semibold border border-slate-700">
                {villainArchetype}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Interactive 169-Hand Grid Narrowed Street-by-Street
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800 font-mono text-xs">
            <span className="text-slate-400">Range: </span>
            <span className="font-bold text-emerald-400">{remainingCombos} combos</span>
            <span className="text-slate-500 mx-1">/</span>
            <span className="text-indigo-300 font-semibold">{retainedPercentage}% of preflop</span>
          </div>
        </div>
      </div>

      {/* Continuance Category Filters */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase flex items-center justify-between">
          <span className="flex items-center gap-1">
            <Filter className="w-3 h-3 text-emerald-400" />
            <span>Continuance Buckets (Click to Filter Range):</span>
          </span>
          <span className="text-[10px] text-slate-500 lowercase">click tags to remove/add</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ALL_CATEGORIES.map((cat) => {
            const isSelected = activeCategories.has(cat);
            const style = CATEGORY_COLORS[cat];
            const combos = categoryCombos[cat] || 0;

            return (
              <button
                key={cat}
                onClick={() => onToggleCategory(cat)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all flex items-center gap-1.5 ${
                  isSelected
                    ? `${style.bg} ${style.border} ${style.text} shadow-sm ring-1 ring-white/10`
                    : 'bg-slate-950/60 border-slate-800 text-slate-500 opacity-40 line-through'
                }`}
              >
                <span>{cat}</span>
                <span className="text-[10px] font-mono opacity-80">({combos})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 13x13 Grid Matrix */}
      <div className="overflow-x-auto select-none pt-1">
        <div className="grid grid-cols-13 gap-[2px] min-w-[340px] max-w-[520px] mx-auto p-1.5 bg-slate-950/90 rounded-xl border border-slate-800/80">
          {gridCells.flatMap((row, rIdx) =>
            row.map((cell, cIdx) => {
              const catStyle = CATEGORY_COLORS[cell.category];
              const isRetained = cell.isRetained;
              const inPreflop = cell.inPreflop;

              return (
                <div
                  key={`${rIdx}-${cIdx}`}
                  title={`${cell.name} • ${cell.combos} combos • ${cell.category} ${
                    !inPreflop ? '(Not in preflop range)' : isRetained ? '(Retained)' : '(Eliminated)'
                  }`}
                  className={`aspect-square flex flex-col items-center justify-center rounded-[3px] text-[8.5px] sm:text-[9.5px] font-bold font-mono transition-all border ${
                    !inPreflop
                      ? 'bg-slate-950/30 text-slate-700 border-slate-900/40 opacity-20'
                      : isRetained
                      ? `${catStyle.bg} ${catStyle.text} ${catStyle.border} shadow-sm hover:scale-110 hover:z-20`
                      : 'bg-slate-950 text-slate-600 border-slate-800/60 opacity-30 line-through'
                  }`}
                >
                  <span className="leading-none">{cell.name}</span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[10px] text-slate-400 font-medium">
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-rose-500/60 border border-rose-400/80" />
          <span>Monsters / Sets</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-emerald-500/60 border border-emerald-400/80" />
          <span>Top Pair</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-amber-500/60 border border-amber-400/80" />
          <span>Middle Pair</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-blue-500/60 border border-blue-400/80" />
          <span>Draws</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded bg-slate-800 border border-slate-700" />
          <span>Air</span>
        </div>
      </div>
    </div>
  );
};
