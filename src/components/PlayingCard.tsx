import React from 'react';
import { Card, Suit } from '../types/poker';

interface PlayingCardProps {
  card?: Card;
  hidden?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  onClick?: () => void;
}

const suitSymbols: Record<Suit, string> = {
  s: '♠',
  h: '♥',
  d: '♦',
  c: '♣'
};

const suitColors: Record<Suit, string> = {
  s: 'text-slate-900',
  h: 'text-red-600',
  d: 'text-blue-600', // 4-color deck: diamonds blue
  c: 'text-emerald-700' // 4-color deck: clubs green
};

const suitTraditionalColors: Record<Suit, string> = {
  s: 'text-slate-900',
  h: 'text-red-600',
  d: 'text-red-600',
  c: 'text-slate-900'
};

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  hidden = false,
  size = 'md',
  className = '',
  onClick
}) => {
  const sizeClasses = {
    sm: 'w-10 h-14 text-xs rounded',
    md: 'w-14 h-20 text-sm rounded-md',
    lg: 'w-20 h-28 text-base rounded-lg shadow-xl'
  };

  if (hidden || !card) {
    return (
      <div
        onClick={onClick}
        className={`relative ${sizeClasses[size]} bg-gradient-to-br from-indigo-900 via-blue-950 to-slate-950 border-2 border-indigo-400/40 shadow-lg flex items-center justify-center cursor-default overflow-hidden ${className}`}
      >
        <div className="absolute inset-1 border border-indigo-500/30 rounded flex items-center justify-center">
          <div className="w-4 h-4 rounded-full border border-indigo-400/50 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-indigo-400/60" />
          </div>
        </div>
      </div>
    );
  }

  const colorClass = suitTraditionalColors[card.suit];

  return (
    <div
      onClick={onClick}
      className={`relative ${sizeClasses[size]} bg-white border border-slate-300 shadow-md flex flex-col justify-between p-1 select-none font-bold transition-transform hover:-translate-y-0.5 ${className}`}
    >
      <div className={`leading-none flex items-center justify-between ${colorClass}`}>
        <span className="font-mono tracking-tighter">{card.rank}</span>
        <span className="text-xs">{suitSymbols[card.suit]}</span>
      </div>

      <div className={`text-center text-xl sm:text-2xl font-normal leading-none self-center ${colorClass}`}>
        {suitSymbols[card.suit]}
      </div>

      <div className={`leading-none flex items-center justify-between rotate-180 ${colorClass}`}>
        <span className="font-mono tracking-tighter">{card.rank}</span>
        <span className="text-xs">{suitSymbols[card.suit]}</span>
      </div>
    </div>
  );
};
