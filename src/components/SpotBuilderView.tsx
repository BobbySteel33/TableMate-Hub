import React, { useState, useMemo, useEffect } from 'react';
import {
  Card,
  Rank,
  Suit,
  Position,
  Street,
  PotType,
  ActionType,
  Player,
  PlayerArchetype,
  HandAction,
  HandRecord
} from '../types/poker';
import { CardView, SUIT_SYMBOLS } from './CardView';
import { ALL_RANKS, ALL_SUITS, areCardsEqual } from '../utils/pokerEvaluator';
import { evaluateShowdownResult } from '../utils/showdownEvaluator';
import {
  FlaskConical,
  RotateCcw,
  Play,
  Sparkles,
  Undo2,
  Trash2,
  Shuffle,
  Check,
  Plus,
  Users,
  Layers,
  Mic,
  X
} from 'lucide-react';

export const HYPOTHETICAL_SESSION_ID = 'session_hypothetical_lab';
export const HYPOTHETICAL_SESSION_NAME = 'Hypothetical Lab';

interface SpotBuilderViewProps {
  fourColorDeck: boolean;
  currencyMode: 'BB' | '$';
  initialHand?: HandRecord | null;
  onSaveAndLaunch: (hand: HandRecord) => void;
  onOpenVoiceHand?: () => void;
  onCancel?: () => void;
}

type CardSlotId =
  | 'hero0'
  | 'hero1'
  | 'flop0'
  | 'flop1'
  | 'flop2'
  | 'turn'
  | 'river'
  | 'villain0'
  | 'villain1';

