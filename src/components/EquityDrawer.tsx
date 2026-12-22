import React, { useState } from 'react';
import { Card, Street, HandRecord, Player } from '../types/poker';
import { CardView } from './CardView';
import { ChevronDown, ChevronUp, Sparkles, TrendingUp, BarChart2 } from 'lucide-react';

export interface StreetEquityData {
  preflop: number;
  flop: number;
  turn: number;
  river: number;
}

interface EquityDrawerProps {
  currentStreet: Street;
  heroEquity: number;
  streetEquities: StreetEquityData;
  heroCards: [Card, Card];
  board: Card[];
  flop: [Card, Card, Card] | null;
  turn: Card | null;
  river: Card | null;
  hasShowdownCards: boolean;
  equityMode: 'range' | 'cards';
  onToggleEquityMode: (mode: 'range' | 'cards') => void;
  villainRangeStrings: Record<Street, string>;
  onOpenRangeMatrix?: (street: Street) => void;
  fourColorDeck?: boolean;
}

export const EquityDrawer: React.FC<EquityDrawerProps> = ({
  currentStreet,
  heroEquity,
  streetEquities,
  heroCards,
  board,
  flop,
  turn,
  river,
  hasShowdownCards,
  equityMode,
  onToggleEquityMode,
  villainRangeStrings,
  onOpenRangeMatrix,
  fourColorDeck = true
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const streetUpper = currentStreet.toUpperCase();

  // SVG Chart points
  const points = [
    { street: 'Preflop', val: streetEquities.preflop, x: 50 },
    { street: 'Flop', val: streetEquities.flop, x: 150 },
    { street: 'Turn', val: streetEquities.turn, x: 250 },
    { street: 'River', val: streetEquities.river, x: 350 }
  ];

  const getY = (val: number) => {
    // 100% at y=25, 0% at y=135
    const clamped = Math.max(0, Math.min(100, val));
    return 135 - (clamped / 100) * 110;
  };

  const pathD = points.reduce((acc, pt, idx) => {
    const y = getY(pt.val);
    return idx === 0 ? `M ${pt.x} ${y}` : `${acc} L ${pt.x} ${y}`;
  }, '');

  return (
    <div className="relative">
      
      {/* Collapsed Top Bar Button */}
      <button
        onClick={() => setIsOpen(prev => !prev)}
        className="flex items-center space-x-2.5 px-3.5 py-1.5 bg-[#14171E] hover:bg-[#1B202A] border border-primary/70 hover:border-primary rounded-lg transition-all shadow-md group"
      >
        <div className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-gray-300">
          <span className="text-primary font-mono">{streetUpper}</span>
          <span className="text-gray-500">·</span>
          <span>You</span>
          <span className="text-primary font-mono text-sm font-extrabold">{heroEquity.toFixed(0)}%</span>
          <span className="text-gray-500">·</span>
          <span className="text-gray-400 font-normal normal-case">
            vs Villain's {equityMode === 'range' ? 'range' : 'cards'}
          </span>
        </div>

        <span className="flex items-center space-x-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-primary/20 text-primary border border-primary/40 rounded transition group-hover:bg-primary group-hover:text-white">
          <span>{isOpen ? 'CLOSE' : 'OPEN'}</span>
          {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </span>
      </button>

      {/* Expanded Modal / Drawer Popover */}
      {isOpen && (
        <div className="absolute top-12 left-0 w-[420px] max-h-[85vh] bg-[#12141A] border-2 border-primary/50 rounded-xl shadow-2xl z-50 flex flex-col overflow-hidden text-gray-200 animate-in fade-in zoom-in-95 duration-150">
          
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-[#171A22] border-b border-[#252A36]">
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">Equity Analysis</span>
              <span className="text-xs font-mono font-extrabold text-white">
                {streetUpper} · {heroEquity.toFixed(1)}%
              </span>
            </div>

            <button
              onClick={() => setIsOpen(false)}
              className="text-xs font-bold uppercase tracking-wider text-primary hover:text-white bg-primary/20 hover:bg-primary px-2.5 py-1 rounded transition"
            >
              CLOSE ▲
            </button>
          </div>

          <div className="p-4 overflow-y-auto space-y-5">
            
            {/* Mode Switcher */}
            <div className="flex items-center space-x-2">
              <button
                onClick={() => onToggleEquityMode('range')}
                className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg border transition ${
                  equityMode === 'range'
                    ? 'bg-primary border-primary text-white shadow-md'
                    : 'bg-[#181B24] border-[#2B303E] text-gray-400 hover:text-white'
                }`}
              >
                vs Villain's range
              </button>
              <button
                onClick={() => {
                  if (hasShowdownCards) onToggleEquityMode('cards');
                }}
                disabled={!hasShowdownCards}
                title={!hasShowdownCards ? 'No showdown cards recorded in hand history' : ''}
                className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg border transition ${
                  equityMode === 'cards'
                    ? 'bg-primary border-primary text-white shadow-md'
                    : 'bg-[#181B24] border-[#2B303E] text-gray-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed'
                }`}
              >
                vs Villain's cards
              </button>
            </div>

            {/* Subtitle note */}
            <p className="text-[11px] text-gray-400 italic">
              {equityMode === 'range' 
                ? 'Accurate combinatorial equity accounting for dead card card-removal.' 
                : 'Exact showdown cards known from hand history.'}
            </p>

            {/* Equity Progression Line Chart */}
            <div className="bg-[#161821] border border-[#262B37] rounded-xl p-3">
              <div className="flex justify-between items-center mb-1 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                <span>Equity Progression</span>
                <span className="text-primary font-mono">{streetEquities.river.toFixed(1)}% at River</span>
              </div>

              <div className="relative w-full h-36">
                <svg className="w-full h-full" viewBox="0 0 400 160">
                  {/* Grid Lines */}
                  <line x1="40" y1="25" x2="380" y2="25" stroke="#262B37" strokeDasharray="3 3" />
                  <text x="15" y="29" fill="#6B7280" fontSize="10" fontFamily="sans-serif">100%</text>

                  <line x1="40" y1="80" x2="380" y2="80" stroke="#262B37" strokeDasharray="3 3" />
                  <text x="20" y="84" fill="#6B7280" fontSize="10" fontFamily="sans-serif">50%</text>

                  <line x1="40" y1="135" x2="380" y2="135" stroke="#262B37" />
                  <text x="25" y="139" fill="#6B7280" fontSize="10" fontFamily="sans-serif">0%</text>

                  {/* Connecting Line */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#F97316"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Nodes & Labels */}
                  {points.map((pt, idx) => {
                    const y = getY(pt.val);
                    const isCurrent = pt.street.toLowerCase() === currentStreet;

                    return (
                      <g key={pt.street}>
                        {/* Percentage Label */}
                        <text
                          x={pt.x}
                          y={y - 10}
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="11"
                          fontWeight="bold"
                          fontFamily="monospace"
                        >
                          {pt.val.toFixed(1)}%
                        </text>

                        {/* Node circle */}
                        <circle
                          cx={pt.x}
                          cy={y}
                          r={isCurrent ? 6 : 4.5}
                          fill={isCurrent ? '#F97316' : '#FFFFFF'}
                          stroke="#F97316"
                          strokeWidth="2.5"
                        />

                        {/* Street Name at bottom */}
                        <text
                          x={pt.x}
                          y="152"
                          textAnchor="middle"
                          fill={isCurrent ? '#F97316' : '#9CA3AF'}
                          fontSize="10"
                          fontWeight={isCurrent ? 'bold' : 'normal'}
                          fontFamily="sans-serif"
                        >
                          {pt.street}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Per-Street Breakdown Cards */}
            <div className="space-y-3">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">
                Street Breakdown Cards
              </span>

              {/* PREFLOP Card */}
              <div className="bg-[#161821] border border-[#262B37] rounded-xl p-3 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-300 uppercase tracking-wider">PREFLOP</span>
                  <span className="text-sm font-mono font-extrabold text-primary">
                    {streetEquities.preflop.toFixed(1)}%
                  </span>
                </div>
                <div className="bg-[#111319] border border-[#202430] p-2.5 rounded-lg text-xs space-y-1">
                  <div className="font-mono text-gray-300 font-semibold break-words">
                    {villainRangeStrings.preflop || '55+, A7s+, A5s, K9s+, QJs, A9o+, KTo+'}
                  </div>
                  <div className="text-[11px] text-gray-500">
                    A typical range for that preflop action (about the top 15% of hands).
                  </div>
                </div>
              </div>

              {/* FLOP Card */}
              {flop && (
                <div className="bg-[#161821] border border-[#262B37] rounded-xl p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-bold text-gray-300 uppercase tracking-wider">FLOP</span>
                      <div className="flex space-x-1">
                        <CardView card={flop[0]} size="xs" fourColorDeck={fourColorDeck} />
                        <CardView card={flop[1]} size="xs" fourColorDeck={fourColorDeck} />
                        <CardView card={flop[2]} size="xs" fourColorDeck={fourColorDeck} />
                      </div>
                    </div>
                    <span className="text-sm font-mono font-extrabold text-primary">
                      {streetEquities.flop.toFixed(1)}%
                    </span>
                  </div>
                  <div className="bg-[#111319] border border-[#202430] p-2.5 rounded-lg text-xs space-y-1">
                    <div className="font-mono text-gray-300 font-semibold break-words">
                      {villainRangeStrings.flop || 'Top Pair, Gutshots, Flush Draws, Overpairs'}
                    </div>
                  </div>
                </div>
              )}

              {/* TURN Card */}
              {turn && flop && (
                <div className="bg-[#161821] border border-[#262B37] rounded-xl p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-bold text-gray-300 uppercase tracking-wider">TURN</span>
                      <div className="flex space-x-1">
                        <CardView card={flop[0]} size="xs" fourColorDeck={fourColorDeck} />
                        <CardView card={flop[1]} size="xs" fourColorDeck={fourColorDeck} />
                        <CardView card={flop[2]} size="xs" fourColorDeck={fourColorDeck} />
                        <CardView card={turn} size="xs" fourColorDeck={fourColorDeck} />
                      </div>
                    </div>
                    <span className="text-sm font-mono font-extrabold text-primary">
                      {streetEquities.turn.toFixed(1)}%
                    </span>
                  </div>
                  <div className="bg-[#111319] border border-[#202430] p-2.5 rounded-lg text-xs space-y-1">
                    <div className="font-mono text-gray-300 font-semibold break-words">
                      {villainRangeStrings.turn || 'Two Pair+, Sets, Strong Draws'}
                    </div>
                  </div>
                </div>
              )}

              {/* RIVER Card */}
              {river && flop && turn && (
                <div className="bg-[#161821] border border-[#262B37] rounded-xl p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-bold text-gray-300 uppercase tracking-wider">RIVER</span>
                      <div className="flex space-x-1">
                        <CardView card={flop[0]} size="xs" fourColorDeck={fourColorDeck} />
                        <CardView card={flop[1]} size="xs" fourColorDeck={fourColorDeck} />
                        <CardView card={flop[2]} size="xs" fourColorDeck={fourColorDeck} />
                        <CardView card={turn} size="xs" fourColorDeck={fourColorDeck} />
                        <CardView card={river} size="xs" fourColorDeck={fourColorDeck} />
                      </div>
                    </div>
                    <span className="text-sm font-mono font-extrabold text-primary">
                      {streetEquities.river.toFixed(1)}%
                    </span>
                  </div>
                  <div className="bg-[#111319] border border-[#202430] p-2.5 rounded-lg text-xs space-y-1">
                    <div className="font-mono text-gray-300 font-semibold break-words">
                      {villainRangeStrings.river || 'Showdown Continuations'}
                    </div>
                  </div>
                </div>
              )}

            </div>

          </div>

        </div>
      )}

    </div>
  );
};
