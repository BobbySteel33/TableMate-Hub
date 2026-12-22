import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Card,
  Street,
  Player,
  HandAction,
  Position,
  PlayerArchetype,
  StreetRangeSelection
} from '../types/poker';
import { CardView } from './CardView';
import { getAvatarForPlayer } from '../utils/avatarData';
import { getPlayerColor } from '../utils/playerColors';
import { FloatingRangeGrid, GridAnchorPosition } from './FloatingRangeGrid';
import { AvatarPickerModal } from './AvatarPickerModal';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  UserCheck,
  Trophy,
  Sparkles,
  LayoutGrid
} from 'lucide-react';

interface ReplayerTableProps {
  handNumber?: string;
  tableSize: '6-max' | '8-max' | '9-max';
  players: Player[];
  heroSeat: number;
  heroCards: [Card, Card];
  board: Card[];
  actions: HandAction[];
  currentActionIndex: number;
  onStepChange: (index: number) => void;
  selectedPlayerId: string | null;
  onSelectPlayer: (player: Player) => void;
  currencyMode: 'BB' | '$';
  bigBlind: number;
  fourColorDeck: boolean;
  showdownCards?: Record<string, [Card, Card]>;
  winners?: { name: string; position: Position; amount: number; handRankDescription?: string }[];
  showVillainCards: boolean;
  onToggleShowVillainCards: () => void;
  onUpdatePlayerAvatar?: (playerId: string, avatarId: string, archetype: PlayerArchetype) => void;
  onToggleCurrency?: () => void;
  villainStreetRanges?: Record<string, Record<Street, StreetRangeSelection>>;
  currentStreet?: Street;
  onOpenRangeMatrixModal?: () => void;
  onToggleVillainHand?: (hand: string) => void;
  highlightedHands?: Set<string> | null;
  highlightedLabel?: string | null;
}