const TABLE_POSITIONS: Record<'6-max' | '8-max' | '9-max', Position[]> = {
  '6-max': ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  '8-max': ['UTG', 'UTG+1', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  '9-max': ['UTG', 'UTG+1', 'UTG+2', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']
};

const ARCHETYPE_OPTIONS: PlayerArchetype[] = [
  'TAG',
  'LAG',
  'STANDARD REC',
  'CALLING STATION',
  'MANIAC',
  'NIT',
  'FISH'
];

const STAKES_PRESETS = [
  { label: '$1/$2', sb: 1, bb: 2 },
  { label: '$2/$5', sb: 2, bb: 5 },
  { label: '$5/$10', sb: 5, bb: 10 },
  { label: '$10/$20', sb: 10, bb: 20 }
];

const DISPLAY_RANKS: Rank[] = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];

interface BuilderAction {
  id: string;
  street: Street;
  seatNumber: number;
  actionType: ActionType;
  amount: number; // total wagered on this street for bet/raise/call/all-in, or blind amount
  isAllIn?: boolean;
}

interface SeatConfig {
  seatNumber: number;
  position: Position;
  name: string;
  stackBB: number;
  archetype: PlayerArchetype;
}

function buildDefaultSeats(tableSize: '6-max' | '8-max' | '9-max', stackBB: number): SeatConfig[] {
  const positions = TABLE_POSITIONS[tableSize];
  return positions.map((pos, idx) => ({
    seatNumber: idx + 1,
    position: pos,
    name: pos,
    stackBB,
    archetype: 'STANDARD REC'
  }));
}

function createBlindActions(seats: SeatConfig[], sb: number, bb: number): BuilderAction[] {
  const sbSeat = seats.find(s => s.position === 'SB');
  const bbSeat = seats.find(s => s.position === 'BB');
  const res: BuilderAction[] = [];
  if (sbSeat) {
    res.push({
      id: `act_sb_${Date.now()}`,
      street: 'preflop',
      seatNumber: sbSeat.seatNumber,
      actionType: 'post_sb',
      amount: sb
    });
  }
  if (bbSeat) {
    res.push({
      id: `act_bb_${Date.now() + 1}`,
      street: 'preflop',
      seatNumber: bbSeat.seatNumber,
      actionType: 'post_bb',
      amount: bb
    });
  }
  return res;
}

export const SpotBuilderView: React.FC<SpotBuilderViewProps> = ({
  fourColorDeck,
  currencyMode,
  initialHand,
  onSaveAndLaunch,
  onOpenVoiceHand,
  onCancel
}) => {
  // Table & Stakes config
  const [tableSize, setTableSize] = useState<'6-max' | '8-max' | '9-max'>(
    initialHand?.tableSize || '6-max'
  );
  const [sb, setSb] = useState<number>(initialHand?.smallBlind || 1);
  const [bb, setBb] = useState<number>(initialHand?.bigBlind || 2);
  const [defaultStackBB, setDefaultStackBB] = useState<number>(
    initialHand?.effectiveStackBB || 100
  );

  // Seat configs
  const [seats, setSeats] = useState<SeatConfig[]>(() => {
    if (initialHand && initialHand.players.length > 0) {
      return initialHand.players.map(p => ({
        seatNumber: p.seatNumber,
        position: p.position,
        name: p.isHero ? p.position : p.name,
        stackBB: p.chipStackBB || Math.round((p.chipStack / (initialHand.bigBlind || 2)) * 10) / 10,
        archetype: p.archetype || 'STANDARD REC'
      }));
    }
    return buildDefaultSeats('6-max', 100);
  });

  const [heroSeat, setHeroSeat] = useState<number>(() => {
    if (initialHand) return initialHand.heroSeat;
    // Default Hero to BTN in 6-max (seat 4)
    return 4;
  });

  // Optional Villain exact cards assignment target seat
  const [villainCardSeat, setVillainCardSeat] = useState<number>(() => {
    if (initialHand) {
      const sdVillain = initialHand.players.find(
        p => !p.isHero && (p.cards || initialHand.showdownCards?.[p.name] || initialHand.showdownCards?.[p.position])
      );
      if (sdVillain) return sdVillain.seatNumber;
      const bbSeat = initialHand.players.find(p => !p.isHero && p.position === 'BB');
      if (bbSeat) return bbSeat.seatNumber;
      const firstVillain = initialHand.players.find(p => !p.isHero);
      if (firstVillain) return firstVillain.seatNumber;
    }
    return 6; // BB
  });

  // Cards state
  const [heroCards, setHeroCards] = useState<[Card | null, Card | null]>(() => {
    if (initialHand?.heroCards?.length === 2) {
      return [initialHand.heroCards[0], initialHand.heroCards[1]];
    }
    return [null, null];
  });

  const [boardCards, setBoardCards] = useState<(Card | null)[]>(() => {
    if (initialHand?.board) {
      return [
        initialHand.board[0] || null,
        initialHand.board[1] || null,
        initialHand.board[2] || null,
        initialHand.board[3] || null,
        initialHand.board[4] || null
      ];
    }
    return [null, null, null, null, null];
  });

  const [villainCards, setVillainCards] = useState<[Card | null, Card | null]>(() => {
    if (initialHand) {
      const sdVillain = initialHand.players.find(
        p => !p.isHero && (p.cards || initialHand.showdownCards?.[p.name] || initialHand.showdownCards?.[p.position])
      );
      const cards = sdVillain
        ? sdVillain.cards || initialHand.showdownCards?.[sdVillain.name] || initialHand.showdownCards?.[sdVillain.position]
        : null;
      if (cards && cards.length === 2) return [cards[0], cards[1]];
    }
    return [null, null];
  });

  const [activeSlot, setActiveSlot] = useState<CardSlotId>('hero0');

  // Action Builder state
  const [activeStreet, setActiveStreet] = useState<Street>('preflop');
  const [builderActions, setBuilderActions] = useState<BuilderAction[]>(() => {
    if (initialHand && initialHand.actions.length > 0) {
      return initialHand.actions
        .filter(a => a.playerName !== 'Dealer' && a.actionType !== 'showdown')
        .map(a => ({
          id: a.id,
          street: a.street,
          seatNumber: a.playerSeat,
          actionType: a.actionType,
          amount: a.amount,
          isAllIn: a.isAllIn
        }));
    }
    return createBlindActions(buildDefaultSeats('6-max', 100), 1, 2);
  });

  const [selectedActorSeat, setSelectedActorSeat] = useState<number>(1);
  const [customBetInput, setCustomBetInput] = useState<string>('6');

  // Metadata
  const [spotTitle, setSpotTitle] = useState<string>(
    initialHand ? `${initialHand.handNumber || 'Spot'} (Edited)` : ''
  );
  const [spotNotes, setSpotNotes] = useState<string>(initialHand?.notes || '');
  const [customTagInput, setCustomTagInput] = useState<string>('');
  const [spotTags, setSpotTags] = useState<string[]>(
    initialHand?.tags?.length ? Array.from(new Set([...initialHand.tags, 'Hypothetical'])) : ['Hypothetical']
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  // Keep villainCardSeat valid if Hero moves onto it
  useEffect(() => {
    if (villainCardSeat === heroSeat) {
      const alt = seats.find(s => s.seatNumber !== heroSeat);
      if (alt) setVillainCardSeat(alt.seatNumber);
    }
  }, [heroSeat, villainCardSeat, seats]);

  // All currently assigned cards map for duplicate prevention
  const usedCardsMap = useMemo(() => {
    const entries: { card: Card; tag: string; slot: CardSlotId }[] = [];
    if (heroCards[0]) entries.push({ card: heroCards[0], tag: 'H', slot: 'hero0' });
    if (heroCards[1]) entries.push({ card: heroCards[1], tag: 'H', slot: 'hero1' });
    const bSlots: CardSlotId[] = ['flop0', 'flop1', 'flop2', 'turn', 'river'];
    boardCards.forEach((c, idx) => {
      if (c) entries.push({ card: c, tag: idx < 3 ? 'F' : idx === 3 ? 'T' : 'R', slot: bSlots[idx] });
    });
    if (villainCards[0]) entries.push({ card: villainCards[0], tag: 'V', slot: 'villain0' });
    if (villainCards[1]) entries.push({ card: villainCards[1], tag: 'V', slot: 'villain1' });
    return entries;
  }, [heroCards, boardCards, villainCards]);

  // Simulate action timeline to compute live running pot, street max bet, stacks, folded seats
  const simulation = useMemo(() => {
    const stacks: Record<number, number> = {};
    const folded = new Set<number>();
    const allIn = new Set<number>();
    for (const s of seats) {
      stacks[s.seatNumber] = Math.round(s.stackBB * bb * 100) / 100;
    }

    let runningPot = 0;
    let curStreet: Street = 'preflop';
    let streetWagers: Record<number, number> = {};
    let streetMaxBet = 0;
    let preflopRaises = 0;

    const computedActions: HandAction[] = [];

    for (const act of builderActions) {
      if (act.street !== curStreet) {
        curStreet = act.street;
        streetWagers = {};
        streetMaxBet = 0;
      }

      const seat = seats.find(s => s.seatNumber === act.seatNumber);
      if (!seat) continue;

      const isHero = seat.seatNumber === heroSeat;
      const pName = isHero ? 'Hero' : seat.name;
      const prevWager = streetWagers[seat.seatNumber] || 0;
      let incremental = 0;
      let recordedAmount = act.amount;

      if (act.actionType === 'fold') {
        folded.add(seat.seatNumber);
        recordedAmount = 0;
      } else if (act.actionType === 'check') {
        recordedAmount = 0;
      } else if (act.actionType === 'post_sb' || act.actionType === 'post_bb' || act.actionType === 'post_straddle') {
        incremental = Math.min(act.amount, stacks[seat.seatNumber]);
        streetWagers[seat.seatNumber] = prevWager + incremental;
        streetMaxBet = Math.max(streetMaxBet, streetWagers[seat.seatNumber]);
        stacks[seat.seatNumber] = Math.max(0, Math.round((stacks[seat.seatNumber] - incremental) * 100) / 100);
        runningPot = Math.round((runningPot + incremental) * 100) / 100;
        recordedAmount = incremental;
      } else {
        // bet / call / raise / all-in: act.amount is total wagered this street
        const desiredTotal = act.amount;
        const needed = Math.max(0, desiredTotal - prevWager);
        incremental = Math.min(needed, stacks[seat.seatNumber]);
        const newTotal = Math.round((prevWager + incremental) * 100) / 100;
        streetWagers[seat.seatNumber] = newTotal;
        streetMaxBet = Math.max(streetMaxBet, newTotal);
        stacks[seat.seatNumber] = Math.max(0, Math.round((stacks[seat.seatNumber] - incremental) * 100) / 100);
        runningPot = Math.round((runningPot + incremental) * 100) / 100;
        recordedAmount = newTotal;
        if (stacks[seat.seatNumber] <= 0.01 || act.isAllIn) {
          allIn.add(seat.seatNumber);
        }
        if (curStreet === 'preflop' && (act.actionType === 'raise' || act.actionType === 'bet')) {
          preflopRaises++;
        }
      }

      const amtBB = Math.round((recordedAmount / bb) * 10) / 10;
      const potBB = Math.round((runningPot / bb) * 10) / 10;

      const descVerb =
        act.actionType === 'post_sb'
          ? `posts SB $${recordedAmount}`
          : act.actionType === 'post_bb'
          ? `posts BB $${recordedAmount}`
          : act.actionType === 'fold'
          ? 'folds'
          : act.actionType === 'check'
          ? 'checks'
          : act.actionType === 'call'
          ? `calls $${Math.round(incremental * 100) / 100}`
          : act.actionType === 'bet'
          ? `bets $${recordedAmount}`
          : act.actionType === 'raise'
          ? `raises to $${recordedAmount}`
          : `goes all-in ($${recordedAmount})`;

      computedActions.push({
        id: act.id,
        street: act.street,
        playerSeat: seat.seatNumber,
        playerPosition: seat.position,
        playerName: pName,
        actionType: act.isAllIn ? 'all-in' : act.actionType,
        amount: recordedAmount,
        amountBB: amtBB,
        potAfter: runningPot,
        potAfterBB: potBB,
        isHero,
        isAllIn: act.isAllIn || stacks[seat.seatNumber] <= 0.01,
        description: `${pName} ${descVerb}`
      });
    }

    // Current street context (for activeStreet tab)
    const activeStreetActions = builderActions.filter(a => a.street === activeStreet);
    const activeStreetWagers: Record<number, number> = {};
    let activeStreetMaxBet = 0;
    for (const a of activeStreetActions) {
      if (a.actionType === 'post_sb' || a.actionType === 'post_bb' || a.actionType === 'post_straddle') {
        activeStreetWagers[a.seatNumber] = (activeStreetWagers[a.seatNumber] || 0) + a.amount;
        activeStreetMaxBet = Math.max(activeStreetMaxBet, activeStreetWagers[a.seatNumber]);
      } else if (a.actionType !== 'fold' && a.actionType !== 'check') {
        activeStreetWagers[a.seatNumber] = Math.max(activeStreetWagers[a.seatNumber] || 0, a.amount);
        activeStreetMaxBet = Math.max(activeStreetMaxBet, activeStreetWagers[a.seatNumber]);
      }
    }

    return {
      stacks,
      folded,
      allIn,
      runningPot,
      computedActions,
      preflopRaises,
      activeStreetWagers,
      activeStreetMaxBet
    };
  }, [seats, builderActions, bb, heroSeat, activeStreet]);

  // Suggest next logical actor in poker order when actions or street changes
  useEffect(() => {
    const activeSeats = seats.filter(s => !simulation.folded.has(s.seatNumber));
    if (activeSeats.length === 0) return;

    // Order for current street:
    // Preflop: UTG -> ... -> BTN -> SB -> BB (natural seats order)
    // Postflop: SB -> BB -> UTG -> ... -> BTN
    const ordered = [...activeSeats];
    if (activeStreet !== 'preflop') {
      const sbIdx = ordered.findIndex(s => s.position === 'SB');
      const bbIdx = ordered.findIndex(s => s.position === 'BB');
      const startIdx = sbIdx >= 0 ? sbIdx : bbIdx >= 0 ? bbIdx : 0;
      const rotated = [...ordered.slice(startIdx), ...ordered.slice(0, startIdx)];
      ordered.splice(0, ordered.length, ...rotated);
    }

    const streetActs = builderActions.filter(
      a => a.street === activeStreet && a.actionType !== 'post_sb' && a.actionType !== 'post_bb'
    );

    if (streetActs.length === 0) {
      setSelectedActorSeat(ordered[0].seatNumber);
    } else {
      const lastSeat = streetActs[streetActs.length - 1].seatNumber;
      const idx = ordered.findIndex(s => s.seatNumber === lastSeat);
      const next = ordered[(idx + 1) % ordered.length];
      if (next) setSelectedActorSeat(next.seatNumber);
    }
  }, [builderActions.length, activeStreet, seats.length]);

  // Update suggested bet size when street or max bet changes
  useEffect(() => {
    if (activeStreet === 'preflop') {
      const suggested = simulation.activeStreetMaxBet <= bb ? bb * 3 : Math.round(simulation.activeStreetMaxBet * 3);
      setCustomBetInput(String(currencyMode === '$' ? suggested : Math.round((suggested / bb) * 10) / 10));
    } else {
      const halfPot = Math.max(bb, Math.round(simulation.runningPot * 0.5));
      setCustomBetInput(String(currencyMode === '$' ? halfPot : Math.round((halfPot / bb) * 10) / 10));
    }
  }, [activeStreet, simulation.activeStreetMaxBet, simulation.runningPot, bb, currencyMode]);

  // Change table size cleanly
  const handleChangeTableSize = (newSize: '6-max' | '8-max' | '9-max') => {
    setTableSize(newSize);
    const newSeats = buildDefaultSeats(newSize, defaultStackBB);
    setSeats(newSeats);
    const btnSeat = newSeats.find(s => s.position === 'BTN')?.seatNumber || newSeats.length - 2;
    const bbSeat = newSeats.find(s => s.position === 'BB')?.seatNumber || newSeats.length;
    setHeroSeat(btnSeat);
    setVillainCardSeat(bbSeat);
    setBuilderActions(createBlindActions(newSeats, sb, bb));
    setActiveStreet('preflop');
  };

  // Change stakes
  const handleChangeStakes = (newSb: number, newBb: number) => {
    setSb(newSb);
    setBb(newBb);
    setBuilderActions(prev =>
      prev.map(a =>
        a.actionType === 'post_sb'
          ? { ...a, amount: newSb }
          : a.actionType === 'post_bb'
          ? { ...a, amount: newBb }
          : a
      )
    );
  };

  // Apply uniform stack BB to all seats
  const handleApplyDefaultStack = (stackBB: number) => {
    setDefaultStackBB(stackBB);
    setSeats(prev => prev.map(s => ({ ...s, stackBB })));
  };

  // Reset to completely blank slate
  const handleResetBlankSlate = () => {
    const freshSeats = buildDefaultSeats(tableSize, defaultStackBB);
    setSeats(freshSeats);
    const btnSeat = freshSeats.find(s => s.position === 'BTN')?.seatNumber || 4;
    const bbSeat = freshSeats.find(s => s.position === 'BB')?.seatNumber || freshSeats.length;
    setHeroSeat(btnSeat);
    setVillainCardSeat(bbSeat);
    setHeroCards([null, null]);
    setBoardCards([null, null, null, null, null]);
    setVillainCards([null, null]);
    setActiveSlot('hero0');
    setActiveStreet('preflop');
    setBuilderActions(createBlindActions(freshSeats, sb, bb));
    setSpotTitle('');
    setSpotNotes('');
    setSpotTags(['Hypothetical']);
    setValidationError(null);
  };

  // Apply quick preflop action template
  const handleApplyPreflopTemplate = (template: 'blank' | 'srp' | '3bp' | '4bp' | 'limped') => {
    const blinds = createBlindActions(seats, sb, bb);
    if (template === 'blank') {
      setBuilderActions(blinds);
      setActiveStreet('preflop');
      return;
    }

    const hero = seats.find(s => s.seatNumber === heroSeat);
    const bbSeat = seats.find(s => s.position === 'BB');
    const btnSeat = seats.find(s => s.position === 'BTN');
    const coSeat = seats.find(s => s.position === 'CO');

    // Pick opener & defender so Hero is always involved
    const opener =
      hero && hero.position !== 'BB' && hero.position !== 'SB'
        ? hero
        : btnSeat || coSeat || seats[0];
    const defender =
      opener.seatNumber === heroSeat
        ? bbSeat && bbSeat.seatNumber !== heroSeat
          ? bbSeat
          : seats.find(s => s.seatNumber !== heroSeat)!
        : hero!;

    const acts: BuilderAction[] = [...blinds];
    let ts = Date.now() + 10;

    // Fold seats before opener if desired, or keep clean
    if (template === 'limped') {
      const limpers = seats.filter(
        s => s.position !== 'BB' && (s.seatNumber === opener.seatNumber || s.seatNumber === defender.seatNumber || s.position === 'CO' || s.position === 'SB')
      );
      for (const l of limpers) {
        acts.push({
          id: `tpl_${ts++}`,
          street: 'preflop',
          seatNumber: l.seatNumber,
          actionType: 'call',
          amount: bb
        });
      }
      if (bbSeat) {
        acts.push({
          id: `tpl_${ts++}`,
          street: 'preflop',
          seatNumber: bbSeat.seatNumber,
          actionType: 'check',
          amount: 0
        });
      }
    } else if (template === 'srp') {
      acts.push({
        id: `tpl_${ts++}`,
        street: 'preflop',
        seatNumber: opener.seatNumber,
        actionType: 'raise',
        amount: bb * 3
      });
      acts.push({
        id: `tpl_${ts++}`,
        street: 'preflop',
        seatNumber: defender.seatNumber,
        actionType: 'call',
        amount: bb * 3
      });
    } else if (template === '3bp') {
      acts.push({
        id: `tpl_${ts++}`,
        street: 'preflop',
        seatNumber: opener.seatNumber,
        actionType: 'raise',
        amount: bb * 3
      });
      acts.push({
        id: `tpl_${ts++}`,
        street: 'preflop',
        seatNumber: defender.seatNumber,
        actionType: 'raise',
        amount: bb * 10
      });
      acts.push({
        id: `tpl_${ts++}`,
        street: 'preflop',
        seatNumber: opener.seatNumber,
        actionType: 'call',
        amount: bb * 10
      });
    } else if (template === '4bp') {
      acts.push({
        id: `tpl_${ts++}`,
        street: 'preflop',
        seatNumber: opener.seatNumber,
        actionType: 'raise',
        amount: bb * 3
      });
      acts.push({
        id: `tpl_${ts++}`,
        street: 'preflop',
        seatNumber: defender.seatNumber,
        actionType: 'raise',
        amount: bb * 10
      });
      acts.push({
        id: `tpl_${ts++}`,
        street: 'preflop',
        seatNumber: opener.seatNumber,
        actionType: 'raise',
        amount: bb * 24
      });
      acts.push({
        id: `tpl_${ts++}`,
        street: 'preflop',
        seatNumber: defender.seatNumber,
        actionType: 'call',
        amount: bb * 24
      });
    }

    // Fold everyone else preflop so the table clearly shows heads-up / multiway participants
    const involved = new Set(acts.filter(a => a.actionType !== 'post_sb' && a.actionType !== 'post_bb').map(a => a.seatNumber));
    const folds: BuilderAction[] = [];
    for (const s of seats) {
      if (!involved.has(s.seatNumber)) {
        folds.push({
          id: `tpl_fold_${ts++}`,
          street: 'preflop',
          seatNumber: s.seatNumber,
          actionType: 'fold',
          amount: 0
        });
      }
    }

    setBuilderActions([...blinds, ...folds, ...acts.slice(blinds.length)]);
    setVillainCardSeat(opener.seatNumber === heroSeat ? defender.seatNumber : opener.seatNumber);
  };

  // Card picker click
  const handleSelectCard = (card: Card) => {
    setValidationError(null);
    // If card is already used, remove it from its existing slot if clicked again
    const existing = usedCardsMap.find(u => areCardsEqual(u.card, card));
    if (existing) {
      clearCardSlot(existing.slot);
      setActiveSlot(existing.slot);
      return;
    }

    const advanceOrder: CardSlotId[] = [
      'hero0',
      'hero1',
      'flop0',
      'flop1',
      'flop2',
      'turn',
      'river',
      'villain0',
      'villain1'
    ];

    if (activeSlot === 'hero0') {
      setHeroCards(prev => [card, prev[1]]);
    } else if (activeSlot === 'hero1') {
      setHeroCards(prev => [prev[0], card]);
    } else if (activeSlot === 'flop0') {
      setBoardCards(prev => [card, prev[1], prev[2], prev[3], prev[4]]);
    } else if (activeSlot === 'flop1') {
      setBoardCards(prev => [prev[0], card, prev[2], prev[3], prev[4]]);
    } else if (activeSlot === 'flop2') {
      setBoardCards(prev => [prev[0], prev[1], card, prev[3], prev[4]]);
    } else if (activeSlot === 'turn') {
      setBoardCards(prev => [prev[0], prev[1], prev[2], card, prev[4]]);
    } else if (activeSlot === 'river') {
      setBoardCards(prev => [prev[0], prev[1], prev[2], prev[3], card]);
    } else if (activeSlot === 'villain0') {
      setVillainCards(prev => [card, prev[1]]);
    } else if (activeSlot === 'villain1') {
      setVillainCards(prev => [prev[0], card]);
    }

    const nextIdx = advanceOrder.indexOf(activeSlot) + 1;
    if (nextIdx < advanceOrder.length) {
      setActiveSlot(advanceOrder[nextIdx]);
    }
  };

  const clearCardSlot = (slot: CardSlotId) => {
    if (slot === 'hero0') setHeroCards(prev => [null, prev[1]]);
    else if (slot === 'hero1') setHeroCards(prev => [prev[0], null]);
    else if (slot === 'flop0') setBoardCards(prev => [null, prev[1], prev[2], prev[3], prev[4]]);
    else if (slot === 'flop1') setBoardCards(prev => [prev[0], null, prev[2], prev[3], prev[4]]);
    else if (slot === 'flop2') setBoardCards(prev => [prev[0], prev[1], null, prev[3], prev[4]]);
    else if (slot === 'turn') setBoardCards(prev => [prev[0], prev[1], prev[2], null, prev[4]]);
    else if (slot === 'river') setBoardCards(prev => [prev[0], prev[1], prev[2], prev[3], null]);
    else if (slot === 'villain0') setVillainCards(prev => [null, prev[1]]);
    else if (slot === 'villain1') setVillainCards(prev => [prev[0], null]);
  };

  // Deal random cards for hero or board
  const handleDealRandom = (target: 'hero' | 'flop' | 'turn' | 'river') => {
    const used = usedCardsMap.map(u => u.card);
    const available: Card[] = [];
    for (const r of ALL_RANKS) {
      for (const s of ALL_SUITS) {
        const c: Card = { rank: r, suit: s };
        if (!used.some(u => areCardsEqual(u, c))) available.push(c);
      }
    }
    const draw = () => {
      const idx = Math.floor(Math.random() * available.length);
      return available.splice(idx, 1)[0];
    };

    if (target === 'hero') {
      setHeroCards([draw(), draw()]);
      setActiveSlot('flop0');
    } else if (target === 'flop') {
      setBoardCards(prev => [draw(), draw(), draw(), prev[3], prev[4]]);
      setActiveSlot('turn');
    } else if (target === 'turn') {
      setBoardCards(prev => [prev[0], prev[1], prev[2], draw(), prev[4]]);
      setActiveSlot('river');
    } else if (target === 'river') {
      setBoardCards(prev => [prev[0], prev[1], prev[2], prev[3], draw()]);
    }
  };

  // Add action to timeline
  const handleAddAction = (type: ActionType, dollarAmount?: number, isAllIn?: boolean) => {
    const actorWager = simulation.activeStreetWagers[selectedActorSeat] || 0;
    const actorStack = simulation.stacks[selectedActorSeat] ?? defaultStackBB * bb;
    const maxPossibleTotal = actorWager + actorStack;

    let finalAmount = 0;
    if (type === 'call') {
      finalAmount = Math.min(simulation.activeStreetMaxBet, maxPossibleTotal);
    } else if (type === 'bet' || type === 'raise' || type === 'all-in') {
      if (isAllIn || type === 'all-in') {
        finalAmount = maxPossibleTotal;
      } else if (dollarAmount !== undefined) {
        finalAmount = Math.min(Math.max(dollarAmount, bb), maxPossibleTotal);
      } else {
        const parsed = parseFloat(customBetInput) || bb;
        const rawDollar = currencyMode === '$' ? parsed : parsed * bb;
        finalAmount = Math.min(Math.max(rawDollar, bb), maxPossibleTotal);
      }
    }

    const newAct: BuilderAction = {
      id: `hyp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      street: activeStreet,
      seatNumber: selectedActorSeat,
      actionType: type,
      amount: Math.round(finalAmount * 100) / 100,
      isAllIn: isAllIn || type === 'all-in' || finalAmount >= maxPossibleTotal - 0.01
    };

    // Keep actions ordered by street (preflop -> flop -> turn -> river)
    const order: Street[] = ['preflop', 'flop', 'turn', 'river'];
    setBuilderActions(prev => {
      const next = [...prev, newAct];
      next.sort((a, b) => order.indexOf(a.street) - order.indexOf(b.street));
      return next;
    });
  };

  const handleRemoveAction = (id: string) => {
    setBuilderActions(prev => prev.filter(a => a.id !== id));
  };

  const handleUndoAction = () => {
    setBuilderActions(prev => {
      if (prev.length <= 2) return prev; // Keep blinds
      return prev.slice(0, -1);
    });
  };

  const handleClearStreet = (street: Street) => {
    if (street === 'preflop') {
      setBuilderActions(prev => [
        ...createBlindActions(seats, sb, bb),
        ...prev.filter(a => a.street !== 'preflop')
      ]);
    } else {
      setBuilderActions(prev => prev.filter(a => a.street !== street));
    }
  };

  // Build final HandRecord and launch in InteractiveReplayer
  const handleBuildAndLaunch = () => {
    if (!heroCards[0] || !heroCards[1]) {
      setValidationError('Please select both of Hero\'s hole cards before launching.');
      setActiveSlot(!heroCards[0] ? 'hero0' : 'hero1');
      return;
    }

    const hasFlop = Boolean(boardCards[0] && boardCards[1] && boardCards[2]);
    const hasTurn = hasFlop && Boolean(boardCards[3]);
    const hasRiver = hasTurn && Boolean(boardCards[4]);

    const board: Card[] = [];
    const flop: [Card, Card, Card] | null = hasFlop
      ? [boardCards[0]!, boardCards[1]!, boardCards[2]!]
      : null;
    if (flop) board.push(...flop);
    const turn: Card | null = hasTurn ? boardCards[3]! : null;
    if (turn) board.push(turn);
    const river: Card | null = hasRiver ? boardCards[4]! : null;
    if (river) board.push(river);

    const heroSeatObj = seats.find(s => s.seatNumber === heroSeat) || seats[0];
    const villainSeatObj = seats.find(s => s.seatNumber === villainCardSeat);
    const hasVillainCards = Boolean(villainCards[0] && villainCards[1] && villainSeatObj);

    const players: Player[] = seats.map(s => {
      const isHero = s.seatNumber === heroSeat;
      const chipStack = Math.round(s.stackBB * bb * 100) / 100;
      const cards: [Card, Card] | undefined = isHero
        ? [heroCards[0]!, heroCards[1]!]
        : hasVillainCards && s.seatNumber === villainCardSeat
        ? [villainCards[0]!, villainCards[1]!]
        : undefined;

      return {
        id: `p_${s.seatNumber}`,
        name: isHero ? 'Hero' : s.name,
        position: s.position,
        seatNumber: s.seatNumber,
        chipStack,
        chipStackBB: s.stackBB,
        isHero,
        cards,
        archetype: s.archetype
      };
    });

    const showdownCards: Record<string, [Card, Card]> = {};
    if (hasVillainCards && villainSeatObj) {
      showdownCards[villainSeatObj.name] = [villainCards[0]!, villainCards[1]!];
    }

    // Copy computed actions and ensure dealt streets without actions have a Dealer deal step
    const finalActions: HandAction[] = [...simulation.computedActions];
    const getLastPotBefore = (targetStreet: Street): number => {
      const order: Street[] = ['preflop', 'flop', 'turn', 'river'];
      const targetIdx = order.indexOf(targetStreet);
      let pot = sb + bb;
      for (const a of finalActions) {
        if (order.indexOf(a.street) < targetIdx) pot = a.potAfter;
      }
      return pot;
    };

    if (flop && !finalActions.some(a => a.street === 'flop')) {
      const potBefore = getLastPotBefore('flop');
      const insertAt = finalActions.findIndex(a => a.street === 'turn' || a.street === 'river');
      const dealAct: HandAction = {
        id: `hyp_deal_flop_${Date.now()}`,
        street: 'flop',
        playerSeat: heroSeat,
        playerPosition: heroSeatObj.position,
        playerName: 'Dealer',
        actionType: 'check',
        amount: 0,
        amountBB: 0,
        potAfter: potBefore,
        potAfterBB: Math.round((potBefore / bb) * 10) / 10,
        isHero: false,
        description: `Flop dealt: [${flop.map(c => `${c.rank}${c.suit}`).join(' ')}]`
      };
      if (insertAt >= 0) finalActions.splice(insertAt, 0, dealAct);
      else finalActions.push(dealAct);
    }

    if (turn && !finalActions.some(a => a.street === 'turn')) {
      const potBefore = getLastPotBefore('turn');
      const insertAt = finalActions.findIndex(a => a.street === 'river');
      const dealAct: HandAction = {
        id: `hyp_deal_turn_${Date.now()}`,
        street: 'turn',
        playerSeat: heroSeat,
        playerPosition: heroSeatObj.position,
        playerName: 'Dealer',
        actionType: 'check',
        amount: 0,
        amountBB: 0,
        potAfter: potBefore,
        potAfterBB: Math.round((potBefore / bb) * 10) / 10,
        isHero: false,
        description: `Turn dealt: [${turn.rank}${turn.suit}]`
      };
      if (insertAt >= 0) finalActions.splice(insertAt, 0, dealAct);
      else finalActions.push(dealAct);
    }

    if (river && !finalActions.some(a => a.street === 'river')) {
      const potBefore = getLastPotBefore('river');
      finalActions.push({
        id: `hyp_deal_river_${Date.now()}`,
        street: 'river',
        playerSeat: heroSeat,
        playerPosition: heroSeatObj.position,
        playerName: 'Dealer',
        actionType: 'check',
        amount: 0,
        amountBB: 0,
        potAfter: potBefore,
        potAfterBB: Math.round((potBefore / bb) * 10) / 10,
        isHero: false,
        description: `River dealt: [${river.rank}${river.suit}]`
      });
    }

    if (river && hasVillainCards && villainSeatObj) {
      const lastPot = finalActions[finalActions.length - 1]?.potAfter || simulation.runningPot;
      finalActions.push({
        id: `hyp_sd_${Date.now()}`,
        street: 'river',
        playerSeat: villainSeatObj.seatNumber,
        playerPosition: villainSeatObj.position,
        playerName: villainSeatObj.name,
        actionType: 'showdown',
        amount: 0,
        amountBB: 0,
        potAfter: lastPot,
        potAfterBB: Math.round((lastPot / bb) * 10) / 10,
        isHero: false,
        description: `${villainSeatObj.name} shows [${villainCards[0]!.rank}${villainCards[0]!.suit} ${villainCards[1]!.rank}${villainCards[1]!.suit}]`
      });
    }

    // Pot type detection
    let potType: PotType = 'SRP';
    if (simulation.preflopRaises === 0) potType = 'LIMPED';
    else if (simulation.preflopRaises === 1) potType = 'SRP';
    else if (simulation.preflopRaises === 2) potType = '3BP';
    else potType = '4BP';

    const totalPot = finalActions[finalActions.length - 1]?.potAfter || sb + bb;
    const totalPotBB = Math.round((totalPot / bb) * 10) / 10;

    // Effective stack among non-folded players
    const activeStacks = players
      .filter(p => !simulation.folded.has(p.seatNumber))
      .map(p => p.chipStack);
    const effectiveStack = activeStacks.length > 0 ? Math.min(...activeStacks) : defaultStackBB * bb;
    const effectiveStackBB = Math.round((effectiveStack / bb) * 10) / 10;

    const nowId = `hand_hyp_${Date.now()}`;
    const builtHand: HandRecord = {
      id: nowId,
      handNumber: spotTitle.trim() || `HYP-${Math.floor(1000 + Math.random() * 9000)}`,
      sessionId: HYPOTHETICAL_SESSION_ID,
      sessionName: HYPOTHETICAL_SESSION_NAME,
      date: new Date().toISOString().split('T')[0],
      room: 'Hypothetical Lab',
      stakes: `$${sb}/$${bb}`,
      smallBlind: sb,
      bigBlind: bb,
      tableSize,
      heroSeat,
      heroPosition: heroSeatObj.position,
      heroCards: [heroCards[0]!, heroCards[1]!],
      board,
      flop,
      turn,
      river,
      potType,
      totalPot,
      totalPotBB,
      effectiveStack,
      effectiveStackBB,
      netResult: 0,
      netResultBB: 0,
      won: true,
      analyzed: false,
      vpip: true,
      tags: Array.from(new Set([...spotTags, potType, 'Hypothetical'])),
      notes: spotNotes.trim() || `Custom hypothetical ${potType} spot built in Hypothetical Lab.`,
      players,
      actions: finalActions,
      showdownCards,
      winners: []
    };

    // If river showdown with villain cards, evaluate exact winner
    const evaluated = evaluateShowdownResult(builtHand);
    if (evaluated) {
      builtHand.winners = evaluated.winners;
      builtHand.won = evaluated.won;
      builtHand.netResult = evaluated.netResult;
      builtHand.netResultBB = evaluated.netResultBB;
    }

    onSaveAndLaunch(builtHand);
  };

  // Helper formatting
  const formatVal = (dollars: number) => {
    const bbs = Math.round((dollars / bb) * 10) / 10;
    return currencyMode === '$' ? `$${Math.round(dollars)} (${bbs} BB)` : `${bbs} BB ($${Math.round(dollars)})`;
  };

  const actorSeatObj = seats.find(s => s.seatNumber === selectedActorSeat);
  const actorCurrentWager = simulation.activeStreetWagers[selectedActorSeat] || 0;
  const amountToCall = Math.max(0, simulation.activeStreetMaxBet - actorCurrentWager);
  const actorRemainingStack = simulation.stacks[selectedActorSeat] ?? 0;

  return (
    <div className="flex flex-col h-full bg-[#0D0E11] text-gray-200 overflow-hidden select-none">
      {/* Top Bar */}
      <div className="px-5 py-3.5 bg-[#13151D] border-b border-[#202533] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/40 flex items-center justify-center text-primary">
            <FlaskConical className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-sm font-extrabold text-white tracking-tight flex items-center space-x-2">
              <span>Hypothetical Spot Builder</span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-primary/20 text-primary border border-primary/30">
                Blank Slate Lab
              </span>
            </h1>
            <p className="text-[11px] text-gray-400">
              Plug in any cards, board, stacks, and actions — then analyze live ranges & equity in the Replayer
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {onOpenVoiceHand && (
            <button
              type="button"
              onClick={onOpenVoiceHand}
              className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500/20 to-orange-500/20 hover:from-amber-500/30 hover:to-orange-500/30 border border-amber-500/50 text-xs font-bold text-amber-300 transition"
            >
              <Mic className="w-3.5 h-3.5 text-amber-400" />
              <span>Talk Hand with AI</span>
            </button>
          )}
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 rounded-lg bg-[#1A1D26] hover:bg-[#232836] border border-[#2B3142] text-xs font-semibold text-gray-300 transition"
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={handleResetBlankSlate}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#1A1D26] hover:bg-[#232836] border border-[#2B3142] text-xs font-semibold text-gray-300 hover:text-white transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Blank</span>
          </button>
          <button
            type="button"
            onClick={handleBuildAndLaunch}
            className="flex items-center space-x-1.5 px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-extrabold shadow-lg shadow-orange-950/40 transition active:scale-[0.99]"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>Save & Study in Replayer</span>
          </button>
        </div>
      </div>

      {/* Validation Banner */}
      {validationError && (
        <div className="px-5 py-2 bg-rose-950/70 border-b border-rose-500/40 text-rose-200 text-xs font-semibold flex items-center justify-between">
          <span>{validationError}</span>
          <button onClick={() => setValidationError(null)} className="text-rose-300 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main 3-Column Builder Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-y-auto lg:overflow-hidden">
        {/* Column 1 (3 cols): Table, Stakes & Seats */}
        <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[#202533] bg-[#111319] p-4 overflow-y-auto space-y-5">
          {/* Table Size & Stakes */}
          <div className="space-y-3">
            <div className="flex items-center space-x-1.5 text-[11px] font-black uppercase tracking-wider text-primary">
              <Users className="w-3.5 h-3.5" />
              <span>1. Table & Stakes</span>
            </div>

            {/* Table size */}
            <div>
              <label className="text-[10px] font-bold uppercase text-gray-400 block mb-1.5">Table Size</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['6-max', '8-max', '9-max'] as const).map(sz => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => handleChangeTableSize(sz)}
                    className={`py-1.5 rounded-lg text-xs font-bold border transition ${
                      tableSize === sz
                        ? 'bg-primary/20 border-primary text-primary'
                        : 'bg-[#171A23] border-[#262B38] text-gray-400 hover:text-white'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            {/* Stakes */}
            <div>
              <label className="text-[10px] font-bold uppercase text-gray-400 block mb-1.5">Stakes</label>
              <div className="grid grid-cols-4 gap-1 mb-2">
                {STAKES_PRESETS.map(st => (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() => handleChangeStakes(st.sb, st.bb)}
                    className={`py-1 rounded text-[11px] font-mono font-bold border transition ${
                      sb === st.sb && bb === st.bb
                        ? 'bg-primary/20 border-primary text-primary'
                        : 'bg-[#171A23] border-[#262B38] text-gray-400 hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-[#171A23] border border-[#262B38] rounded-lg px-2.5 py-1 flex items-center justify-between">
                  <span className="text-[10px] text-gray-400 font-bold">SB $</span>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={sb}
                    onChange={e => handleChangeStakes(Math.max(0.5, parseFloat(e.target.value) || 1), bb)}
                    className="w-14 bg-transparent text-right text-xs font-mono font-bold text-white focus:outline-none"
                  />
                </div>
                <div className="bg-[#171A23] border border-[#262B38] rounded-lg px-2.5 py-1 flex items-center justify-between">
                  <span className="text-[10px] text-gray-400 font-bold">BB $</span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={bb}
                    onChange={e => handleChangeStakes(sb, Math.max(1, parseFloat(e.target.value) || 2))}
                    className="w-14 bg-transparent text-right text-xs font-mono font-bold text-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Effective Stack */}
            <div>
              <label className="text-[10px] font-bold uppercase text-gray-400 block mb-1.5">
                Starting Stacks (BB)
              </label>
              <div className="flex flex-wrap gap-1">
                {[50, 100, 150, 200, 300].map(stBB => (
                  <button
                    key={stBB}
                    type="button"
                    onClick={() => handleApplyDefaultStack(stBB)}
                    className={`px-2 py-1 rounded text-[11px] font-mono font-bold border transition ${
                      defaultStackBB === stBB
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                        : 'bg-[#171A23] border-[#262B38] text-gray-400 hover:text-white'
                    }`}
                  >
                    {stBB}BB
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Seat Lineup & Hero Selection */}
          <div className="space-y-2 pt-3 border-t border-[#202533]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-gray-400">
                Click Seat to Set Hero
              </span>
              <span className="text-[10px] text-primary font-mono font-bold">
                Hero: {seats.find(s => s.seatNumber === heroSeat)?.position}
              </span>
            </div>

            <div className="space-y-1.5">
              {seats.map(s => {
                const isHero = s.seatNumber === heroSeat;
                return (
                  <div
                    key={s.seatNumber}
                    className={`p-2 rounded-lg border transition flex flex-col gap-1.5 ${
                      isHero
                        ? 'bg-primary/10 border-primary/60'
                        : 'bg-[#161922] border-[#252A38]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setHeroSeat(s.seatNumber)}
                        className="flex items-center space-x-1.5 text-left"
                      >
                        <span
                          className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded font-mono ${
                            isHero
                              ? 'bg-primary text-white'
                              : 'bg-[#222838] text-gray-300'
                          }`}
                        >
                          {s.position}
                        </span>
                        <span className="text-xs font-bold text-white">
                          {isHero ? 'HERO (You)' : s.name}
                        </span>
                      </button>

                      {/* Per-seat stack BB */}
                      <div className="flex items-center space-x-1 bg-[#101218] border border-[#262B38] rounded px-1.5 py-0.5">
                        <input
                          type="number"
                          min={5}
                          step={5}
                          value={s.stackBB}
                          onChange={e => {
                            const val = Math.max(1, parseFloat(e.target.value) || 100);
                            setSeats(prev =>
                              prev.map(item =>
                                item.seatNumber === s.seatNumber ? { ...item, stackBB: val } : item
                              )
                            );
                          }}
                          className="w-11 bg-transparent text-right text-[11px] font-mono font-bold text-emerald-400 focus:outline-none"
                        />
                        <span className="text-[9.5px] font-mono text-gray-500">BB</span>
                      </div>
                    </div>

                    {!isHero && (
                      <div className="flex items-center justify-between gap-2">
                        <select
                          value={s.archetype}
                          onChange={e => {
                            const arch = e.target.value as PlayerArchetype;
                            setSeats(prev =>
                              prev.map(item =>
                                item.seatNumber === s.seatNumber ? { ...item, archetype: arch } : item
                              )
                            );
                          }}
                          className="flex-1 bg-[#101218] border border-[#262B38] rounded px-2 py-0.5 text-[10px] font-semibold text-gray-300 focus:outline-none focus:border-primary"
                        >
                          {ARCHETYPE_OPTIONS.map(a => (
                            <option key={a} value={a}>{a}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Spot Title, Notes & Tags */}
          <div className="space-y-2.5 pt-3 border-t border-[#202533]">
            <label className="text-[10px] font-bold uppercase text-gray-400 block">
              Spot Label & Notes (Optional)
            </label>
            <input
              type="text"
              value={spotTitle}
              onChange={e => setSpotTitle(e.target.value)}
              placeholder="e.g. BTN vs BB 3BP on Paired Flop"
              className="w-full bg-[#161922] border border-[#262B38] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary"
            />
            <textarea
              rows={2}
              value={spotNotes}
              onChange={e => setSpotNotes(e.target.value)}
              placeholder="Key question or read for this spot..."
              className="w-full bg-[#161922] border border-[#262B38] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary resize-none"
            />
            <div className="flex flex-wrap gap-1 items-center">
              {spotTags.map(t => (
                <span
                  key={t}
                  className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-[#1C202C] border border-[#2B3142] text-[10px] font-semibold text-gray-300"
                >
                  <span>{t}</span>
                  {t !== 'Hypothetical' && (
                    <button
                      type="button"
                      onClick={() => setSpotTags(prev => prev.filter(x => x !== t))}
                      className="text-gray-500 hover:text-rose-400"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </span>
              ))}
              <div className="flex items-center">
                <input
                  type="text"
                  value={customTagInput}
                  onChange={e => setCustomTagInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && customTagInput.trim()) {
                      setSpotTags(prev => Array.from(new Set([...prev, customTagInput.trim()])));
                      setCustomTagInput('');
                    }
                  }}
                  placeholder="+ Tag"
                  className="w-20 bg-[#161922] border border-[#262B38] rounded px-1.5 py-0.5 text-[10px] text-white placeholder-gray-500 focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Column 2 (5 cols): Visual Cards & 52-Card Deck Picker */}
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#202533] bg-[#0E1015] p-4 sm:p-5 overflow-y-auto flex flex-col space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-1.5 text-[11px] font-black uppercase tracking-wider text-primary">
              <Sparkles className="w-3.5 h-3.5" />
              <span>2. Cards & Board Setup</span>
            </div>
            <span className="text-[11px] text-gray-400">
              Click a slot, then pick from the deck below
            </span>
          </div>

          {/* Card Slots Area */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Hero Hole Cards */}
            <div className="bg-[#141720] border border-[#242938] rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-white">
                  Hero Cards <span className="text-primary">*</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleDealRandom('hero')}
                  className="flex items-center space-x-1 text-[10px] font-bold text-gray-400 hover:text-primary transition"
                >
                  <Shuffle className="w-3 h-3" />
                  <span>Random</span>
                </button>
              </div>
              <div className="flex items-center space-x-2">
                {(['hero0', 'hero1'] as const).map((slot, i) => {
                  const card = heroCards[i];
                  const isActive = activeSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setActiveSlot(slot)}
                      onDoubleClick={() => clearCardSlot(slot)}
                      title={card ? 'Click to select slot, double-click to clear' : 'Click to assign Hero card'}
                      className={`relative rounded-lg p-1 transition ${
                        isActive
                          ? 'ring-2 ring-primary bg-primary/10 scale-105'
                          : 'hover:bg-white/5'
                      }`}
                    >
                      {card ? (
                        <CardView card={card} size="md" fourColorDeck={fourColorDeck} />
                      ) : (
                        <div className="w-11 h-16 rounded-lg border-2 border-dashed border-[#343B4E] bg-[#0F1118] flex items-center justify-center text-[10px] font-mono font-bold text-gray-500">
                          H{i + 1}
                        </div>
                      )}
                      {card && (
                        <span
                          onClick={e => {
                            e.stopPropagation();
                            clearCardSlot(slot);
                            setActiveSlot(slot);
                          }}
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#1C202C] border border-gray-600 text-gray-300 hover:bg-rose-600 hover:text-white flex items-center justify-center text-[9px]"
                        >
                          ×
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Villain Exact Cards */}
            <div className="bg-[#141720] border border-[#242938] rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-gray-300">
                  Villain Cards <span className="text-[10px] text-gray-500 font-normal">(Optional)</span>
                </span>
                <select
                  value={villainCardSeat}
                  onChange={e => setVillainCardSeat(Number(e.target.value))}
                  className="bg-[#0F1118] border border-[#2B3142] rounded px-1.5 py-0.5 text-[10px] font-mono font-bold text-primary focus:outline-none"
                >
                  {seats
                    .filter(s => s.seatNumber !== heroSeat)
                    .map(s => (
                      <option key={s.seatNumber} value={s.seatNumber}>
                        {s.position}
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex items-center space-x-2">
                {(['villain0', 'villain1'] as const).map((slot, i) => {
                  const card = villainCards[i];
                  const isActive = activeSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setActiveSlot(slot)}
                      onDoubleClick={() => clearCardSlot(slot)}
                      className={`relative rounded-lg p-1 transition ${
                        isActive
                          ? 'ring-2 ring-amber-400 bg-amber-400/10 scale-105'
                          : 'hover:bg-white/5'
                      }`}
                    >
                      {card ? (
                        <CardView card={card} size="md" fourColorDeck={fourColorDeck} />
                      ) : (
                        <div className="w-11 h-16 rounded-lg border-2 border-dashed border-[#2C3345] bg-[#0F1118] flex items-center justify-center text-[10px] font-mono font-bold text-gray-500">
                          V{i + 1}
                        </div>
                      )}
                      {card && (
                        <span
                          onClick={e => {
                            e.stopPropagation();
                            clearCardSlot(slot);
                            setActiveSlot(slot);
                          }}
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#1C202C] border border-gray-600 text-gray-300 hover:bg-rose-600 hover:text-white flex items-center justify-center text-[9px]"
                        >
                          ×
                        </span>
                      )}
                    </button>
                  );
                })}
                <div className="text-[10px] text-gray-500 leading-tight pl-1">
                  Leave empty to study vs Villain's range
                </div>
              </div>
            </div>
          </div>

          {/* Community Board Slots */}
          <div className="bg-[#141720] border border-[#242938] rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-white">
                Community Board <span className="text-[10px] text-gray-500 font-normal">(Leave blank for Preflop / Flop / Turn spots)</span>
              </span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => handleDealRandom('flop')}
                  className="text-[10px] font-bold text-gray-400 hover:text-emerald-400 transition"
                >
                  + Flop
                </button>
                <button
                  type="button"
                  onClick={() => handleDealRandom('turn')}
                  className="text-[10px] font-bold text-gray-400 hover:text-sky-400 transition"
                >
                  + Turn
                </button>
                <button
                  type="button"
                  onClick={() => handleDealRandom('river')}
                  className="text-[10px] font-bold text-gray-400 hover:text-amber-400 transition"
                >
                  + River
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBoardCards([null, null, null, null, null]);
                    setActiveSlot('flop0');
                  }}
                  className="text-[10px] font-bold text-gray-500 hover:text-rose-400 transition"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center space-x-1.5">
                {(['flop0', 'flop1', 'flop2'] as const).map((slot, idx) => {
                  const card = boardCards[idx];
                  const isActive = activeSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setActiveSlot(slot)}
                      className={`relative rounded-lg p-1 transition ${
                        isActive ? 'ring-2 ring-emerald-400 bg-emerald-400/10 scale-105' : 'hover:bg-white/5'
                      }`}
                    >
                      {card ? (
                        <CardView card={card} size="md" fourColorDeck={fourColorDeck} />
                      ) : (
                        <div className="w-11 h-16 rounded-lg border-2 border-dashed border-[#343B4E] bg-[#0F1118] flex items-center justify-center text-[10px] font-mono font-bold text-gray-500">
                          F{idx + 1}
                        </div>
                      )}
                      {card && (
                        <span
                          onClick={e => {
                            e.stopPropagation();
                            clearCardSlot(slot);
                            setActiveSlot(slot);
                          }}
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#1C202C] border border-gray-600 text-gray-300 hover:bg-rose-600 hover:text-white flex items-center justify-center text-[9px]"
                        >
                          ×
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="h-10 w-px bg-[#262C3C] hidden sm:block" />

              {/* Turn & River */}
              <div className="flex items-center space-x-2">
                {([
                  { slot: 'turn' as const, idx: 3, label: 'TURN', ring: 'ring-sky-400 bg-sky-400/10' },
                  { slot: 'river' as const, idx: 4, label: 'RIVER', ring: 'ring-amber-400 bg-amber-400/10' }
                ]).map(({ slot, idx, label, ring }) => {
                  const card = boardCards[idx];
                  const isActive = activeSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setActiveSlot(slot)}
                      className={`relative rounded-lg p-1 transition ${
                        isActive ? `ring-2 ${ring} scale-105` : 'hover:bg-white/5'
                      }`}
                    >
                      {card ? (
                        <CardView card={card} size="md" fourColorDeck={fourColorDeck} />
                      ) : (
                        <div className="w-11 h-16 rounded-lg border-2 border-dashed border-[#343B4E] bg-[#0F1118] flex items-center justify-center text-[9px] font-mono font-bold text-gray-500">
                          {label}
                        </div>
                      )}
                      {card && (
                        <span
                          onClick={e => {
                            e.stopPropagation();
                            clearCardSlot(slot);
                            setActiveSlot(slot);
                          }}
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#1C202C] border border-gray-600 text-gray-300 hover:bg-rose-600 hover:text-white flex items-center justify-center text-[9px]"
                        >
                          ×
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 52-Card Interactive Deck Matrix */}
          <div className="bg-[#141720] border border-[#242938] rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-gray-400">
              <span>52-Card Deck Picker</span>
              <span className="text-primary font-mono">
                Target: {activeSlot.toUpperCase()}
              </span>
            </div>

            <div className="space-y-1.5">
              {(['s', 'h', 'd', 'c'] as Suit[]).map(suit => {
                const suitColor =
                  suit === 'h'
                    ? 'text-rose-400 border-rose-500/25 hover:border-rose-400'
                    : suit === 'd'
                    ? fourColorDeck
                      ? 'text-sky-400 border-sky-500/25 hover:border-sky-400'
                      : 'text-rose-400 border-rose-500/25 hover:border-rose-400'
                    : suit === 'c'
                    ? fourColorDeck
                      ? 'text-emerald-400 border-emerald-500/25 hover:border-emerald-400'
                      : 'text-gray-200 border-gray-500/25 hover:border-gray-300'
                    : 'text-gray-200 border-gray-500/25 hover:border-gray-300';

                return (
                  <div
                    key={suit}
                    className="gap-1"
                    style={{ display: 'grid', gridTemplateColumns: 'repeat(13, minmax(0, 1fr))' }}
                  >
                    {DISPLAY_RANKS.map(rank => {
                      const card: Card = { rank, suit };
                      const usedEntry = usedCardsMap.find(u => areCardsEqual(u.card, card));
                      return (
                        <button
                          key={`${rank}${suit}`}
                          type="button"
                          onClick={() => handleSelectCard(card)}
                          className={`relative h-9 rounded-md border flex flex-col items-center justify-center font-mono text-[11px] font-extrabold transition ${
                            usedEntry
                              ? 'bg-[#0C0E14] border-[#222633] text-gray-600 opacity-45 hover:opacity-80'
                              : `bg-[#1B202C] ${suitColor} hover:bg-[#252C3D] hover:scale-105 active:scale-95`
                          }`}
                        >
                          <span className="leading-none">{rank}</span>
                          <span className="text-[10px] leading-none mt-0.5">{SUIT_SYMBOLS[suit]}</span>
                          {usedEntry && (
                            <span className="absolute -top-1 -right-1 px-1 rounded bg-primary text-white text-[8px] font-black leading-tight">
                              {usedEntry.tag}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Column 3 (4 cols): Street-by-Street Action Builder */}
        <div className="lg:col-span-4 bg-[#111319] p-4 flex flex-col min-h-0 overflow-y-auto space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-1.5 text-[11px] font-black uppercase tracking-wider text-primary">
              <Layers className="w-3.5 h-3.5" />
              <span>3. Action Builder</span>
            </div>
            <div className="text-xs font-mono font-extrabold text-emerald-400 bg-emerald-950/50 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
              POT {formatVal(simulation.runningPot)}
            </div>
          </div>

          {/* Quick Preflop Pot Templates */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase text-gray-400">Quick Preflop Starters</span>
            <div className="flex flex-wrap gap-1.5">
              {([
                { id: 'blank', label: 'Blank (Blinds)' },
                { id: 'srp', label: 'SRP' },
                { id: '3bp', label: '3-Bet Pot' },
                { id: '4bp', label: '4-Bet Pot' },
                { id: 'limped', label: 'Limped' }
              ] as const).map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleApplyPreflopTemplate(t.id)}
                  className="px-2.5 py-1 rounded-md bg-[#181C26] hover:bg-[#232938] border border-[#2B3142] text-[11px] font-bold text-gray-300 hover:text-white transition"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Street Selector Tabs */}
          <div className="grid grid-cols-4 gap-1 bg-[#0C0E13] p-1 rounded-lg border border-[#222631]">
            {(['preflop', 'flop', 'turn', 'river'] as Street[]).map(st => {
              const count = builderActions.filter(a => a.street === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setActiveStreet(st)}
                  className={`py-1.5 rounded-md text-[11px] font-extrabold uppercase tracking-wider transition flex items-center justify-center space-x-1 ${
                    activeStreet === st
                      ? 'bg-primary text-white shadow'
                      : 'text-gray-400 hover:text-white hover:bg-[#171A23]'
                  }`}
                >
                  <span>{st}</span>
                  {count > 0 && (
                    <span className={`text-[9px] px-1 rounded-full ${activeStreet === st ? 'bg-black/25' : 'bg-[#222736]'}`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Add Action Box */}
          <div className="bg-[#151822] border border-[#252B3A] rounded-xl p-3 space-y-3">
            {/* Actor Selector */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-bold uppercase text-gray-400">Who Acts?</span>
                {actorSeatObj && (
                  <span className="text-[10px] font-mono text-gray-400">
                    Stack: {formatVal(actorRemainingStack)}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {seats.map(s => {
                  const isFolded = simulation.folded.has(s.seatNumber);
                  const isHero = s.seatNumber === heroSeat;
                  const isSelected = selectedActorSeat === s.seatNumber;
                  return (
                    <button
                      key={s.seatNumber}
                      type="button"
                      disabled={isFolded}
                      onClick={() => setSelectedActorSeat(s.seatNumber)}
                      className={`px-2 py-1 rounded text-[11px] font-mono font-bold border transition ${
                        isFolded
                          ? 'bg-[#101218] border-transparent text-gray-600 line-through cursor-not-allowed'
                          : isSelected
                          ? 'bg-primary text-white border-primary shadow-sm'
                          : isHero
                          ? 'bg-amber-500/10 border-amber-500/40 text-amber-300 hover:bg-amber-500/20'
                          : 'bg-[#1B202C] border-[#2C3345] text-gray-300 hover:text-white'
                      }`}
                    >
                      {s.position}{isHero ? ' ★' : ''}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons: Fold / Check / Call */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => handleAddAction('fold')}
                className="py-1.5 rounded-lg bg-[#1D202B] hover:bg-gray-700/60 border border-[#303647] text-xs font-bold text-gray-300 transition"
              >
                Fold
              </button>
              <button
                type="button"
                disabled={amountToCall > 0}
                onClick={() => handleAddAction('check')}
                className={`py-1.5 rounded-lg border text-xs font-bold transition ${
                  amountToCall > 0
                    ? 'bg-[#12141B] border-[#202430] text-gray-600 cursor-not-allowed'
                    : 'bg-sky-600/20 hover:bg-sky-600/35 border-sky-500/50 text-sky-300'
                }`}
              >
                Check
              </button>
              <button
                type="button"
                disabled={amountToCall <= 0}
                onClick={() => handleAddAction('call')}
                className={`py-1.5 rounded-lg border text-xs font-bold transition ${
                  amountToCall <= 0
                    ? 'bg-[#12141B] border-[#202430] text-gray-600 cursor-not-allowed'
                    : 'bg-emerald-600/25 hover:bg-emerald-600/40 border-emerald-500/60 text-emerald-300'
                }`}
              >
                {amountToCall > 0
                  ? `Call ${currencyMode === '$' ? `$${Math.round(amountToCall)}` : `${Math.round((amountToCall / bb) * 10) / 10}BB`}`
                  : 'Call'}
              </button>
            </div>

            {/* Bet / Raise Sizing */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <div className="flex-1 flex items-center bg-[#0F1118] border border-[#2C3345] rounded-lg px-2.5 py-1">
                  <span className="text-[10px] font-mono font-bold text-gray-400 mr-1.5">
                    {currencyMode === '$' ? '$' : 'BB'}
                  </span>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={customBetInput}
                    onChange={e => setCustomBetInput(e.target.value)}
                    className="w-full bg-transparent text-xs font-mono font-bold text-white focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleAddAction(simulation.activeStreetMaxBet > 0 ? 'raise' : 'bet')
                  }
                  className="px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-extrabold transition flex items-center space-x-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{simulation.activeStreetMaxBet > 0 ? 'Raise To' : 'Bet'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddAction('all-in', undefined, true)}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/50 text-amber-300 text-xs font-extrabold transition shrink-0"
                >
                  All-In
                </button>
              </div>

              {/* Quick Sizing Chips */}
              <div className="flex flex-wrap gap-1">
                {activeStreet === 'preflop' ? (
                  [2.5, 3, 4, 9, 12, 24].map(mult => (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => handleAddAction('raise', bb * mult)}
                      className="px-2 py-0.5 rounded bg-[#1B202C] hover:bg-[#262D3E] border border-[#2C3345] text-[10px] font-mono font-bold text-gray-300 hover:text-white transition"
                    >
                      {mult} BB
                    </button>
                  ))
                ) : (
                  [
                    { label: '33%', mult: 0.33 },
                    { label: '50%', mult: 0.5 },
                    { label: '75%', mult: 0.75 },
                    { label: '100% Pot', mult: 1.0 },
                    { label: '150%', mult: 1.5 }
                  ].map(sz => {
                    const amt = Math.max(bb, Math.round(simulation.runningPot * sz.mult));
                    return (
                      <button
                        key={sz.label}
                        type="button"
                        onClick={() =>
                          handleAddAction(
                            simulation.activeStreetMaxBet > 0 ? 'raise' : 'bet',
                            amt
                          )
                        }
                        className="px-2 py-0.5 rounded bg-[#1B202C] hover:bg-[#262D3E] border border-[#2C3345] text-[10px] font-mono font-bold text-gray-300 hover:text-white transition"
                      >
                        {sz.label}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Built Actions List */}
          <div className="flex-1 flex flex-col min-h-[160px] bg-[#0D0F14] border border-[#222631] rounded-xl overflow-hidden">
            <div className="px-3 py-2 bg-[#141720] border-b border-[#222631] flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-gray-300">
                Action Script ({simulation.computedActions.length})
              </span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={handleUndoAction}
                  title="Undo last action"
                  className="flex items-center space-x-1 text-[10px] font-semibold text-gray-400 hover:text-white transition"
                >
                  <Undo2 className="w-3 h-3" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleClearStreet(activeStreet)}
                  className="text-[10px] font-semibold text-gray-500 hover:text-rose-400 transition"
                >
                  Clear {activeStreet}
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {simulation.computedActions.map(act => (
                <div
                  key={act.id}
                  className="px-2 py-1 rounded bg-[#151822] border border-[#222736] flex items-center justify-between text-[11px] group"
                >
                  <div className="flex items-center space-x-1.5 min-w-0">
                    <span className="text-[9px] uppercase font-mono font-bold text-gray-500 w-10 shrink-0">
                      {act.street.slice(0, 4)}
                    </span>
                    <span
                      className={`font-mono font-bold px-1 rounded text-[10px] ${
                        act.isHero ? 'bg-primary/20 text-primary' : 'bg-[#222838] text-gray-300'
                      }`}
                    >
                      {act.playerPosition}
                    </span>
                    <span className="text-gray-200 truncate">{act.description}</span>
                  </div>
                  <div className="flex items-center space-x-2 shrink-0 ml-2">
                    <span className="font-mono text-[10px] text-gray-500">
                      {currencyMode === '$' ? `$${Math.round(act.potAfter)}` : `${act.potAfterBB}BB`}
                    </span>
                    {act.actionType !== 'post_sb' && act.actionType !== 'post_bb' && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAction(act.id)}
                        className="text-gray-600 hover:text-rose-400 opacity-60 group-hover:opacity-100 transition"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Launch CTA for convenience */}
          <button
            type="button"
            onClick={handleBuildAndLaunch}
            className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-extrabold shadow-lg shadow-orange-950/40 transition flex items-center justify-center space-x-2 shrink-0"
          >
            <Check className="w-4 h-4" />
            <span>Save Spot & Open Interactive Replayer</span>
          </button>
        </div>
      </div>
    </div>
  );
};
