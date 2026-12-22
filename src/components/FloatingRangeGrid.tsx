import React, { useMemo, useState } from 'react';
import { Card, Player, Street, StreetRangeSelection } from '../types/poker';
import { getMatrixHandName } from '../utils/rangeHelper';
import { HAND_MAP, comboToString, isComboBlocked } from '../utils/rangeMatrixUtils';
import { getAvatarForPlayer } from '../utils/avatarData';
import { Maximize2, X, Sparkles } from 'lucide-react';

export type GridAnchorPosition = 
  | 'upper-right' 
  | 'middle-right' 
  | 'lower-right' 
  | 'upper-left' 
  | 'middle-left' 
  | 'lower-left' 
  | 'top-center-offset';

export interface FloatingRangeGridProps {
  player: Player;
  playerColor: string;
  currentStreet: Street;
  streetRange?: StreetRangeSelection;
  deadCards?: Card[];
  anchorPosition?: GridAnchorPosition;
  highlightedHands?: Set<string> | null;
  highlightedLabel?: string | null;
  onClose: () => void;
  onOpenMatrixModal?: () => void;
  onToggleHand?: (hand: string) => void;
}

export const FloatingRangeGrid: React.FC<FloatingRangeGridProps> = ({
  player,
  playerColor,
  currentStreet,
  streetRange,
  deadCards = [],
  anchorPosition = 'upper-right',
  highlightedHands,
  highlightedLabel,
  onClose,
  onOpenMatrixModal,
  onToggleHand
}) => {
  const [hoveredCell, setHoveredCell] = useState<{
    name: string;
    combos: number;
    inRange: boolean;
    weight: number;
  } | null>(null);

  const avatar = getAvatarForPlayer(player.name, player.archetype, player.avatarSeed);

  // Calculate 13x13 matrix and dead-card-aware range metrics (using exact comboWeights when available)
  const { grid, inRangeCombos, totalCombos, percentage } = useMemo(() => {
    let activeCombos = 0;
    let totalPossibleCombos = 0;
    const matrix: {
      name: string;
      isPair: boolean;
      isSuited: boolean;
      isOffsuit: boolean;
      combos: number;
      inRange: boolean;
      weight: number;
    }[][] = [];

    const weights = streetRange?.weights || {};
    const comboWeights = streetRange?.comboWeights;
    const hasExactCombos = Boolean(comboWeights && Object.keys(comboWeights).length > 0);

    for (let r = 0; r < 13; r++) {
      const row = [];
      for (let c = 0; c < 13; c++) {
        const { name, isPair, isSuited, isOffsuit, combos: rawCombos } = getMatrixHandName(r, c);
        const handInfo = HAND_MAP[name];
        const aliveList =
          handInfo && deadCards.length > 0
            ? handInfo.combos.filter(combo => !isComboBlocked(combo, deadCards))
            : handInfo?.combos || [];
        const aliveCount = handInfo ? aliveList.length : rawCombos;
        totalPossibleCombos += aliveCount;

        let cellActiveCombos = 0;
        let displayWeight = 0;

        if (hasExactCombos && handInfo) {
          for (const combo of aliveList) {
            const cw = comboWeights![comboToString(combo)] || 0;
            if (cw > 0) cellActiveCombos += cw / 100;
          }
          displayWeight = aliveCount > 0 ? Math.round((cellActiveCombos / aliveCount) * 100) : 0;
        } else {
          displayWeight = weights[name] ?? 0;
          if (displayWeight > 0) {
            cellActiveCombos = aliveCount * (displayWeight / 100);
          }
        }

        const inRange = cellActiveCombos > 0;
        if (inRange) {
          activeCombos += cellActiveCombos;
        }

        row.push({
          name,
          isPair,
          isSuited,
          isOffsuit,
          combos: Math.round(cellActiveCombos * 10) / 10 || aliveCount,
          inRange,
          weight: displayWeight
        });
      }
      matrix.push(row);
    }

    const roundedActive = Math.round(activeCombos * 10) / 10;
    const pct = totalPossibleCombos > 0 ? ((activeCombos / totalPossibleCombos) * 100).toFixed(1) : '0.0';
    return {
      grid: matrix,
      inRangeCombos: roundedActive,
      totalCombos: totalPossibleCombos,
      percentage: pct
    };
  }, [streetRange, deadCards]);

  const getAnchorStyle = (): React.CSSProperties => {
    switch (anchorPosition) {
      case 'upper-left':
        return { top: '12px', left: '16px' };
      case 'middle-left':
        return { top: '50%', left: '16px', transform: 'translateY(-50%)' };
      case 'lower-left':
        return { bottom: '16px', left: '16px' };
      case 'middle-right':
        return { top: '50%', right: '16px', transform: 'translateY(-50%)' };
      case 'lower-right':
        return { bottom: '16px', right: '16px' };
      case 'top-center-offset':
        return { top: '12px', right: '20%' };
      case 'upper-right':
      default:
        return { top: '12px', right: '16px' };
    }
  };

  return (
    <div 
      className="absolute z-40 flex flex-col items-center select-none transition-all duration-300 ease-out"
      style={{
        ...getAnchorStyle(),
        filter: 'drop-shadow(0 12px 24px rgba(0,0,0,0.6))'
      }}
    >
      {/* 13x13 Range Container with Opponent's Unique Coordinating Outline */}
      <div 
        className="bg-[#12141A]/95 backdrop-blur-md rounded-xl p-1.5 sm:p-2 flex flex-col transition-all"
        style={{
          border: `2px solid ${playerColor}`,
          boxShadow: `0 0 20px ${playerColor}33, 0 4px 12px rgba(0,0,0,0.5)`
        }}
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between pb-1 mb-1 border-b border-[#252A38] gap-2">
          {/* Player Identity */}
          <div className="flex items-center space-x-1.5 min-w-0">
            <span 
              className="text-[9.5px] font-black uppercase px-1.5 py-0.2 rounded font-mono"
              style={{
                backgroundColor: `${playerColor}22`,
                color: playerColor,
                border: `1px solid ${playerColor}55`
              }}
            >
              {player.position}
            </span>
            <span className="text-xs font-bold text-gray-200 truncate max-w-[80px] sm:max-w-[100px]">
              {player.name}
            </span>
          </div>

          {/* Street & Stats */}
          <div className="flex items-center space-x-1">
            <span className="text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-black/40 text-gray-300">
              {currentStreet}
            </span>
            <span className="text-[10px] font-mono font-bold text-emerald-400">
              {percentage}%
            </span>

            {/* Quick Actions */}
            {onOpenMatrixModal && (
              <button
                type="button"
                onClick={onOpenMatrixModal}
                title="Expand full interactive 13x13 matrix editor"
                className="p-1 rounded hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              title="Close range grid"
              className="p-1 rounded hover:bg-white/10 text-gray-400 hover:text-rose-400 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 13x13 Matrix Grid */}
        <div 
          className="gap-[1px] bg-[#1A1D26] p-0.5 rounded border border-[#262B3A]"
          style={{ 
            display: 'grid',
            gridTemplateColumns: 'repeat(13, minmax(0, 1fr))',
            width: 'fit-content' 
          }}
        >
          {grid.map((row, rIdx) => (
            <React.Fragment key={rIdx}>
              {row.map((cell) => {
                const isHovered = hoveredCell?.name === cell.name;
                const hasActiveHighlight = Boolean(highlightedHands && highlightedHands.size > 0);
                const isHighlighted = hasActiveHighlight && highlightedHands!.has(cell.name);
                const isDimmed = hasActiveHighlight && !isHighlighted;

                // Color calculation:
                // Highlighted class: glowing gold/amber
                // Normal in-range: emerald green
                // Normal folded: dark charcoal
                let bgStyle: string | undefined = undefined;
                let colorStyle: string | undefined = undefined;
                let borderStyle: string | undefined = undefined;
                let shadowStyle: string | undefined = undefined;
                let transformStyle: string | undefined = undefined;
                let zIndexVal: number | undefined = undefined;

                if (isHighlighted) {
                  bgStyle = cell.inRange ? '#F59E0B' : 'rgba(245, 158, 11, 0.4)';
                  colorStyle = cell.inRange ? '#0F172A' : '#FDE68A';
                  borderStyle = '1px solid #FFFFFF';
                  shadowStyle = '0 0 10px rgba(245, 158, 11, 0.9)';
                  transformStyle = 'scale(1.15)';
                  zIndexVal = 20;
                } else if (cell.inRange) {
                  bgStyle = cell.weight === 100 ? '#10B981' : `rgba(16, 185, 129, ${Math.max(0.3, cell.weight / 100)})`;
                }

                return (
                  <div
                    key={cell.name}
                    onMouseEnter={() => setHoveredCell({
                      name: cell.name,
                      combos: cell.combos,
                      inRange: cell.inRange,
                      weight: cell.weight
                    })}
                    onMouseLeave={() => setHoveredCell(null)}
                    onClick={() => onToggleHand && onToggleHand(cell.name)}
                    title={`${cell.name} (${cell.combos} combos) - ${
                      isHighlighted ? `[${highlightedLabel || 'Matched'}] ` : ''
                    }${cell.inRange ? `In Range (${cell.weight}%)` : 'Folded / Not In Range'}`}
                    className={`w-[11.5px] h-[11.5px] sm:w-[13px] sm:h-[13px] md:w-[14px] md:h-[14px] flex items-center justify-center text-[6.5px] sm:text-[7.5px] md:text-[8px] font-mono font-bold transition-all cursor-pointer select-none rounded-[1.5px] ${
                      isHighlighted
                        ? 'font-black animate-pulse'
                        : cell.inRange
                        ? 'text-white'
                        : 'text-gray-600 bg-[#14161F] hover:bg-[#1C202C]'
                    } ${isHovered ? 'ring-1 ring-white z-30 scale-125 shadow-lg' : ''}`}
                    style={{
                      backgroundColor: bgStyle,
                      color: colorStyle,
                      border: borderStyle,
                      boxShadow: shadowStyle,
                      transform: isHovered ? 'scale(1.25)' : transformStyle,
                      zIndex: isHovered ? 30 : zIndexVal,
                      opacity: isDimmed ? 0.2 : 1,
                      filter: isDimmed ? 'grayscale(70%)' : undefined
                    }}
                  >
                    {/* Render hand text */}
                    <span className="scale-[0.85] sm:scale-100 leading-none">
                      {cell.name}
                    </span>
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>

        {/* Dynamic Tooltip / Range Metrics Bar */}
        <div className="mt-1 pt-1 border-t border-[#252A38] flex items-center justify-between text-[8.5px] sm:text-[9px] font-mono text-gray-400 px-0.5 min-h-[18px]">
          {highlightedLabel ? (
            <div className="flex items-center justify-between w-full text-amber-400 font-bold animate-pulse">
              <span className="flex items-center space-x-1 truncate max-w-[140px]">
                <span>⚡</span>
                <span className="truncate">{highlightedLabel}</span>
              </span>
              <span className="text-[8px] bg-amber-500/20 text-amber-300 px-1 rounded border border-amber-500/40 shrink-0">
                {highlightedHands?.size || 0} hands
              </span>
            </div>
          ) : hoveredCell ? (
            <div className="flex items-center justify-between w-full">
              <span className="font-bold text-white">{hoveredCell.name}</span>
              <span className={hoveredCell.inRange ? 'text-emerald-400 font-semibold' : 'text-gray-500'}>
                {hoveredCell.inRange ? `${hoveredCell.weight}% in range` : '0% (Folded)'}
              </span>
              <span className="text-gray-500">{hoveredCell.combos} combos</span>
            </div>
          ) : (
            <div className="flex items-center justify-between w-full">
              <span>{inRangeCombos} / {totalCombos} combos</span>
              <span className="text-emerald-400 font-bold">{percentage}% Range</span>
            </div>
          )}
        </div>
      </div>

      {/* Opponent Unique Pill Below Grid (Coordinating with Screenshot) */}
      <div 
        className="mt-1.5 px-3 py-0.5 rounded-full flex flex-col items-center bg-[#141720]/95 backdrop-blur-sm transition-all"
        style={{
          border: `2px solid ${playerColor}`,
          boxShadow: `0 0 14px ${playerColor}40`
        }}
      >
        <div className="flex items-center space-x-1.5">
          <span 
            className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded font-mono"
            style={{
              backgroundColor: `${playerColor}25`,
              color: playerColor
            }}
          >
            {player.position}
          </span>
          <span className="text-[10.5px] font-extrabold text-white truncate max-w-[90px]">
            {player.name}
          </span>
        </div>
        <span className="text-[8px] font-bold text-gray-400 uppercase tracking-widest leading-none mt-0.5">
          {player.archetype || avatar.label || 'AVG'}
        </span>
      </div>
    </div>
  );
};
