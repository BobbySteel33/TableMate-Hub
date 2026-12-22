import { Rank, Card, PlayerArchetype } from '../types/poker';

export const RANKS: Rank[] = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];

export type ContinuanceCategory = 
  | 'Monsters & Sets'
  | 'Top Pair'
  | 'Middle & Weak Pair'
  | 'Pair + Draw'
  | 'Strong Draws (FD/OESD)'
  | 'Gutshots & Overcards'
  | 'Air & Missed';

export interface MatrixCell {
  hand: string; // e.g. "AKs", "AKo", "AA"
  row: number;
  col: number;
  isPair: boolean;
  isSuited: boolean;
  isOffsuit: boolean;
  combosCount: number; // 6 for pairs, 4 for suited, 12 for offsuit
  inPreflopRange: boolean;
  category: ContinuanceCategory;
  isRetained: boolean;
}

// Generate the 13x13 grid labels
export function getMatrixHandName(row: number, col: number): { name: string; isPair: boolean; isSuited: boolean; isOffsuit: boolean; combos: number } {
  const r1 = RANKS[row];
  const r2 = RANKS[col];
  if (row === col) {
    return { name: `${r1}${r2}`, isPair: true, isSuited: false, isOffsuit: false, combos: 6 };
  } else if (row < col) {
    return { name: `${r1}${r2}s`, isPair: false, isSuited: true, isOffsuit: false, combos: 4 };
  } else {
    return { name: `${r2}${r1}o`, isPair: false, isSuited: false, isOffsuit: true, combos: 12 };
  }
}

// Default preflop ranges by archetype (simplified standard opening/flatting ranges)
export function getPreflopRangeForArchetype(archetype: PlayerArchetype, position: string): Set<string> {
  const pairs = ['AA', 'KK', 'QQ', 'JJ', 'TT', '99', '88', '77', '66', '55', '44', '33', '22'];
  const suitedAces = ['AKs', 'AQs', 'AJs', 'ATs', 'A9s', 'A8s', 'A7s', 'A6s', 'A5s', 'A4s', 'A3s', 'A2s'];
  const suitedBroadways = ['KQs', 'KJs', 'KTs', 'QJs', 'QTs', 'JTs'];
  const suitedConnectors = ['T9s', '98s', '87s', '76s', '65s', '54s'];
  const offsuitBroadways = ['AKo', 'AQo', 'AJo', 'ATo', 'KQo', 'KJo', 'QJo'];

  const set = new Set<string>();

  if (archetype === 'Nit (Tight-Passive / OMC)') {
    // Top ~12%
    ['AA', 'KK', 'QQ', 'JJ', 'TT', '99', '88', 'AKs', 'AQs', 'AJs', 'KQs', 'AKo', 'AQo'].forEach(h => set.add(h));
  } else if (archetype === 'Aggro Young Reg') {
    // Solid ~25%
    [...pairs, ...suitedAces, ...suitedBroadways, 'T9s', '98s', '87s', '76s', ...offsuitBroadways].forEach(h => set.add(h));
  } else if (archetype === 'Sticky Calling Station') {
    // Wide ~42%
    [...pairs, ...suitedAces, ...suitedBroadways, ...suitedConnectors, ...offsuitBroadways, 'K9s', 'Q9s', 'J9s', 'A9o', 'KTo', 'QTo', 'JTo'].forEach(h => set.add(h));
  } else if (archetype === 'Loose-Aggressive Maniac') {
    // Super wide ~55%
    [
      ...pairs, ...suitedAces, ...suitedBroadways, ...suitedConnectors, ...offsuitBroadways,
      'K9s', 'K8s', 'K7s', 'Q9s', 'Q8s', 'J9s', 'J8s', 'T8s', '97s', '86s', '75s',
      'A9o', 'A8o', 'A7o', 'A5o', 'KTo', 'K9o', 'QTo', 'Q9o', 'JTo', 'J9o', 'T9o'
    ].forEach(h => set.add(h));
  } else {
    // Standard Live Rec ~30%
    [
      ...pairs.slice(0, 10), ...suitedAces, ...suitedBroadways, 'T9s', '98s', '87s',
      'AKo', 'AQo', 'AJo', 'ATo', 'KQo', 'KJo'
    ].forEach(h => set.add(h));
  }

  return set;
}

