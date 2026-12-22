import React from 'react';
import { HandAction, Street, Position } from '../types/poker';
import {
  Check,
  PhoneCall,
  Flame,
  ArrowUpRight,
  X,
  Crown,
  DollarSign,
  CircleDot,
  Eye
} from 'lucide-react';

interface ReplayerActionTimelineProps {
  actions: HandAction[];
  currentActionIndex: number;
  onSelectAction: (index: number) => void;
  currencyMode: 'BB' | '$';
  bigBlind: number;
  effectiveStack: number;
}

export const ReplayerActionTimeline: React.FC<ReplayerActionTimelineProps> = ({
  actions,
  currentActionIndex,
  onSelectAction,
  currencyMode,
  bigBlind,
  effectiveStack
}) => {
  // Group actions by street
  const streets: Street[] = ['preflop', 'flop', 'turn', 'river'];

  const getActionIcon = (action: HandAction) => {
    switch (action.actionType) {
      case 'fold':
        return <X className="w-4 h-4 text-gray-500" />;
      case 'check':
        return <Check className="w-4 h-4 text-blue-400" />;
      case 'call':
        return <PhoneCall className="w-4 h-4 text-emerald-400" />;
      case 'bet':
        return <Flame className="w-4 h-4 text-primary" />;
      case 'raise':
        return <ArrowUpRight className="w-4 h-4 text-red-400" />;
      case 'all-in':
        return <Flame className="w-4 h-4 text-amber-400" />;
      case 'showdown':
        return <Eye className="w-4 h-4 text-amber-300" />;
      default:
        return <CircleDot className="w-4 h-4 text-gray-400" />;
    }
  };

  const formatAmount = (act: HandAction) => {
    if (act.amount <= 0) return null;
    const dollar = `$${Math.round(act.amount)}`;
    const bb = `${act.amountBB} BB`;
    return currencyMode === '$' ? dollar : bb;
  };

  const formatAmountTooltip = (act: HandAction) => {
    if (act.amount <= 0) return '';
    return `${act.amountBB} BB ($${Math.round(act.amount)})`;
  };

  const formatPotCompact = (pot: number) => {
    const dollar = `$${Math.round(pot)}`;
    const bb = `${(Math.round((pot / bigBlind) * 10) / 10).toFixed(1)} BB`;
    return currencyMode === '$' ? dollar : bb;
  };

  const formatPotFull = (pot: number) => {
    const dollar = `$${Math.round(pot)}`;
    const bb = `${(Math.round((pot / bigBlind) * 10) / 10).toFixed(1)} BB`;
    return currencyMode === '$' ? `${dollar} (${bb})` : `${bb} (${dollar})`;
  };

  return (
    <div className="flex flex-col h-full bg-[#101217] border-r border-[#222631] text-gray-200 select-none overflow-y-auto">
      
      {/* Header */}
      <div className="p-3.5 sm:p-4 border-b border-[#222631] bg-[#14171F] flex items-center justify-between">
        <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-gray-200">
          Action Timeline
        </span>
        <span className="text-[11px] sm:text-xs text-gray-400 font-mono ml-2 shrink-0">
          {actions.length} decisions
        </span>
      </div>

      {/* Street Groups */}
      <div className="p-3 space-y-4">
        {streets.map(street => {
          const streetActions = actions
            .map((a, idx) => ({ action: a, globalIndex: idx }))
            .filter(item => item.action.street === street);

          if (streetActions.length === 0) return null;

          const firstGlobalIdx = streetActions[0].globalIndex;
          const streetStartingPot =
            firstGlobalIdx > 0
              ? actions[firstGlobalIdx - 1].potAfter
              : streetActions[0].action.potAfter;

          return (
            <div key={street} className="space-y-1.5">
              
              {/* Street Header */}
              <div className="px-2 py-1 text-xs font-extrabold uppercase tracking-widest text-gray-300 flex items-center justify-between gap-2">
                <span>{street}</span>
                <span className="text-gray-400 font-mono text-[10.5px] whitespace-nowrap">
                  POT {formatPotFull(streetStartingPot)}
                </span>
              </div>

              {/* Action Rows */}
              <div className="space-y-1">
                {streetActions.map(({ action, globalIndex }) => {
                  const isActive = globalIndex === currentActionIndex;
                  const isPast = globalIndex <= currentActionIndex;
                  const amtStr = formatAmount(action);

                  return (
                    <div
                      key={action.id}
                      onClick={() => onSelectAction(globalIndex)}
                      title={`${action.description}${amtStr ? ` · ${formatAmountTooltip(action)}` : ''} · Pot: ${formatPotFull(action.potAfter)}`}
                      className={`px-2 py-1.5 rounded-lg cursor-pointer transition-all flex items-center justify-between gap-1.5 text-xs group whitespace-nowrap overflow-hidden ${
                        isActive
                          ? 'bg-[#202533] border border-primary/60 text-white shadow-sm ring-1 ring-primary/30'
                          : isPast
                          ? 'hover:bg-[#161922] text-gray-300'
                          : 'opacity-40 hover:opacity-75 text-gray-500'
                      }`}
                    >
                      {/* Left: Position & Hero indicator & Action */}
                      <div className="flex items-center space-x-1.5 min-w-0 overflow-hidden">
                        {/* Active dot */}
                        <span className={`w-1.5 h-1.5 shrink-0 rounded-full ${isActive ? 'bg-primary' : 'bg-transparent'}`} />

                        {/* Position badge */}
                        <span className="font-mono font-bold text-[11px] text-gray-300 w-7 shrink-0">
                          {action.playerName === 'Dealer' ? '—' : action.playerPosition}
                        </span>

                        {/* Hero indicator */}
                        {action.isHero && (
                          <span title="Hero" className="shrink-0">
                            <Crown className="w-3 h-3 text-amber-400" />
                          </span>
                        )}

                        {/* Action Icon & Label */}
                        <div className="flex items-center space-x-1 shrink-0">
                          {getActionIcon(action)}
                          <span className={`font-bold capitalize text-xs ${
                            action.actionType === 'bet' ? 'text-primary' :
                            action.actionType === 'raise' ? 'text-red-400' :
                            action.actionType === 'call' ? 'text-emerald-400' :
                            action.actionType === 'all-in' ? 'text-amber-400' :
                            action.actionType === 'showdown' ? 'text-amber-300' :
                            action.actionType === 'fold' ? 'text-gray-500' : 'text-gray-200'
                          }`}>
                            {action.playerName === 'Dealer'
                              ? `Deal ${action.street}`
                              : action.actionType === 'showdown'
                              ? 'Showdown'
                              : action.actionType === 'post_sb'
                              ? 'SB'
                              : action.actionType === 'post_bb'
                              ? 'BB'
                              : action.actionType.replace('_', ' ')}
                          </span>
                        </div>

                        {/* Amount */}
                        {amtStr && (
                          <span className="font-mono font-black text-white text-[11.5px] shrink-0">
                            {amtStr}
                          </span>
                        )}
                      </div>

                      {/* Right: Running Pot */}
                      <div className="font-mono text-[11px] text-gray-400 font-medium shrink-0 ml-auto pl-1 text-right">
                        {formatPotCompact(action.potAfter)}
                      </div>

                    </div>
                  );
                })}
              </div>

            </div>
          );
        })}
      </div>

    </div>
  );
};