export const ReplayerTable: React.FC<ReplayerTableProps> = ({
  handNumber,
  tableSize,
  players,
  heroSeat,
  heroCards,
  board,
  actions,
  currentActionIndex,
  onStepChange,
  selectedPlayerId,
  onSelectPlayer,
  currencyMode,
  bigBlind,
  fourColorDeck,
  showdownCards = {},
  winners = [],
  showVillainCards,
  onToggleShowVillainCards,
  onUpdatePlayerAvatar,
  onToggleCurrency,
  villainStreetRanges,
  currentStreet: propCurrentStreet,
  onOpenRangeMatrixModal,
  onToggleVillainHand,
  highlightedHands,
  highlightedLabel
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [editingAvatarPlayer, setEditingAvatarPlayer] = useState<Player | null>(null);
  const [isGridVisible, setIsGridVisible] = useState(true);
  const timerRef = useRef<any>(null);

  // Auto-show range grid when opponent is clicked
  useEffect(() => {
    if (selectedPlayerId) {
      setIsGridVisible(true);
    }
  }, [selectedPlayerId]);

  const totalSteps = actions.length;

  // Auto-playback loop
  useEffect(() => {
    if (isPlaying) {
      const interval = 1200 / playbackSpeed;
      timerRef.current = setInterval(() => {
        onStepChange(Math.min(currentActionIndex + 1, totalSteps - 1));
      }, interval);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, currentActionIndex, totalSteps, playbackSpeed, onStepChange]);

  // Pause when reaching the end
  useEffect(() => {
    if (currentActionIndex >= totalSteps - 1 && isPlaying) {
      setIsPlaying(false);
    }
  }, [currentActionIndex, totalSteps, isPlaying]);

  // Calculate state at currentActionIndex
  const activeActions = actions.slice(0, currentActionIndex + 1);
  const currentAction = actions[currentActionIndex] || null;
  const currentStreet = propCurrentStreet || currentAction?.street || 'preflop';

  // Determine current pot
  const currentPot = currentAction?.potAfter || (bigBlind * 1.5);
  const currentPotBB = Math.round((currentPot / bigBlind) * 10) / 10;

  // Selected villain details & coordinating color
  const selectedVillain = players.find(p => p.id === selectedPlayerId && !p.isHero);
  const selectedVillainColor = selectedVillain 
    ? getPlayerColor(selectedVillain, players.indexOf(selectedVillain)) 
    : '#F97316';
  const selectedVillainRange = selectedVillain && villainStreetRanges 
    ? villainStreetRanges[selectedVillain.id]?.[currentStreet] 
    : undefined;

  // Dynamic anchor position matching opponent's table quadrant/corner
  const selectedVillainAnchor: GridAnchorPosition = useMemo(() => {
    if (!selectedVillain) return 'upper-right';
    const sIdx = players.findIndex(p => p.id === selectedVillain.id);
    if (sIdx === -1) return 'upper-right';

    const heroIdx = players.findIndex(p => p.seatNumber === heroSeat);
    const offsetIdx = heroIdx >= 0 ? (sIdx - heroIdx + players.length) % players.length : sIdx;
    const angle = (Math.PI / 2) + (offsetIdx * (2 * Math.PI / players.length));

    const rx = 44;
    const ry = 41;
    const left = 50 + rx * Math.cos(angle);
    const top = 50 + ry * Math.sin(angle);

    if (left > 55) {
      if (top <= 40) return 'upper-right';
      if (top <= 65) return 'middle-right';
      return 'lower-right';
    } else if (left < 45) {
      if (top <= 40) return 'upper-left';
      if (top <= 65) return 'middle-left';
      return 'lower-left';
    } else {
      if (top <= 40) return 'top-center-offset';
      return 'upper-right';
    }
  }, [selectedVillain, players, heroSeat]);

  // Track player folded, current bet, and stack states at this step
  const playerStates: Record<number, { isFolded: boolean; currentBet: number; stack: number; lastAction?: string; isAllIn?: boolean }> = {};

  // Check which players participated in the hand (took any action or are Hero)
  const playersWithActions = new Set(actions.map(a => a.playerSeat));

  for (const p of players) {
    const isParticipant = playersWithActions.has(p.seatNumber) || p.seatNumber === heroSeat;
    playerStates[p.seatNumber] = {
      isFolded: !isParticipant, // Not in hand (e.g. sitting out) -> no cards
      currentBet: 0,
      stack: p.chipStack,
      isAllIn: false
    };
  }

  // Track chips contributed per street to calculate stack and action badges accurately
  let currentContributedStreet: Street = 'preflop';
  let streetWagers: Record<number, number> = {};

  for (const act of activeActions) {
    const pState = playerStates[act.playerSeat];
    if (!pState) continue;

    if (act.street !== currentContributedStreet) {
      currentContributedStreet = act.street;
      streetWagers = {};
    }

    const prevWager = streetWagers[act.playerSeat] || 0;
    let incremental = 0;

    if (act.actionType === 'fold') {
      pState.isFolded = true;
      pState.lastAction = 'Fold';
    } else if (act.actionType === 'check') {
      pState.lastAction = 'Check';
    } else if (act.actionType === 'call') {
      incremental = Math.max(0, act.amount - prevWager);
      streetWagers[act.playerSeat] = act.amount;
      pState.stack = Math.max(0, pState.stack - incremental);
      pState.lastAction = `Call ${currencyMode === '$' ? `$${act.amount}` : `${act.amountBB} BB`}`;
      if (act.isAllIn) {
        pState.lastAction += ' (all-in)';
        pState.isAllIn = true;
      }
    } else if (act.actionType === 'bet') {
      incremental = Math.max(0, act.amount - prevWager);
      streetWagers[act.playerSeat] = act.amount;
      pState.stack = Math.max(0, pState.stack - incremental);
      pState.lastAction = `Bet ${currencyMode === '$' ? `$${act.amount}` : `${act.amountBB} BB`}`;
      if (act.isAllIn) {
        pState.lastAction += ' (all-in)';
        pState.isAllIn = true;
      }
    } else if (act.actionType === 'raise') {
      incremental = Math.max(0, act.amount - prevWager);
      streetWagers[act.playerSeat] = act.amount;
      pState.stack = Math.max(0, pState.stack - incremental);
      pState.lastAction = `Raise to ${currencyMode === '$' ? `$${act.amount}` : `${act.amountBB} BB`}`;
      if (act.isAllIn) {
        pState.lastAction += ' (all-in)';
        pState.isAllIn = true;
      }
    } else if (act.actionType === 'all-in') {
      incremental = Math.max(0, act.amount - prevWager);
      streetWagers[act.playerSeat] = act.amount;
      pState.stack = Math.max(0, pState.stack - incremental);
      pState.lastAction = `All-In ${currencyMode === '$' ? `$${act.amount}` : `${act.amountBB} BB`}`;
      pState.isAllIn = true;
    } else if (act.actionType === 'post_sb') {
      incremental = act.amount;
      streetWagers[act.playerSeat] = act.amount;
      pState.stack = Math.max(0, pState.stack - incremental);
      pState.lastAction = `SB $${act.amount}`;
    } else if (act.actionType === 'post_bb') {
      incremental = act.amount;
      streetWagers[act.playerSeat] = act.amount;
      pState.stack = Math.max(0, pState.stack - incremental);
      pState.lastAction = `BB $${act.amount}`;
    } else if (act.actionType === 'showdown') {
      pState.lastAction = 'Shows cards';
    }

    if (act.isAllIn) {
      pState.isAllIn = true;
    }
  }

  // Active board cards at this street
  const visibleBoard: Card[] = [];
  if (currentStreet === 'flop') {
    visibleBoard.push(...board.slice(0, 3));
  } else if (currentStreet === 'turn') {
    visibleBoard.push(...board.slice(0, 4));
  } else if (currentStreet === 'river') {
    visibleBoard.push(...board.slice(0, 5));
  }

  // Undealt placeholder cards count
  const placeholderCount = Math.max(0, 5 - visibleBoard.length);

  // Compute SPR (Stack to Pot Ratio)
  const activeStacks = Object.values(playerStates)
    .filter(s => !s.isFolded && s.stack > 0)
    .map(s => s.stack);
  const minActiveStack = activeStacks.length > 0 ? Math.min(...activeStacks) : 0;
  const spr = currentPot > 0 ? (minActiveStack / currentPot).toFixed(1) : '∞';

  // Format currency
  const getDollar = (val: number) => `$${Math.round(val)}`;
  const getBB = (val: number) => `${(Math.round((val / bigBlind) * 10) / 10).toFixed(1)} BB`;

  const formatMoney = (val: number) => {
    return currencyMode === '$' ? getDollar(val) : getBB(val);
  };

  const formatSecondaryMoney = (val: number) => {
    return currencyMode === '$' ? getBB(val) : getDollar(val);
  };

  // Check if anyone folded in the current action or if all villains folded to a bet
  const activeUnfoldedPlayers = players.filter(p => !playerStates[p.seatNumber]?.isFolded);
  const isOnlyOnePlayerRemaining = activeUnfoldedPlayers.length === 1;
  const remainingPlayer = activeUnfoldedPlayers[0];

  let foldOutcomeBanner: string | null = null;
  if (currentAction?.actionType === 'fold') {
    const folderName = currentAction.playerName;
    const folderPos = currentAction.playerPosition;
    if (isOnlyOnePlayerRemaining) {
      const winnerName = remainingPlayer?.isHero ? 'Hero' : remainingPlayer?.name;
      foldOutcomeBanner = `${folderPos} folds · ${winnerName} wins ${formatMoney(currentPot)} pot`;
    } else {
      foldOutcomeBanner = `${folderPos} folds to bet`;
    }
  } else if (isOnlyOnePlayerRemaining && currentActionIndex === totalSteps - 1) {
    const winnerName = remainingPlayer?.isHero ? 'Hero' : remainingPlayer?.name;
    foldOutcomeBanner = `All folded · ${winnerName} wins ${formatMoney(currentPot)} pot`;
  }

  // Seat positioning around the oval table
  const getSeatPositionStyle = (seatIdx: number, total: number) => {
    const heroIdx = players.findIndex(p => p.seatNumber === heroSeat);
    const offsetIdx = heroIdx >= 0 ? (seatIdx - heroIdx + total) % total : seatIdx;

    const angle = (Math.PI / 2) + (offsetIdx * (2 * Math.PI / total));

    const rx = 44; // horizontal percent radius
    const ry = 41; // vertical percent radius

    const left = 50 + rx * Math.cos(angle);
    const top = 50 + ry * Math.sin(angle);

    return {
      left: `${left}%`,
      top: `${top}%`,
      transform: 'translate(-50%, -50%)'
    };
  };

  return (
    <div className="flex flex-col h-full bg-[#0D0E11] text-gray-200 select-none">
      
      {/* Table Arena - Generous sizing */}
      <div className="flex-1 relative flex items-center justify-center p-3 sm:p-5 min-h-0 overflow-hidden">
        
        {/* Outer Rail - Scaled gracefully to fit reduced middle stage */}
        <div className="relative w-full max-w-[860px] h-full max-h-[520px] aspect-[16/10] rounded-[260px] poker-table-rail p-3 sm:p-4 flex items-center justify-center border-4 border-[#1B2028] shadow-2xl">
          
          {/* Inner Oval Felt Table */}
          <div className="w-full h-full rounded-[240px] poker-table-felt border-2 border-[#2C4839] relative flex items-center justify-center overflow-visible">
            
            {/* Center Pot & Community Cards Area */}
            <div className="flex flex-col items-center justify-center space-y-2 z-10 -mt-4">
              
              {/* Community Cards (Size "md" fits cleanly without crowding seats) */}
              <div className="flex items-center space-x-1.5 p-1.5 bg-black/40 backdrop-blur-md rounded-xl border border-white/10 shadow-2xl">
                {visibleBoard.map((c, idx) => (
                  <CardView
                    key={idx}
                    card={c}
                    size="md"
                    fourColorDeck={fourColorDeck}
                    glow={idx >= 3 && ((currentStreet === 'turn' && idx === 3) || (currentStreet === 'river' && idx === 4))}
                  />
                ))}
                {Array.from({ length: placeholderCount }).map((_, idx) => (
                  <CardView key={`ph_${idx}`} isUnknown size="md" />
                ))}
              </div>

              {/* Pot & SPR Badge */}
              <div className="flex items-center space-x-2.5">
                <button
                  type="button"
                  onClick={() => onToggleCurrency?.()}
                  title="Click to toggle currency between $ and BB"
                  className="px-5 py-2 bg-[#101318]/95 border border-[#333A4A] hover:border-orange-500/60 rounded-full shadow-xl flex items-center space-x-2 text-sm font-extrabold transition-all group cursor-pointer"
                >
                  <span className="text-gray-400 group-hover:text-orange-400 uppercase tracking-widest text-xs transition-colors">POT</span>
                  <span className="text-white font-mono text-base sm:text-lg">{formatMoney(currentPot)}</span>
                  <span className="text-gray-400 font-mono text-xs font-semibold">({formatSecondaryMoney(currentPot)})</span>
                </button>
                <div className="px-3 py-1.5 bg-black/50 border border-white/15 rounded-full text-xs font-mono font-bold text-gray-300">
                  SPR {spr}
                </div>
              </div>

              {/* Dynamic Fold Outcome Banner */}
              {foldOutcomeBanner && (
                <div className="px-3.5 py-1 bg-emerald-950/95 border border-emerald-500/70 rounded-full text-emerald-300 text-xs sm:text-[13px] font-bold shadow-xl animate-in fade-in zoom-in-95 flex items-center space-x-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{foldOutcomeBanner}</span>
                </div>
              )}

              {/* Winner Announcement if River Showdown reached without fold */}
              {!foldOutcomeBanner && currentActionIndex === totalSteps - 1 && winners.length > 0 && (() => {
                // Defensive deduplication by winner name (handles any legacy duplicate entries)
                const uniqueMap = new Map<string, typeof winners[number]>();
                for (const w of winners) {
                  const key = w.name.trim().toLowerCase();
                  const existing = uniqueMap.get(key);
                  if (!existing) {
                    uniqueMap.set(key, w);
                  } else if (!existing.handRankDescription && w.handRankDescription) {
                    uniqueMap.set(key, { ...existing, handRankDescription: w.handRankDescription, amount: Math.max(existing.amount, w.amount) });
                  }
                }
                const uniqueWinners = Array.from(uniqueMap.values());
                const isSplit = uniqueWinners.length > 1;
                const heroWonShowdown = uniqueWinners.some(
                  w => w.name.toLowerCase() === 'hero' || w.name.toLowerCase().includes('you')
                );
                const bannerStyle = isSplit
                  ? 'bg-amber-950/95 border-amber-500/70 text-amber-200'
                  : heroWonShowdown
                  ? 'bg-emerald-950/95 border-emerald-500/70 text-emerald-300'
                  : 'bg-rose-950/95 border-rose-500/70 text-rose-200';
                const labelText = isSplit
                  ? `Split pot (${uniqueWinners.map(w => w.name).join(' & ')}) · ${formatMoney(uniqueWinners[0].amount)} each${
                      uniqueWinners[0].handRankDescription ? ` (${uniqueWinners[0].handRankDescription})` : ''
                    }`
                  : `${uniqueWinners[0].name} wins ${formatMoney(uniqueWinners[0].amount)}${
                      uniqueWinners[0].handRankDescription ? ` (${uniqueWinners[0].handRankDescription})` : ''
                    }`;

                return (
                  <div className={`px-3.5 py-1 border rounded-full text-xs sm:text-[13px] font-bold shadow-xl flex items-center space-x-1.5 ${bannerStyle}`}>
                    <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{labelText}</span>
                  </div>
                );
              })()}

            </div>

            {/* Player Seats positioned around ellipse */}
            {players.map((player, idx) => {
              const pState = playerStates[player.seatNumber] || { isFolded: false, currentBet: 0, stack: player.chipStack };
              const isHero = player.seatNumber === heroSeat;
              const isSelected = selectedPlayerId === player.id;
              const isCurrentTurn = currentAction?.playerSeat === player.seatNumber;
              const seatPosStyle = getSeatPositionStyle(idx, players.length);
              const isButton = player.position === 'BTN';
              const playerColor = getPlayerColor(player, idx);

              // Avatar
              const avatar = getAvatarForPlayer(player.name, player.archetype, player.avatarSeed);

              // Cards display logic:
              // - Hero cards: always visible
              // - Villain cards: ONLY visible if showVillainCards is TRUE! Otherwise face-down cards!
              const knownCards = player.cards || showdownCards[player.name] || showdownCards[player.position];
              const shouldRevealVillain = showVillainCards && knownCards;

              return (
                <div
                  key={player.id}
                  style={seatPosStyle}
                  onClick={() => onSelectPlayer(player)}
                  className={`absolute z-20 flex flex-col items-center cursor-pointer transition-all duration-300 group ${
                    pState.isFolded ? 'opacity-35 grayscale' : 'opacity-100'
                  }`}
                >
                  {/* Action Badge Floating above seat */}
                  {pState.lastAction && !pState.isFolded && (
                    <div className="mb-2 px-3 py-1 bg-black/95 border border-white/25 text-white font-bold text-xs rounded-full shadow-xl font-mono animate-in fade-in">
                      {pState.lastAction}
                    </div>
                  )}

                  {/* Hole Cards: Size "md" fanned cleanly with slight overlap */}
                  {!pState.isFolded && (
                    <div className="flex -space-x-2.5 -mb-3 z-30 transition-transform group-hover:scale-105 shadow-2xl">
                      {isHero ? (
                        <>
                          <CardView card={heroCards[0]} size="md" fourColorDeck={fourColorDeck} />
                          <CardView card={heroCards[1]} size="md" fourColorDeck={fourColorDeck} />
                        </>
                      ) : shouldRevealVillain ? (
                        <>
                          <CardView card={knownCards![0]} size="md" fourColorDeck={fourColorDeck} />
                          <CardView card={knownCards![1]} size="md" fourColorDeck={fourColorDeck} />
                        </>
                      ) : (
                        <>
                          <CardView isUnknown size="md" />
                          <CardView isUnknown size="md" />
                        </>
                      )}
                    </div>
                  )}

                  {/* Seat Avatar & Info Capsule */}
                  <div
                    style={isSelected ? {
                      borderColor: playerColor,
                      boxShadow: `0 0 16px ${playerColor}66, inset 0 0 8px ${playerColor}22`
                    } : undefined}
                    className={`relative w-26 sm:w-28 p-1.5 rounded-xl flex flex-col items-center border transition-all shadow-2xl ${
                      isSelected
                        ? 'bg-[#181B24] scale-105'
                        : isCurrentTurn
                        ? 'bg-[#181C26] border-amber-400 ring-2 ring-amber-400/40'
                        : 'bg-[#12141C]/95 border-[#2E3445] hover:border-gray-400'
                    }`}
                  >
                    {/* Dealer Button Badge */}
                    {isButton && (
                      <div className="absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full bg-white text-slate-900 font-black text-[11px] flex items-center justify-center border-2 border-slate-900 shadow-lg">
                        D
                      </div>
                    )}

                    {/* Avatar Icon with Click-to-Change */}
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingAvatarPlayer(player);
                      }}
                      title="Click to assign avatar & archetype"
                      className={`w-8 h-8 rounded-lg bg-gradient-to-br ${avatar.bgGradient} flex items-center justify-center text-base shadow-inner border border-white/20 mb-1 hover:scale-110 transition cursor-pointer`}
                    >
                      {avatar.iconSymbol}
                    </div>

                    {/* Position & Name */}
                    <div className="flex items-center space-x-1 max-w-full">
                      <span
                        style={isSelected ? {
                          backgroundColor: `${playerColor}25`,
                          color: playerColor,
                          borderColor: `${playerColor}60`
                        } : undefined}
                        className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-[#222838] text-primary border border-transparent"
                      >
                        {player.position}
                      </span>
                      <span className="text-xs font-bold text-gray-200 truncate">
                        {isHero ? 'YOU' : player.name}
                      </span>
                    </div>

                    {/* Archetype Label */}
                    {!isHero && (
                      <span className="text-[9px] font-bold text-gray-400 uppercase tracking-tight">
                        {player.archetype || avatar.label}
                      </span>
                    )}

                    {/* Live Stack */}
                    <div className="flex flex-col items-center mt-0.5">
                      <div className="font-mono text-xs sm:text-sm font-extrabold text-emerald-400 leading-tight">
                        {formatMoney(pState.stack)}
                      </div>
                      <div className="font-mono text-[9.5px] font-bold text-gray-400 leading-tight">
                        {formatSecondaryMoney(pState.stack)}
                      </div>
                    </div>
                  </div>

                </div>
              );
            })}

          </div>
        </div>

        {/* Floating 13x13 Range Grid in Dynamic Quadrant/Corner near Selected Opponent */}
        {isGridVisible && selectedVillain && (
          <FloatingRangeGrid
            player={selectedVillain}
            playerColor={selectedVillainColor}
            streetRange={selectedVillainRange}
            deadCards={[...heroCards, ...visibleBoard]}
            currentStreet={currentStreet}
            anchorPosition={selectedVillainAnchor}
            highlightedHands={highlightedHands}
            highlightedLabel={highlightedLabel}
            onClose={() => setIsGridVisible(false)}
            onOpenMatrixModal={onOpenRangeMatrixModal}
            onToggleHand={onToggleVillainHand}
          />
        )}
      </div>

      {/* Playback Controls & Settings Bar */}
      <div className="px-4 sm:px-6 py-3 bg-[#12141A] border-t border-[#222631] flex flex-wrap gap-2 items-center justify-between">
        
        {/* Left: Quick Street Jump Buttons */}
        <div className="flex items-center space-x-1 shrink-0">
          {(['preflop', 'flop', 'turn', 'river'] as Street[]).map(st => {
            const firstActionIndex = actions.findIndex(a => a.street === st);
            const isAvailable = firstActionIndex >= 0;
            const isCurrent = currentStreet === st;

            return (
              <button
                key={st}
                disabled={!isAvailable}
                onClick={() => isAvailable && onStepChange(firstActionIndex)}
                className={`px-2.5 sm:px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-lg border transition ${
                  isCurrent
                    ? 'bg-primary border-primary text-white shadow-sm'
                    : isAvailable
                    ? 'bg-[#181B24] border-[#292F3E] text-gray-400 hover:text-white hover:bg-[#202533]'
                    : 'bg-[#12141A] border-transparent text-gray-600 cursor-not-allowed'
                }`}
              >
                {st}
              </button>
            );
          })}
        </div>

        {/* Center: Playback Buttons & Timeline Scrubber */}
        <div className="flex items-center space-x-2 sm:space-x-2.5">
          
          <button
            onClick={() => onStepChange(0)}
            title="Jump to Start"
            className="p-1.5 rounded-lg bg-[#181B24] border border-[#2B303E] text-gray-400 hover:text-white transition"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            onClick={() => onStepChange(Math.max(0, currentActionIndex - 1))}
            title="Step Back"
            className="p-1.5 rounded-lg bg-[#181B24] border border-[#2B303E] text-gray-400 hover:text-white transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Primary Orange Play/Pause Button */}
          <button
            onClick={() => setIsPlaying(prev => !prev)}
            className="w-12 h-9 rounded-xl bg-primary hover:bg-primary-hover active:scale-95 text-white flex items-center justify-center shadow-lg shadow-orange-950/40 transition"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white ml-0.5" />}
          </button>

          <button
            onClick={() => onStepChange(Math.min(totalSteps - 1, currentActionIndex + 1))}
            title="Step Forward"
            className="p-1.5 rounded-lg bg-[#181B24] border border-[#2B303E] text-gray-400 hover:text-white transition"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            onClick={() => onStepChange(totalSteps - 1)}
            title="Jump to End"
            className="p-1.5 rounded-lg bg-[#181B24] border border-[#2B303E] text-gray-400 hover:text-white transition"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          {/* Step counter */}
          <span className="text-xs font-mono text-gray-400 ml-1.5 hidden sm:inline">
            {currentActionIndex + 1} / {totalSteps}
          </span>

          {/* Timeline Scrubber */}
          <input
            type="range"
            min="0"
            max={Math.max(0, totalSteps - 1)}
            value={currentActionIndex}
            onChange={e => onStepChange(Number(e.target.value))}
            className="w-20 sm:w-28 md:w-32 h-1.5 bg-[#252A37] rounded-lg appearance-none cursor-pointer accent-primary ml-1"
          />

        </div>

        {/* Right: Show/Hide Villain Cards & Playback Speed */}
        <div className="flex items-center space-x-2 shrink-0">
          
          {/* Button to toggle seeing villain's holdings */}
          <button
            onClick={onToggleShowVillainCards}
            className={`flex items-center space-x-1.5 px-3 py-1 text-xs font-bold rounded-lg border transition ${
              showVillainCards
                ? 'bg-primary/20 border-primary text-primary shadow-sm'
                : 'bg-[#181B24] border-[#292F3E] text-gray-400 hover:text-white'
            }`}
            title="Toggle showing villain hole cards (when available in hand history)"
          >
            {showVillainCards ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{showVillainCards ? 'Villains Shown' : 'Reveal Villains'}</span>
          </button>

          {/* Opponent Range Grid Toggle Button */}
          {selectedVillain && (
            <button
              onClick={() => setIsGridVisible(prev => !prev)}
              style={isGridVisible ? {
                borderColor: selectedVillainColor,
                backgroundColor: `${selectedVillainColor}20`,
                color: selectedVillainColor,
                boxShadow: `0 0 10px ${selectedVillainColor}40`
              } : undefined}
              className={`flex items-center space-x-1.5 px-3 py-1 text-xs font-bold rounded-lg border transition ${
                isGridVisible
                  ? ''
                  : 'bg-[#181B24] border-[#292F3E] text-gray-400 hover:text-white'
              }`}
              title="Toggle floating opponent 13x13 range grid on table"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Range Grid</span>
            </button>
          )}

          {/* Speed Toggle */}
          <div className="flex items-center space-x-1">
            {[0.5, 1, 2].map(speed => (
              <button
                key={speed}
                onClick={() => setPlaybackSpeed(speed)}
                className={`px-2 py-0.5 text-xs font-mono rounded border transition ${
                  playbackSpeed === speed
                    ? 'bg-primary/20 border-primary text-primary font-bold'
                    : 'bg-[#181B24] border-[#292F3E] text-gray-400 hover:text-white'
                }`}
              >
                {speed}x
              </button>
            ))}
          </div>

        </div>

      </div>

      {/* Avatar Picker Modal */}
      <AvatarPickerModal
        isOpen={!!editingAvatarPlayer}
        onClose={() => setEditingAvatarPlayer(null)}
        player={editingAvatarPlayer}
        onSaveAvatar={(pId, aId, arch) => {
          if (onUpdatePlayerAvatar) {
            onUpdatePlayerAvatar(pId, aId, arch);
          }
        }}
      />

    </div>
  );
};