// Categorize any hand against the board cards
export function categorizeHandAgainstBoard(hand: string, board: Card[]): ContinuanceCategory {
  if (board.length === 0) return 'Air & Missed';

  const rankValues: Record<Rank, number> = {
    'A': 14, 'K': 13, 'Q': 12, 'J': 11, 'T': 10,
    '9': 9, '8': 8, '7': 7, '6': 6, '5': 5, '4': 4, '3': 3, '2': 2
  };

  const boardRanks = board.map(c => c.rank);
  const sortedBoardRanks = [...boardRanks].sort((a, b) => rankValues[b] - rankValues[a]);
  const highestBoardRank = sortedBoardRanks[0];
  const secondBoardRank = sortedBoardRanks[1] || sortedBoardRanks[0];

  const r1 = hand[0] as Rank;
  const r2 = hand[1] as Rank;
  const isPair = hand.length === 2 && r1 === r2;
  const isSuited = hand.endsWith('s');

  // Check Set
  if (isPair && boardRanks.includes(r1)) {
    return 'Monsters & Sets';
  }

  // Check Overpair
  if (isPair && rankValues[r1] > rankValues[highestBoardRank]) {
    return 'Monsters & Sets';
  }

  // Check Two Pair
  if (boardRanks.includes(r1) && boardRanks.includes(r2)) {
    return 'Monsters & Sets';
  }

  // Check Top Pair
  if (r1 === highestBoardRank || r2 === highestBoardRank) {
    if (isSuited) return 'Pair + Draw';
    return 'Top Pair';
  }

  // Check Second / Middle Pair
  if (r1 === secondBoardRank || r2 === secondBoardRank) {
    return 'Middle & Weak Pair';
  }

  // Pocket Pair below top card
  if (isPair) {
    if (rankValues[r1] > rankValues[secondBoardRank]) {
      return 'Middle & Weak Pair';
    }
    return 'Middle & Weak Pair';
  }

  // Weak pair (third card or below)
  if (boardRanks.includes(r1) || boardRanks.includes(r2)) {
    return 'Middle & Weak Pair';
  }

  // Draws
  const isBoardFlushPossible = board.length >= 3;
  if (isSuited) {
    // If suited and board has flush potential
    return 'Strong Draws (FD/OESD)';
  }

  // Broadways / Overcards / Gutshots
  const hasAce = r1 === 'A' || r2 === 'A';
  const hasKing = r1 === 'K' || r2 === 'K';
  if (hasAce || hasKing) {
    return 'Gutshots & Overcards';
  }

  return 'Air & Missed';
}

export const CATEGORY_COLORS: Record<ContinuanceCategory, { bg: string; text: string; border: string }> = {
  'Monsters & Sets': { bg: 'bg-rose-500/30', text: 'text-rose-200', border: 'border-rose-500/60' },
  'Top Pair': { bg: 'bg-emerald-500/30', text: 'text-emerald-200', border: 'border-emerald-500/60' },
  'Middle & Weak Pair': { bg: 'bg-amber-500/25', text: 'text-amber-200', border: 'border-amber-500/50' },
  'Pair + Draw': { bg: 'bg-teal-500/30', text: 'text-teal-200', border: 'border-teal-500/60' },
  'Strong Draws (FD/OESD)': { bg: 'bg-blue-500/30', text: 'text-blue-200', border: 'border-blue-500/60' },
  'Gutshots & Overcards': { bg: 'bg-purple-500/25', text: 'text-purple-200', border: 'border-purple-500/50' },
  'Air & Missed': { bg: 'bg-slate-800/40', text: 'text-slate-400', border: 'border-slate-700/50' }
};
