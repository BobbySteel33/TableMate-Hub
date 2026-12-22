import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  HandRecord,
  Player,
  Street,
  Card,
  MatrixActionType,
  StreetRangeSelection
} from '../types/poker';
import { ReplayerTable } from './ReplayerTable';
import { ReplayerActionTimeline } from './ReplayerActionTimeline';
import { StreetNarrowingPanel } from './StreetNarrowingPanel';
import { EquityDrawer, StreetEquityData } from './EquityDrawer';
import { RangeMatrixModal } from './RangeMatrixModal';
import { CardView } from './CardView';
import { calculateEquity } from '../utils/equityEngine';
import {
  applyNarrowingToCombos,
  expandMatrixWeightsToComboWeights,
  summarizeComboWeightsToMatrixWeights
} from '../utils/narrowingEngine';
import {
  PRESET_LIBRARY,
  RangePreset,
  HAND_MAP,
  comboToString,
  isComboBlocked,
  formatRangeToString,
  comboStringToMatrixName
} from '../utils/rangeMatrixUtils';
import {
  ChevronLeft,
  Tag,
  FileText,
  Sliders,
  TrendingUp,
  RotateCcw,
  Sparkles,
  Layers,
  Trash2,
  FlaskConical,
  Settings as SettingsIcon
} from 'lucide-react';

interface InteractiveReplayerProps {
  hand: HandRecord;
  onBackToLibrary: () => void;
  onUpdateHand: (updatedHand: HandRecord) => void;
  onDeleteHand?: (handId: string) => void;
  onCloneInBuilder?: () => void;
  currencyMode: 'BB' | '$';
  fourColorDeck: boolean;
  customPresets: RangePreset[];
  onSaveCustomPreset: (preset: RangePreset) => void;
}

