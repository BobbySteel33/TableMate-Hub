export type Suit = 's' | 'h' | 'd' | 'c';
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'T' | 'J' | 'Q' | 'K' | 'A';

export interface Card {
  rank: Rank;
  suit: Suit;
}

export type Street = 'preflop' | 'flop' | 'turn' | 'river';

export type Position = 'UTG' | 'UTG+1' | 'UTG+2' | 'LJ' | 'HJ' | 'CO' | 'BTN' | 'SB' | 'BB' | 'STR';

export type PlayerArchetype = 
  | 'TAG'
  | 'LAG'
  | 'FISH'
  | 'CALLING STATION'
  | 'MANIAC'
  | 'NIT'
  | 'STANDARD REC'
  | 'Nit (Tight-Passive / OMC)'
  | 'Aggro Young Reg'
  | 'Sticky Calling Station'
  | 'Loose-Aggressive Maniac'
  | 'Standard Live Rec';

export type Venue = 
  | 'Seminole Hard Rock Hollywood'
  | 'PBKC (Palm Beach Kennel Club)'
  | 'Seminole Casino Coconut Creek'
  | 'Hard Rock Tampa'
  | 'DeepStack Live Lab';

export type HandObjective = 
  | 'Pure Value Bet'
  | 'Deny Equity / Protection'
  | 'Pot Control / Realize Equity'
  | 'Semi-Bluff / Bluff'
  | 'Induce / Trap';

export interface FlopDrill {
  villainAction: string;
  textureDescription: string;
  actionContextQuestion: string;
  correctRangeAssessment: string;
  rangeAssessmentOptions: string[];
  rangeAssessmentExplanation: string;
  correctHandObjective: HandObjective;
  objectiveExplanation: string;
  recommendedAction: string;
  actionOptions: { label: string; sizingPct: number; isOptimal: boolean; reasoning: string }[];
  retainedBuckets: string[];
}

export interface TurnDrill {
  turnCard: Card;
  actionBeforeTurn: string;
  villainTurnAction: string;
  potOnTurn: number;
  villainStackOnTurn: number;
  turnThoughtQuestion: string;
  correctTurnAssessment: string;
  turnAssessmentOptions: string[];
  turnAssessmentExplanation: string;
  recommendedTurnAction: string;
  turnActionOptions: { label: string; sizingPct: number; isOptimal: boolean; reasoning: string }[];
  retainedBuckets: string[];
  eliminatedBuckets: string[];
  explanation: string;
}

export interface RiverDrill {
  riverCard: Card;
  actionOnTurn: string;
  villainRiverAction: string;
  potOnRiver: number;
  villainStackOnRiver: number;
  riverThoughtQuestion: string;
  recommendedRiverAction: string;
  riverActionOptions: { 
    label: string; 
    sizingPct: number; 
    dollarAmount: number;
    isOptimal: boolean; 
    reasoning: string;
  }[];
  remainingCombosPreview: string[];
  rangeNarrowingSummary: string;
}

export interface Scenario {
  id: string;
  title: string;
  venue: Venue;
  stakes: string;
  villainArchetype: PlayerArchetype;
  villainPosition: string;
  heroPosition: string;
  heroCards?: [Card, Card];
  heroHand: [Card, Card];
  flopCards: [Card, Card, Card];
  initialPot: number;
  effectiveStack: number;
  preflopActionSummary?: string;
  preflopAction?: string;
  flopDrill: FlopDrill;
  turnDrill: TurnDrill;
  riverDrill: RiverDrill;
}

export type PotType = 'LIMPED' | 'SRP' | '3BP' | '4BP';

export type ActionType = 
  | 'post_sb'
  | 'post_bb'
  | 'post_straddle'
  | 'fold'
  | 'check'
  | 'call'
  | 'bet'
  | 'raise'
  | 'all-in'
  | 'showdown'
  | 'muck';

export interface Player {
  id: string;
  name: string;
  position: Position;
  seatNumber: number;
  chipStack: number; // in $
  chipStackBB: number; // in BB
  isHero: boolean;
  cards?: [Card, Card] | null;
  archetype?: PlayerArchetype;
  avatarSeed?: string;
  avatarColor?: string;
}

export interface PlayerRoundState {
  currentBet: number;
  isFolded: boolean;
  isAllIn: boolean;
  hasActed: boolean;
  stack: number;
  lastAction?: string;
}

