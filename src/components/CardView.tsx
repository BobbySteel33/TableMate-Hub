import React from 'react';
import { Card, Suit, Rank } from '../types/poker';

interface CardViewProps {
  card?: Card | null;
  isUnknown?: boolean;
  isFaceDown?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  fourColorDeck?: boolean;
  className?: string;
  glow?: boolean;
}

export const SUIT_SYMBOLS: Record<Suit, string> = {
  s: '♠',
  h: '♥',
  d: '♦',
  c: '♣'
};

export const CardView: React.FC<CardViewProps> = ({
  card,
  isUnknown = false,
  isFaceDown = false,
  size = 'md',
  fourColorDeck = true,
  className = '',
  glow = false
}) => {
  // Size classes with standard poker card aspect ratios (~1.4 : 1)
  // Using explicit pixel height values to avoid missing Tailwind classes (h-13, h-17, h-23, h-28 do not exist by default)
  const sizeClasses = {
    xs: 'w-[28px] h-[38px] text-[10px] rounded border overflow-hidden p-0.5',
    sm: 'w-[36px] h-[50px] text-xs rounded-md border-[1.5px] overflow-hidden p-1',
    md: 'w-[48px] h-[68px] text-sm rounded-lg border-2 overflow-hidden p-1',
    lg: 'w-[64px] h-[90px] text-base rounded-lg border-2 overflow-hidden p-1.5',
    xl: 'w-[80px] h-[112px] text-lg rounded-xl border-2 overflow-hidden p-2'
  }[size];

  // If unknown card placeholder '?'
  if (isUnknown || !card) {
    if (size === 'xs') {
      return (
        <div
          className={`inline-flex items-center justify-center font-bold select-none transition-all box-border
            bg-[#181C26] border border-[#333D50] text-gray-400 shadow-sm rounded overflow-hidden ${sizeClasses} ${className}`}
        >
          <span className="font-mono text-xs font-black text-amber-400/90">?</span>
        </div>
      );
    }

    return (
      <div
        className={`inline-flex flex-col justify-between p-1 bg-[#161922] border-2 border-[#363F52] font-extrabold select-none shadow-md transition-transform box-border rounded-lg ${sizeClasses} ${className}`}
      >
        <div className="flex justify-between items-start leading-none opacity-40 text-[0.8em]">
          <span className="font-mono font-bold text-gray-400">?</span>
        </div>
        <div className="flex justify-center items-center my-auto leading-none text-[1.4em] font-mono font-black text-amber-400">
          <span>?</span>
        </div>
        <div className="flex justify-between items-end leading-none rotate-180 opacity-40 text-[0.8em]">
          <span className="font-mono font-bold text-gray-400">?</span>
        </div>
      </div>
    );
  }

  // If face down card (sleek poker pattern back)
  if (isFaceDown) {
    return (
      <div
        className={`inline-flex items-center justify-center select-none shadow-md box-border
          bg-gradient-to-br from-indigo-900 via-blue-900 to-slate-900 border-blue-500/50 text-blue-400 ${sizeClasses} ${className}`}
      >
        <div className="w-full h-full border border-blue-400/30 rounded-[3px] flex items-center justify-center bg-blue-950/40">
          <span className="text-[11px] opacity-60">♠</span>
        </div>
      </div>
    );
  }

  // Suit colors
  let suitColorClass = 'text-gray-900';
  if (fourColorDeck) {
    switch (card.suit) {
      case 's':
        suitColorClass = 'text-slate-900'; // black
        break;
      case 'h':
        suitColorClass = 'text-red-600'; // red
        break;
      case 'd':
        suitColorClass = 'text-blue-600'; // blue
        break;
      case 'c':
        suitColorClass = 'text-emerald-700'; // green
        break;
    }
  } else {
    // Standard 2-color
    if (card.suit === 'h' || card.suit === 'd') {
      suitColorClass = 'text-red-600';
    } else {
      suitColorClass = 'text-slate-900';
    }
  }

  const symbol = SUIT_SYMBOLS[card.suit];
  const rankDisplay = card.rank === 'T' ? '10' : card.rank;

  // For tiny xs cards (top bar, library rows), avoid 3-row vertical cramping that causes text spill
  if (size === 'xs') {
    return (
      <div
        className={`inline-flex flex-col justify-between bg-white border-slate-300 font-extrabold select-none shadow-sm transition-transform box-border
          ${sizeClasses} ${suitColorClass} ${glow ? 'ring-2 ring-primary ring-offset-1 ring-offset-bg-main shadow-primary/30' : ''} ${className}`}
        title={`${card.rank} of ${card.suit}`}
      >
        <div className="flex justify-between items-center leading-none px-0.5 pt-0.5">
          <span className="font-sans font-black text-[11px]">{rankDisplay}</span>
          <span className="text-[10px]">{symbol}</span>
        </div>
        <div className="flex justify-center items-center my-auto leading-none text-[13px] pb-0.5">
          <span>{symbol}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex flex-col justify-between bg-white border-slate-300 font-extrabold select-none shadow-md transition-transform box-border
        ${sizeClasses} ${suitColorClass} ${glow ? 'ring-2 ring-primary ring-offset-1 ring-offset-bg-main shadow-primary/30' : ''} ${className}`}
      title={`${card.rank} of ${card.suit}`}
    >
      {/* Top Corner */}
      <div className="flex justify-between items-start leading-none tracking-tight">
        <span className="font-sans font-black">{rankDisplay}</span>
        <span className="text-[0.85em] font-bold">{symbol}</span>
      </div>

      {/* Center Suit */}
      <div className="flex justify-center items-center my-auto leading-none text-[1.3em]">
        <span>{symbol}</span>
      </div>

      {/* Bottom Inverted Corner */}
      <div className="flex justify-between items-end leading-none rotate-180 tracking-tight">
        <span className="font-sans font-black">{rankDisplay}</span>
        <span className="text-[0.85em] font-bold">{symbol}</span>
      </div>
    </div>
  );
};