export const InteractiveReplayer: React.FC<InteractiveReplayerProps> = ({
  hand,
  onBackToLibrary,
  onUpdateHand,
  onDeleteHand,
  onCloneInBuilder,
  currencyMode,
  fourColorDeck,
  customPresets,
  onSaveCustomPreset
}) => {
  const [currentActionIndex, setCurrentActionIndex] = useState(0);
  const [currentCurrencyMode, setCurrentCurrencyMode] = useState<'BB' | '$'>(currencyMode);
  const [activeRightTab, setActiveRightTab] = useState<'range' | 'equity' | 'notes'>('range');
  const [equityMode, setEquityMode] = useState<'range' | 'cards'>('range');
  const [showVillainCards, setShowVillainCards] = useState<boolean>(false);
  const [isMatrixModalOpen, setIsMatrixModalOpen] = useState(false);
  const [handNotes, setHandNotes] = useState(hand.notes || '');
  const [newTagInput, setNewTagInput] = useState('');
  const [isAddingTag, setIsAddingTag] = useState(false);

  // Hovered narrowing category/bucket to light up specific combos on floating grid
  const [hoveredBucket, setHoveredBucket] = useState<{
    label: string;
    combos: string[];
  } | null>(null);

  const hoveredMatrixHandNames = useMemo(() => {
    if (!hoveredBucket || !hoveredBucket.combos || hoveredBucket.combos.length === 0) {
      return null;
    }
    const set = new Set<string>();
    for (const c of hoveredBucket.combos) {
      set.add(comboStringToMatrixName(c));
    }
    return set;
  }, [hoveredBucket]);

  const handleUpdatePlayerAvatar = (playerId: string, avatarId: string, archetype: any) => {
    const updatedPlayers = hand.players.map(p => {
      if (p.id === playerId) {
        return { ...p, avatarSeed: avatarId, archetype };
      }
      return p;
    });
    const updatedHand = { ...hand, players: updatedPlayers };
    onUpdateHand(updatedHand);
  };

  // Active villains (players other than Hero)
  const villains = useMemo(() => {
    return hand.players.filter(p => !p.isHero);
  }, [hand.players]);

  // Default to the primary opponent who stayed in the hand furthest (e.g., reached showdown / didn't fold)
  const defaultVillainId = useMemo(() => {
    if (villains.length === 0) return '';
    const foldedSeats = new Set<number>();
    const lastActionIndexBySeat: Record<number, number> = {};
    hand.actions.forEach((act, idx) => {
      if (act.playerName === 'Dealer') return;
      lastActionIndexBySeat[act.playerSeat] = idx;
      if (act.actionType === 'fold') foldedSeats.add(act.playerSeat);
    });

    // Prefer an unfolded villain who has showdown cards or acted latest
    const unfoldedVillains = villains.filter(
      v => !foldedSeats.has(v.seatNumber) && lastActionIndexBySeat[v.seatNumber] !== undefined
    );
    if (unfoldedVillains.length > 0) {
      unfoldedVillains.sort(
        (a, b) => (lastActionIndexBySeat[b.seatNumber] ?? -1) - (lastActionIndexBySeat[a.seatNumber] ?? -1)
      );
      return unfoldedVillains[0].id;
    }

    // Fallback to villain with showdown cards
    const showdownVillain = villains.find(
      v => v.cards || hand.showdownCards?.[v.name] || hand.showdownCards?.[v.position]
    );
    if (showdownVillain) return showdownVillain.id;

    return villains[0].id;
  }, [villains, hand.actions, hand.showdownCards]);

  const [selectedVillainId, setSelectedVillainId] = useState<string>(defaultVillainId);

  const selectedVillain = useMemo(() => {
    return hand.players.find(p => p.id === selectedVillainId) || villains[0] || null;
  }, [hand.players, selectedVillainId, villains]);

  // Current action & street
  const currentAction = hand.actions[currentActionIndex] || hand.actions[0] || null;
  const currentStreet: Street = currentAction?.street || 'preflop';

  // Clear highlighted bucket on street or villain change
  useEffect(() => {
    setHoveredBucket(null);
  }, [currentStreet, selectedVillainId]);

  // Visible board cards at current street
  const visibleBoard = useMemo(() => {
    if (currentStreet === 'preflop') return [];
    if (currentStreet === 'flop') return hand.board.slice(0, 3);
    if (currentStreet === 'turn') return hand.board.slice(0, 4);
    return hand.board.slice(0, 5);
  }, [currentStreet, hand.board]);

  // Dead cards for equity and range matrix: Hero cards + visible board cards
  const deadCards = useMemo(() => {
    return [...hand.heroCards, ...visibleBoard];
  }, [hand.heroCards, visibleBoard]);

  const STREET_ORDER: Street[] = ['preflop', 'flop', 'turn', 'river'];

  const getBoardForStreet = (street: Street): Card[] => {
    if (street === 'preflop') return [];
    if (street === 'flop') return hand.board.slice(0, 3);
    if (street === 'turn') return hand.board.slice(0, 4);
    return hand.board.slice(0, 5);
  };

  // Maintain street-by-street range assignments for villains with exact per-combo weights
  const [villainStreetRanges, setVillainStreetRanges] = useState<Record<string, Record<Street, StreetRangeSelection>>>(() => {
    const buildStreetChain = (
      pfWeights: Record<string, number>,
      savedRanges?: Partial<Record<Street, StreetRangeSelection>>
    ): Record<Street, StreetRangeSelection> => {
      const pfDead = [...hand.heroCards];
      const pfComboWeights = expandMatrixWeightsToComboWeights(pfWeights, pfDead);
      const pfSaved = savedRanges?.preflop;
      const pf: StreetRangeSelection = {
        rangeStr: formatRangeToString(pfWeights),
        weights: { ...pfWeights },
        baseWeights: { ...pfWeights },
        comboWeights: pfComboWeights,
        baseComboWeights: { ...pfComboWeights },
        actionTypes: pfSaved?.actionTypes,
        notes: pfSaved?.notes,
        narrowingBuckets: {}
      };

      const chain: Record<Street, StreetRangeSelection> = {
        preflop: pf,
        flop: { rangeStr: pf.rangeStr, weights: { ...pfWeights }, narrowingBuckets: {} },
        turn: { rangeStr: pf.rangeStr, weights: { ...pfWeights }, narrowingBuckets: {} },
        river: { rangeStr: pf.rangeStr, weights: { ...pfWeights }, narrowingBuckets: {} }
      };

      for (let i = 1; i < STREET_ORDER.length; i++) {
        const st = STREET_ORDER[i];
        const prevSt = STREET_ORDER[i - 1];
        const savedSt = savedRanges?.[st];
        const stBoard = getBoardForStreet(st);
        const stDead = [...hand.heroCards, ...stBoard];

        // If already saved with exact comboWeights, preserve directly; otherwise rebuild cleanly from predecessor
        if (savedSt?.comboWeights && Object.keys(savedSt.comboWeights).length > 0) {
          chain[st] = {
            ...savedSt,
            baseWeights: savedSt.baseWeights || { ...chain[prevSt].weights },
            baseComboWeights: savedSt.baseComboWeights || { ...(chain[prevSt].comboWeights || {}) },
            narrowingBuckets: savedSt.narrowingBuckets || {}
          };
          continue;
        }

        const incomingWeights = { ...chain[prevSt].weights };
        const incomingCombos = { ...(chain[prevSt].comboWeights || {}) };
        const buckets = savedSt?.narrowingBuckets || {};
        const hasDisabled = Object.values(buckets).some(val => val === false);

        if (hasDisabled && stBoard.length >= 3) {
          const { comboWeights, matrixWeights } = applyNarrowingToCombos(
            incomingWeights,
            stBoard,
            stDead,
            buckets,
            incomingCombos
          );
          chain[st] = {
            ...savedSt,
            rangeStr: formatRangeToString(matrixWeights),
            weights: matrixWeights,
            baseWeights: incomingWeights,
            comboWeights,
            baseComboWeights: incomingCombos,
            narrowingBuckets: buckets
          };
        } else {
          // Filter dead cards from incoming combos for this street
          const aliveIncomingCombos = { ...incomingCombos };
          const matrixWeights = summarizeComboWeightsToMatrixWeights(aliveIncomingCombos, stDead);
          chain[st] = {
            ...savedSt,
            rangeStr: formatRangeToString(matrixWeights),
            weights: matrixWeights,
            baseWeights: incomingWeights,
            comboWeights: aliveIncomingCombos,
            baseComboWeights: incomingCombos,
            narrowingBuckets: buckets
          };
        }
      }

      return chain;
    };

    const initial: Record<string, Record<Street, StreetRangeSelection>> = {};
    for (const v of villains) {
      const saved = hand.villainRanges?.[v.id];
      if (saved && saved.preflop) {
        initial[v.id] = buildStreetChain(saved.preflop.weights, saved);
        continue;
      }

      // Default preflop weights from preset (e.g. BTN or Live Cash)
      const defaultPreset = PRESET_LIBRARY.find(p => p.name === v.position) || PRESET_LIBRARY[2];
      const pWeights: Record<string, number> = {};
      defaultPreset.hands.forEach(h => { pWeights[h] = 100; });
      initial[v.id] = buildStreetChain(pWeights);
    }
    return initial;
  });

  const villainStreetRangesRef = useRef(villainStreetRanges);
  villainStreetRangesRef.current = villainStreetRanges;

  // Cascade a street's updated combo weights forward through all subsequent streets (preflop -> flop -> turn -> river)
  const cascadeVillainStreetRanges = (
    existingVillainRanges: Record<Street, StreetRangeSelection>,
    fromStreet: Street,
    updatedFromStreet: StreetRangeSelection
  ): Record<Street, StreetRangeSelection> => {
    const updated: Record<Street, StreetRangeSelection> = {
      ...existingVillainRanges,
      [fromStreet]: updatedFromStreet
    };

    const startIdx = STREET_ORDER.indexOf(fromStreet);
    for (let i = startIdx + 1; i < STREET_ORDER.length; i++) {
      const nextStreet = STREET_ORDER[i];
      const prevStreet = STREET_ORDER[i - 1];
      const incomingWeights = { ...(updated[prevStreet]?.weights || {}) };
      const incomingCombos = {
        ...(updated[prevStreet]?.comboWeights ||
          expandMatrixWeightsToComboWeights(incomingWeights, hand.heroCards))
      };
      const existingNext = updated[nextStreet] || { rangeStr: '', weights: {}, narrowingBuckets: {} };
      const nextBuckets = existingNext.narrowingBuckets || {};
      const hasDisabledBucket = Object.values(nextBuckets).some(val => val === false);
      const nextBoard = getBoardForStreet(nextStreet);
      const nextDeadCards = [...hand.heroCards, ...nextBoard];

      let nextComboWeights: Record<string, number>;
      let nextMatrixWeights: Record<string, number>;

      if (hasDisabledBucket && nextBoard.length >= 3) {
        const res = applyNarrowingToCombos(
          incomingWeights,
          nextBoard,
          nextDeadCards,
          nextBuckets,
          incomingCombos
        );
        nextComboWeights = res.comboWeights;
        nextMatrixWeights = res.matrixWeights;
      } else {
        nextComboWeights = { ...incomingCombos };
        nextMatrixWeights = summarizeComboWeightsToMatrixWeights(nextComboWeights, nextDeadCards);
      }

      updated[nextStreet] = {
        ...existingNext,
        baseWeights: { ...incomingWeights },
        baseComboWeights: { ...incomingCombos },
        weights: nextMatrixWeights,
        comboWeights: nextComboWeights,
        rangeStr: formatRangeToString(nextMatrixWeights)
      };
    }

    return updated;
  };

  // Update local range state and persist onto the hand record in storage
  const commitVillainRanges = (
    updater: (
      prev: Record<string, Record<Street, StreetRangeSelection>>
    ) => Record<string, Record<Street, StreetRangeSelection>>
  ) => {
    const next = updater(villainStreetRangesRef.current);
    villainStreetRangesRef.current = next;
    setVillainStreetRanges(next);
    onUpdateHand({ ...hand, villainRanges: next });
  };

  // Current selected villain's active range data for current street
  const activeVillainRange = useMemo(() => {
    if (!selectedVillain) {
      return {
        weights: {},
        baseWeights: {},
        comboWeights: undefined,
        baseComboWeights: undefined,
        bucketState: {},
        actionTypes: {},
        notes: ''
      };
    }
    const vRanges = villainStreetRanges[selectedVillain.id];
    const sRange = vRanges?.[currentStreet];
    return {
      weights: sRange?.weights || {},
      baseWeights: sRange?.baseWeights || sRange?.weights || {},
      comboWeights: sRange?.comboWeights,
      baseComboWeights: sRange?.baseComboWeights || sRange?.comboWeights,
      bucketState: sRange?.narrowingBuckets || {},
      actionTypes: sRange?.actionTypes || {},
      notes: sRange?.notes || ''
    };
  }, [selectedVillain, villainStreetRanges, currentStreet]);

  // Calculate live equities across all 4 streets
  const streetEquities: StreetEquityData = useMemo(() => {
    // If exact cards mode and showdown cards exist
    const villainCards = selectedVillain?.cards || (hand.showdownCards && Object.values(hand.showdownCards)[0]);

    if (equityMode === 'cards' && villainCards) {
      const pfEq = calculateEquity(hand.heroCards, [], { exactCards: villainCards });
      const flEq = calculateEquity(hand.heroCards, hand.board.slice(0, 3), { exactCards: villainCards });
      const tuEq = calculateEquity(hand.heroCards, hand.board.slice(0, 4), { exactCards: villainCards });
      const rvEq = calculateEquity(hand.heroCards, hand.board.slice(0, 5), { exactCards: villainCards });
      return {
        preflop: pfEq.heroEquity,
        flop: flEq.heroEquity,
        turn: tuEq.heroEquity,
        river: rvEq.heroEquity
      };
    }

    // Range mode (using exact per-combo weights when available)
    const vRanges = selectedVillain ? villainStreetRanges[selectedVillain.id] : null;

    const pfWeights = vRanges?.preflop?.weights || {};
    const flWeights = vRanges?.flop?.weights || pfWeights;
    const tuWeights = vRanges?.turn?.weights || flWeights;
    const rvWeights = vRanges?.river?.weights || tuWeights;

    const pfCombos = vRanges?.preflop?.comboWeights;
    const flCombos = vRanges?.flop?.comboWeights || pfCombos;
    const tuCombos = vRanges?.turn?.comboWeights || flCombos;
    const rvCombos = vRanges?.river?.comboWeights || tuCombos;

    const pfEq = calculateEquity(hand.heroCards, [], { rangeWeights: pfWeights, comboWeights: pfCombos }, 1200);
    const flEq = calculateEquity(hand.heroCards, hand.board.slice(0, 3), { rangeWeights: flWeights, comboWeights: flCombos }, 1000);
    const tuEq = calculateEquity(hand.heroCards, hand.board.slice(0, 4), { rangeWeights: tuWeights, comboWeights: tuCombos }, 1000);
    const rvEq = calculateEquity(hand.heroCards, hand.board.slice(0, 5), { rangeWeights: rvWeights, comboWeights: rvCombos }, 1000);

    return {
      preflop: pfEq.heroEquity,
      flop: flEq.heroEquity,
      turn: tuEq.heroEquity,
      river: rvEq.heroEquity
    };
  }, [hand.heroCards, hand.board, hand.showdownCards, selectedVillain, villainStreetRanges, equityMode]);

  // Current active hero equity
  const currentHeroEquity = streetEquities[currentStreet];

  // Narrowing bucket toggles
  const handleToggleBucket = (bucketId: string) => {
    if (!selectedVillain) return;

    commitVillainRanges(prev => {
      const vId = selectedVillain.id;
      const curStreetData = prev[vId]?.[currentStreet] || { weights: {}, rangeStr: '', narrowingBuckets: {} };
      const curBuckets = { ...(curStreetData.narrowingBuckets || {}) };
      const nextVal = curBuckets[bucketId] === undefined ? false : !curBuckets[bucketId];
      curBuckets[bucketId] = nextVal;

      const prevStreetObj = currentStreet === 'flop'
        ? prev[vId]?.preflop
        : currentStreet === 'turn'
        ? prev[vId]?.flop
        : prev[vId]?.turn;

      const streetBaseWeights = curStreetData.baseWeights || prevStreetObj?.weights || curStreetData.weights;
      const streetBaseCombos =
        curStreetData.baseComboWeights ||
        prevStreetObj?.comboWeights ||
        expandMatrixWeightsToComboWeights(streetBaseWeights, deadCards);

      const { comboWeights, matrixWeights } = applyNarrowingToCombos(
        streetBaseWeights,
        visibleBoard,
        deadCards,
        curBuckets,
        streetBaseCombos
      );

      const newStreetData: StreetRangeSelection = {
        ...curStreetData,
        baseWeights: { ...streetBaseWeights },
        baseComboWeights: { ...streetBaseCombos },
        weights: matrixWeights,
        comboWeights,
        narrowingBuckets: curBuckets,
        rangeStr: formatRangeToString(matrixWeights)
      };

      return {
        ...prev,
        [vId]: cascadeVillainStreetRanges(prev[vId], currentStreet, newStreetData)
      };
    });
  };

  const handleSetBucketStates = (newBucketStates: Record<string, boolean>) => {
    if (!selectedVillain) return;

    commitVillainRanges(prev => {
      const vId = selectedVillain.id;
      const curStreetData = prev[vId]?.[currentStreet] || { weights: {}, rangeStr: '', narrowingBuckets: {} };

      const prevStreetObj = currentStreet === 'flop'
        ? prev[vId]?.preflop
        : currentStreet === 'turn'
        ? prev[vId]?.flop
        : prev[vId]?.turn;

      const streetBaseWeights = curStreetData.baseWeights || prevStreetObj?.weights || curStreetData.weights;
      const streetBaseCombos =
        curStreetData.baseComboWeights ||
        prevStreetObj?.comboWeights ||
        expandMatrixWeightsToComboWeights(streetBaseWeights, deadCards);

      const { comboWeights, matrixWeights } = applyNarrowingToCombos(
        streetBaseWeights,
        visibleBoard,
        deadCards,
        newBucketStates,
        streetBaseCombos
      );

      const newStreetData: StreetRangeSelection = {
        ...curStreetData,
        baseWeights: { ...streetBaseWeights },
        baseComboWeights: { ...streetBaseCombos },
        weights: matrixWeights,
        comboWeights,
        narrowingBuckets: newBucketStates,
        rangeStr: formatRangeToString(matrixWeights)
      };

      return {
        ...prev,
        [vId]: cascadeVillainStreetRanges(prev[vId], currentStreet, newStreetData)
      };
    });
  };

  const handleSaveRangeFromMatrix = (
    newWeights: Record<string, number>,
    actionTypes: Record<string, MatrixActionType>,
    notes: string
  ) => {
    if (!selectedVillain) return;

    commitVillainRanges(prev => {
      const vId = selectedVillain.id;
      const curStreetData = prev[vId]?.[currentStreet] || { weights: {}, rangeStr: '' };
      const expandedCombos = expandMatrixWeightsToComboWeights(newWeights, deadCards);
      const updatedStreetData: StreetRangeSelection = {
        ...curStreetData,
        weights: { ...newWeights },
        baseWeights: { ...newWeights },
        comboWeights: expandedCombos,
        baseComboWeights: { ...expandedCombos },
        actionTypes,
        notes,
        narrowingBuckets: {},
        rangeStr: formatRangeToString(newWeights)
      };

      return {
        ...prev,
        [vId]: cascadeVillainStreetRanges(prev[vId], currentStreet, updatedStreetData)
      };
    });
  };

  const handleToggleVillainHand = (handName: string) => {
    if (!selectedVillain) return;

    commitVillainRanges(prev => {
      const vId = selectedVillain.id;
      const curStreetData = prev[vId]?.[currentStreet] || { weights: {}, rangeStr: '' };
      const currentVal = curStreetData.weights[handName] || 0;
      const handInfo = HAND_MAP[handName];

      const nextBaseWeights = { ...(curStreetData.baseWeights || curStreetData.weights) };
      const nextBaseCombos = {
        ...(curStreetData.baseComboWeights ||
          expandMatrixWeightsToComboWeights(nextBaseWeights, deadCards))
      };
      const nextComboWeights = {
        ...(curStreetData.comboWeights ||
          expandMatrixWeightsToComboWeights(curStreetData.weights, deadCards))
      };

      if (currentVal > 0) {
        delete nextBaseWeights[handName];
        if (handInfo) {
          for (const c of handInfo.combos) {
            const cStr = comboToString(c);
            delete nextBaseCombos[cStr];
            delete nextComboWeights[cStr];
          }
        }
      } else {
        nextBaseWeights[handName] = 100;
        if (handInfo) {
          for (const c of handInfo.combos) {
            if (isComboBlocked(c, deadCards)) continue;
            const cStr = comboToString(c);
            nextBaseCombos[cStr] = 100;
            nextComboWeights[cStr] = 100;
          }
        }
      }

      const nextMatrixWeights = summarizeComboWeightsToMatrixWeights(nextComboWeights, deadCards);

      const updatedStreetData: StreetRangeSelection = {
        ...curStreetData,
        weights: nextMatrixWeights,
        baseWeights: nextBaseWeights,
        comboWeights: nextComboWeights,
        baseComboWeights: nextBaseCombos,
        rangeStr: formatRangeToString(nextMatrixWeights)
      };

      return {
        ...prev,
        [vId]: cascadeVillainStreetRanges(prev[vId], currentStreet, updatedStreetData)
      };
    });
  };

  // Add custom tag to hand
  const handleAddTag = () => {
    if (!newTagInput.trim()) return;
    const updatedTags = Array.from(new Set([...(hand.tags || []), newTagInput.trim()]));
    const updated = { ...hand, tags: updatedTags };
    onUpdateHand(updated);
    setNewTagInput('');
    setIsAddingTag(false);
  };

  // Save notes
  const handleSaveNotes = () => {
    const updated = { ...hand, notes: handNotes };
    onUpdateHand(updated);
  };

  return (
    <div className="flex flex-col h-full bg-[#0D0E11] text-gray-200 select-none overflow-hidden">
      
      {/* Top Bar Header */}
      <div className="px-6 py-3 bg-[#13151D] border-b border-[#202533] flex items-center justify-between">
        
        {/* Left: Back button, Delete & Hand Info */}
        <div className="flex items-center space-x-3">
          <button
            onClick={onBackToLibrary}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#1C202C] hover:bg-[#252B3B] text-gray-300 hover:text-white text-xs font-semibold border border-[#2B303E] transition"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Library</span>
          </button>

          {onCloneInBuilder && (
            <button
              onClick={onCloneInBuilder}
              title="Open a copy of this hand in the Hypothetical Spot Builder to tweak cards, board, or actions"
              className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-[#1C202C] hover:bg-primary/20 text-gray-300 hover:text-primary text-xs font-semibold border border-[#2B303E] hover:border-primary/40 transition"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Tweak Spot</span>
            </button>
          )}

          {onDeleteHand && (
            <button
              onClick={() => {
                if (window.confirm('Are you sure you want to delete this hand from your database?')) {
                  onDeleteHand(hand.id);
                }
              }}
              title="Delete this hand"
              className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-[#1C202C] hover:bg-red-950/50 text-gray-400 hover:text-red-400 text-xs font-semibold border border-[#2B303E] hover:border-red-500/40 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Hand Details Capsule */}
          <div className="flex items-center space-x-2 text-xs">
            <span className="font-extrabold text-white">{hand.stakes}</span>
            <span className="text-gray-500">·</span>
            <span className="text-gray-300 font-semibold">Hero</span>
            <div className="flex space-x-1">
              <CardView card={hand.heroCards[0]} size="xs" fourColorDeck={fourColorDeck} />
              <CardView card={hand.heroCards[1]} size="xs" fourColorDeck={fourColorDeck} />
            </div>
            <span className="font-bold text-primary">({hand.heroPosition})</span>

            {/* Pot type badge */}
            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-[#222736] text-primary border border-primary/30 ml-2">
              {hand.potType}
            </span>

            {/* Effective stack */}
            <span className="text-[11px] text-gray-400 font-mono">
              EFF {currentCurrencyMode === '$' ? `$${Math.round(hand.effectiveStack)}` : `${hand.effectiveStackBB} BB`} <span className="text-gray-500">({currentCurrencyMode === '$' ? `${hand.effectiveStackBB} BB` : `$${Math.round(hand.effectiveStack)}`})</span>
            </span>

            {/* Quick Currency Toggle Pill */}
            <div className="flex items-center bg-[#101318] border border-[#262A33] rounded-md p-0.5 ml-1">
              <button
                type="button"
                onClick={() => setCurrentCurrencyMode('BB')}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-all ${
                  currentCurrencyMode === 'BB'
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                BB
              </button>
              <button
                type="button"
                onClick={() => setCurrentCurrencyMode('$')}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-all ${
                  currentCurrencyMode === '$'
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                $
              </button>
            </div>

            <span className="text-gray-500">·</span>
            <span className="text-[11px] text-gray-400">
              {hand.room}
            </span>
          </div>
        </div>

        {/* Center: Collapsible Equity Bar / Drawer */}
        <div className="flex items-center">
          <EquityDrawer
            currentStreet={currentStreet}
            heroEquity={currentHeroEquity}
            streetEquities={streetEquities}
            heroCards={hand.heroCards}
            board={hand.board}
            flop={hand.flop}
            turn={hand.turn}
            river={hand.river}
            hasShowdownCards={Object.keys(hand.showdownCards || {}).length > 0}
            equityMode={equityMode}
            onToggleEquityMode={setEquityMode}
            villainRangeStrings={{
              preflop: selectedVillain ? villainStreetRanges[selectedVillain.id]?.preflop?.rangeStr || '' : '',
              flop: selectedVillain ? villainStreetRanges[selectedVillain.id]?.flop?.rangeStr || '' : '',
              turn: selectedVillain ? villainStreetRanges[selectedVillain.id]?.turn?.rangeStr || '' : '',
              river: selectedVillain ? villainStreetRanges[selectedVillain.id]?.river?.rangeStr || '' : ''
            }}
            onOpenRangeMatrix={() => setIsMatrixModalOpen(true)}
            fourColorDeck={fourColorDeck}
          />
        </div>

        {/* Right: Net Result & Tags */}
        <div className="flex items-center space-x-3">
          {/* Tags */}
          <div className="flex items-center space-x-1">
            {hand.tags?.slice(0, 2).map(tag => (
              <span key={tag} className="px-2 py-0.5 rounded text-[10px] bg-[#1C202B] text-gray-400">
                {tag}
              </span>
            ))}
            {isAddingTag ? (
              <div className="flex items-center space-x-1">
                <input
                  type="text"
                  placeholder="New tag..."
                  value={newTagInput}
                  onChange={e => setNewTagInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddTag()}
                  className="w-20 bg-[#161922] border border-primary rounded px-1.5 py-0.5 text-[10px] text-white focus:outline-none"
                  autoFocus
                />
                <button onClick={handleAddTag} className="text-primary text-xs font-bold">✓</button>
              </div>
            ) : (
              <button
                onClick={() => setIsAddingTag(true)}
                className="px-2 py-0.5 rounded text-[10px] bg-[#1C202B] hover:bg-[#252A38] text-gray-400 hover:text-white transition"
              >
                Tag +
              </button>
            )}
          </div>

          {/* Net Result Badge */}
          <div className={`px-3 py-1 rounded-lg font-mono font-black text-xs border ${
            hand.netResultBB >= 0
              ? 'bg-emerald-950/80 text-emerald-400 border-emerald-500/50'
              : 'bg-red-950/80 text-red-400 border-red-500/50'
          }`}>
            {currentCurrencyMode === '$'
              ? `${hand.netResult >= 0 ? `+$${Math.round(hand.netResult)}` : `-$${Math.abs(Math.round(hand.netResult))}`} (${hand.netResultBB >= 0 ? `+${hand.netResultBB.toFixed(1)}` : hand.netResultBB.toFixed(1)} BB)`
              : `${hand.netResultBB >= 0 ? `+${hand.netResultBB.toFixed(1)}` : hand.netResultBB.toFixed(1)} BB (${hand.netResult >= 0 ? `+$${Math.round(hand.netResult)}` : `-$${Math.abs(Math.round(hand.netResult))}`})`
            }
          </div>
        </div>

      </div>

      {/* 3-Column Body */}
      <div className="flex-1 flex overflow-hidden min-h-0 w-full">
        
        {/* Left Column: Action Timeline */}
        <div className="w-64 lg:w-72 shrink-0 h-full overflow-hidden">
          <ReplayerActionTimeline
            actions={hand.actions}
            currentActionIndex={currentActionIndex}
            onSelectAction={setCurrentActionIndex}
            currencyMode={currentCurrencyMode}
            bigBlind={hand.bigBlind}
            effectiveStack={hand.effectiveStack}
          />
        </div>

        {/* Center Stage: Poker Table & Playback Controls (Reduced ~10% on each side) */}
        <div className="flex-1 min-w-0 flex flex-col h-full border-r border-[#202533] overflow-hidden">
          <ReplayerTable
            handNumber={hand.handNumber}
            tableSize={hand.tableSize}
            players={hand.players}
            heroSeat={hand.heroSeat}
            heroCards={hand.heroCards}
            board={hand.board}
            actions={hand.actions}
            currentActionIndex={currentActionIndex}
            onStepChange={setCurrentActionIndex}
            selectedPlayerId={selectedVillainId}
            onSelectPlayer={(p) => {
              if (!p.isHero) {
                setSelectedVillainId(p.id);
                setActiveRightTab('range');
              }
            }}
            villainStreetRanges={villainStreetRanges}
            currentStreet={currentStreet}
            onOpenRangeMatrixModal={() => setIsMatrixModalOpen(true)}
            onToggleVillainHand={handleToggleVillainHand}
            highlightedHands={hoveredMatrixHandNames}
            highlightedLabel={hoveredBucket?.label || null}
            currencyMode={currentCurrencyMode}
            onToggleCurrency={() => setCurrentCurrencyMode(prev => prev === 'BB' ? '$' : 'BB')}
            bigBlind={hand.bigBlind}
            fourColorDeck={fourColorDeck}
            showdownCards={hand.showdownCards}
            winners={hand.winners}
            showVillainCards={showVillainCards}
            onToggleShowVillainCards={() => setShowVillainCards(prev => !prev)}
            onUpdatePlayerAvatar={handleUpdatePlayerAvatar}
          />
        </div>

        {/* Right Column: Study & Range Workspace (Takes up more real estate ~400px) */}
        <div className="w-80 lg:w-[380px] xl:w-[410px] shrink-0 flex flex-col h-full bg-[#12141A] overflow-hidden">
          
          {/* Right Tabs Header */}
          <div className="flex border-b border-[#202533] bg-[#141720]">
            <button
              onClick={() => setActiveRightTab('range')}
              className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition border-b-2 ${
                activeRightTab === 'range'
                  ? 'border-primary text-primary bg-[#181B24]'
                  : 'border-transparent text-gray-400 hover:text-white'
              }`}
            >
              Range & Narrowing
            </button>
            <button
              onClick={() => setActiveRightTab('equity')}
              className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition border-b-2 ${
                activeRightTab === 'equity'
                  ? 'border-primary text-primary bg-[#181B24]'
                  : 'border-transparent text-gray-400 hover:text-white'
              }`}
            >
              Equity
            </button>
            <button
              onClick={() => setActiveRightTab('notes')}
              className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition border-b-2 ${
                activeRightTab === 'notes'
                  ? 'border-primary text-primary bg-[#181B24]'
                  : 'border-transparent text-gray-400 hover:text-white'
              }`}
            >
              Notes & Tags
            </button>
          </div>

          {/* Right Tab Content */}
          <div className="flex-1 overflow-hidden">
            {activeRightTab === 'range' ? (
              <StreetNarrowingPanel
                currentStreet={currentStreet}
                board={visibleBoard}
                deadCards={deadCards}
                selectedVillain={selectedVillain}
                activeVillains={villains}
                onSelectVillain={(p) => setSelectedVillainId(p.id)}
                villainWeights={activeVillainRange.weights}
                villainBaseWeights={activeVillainRange.baseWeights}
                villainComboWeights={activeVillainRange.comboWeights}
                villainBaseComboWeights={activeVillainRange.baseComboWeights}
                bucketState={activeVillainRange.bucketState}
                onToggleBucket={handleToggleBucket}
                onSetBucketStates={handleSetBucketStates}
                onOpenFullMatrix={() => setIsMatrixModalOpen(true)}
                onHoverBucket={setHoveredBucket}
              />
            ) : activeRightTab === 'equity' ? (
              <div className="p-4 space-y-4 overflow-y-auto h-full text-xs">
                <div className="bg-[#181B24] p-4 rounded-xl border border-[#262B37] space-y-3">
                  <span className="text-[11px] font-bold uppercase text-gray-400">Current Decision Equity</span>
                  <div className="text-3xl font-black font-mono text-primary">
                    {currentHeroEquity.toFixed(1)}%
                  </div>
                  <div className="text-gray-400">
                    Hero holding {hand.heroCards[0].rank}{hand.heroCards[0].suit} {hand.heroCards[1].rank}{hand.heroCards[1].suit} vs {selectedVillain?.position}'s continuing range.
                  </div>
                </div>

                <div className="bg-[#181B24] p-4 rounded-xl border border-[#262B37] space-y-2">
                  <span className="text-[11px] font-bold uppercase text-gray-400">Street Progression</span>
                  <div className="space-y-1 font-mono">
                    <div className="flex justify-between py-1 border-b border-[#262B37]">
                      <span className="text-gray-400">Preflop:</span>
                      <span className="font-bold text-white">{streetEquities.preflop.toFixed(1)}%</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-[#262B37]">
                      <span className="text-gray-400">Flop:</span>
                      <span className="font-bold text-white">{streetEquities.flop.toFixed(1)}%</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-[#262B37]">
                      <span className="text-gray-400">Turn:</span>
                      <span className="font-bold text-white">{streetEquities.turn.toFixed(1)}%</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-gray-400">River:</span>
                      <span className="font-bold text-white">{streetEquities.river.toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-4 overflow-y-auto h-full text-xs">
                <div>
                  <label className="text-[11px] font-bold uppercase text-gray-400 block mb-2">
                    Hand Analysis Notes
                  </label>
                  <textarea
                    rows={6}
                    value={handNotes}
                    onChange={e => setHandNotes(e.target.value)}
                    placeholder="Enter thoughts, strategic takeaways, or leaks identified in this hand..."
                    className="w-full bg-[#181B24] border border-[#282E3D] rounded-xl p-3 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary resize-none"
                  />
                  <button
                    onClick={handleSaveNotes}
                    className="mt-2 w-full py-2 bg-primary hover:bg-primary-hover text-white font-bold rounded-lg transition"
                  >
                    Save Notes
                  </button>
                </div>

                <div className="pt-2 border-t border-[#222631]">
                  <span className="text-[11px] font-bold uppercase text-gray-400 block mb-2">Hand Tags</span>
                  <div className="flex flex-wrap gap-1.5">
                    {hand.tags?.map(t => (
                      <span key={t} className="px-2 py-1 rounded bg-[#1C202C] text-gray-300 text-xs">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

        </div>

      </div>

      {/* 13x13 Range Matrix Modal */}
      <RangeMatrixModal
        isOpen={isMatrixModalOpen}
        onClose={() => setIsMatrixModalOpen(false)}
        playerName={selectedVillain?.name || 'Villain'}
        playerPosition={selectedVillain?.position || 'BTN'}
        initialWeights={activeVillainRange.weights}
        initialActionTypes={activeVillainRange.actionTypes}
        initialNotes={activeVillainRange.notes}
        deadCards={deadCards}
        onSaveRange={handleSaveRangeFromMatrix}
        customPresets={customPresets}
        onSaveCustomPreset={onSaveCustomPreset}
      />

    </div>
  );
};