export interface HandAction {
  id: string;
  street: Street;
  playerSeat: number;
  playerPosition: Position;
  playerName: string;
  actionType: ActionType;
  amount: number; // $
  amountBB: number; // BB
  potAfter: number; // $
  potAfterBB: number; // BB
  isHero: boolean;
  isAllIn?: boolean;
  description: string;
}

export interface StepSnapshot {
  stepIndex: number;
  actionIndex: number;
  street: Street;
  activeSeat: number | null;
  activePlayerPos: Position | null;
  board: Card[];
  pot: number;
  potBB: number;
  spr: number;
  players: Record<number, PlayerRoundState>;
  description: string;
}

export interface HandRecord {
  id: string;
  handNumber?: string;
  sessionId: string;
  sessionName: string;
  date: string;
  room: string;
  stakes: string;
  smallBlind: number;
  bigBlind: number;
  straddle?: number;
  tableSize: '6-max' | '8-max' | '9-max';
  heroSeat: number;
  heroPosition: Position;
  heroCards: [Card, Card];
  board: Card[];
  flop: [Card, Card, Card] | null;
  turn: Card | null;
  river: Card | null;
  potType: PotType;
  totalPot: number;
  totalPotBB: number;
  effectiveStack: number;
  effectiveStackBB: number;
  netResult: number; // $
  netResultBB: number; // BB
  won: boolean;
  analyzed: boolean;
  vpip: boolean;
  pfr?: boolean;
  threeBet?: boolean;
  cBet?: boolean;
  tags: string[];
  notes: string;
  score?: number; // 0-100 rating
  players: Player[];
  actions: HandAction[];
  showdownCards: Record<string, [Card, Card]>;
  winners: { name: string; position: Position; amount: number; handRankDescription?: string }[];
  villainRanges?: Record<string, Record<Street, StreetRangeSelection>>;
}

export interface Session {
  id: string;
  name: string;
  date: string;
  room: string;
  stakes: string;
  handCount: number;
  netResultBB: number;
  netResultUSD: number;
}

export type MatrixActionType = 
  | 'Raise'
  | 'Call/Flat'
  | 'Fold'
  | 'Check'
  | '3Bet'
  | '4Bet'
  | 'Check-Raise'
  | 'Mixed';

export interface StreetRangeSelection {
  rangeStr: string;
  weights: Record<string, number>; // 13x13 hand name (e.g. "AKs") -> average weight (0-100)
  baseWeights?: Record<string, number>; // incoming/un-narrowed 13x13 weights before bucket filters on this street
  comboWeights?: Record<string, number>; // exact 2-card combo (e.g. "Ac5c") -> weight (0-100)
  baseComboWeights?: Record<string, number>; // incoming/un-narrowed exact combo weights before bucket filters
  actionTypes?: Record<string, MatrixActionType>;
  narrowingBuckets?: Record<string, boolean>; // bucketId -> isEnabled
  notes?: string;
}

export type MadeHandCategory = 
  | 'Straight Flush / Quads'
  | 'Full House'
  | 'Flush'
  | 'Straight'
  | 'Set / Trips'
  | 'Two Pair'
  | 'Overpair'
  | 'Top Pair (Good Kicker)'
  | 'Top Pair (Weak Kicker)'
  | 'Middle Pair'
  | 'Bottom Pair / Underpair'
  | 'Ace-High / King-High'
  | 'Air / No Made Hand';

export type DrawCategory = 
  | 'Combo Draw'
  | 'Nut Flush Draw'
  | 'Flush Draw'
  | 'Open-Ended Straight Draw (OESD)'
  | 'Double Gutshot'
  | 'Gutshot'
  | 'Backdoor Flush Draw'
  | 'Backdoor Straight Draw'
  | 'Overcards'
  | 'Missed Combo Draw'
  | 'Missed Flush Draw'
  | 'Missed Straight Draw';

export interface NarrowingBucket {
  id: string;
  label: string;
  category: 'made' | 'draw';
  comboCount: number;
  percentageOfRange: number;
  isEnabled: boolean;
  combos: string[]; // specific combos like "AsKs", "8c7c"
}

export interface PlayerProfile {
  id: string;
  name: string;
  isHero: boolean;
  archetype: PlayerArchetype;
  handsCount: number;
  winrateBB100: number;
  vpip: number;
  pfr: number;
  threeBet: number;
  wtsd: number;
  defaultPreflopPreset?: string;
  notes: string;
  avatarSeed?: string;
}

export interface SpotStatistic {
  id: string;
  name: string;
  street: 'preflop' | 'postflop';
  category: string;
  description: string;
  percentage: number;
  opportunities: number;
  taken: number;
  matchingHandIds: string[];
}
