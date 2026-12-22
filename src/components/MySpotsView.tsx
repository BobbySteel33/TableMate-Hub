import React, { useState } from 'react';
import { SpotStatistic } from '../types/poker';
import { SAMPLE_SPOTS } from '../data/sampleHands';
import {
  TrendingUp,
  Target,
  ChevronRight,
  Filter,
  Flame,
  CheckCircle2,
  Crosshair,
  Layers
} from 'lucide-react';

interface MySpotsViewProps {
  spots?: SpotStatistic[];
  onSelectSpot: (spot: SpotStatistic) => void;
}

export const MySpotsView: React.FC<MySpotsViewProps> = ({
  spots = SAMPLE_SPOTS,
  onSelectSpot
}) => {
  const [selectedPosition, setSelectedPosition] = useState<string>('All Positions');
  const [selectedStack, setSelectedStack] = useState<string>('All Stacks');
  const [activeStreetFilter, setActiveStreetFilter] = useState<'All' | 'preflop' | 'postflop'>('All');

  const preflopSpots = spots.filter(s => s.street === 'preflop');
  const postflopSpots = spots.filter(s => s.street === 'postflop');

  const renderSpotCard = (spot: SpotStatistic) => {
    return (
      <div
        key={spot.id}
        onClick={() => onSelectSpot(spot)}
        className="bg-[#14161E] border border-[#252937] hover:border-primary rounded-xl p-4 cursor-pointer transition shadow-lg group flex flex-col justify-between"
      >
        <div>
          {/* Card Top: Name & Frequency % */}
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-sm font-bold text-white group-hover:text-primary transition">
              {spot.name}
            </span>
            <span className="text-xl font-black font-mono text-primary">
              {spot.percentage}%
            </span>
          </div>

          {/* Description */}
          <p className="text-xs text-gray-400 line-clamp-2 mb-3">
            {spot.description}
          </p>
        </div>

        {/* Bottom Counts */}
        <div className="pt-2 border-t border-[#222631] flex items-center justify-between text-[11px] font-mono text-gray-400">
          <span>{spot.taken} of {spot.opportunities}</span>
          <span className="text-primary group-hover:translate-x-0.5 transition-transform">
            View hands →
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full bg-[#0D0E11] text-gray-200 select-none overflow-hidden">
      
      {/* Left Sub-sidebar quick index */}
      <div className="w-64 border-r border-[#1E222D] bg-[#101218] p-4 flex flex-col space-y-4 overflow-y-auto">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-gray-500 block mb-2">
            PREFLOP LINES
          </span>
          <div className="space-y-0.5">
            {preflopSpots.map(s => (
              <button
                key={s.id}
                onClick={() => onSelectSpot(s)}
                className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-[#181B24] transition flex items-center justify-between text-xs text-gray-300 hover:text-white"
              >
                <span>{s.name}</span>
                <span className="font-mono font-bold text-primary">{s.percentage}%</span>
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2 border-t border-[#1C202A]">
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-gray-500 block mb-2">
            POSTFLOP LINES
          </span>
          <div className="space-y-0.5">
            {postflopSpots.map(s => (
              <button
                key={s.id}
                onClick={() => onSelectSpot(s)}
                className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-[#181B24] transition flex items-center justify-between text-xs text-gray-300 hover:text-white"
              >
                <span>{s.name}</span>
                <span className="font-mono font-bold text-primary">{s.percentage}%</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Grid View */}
      <div className="flex-1 overflow-y-auto p-8 space-y-8">
        
        {/* Top Filters & Subtitle */}
        <div className="space-y-3">
          <div className="flex items-center space-x-3">
            <select
              value={selectedPosition}
              onChange={e => setSelectedPosition(e.target.value)}
              className="bg-[#181B24] border border-[#2B303E] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-primary"
            >
              <option value="All Positions">All Positions</option>
              <option value="In Position (IP)">In Position (IP)</option>
              <option value="Out of Position (OOP)">Out of Position (OOP)</option>
              <option value="Blind Defense">Blind Defense</option>
            </select>

            <select
              value={selectedStack}
              onChange={e => setSelectedStack(e.target.value)}
              className="bg-[#181B24] border border-[#2B303E] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-primary"
            >
              <option value="All Stacks">All Stacks</option>
              <option value="100+ BB Deep">100+ BB Deep</option>
              <option value="50-100 BB Medium">50-100 BB Medium</option>
              <option value="<50 BB Short">&lt;50 BB Short</option>
            </select>
          </div>

          <div>
            <h2 className="text-lg font-bold text-white">Pick a spot</h2>
            <p className="text-xs text-gray-400">
              How often you take each line. Open one for your hand range, action breakdown, and matching session hands.
            </p>
          </div>
        </div>

        {/* Preflop Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
              PREFLOP DECISIONS
            </span>
            <span className="text-xs text-gray-500 font-mono">{preflopSpots.length} lines</span>
          </div>
          <div className="grid grid-cols-4 gap-4">
            {preflopSpots.map(renderSpotCard)}
          </div>
        </div>

        {/* Postflop Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
              POSTFLOP AGGRESSION & DEFENSE
            </span>
            <span className="text-xs text-gray-500 font-mono">{postflopSpots.length} lines</span>
          </div>
          <div className="grid grid-cols-4 gap-4">
            {postflopSpots.map(renderSpotCard)}
          </div>
        </div>

      </div>

    </div>
  );
};
