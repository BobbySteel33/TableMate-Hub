import { Card, Rank, Suit } from '../types/poker';
import { cardToString, stringToCard } from './pokerEvaluator';

export const MATRIX_RANKS: Rank[] = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];

export interface MatrixHandInfo {
  name: string; // "AKs", "AA", "AKo"
  row: number;
  col: number;
  isPair: boolean;
  isSuited: boolean;
  isOffsuit: boolean;
  combos: [Card, Card][];
  totalPossibleCombos: number;
}

// Generate the full 13x13 hand definitions
export function generateMatrix(): MatrixHandInfo[][] {
  const matrix: MatrixHandInfo[][] = [];

  for (let r = 0; r < MATRIX_RANKS.length; r++) {
    const rowList: MatrixHandInfo[] = [];
    const r1 = MATRIX_RANKS[r];

    for (let c = 0; c < MATRIX_RANKS.length; c++) {
      const r2 = MATRIX_RANKS[c];

      if (r === c) {
        // Pair
        const name = `${r1}${r2}`;
        const combos = getPairCombos(r1);
        rowList.push({
          name,
          row: r,
          col: c,
          isPair: true,
          isSuited: false,
          isOffsuit: false,
          combos,
          totalPossibleCombos: 6
        });
      } else if (r < c) {
        // Suited (above diagonal)
        const name = `${r1}${r2}s`;
        const combos = getSuitedCombos(r1, r2);
        rowList.push({
          name,
          row: r,
          col: c,
          isPair: false,
          isSuited: true,
          isOffsuit: false,
          combos,
          totalPossibleCombos: 4
        });
      } else {
        // Offsuit (below diagonal)
        const name = `${r2}${r1}o`;
        const combos = getOffsuitCombos(r2, r1);
        rowList.push({
          name,
          row: r,
          col: c,
          isPair: false,
          isSuited: false,
          isOffsuit: true,
          combos,
          totalPossibleCombos: 12
        });
      }
    }
    matrix.push(rowList);
  }

  return matrix;
}

export const GLOBAL_MATRIX = generateMatrix();
export const HAND_MAP: Record<string, MatrixHandInfo> = {};
for (const row of GLOBAL_MATRIX) {
  for (const cell of row) {
    HAND_MAP[cell.name] = cell;
  }
}

function getPairCombos(rank: Rank): [Card, Card][] {
  const suits: Suit[] = ['s', 'h', 'd', 'c'];
  const res: [Card, Card][] = [];
  for (let i = 0; i < suits.length; i++) {
    for (let j = i + 1; j < suits.length; j++) {
      res.push([
        { rank, suit: suits[i] },
        { rank, suit: suits[j] }
      ]);
    }
  }
  return res;
}

function getSuitedCombos(r1: Rank, r2: Rank): [Card, Card][] {
  const suits: Suit[] = ['s', 'h', 'd', 'c'];
  return suits.map(s => [
    { rank: r1, suit: s },
    { rank: r2, suit: s }
  ]);
}

function getOffsuitCombos(r1: Rank, r2: Rank): [Card, Card][] {
  const suits: Suit[] = ['s', 'h', 'd', 'c'];
  const res: [Card, Card][] = [];
  for (const s1 of suits) {
    for (const s2 of suits) {
      if (s1 !== s2) {
        res.push([
          { rank: r1, suit: s1 },
          { rank: r2, suit: s2 }
        ]);
      }
    }
  }
  return res;
}

export function comboToString(c: [Card, Card]): string {
  return `${cardToString(c[0])}${cardToString(c[1])}`;
}

export function stringToCombo(str: string): [Card, Card] {
  const c1 = stringToCard(str.slice(0, 2));
  const c2 = stringToCard(str.slice(2, 4));
  return [c1, c2];
}

const RANK_VALUE_MAP: Record<string, number> = {
  'A': 14, 'K': 13, 'Q': 12, 'J': 11, 'T': 10,
  '9': 9, '8': 8, '7': 7, '6': 6, '5': 5, '4': 4, '3': 3, '2': 2
};

export function comboStringToMatrixName(str: string): string {
  if (str.length < 4) return str;
  const r1 = str[0];
  const s1 = str[1];
  const r2 = str[2];
  const s2 = str[3];

  if (r1 === r2) {
    return `${r1}${r2}`;
  }

  const v1 = RANK_VALUE_MAP[r1] || 0;
  const v2 = RANK_VALUE_MAP[r2] || 0;
  const high = v1 >= v2 ? r1 : r2;
  const low = v1 >= v2 ? r2 : r1;

  if (s1 === s2) {
    return `${high}${low}s`;
  } else {
    return `${high}${low}o`;
  }
}

// Check if a combo contains any dead cards
export function isComboBlocked(combo: [Card, Card], deadCards: Card[]): boolean {
  for (const d of deadCards) {
    if (
      (combo[0].rank === d.rank && combo[0].suit === d.suit) ||
      (combo[1].rank === d.rank && combo[1].suit === d.suit)
    ) {
      return true;
    }
  }
  return false;
}

// Filter alive combos for a hand name given dead cards
export function getAliveCombos(handName: string, deadCards: Card[]): [Card, Card][] {
  const info = HAND_MAP[handName];
  if (!info) return [];
  return info.combos.filter(c => !isComboBlocked(c, deadCards));
}

// Convert a set or map of weights into a standard poker range string (e.g. "55+, A7s+, K9s+, QJs, A9o+")
export function formatRangeToString(weights: Record<string, number>): string {
  const includedHands = Object.keys(weights).filter(h => (weights[h] || 0) > 0);
  if (includedHands.length === 0) return 'Empty Range';
  if (includedHands.length === 169) return '100% (Any two cards)';

  // Group pairs, suited, offsuit
  const pairs = includedHands.filter(h => h.length === 2 && h[0] === h[1]);
  const suited = includedHands.filter(h => h.endsWith('s'));
  const offsuit = includedHands.filter(h => h.endsWith('o'));

  const parts: string[] = [];

  // Group pairs with '+' notation
  const pairRanks = pairs.map(h => h[0]);
  const collapsedPairs = collapseRankList(pairRanks, false);
  parts.push(...collapsedPairs.map(p => (p.includes('-') ? p : p.length === 1 ? `${p}${p}` : p)));

  // Group suited
  const suitedByRank: Record<string, string[]> = {};
  for (const s of suited) {
    const high = s[0];
    const low = s[1];
    if (!suitedByRank[high]) suitedByRank[high] = [];
    suitedByRank[high].push(low);
  }
  for (const high of MATRIX_RANKS) {
    if (suitedByRank[high]) {
      const collapsed = collapseRankList(suitedByRank[high], true, high);
      parts.push(...collapsed.map(c => `${high}${c}s`));
    }
  }

  // Group offsuit
  const offsuitByRank: Record<string, string[]> = {};
  for (const o of offsuit) {
    const high = o[0];
    const low = o[1];
    if (!offsuitByRank[high]) offsuitByRank[high] = [];
    offsuitByRank[high].push(low);
  }
  for (const high of MATRIX_RANKS) {
    if (offsuitByRank[high]) {
      const collapsed = collapseRankList(offsuitByRank[high], true, high);
      parts.push(...collapsed.map(c => `${high}${c}o`));
    }
  }

  return parts.slice(0, 10).join(', ') + (parts.length > 10 ? ` (+${parts.length - 10} more)` : '');
}

function collapseRankList(ranks: string[], isConnector = false, highRank = ''): string[] {
  if (ranks.length === 0) return [];
  // Order of ranks
  const order = [...MATRIX_RANKS];
  const sorted = [...ranks].sort((a, b) => order.indexOf(a as Rank) - order.indexOf(b as Rank));

  // Simple aggregation
  if (sorted.length > 2 && sorted[0] === (isConnector ? (highRank === 'A' ? 'K' : MATRIX_RANKS[order.indexOf(highRank as Rank) + 1]) : 'A')) {
    const lowest = sorted[sorted.length - 1];
    return [`${lowest}+`];
  }

  return sorted;
}

// Preset library definitions
export interface RangePreset {
  id: string;
  name: string;
  category: 'RFI' | 'Facing RFI' | 'Live Cash';
  subCategory?: string;
  description: string;
  hands: string[]; // List of hand keys like "AA", "AKs", "AKo"
  defaultWeights?: Record<string, number>;
}

export const PRESET_LIBRARY: RangePreset[] = [
  // RFI
  {
    id: 'rfi_utg',
    name: 'UTG',
    category: 'RFI',
    description: 'Standard 9-max UTG Open (~14% hands)',
    hands: ['AA', 'KK', 'QQ', 'JJ', 'TT', '99', '88', '77', 'AKs', 'AQs', 'AJs', 'ATs', 'KQs', 'KJs', 'QJs', 'JTs', 'T9s', 'AKo', 'AQo']
  },
  {
    id: 'rfi_mp',
    name: 'MP',
    category: 'RFI',
    description: 'Middle Position Open (~18% hands)',
    hands: ['AA', 'KK', 'QQ', 'JJ', 'TT', '99', '88', '77', '66', '55', 'AKs', 'AQs', 'AJs', 'ATs', 'A5s', 'KQs', 'KJs', 'KTs', 'QJs', 'QTs', 'JTs', 'T9s', '98s', 'AKo', 'AQo', 'AJo', 'KQo']
  },
  {
    id: 'rfi_co',
    name: 'CO',
    category: 'RFI',
    description: 'Cutoff Open (~27% hands)',
    hands: [
      'AA', 'KK', 'QQ', 'JJ', 'TT', '99', '88', '77', '66', '55', '44', '33', '22',
      'AKs', 'AQs', 'AJs', 'ATs', 'A9s', 'A8s', 'A7s', 'A6s', 'A5s', 'A4s', 'A3s', 'A2s',
      'KQs', 'KJs', 'KTs', 'K9s', 'QJs', 'QTs', 'Q9s', 'JTs', 'J9s', 'T9s', 'T8s', '98s', '87s', '76s', '65s',
      'AKo', 'AQo', 'AJo', 'ATo', 'A9o', 'KQo', 'KJo', 'KTo', 'QJo', 'QTo', 'JTo'
    ]
  },
  {
    id: 'rfi_btn',
    name: 'BTN',
    category: 'RFI',
    description: 'Button Open (~43% hands)',
    hands: [
      'AA', 'KK', 'QQ', 'JJ', 'TT', '99', '88', '77', '66', '55', '44', '33', '22',
      'AKs', 'AQs', 'AJs', 'ATs', 'A9s', 'A8s', 'A7s', 'A6s', 'A5s', 'A4s', 'A3s', 'A2s',
      'KQs', 'KJs', 'KTs', 'K9s', 'K8s', 'K7s', 'K6s', 'K5s',
      'QJs', 'QTs', 'Q9s', 'Q8s', 'Q7s', 'Q6s',
      'JTs', 'J9s', 'J8s', 'J7s',
      'T9s', 'T8s', 'T7s',
      '98s', '97s', '87s', '86s', '76s', '75s', '65s', '54s',
      'AKo', 'AQo', 'AJo', 'ATo', 'A9o', 'A8o', 'A7o', 'A6o', 'A5o',
      'KQo', 'KJo', 'KTo', 'K9o', 'K8o',
      'QJo', 'QTo', 'Q9o', 'JTo', 'J9o', 'T9o', '98o'
    ]
  },
  {
    id: 'rfi_sb',
    name: 'SB',
    category: 'RFI',
    description: 'Small Blind Open (~36% hands)',
    hands: [
      'AA', 'KK', 'QQ', 'JJ', 'TT', '99', '88', '77', '66', '55', '44', '33', '22',
      'AKs', 'AQs', 'AJs', 'ATs', 'A9s', 'A8s', 'A7s', 'A6s', 'A5s', 'A4s', 'A3s', 'A2s',
      'KQs', 'KJs', 'KTs', 'K9s', 'K8s',
      'QJs', 'QTs', 'Q9s', 'Q8s',
      'JTs', 'J9s', 'J8s',
      'T9s', 'T8s', '98s', '87s', '76s', '65s',
      'AKo', 'AQo', 'AJo', 'ATo', 'A9o', 'A8o', 'A7o',
      'KQo', 'KJo', 'KTo', 'QJo', 'QTo', 'JTo', 'T9o'
    ]
  },

  // Facing RFI - MP
  {
    id: 'facing_mp_3bet_utg',
    name: 'MP - 3Bet UTG',
    category: 'Facing RFI',
    subCategory: 'MP',
    description: 'MP 3-bet vs UTG open (~4.5%)',
    hands: ['AA', 'KK', 'QQ', 'JJ', 'AKs', 'AQs', 'AKo']
  },

  // Facing RFI - CO
  {
    id: 'facing_co_3bet_utg',
    name: 'CO - 3Bet UTG',
    category: 'Facing RFI',
    subCategory: 'CO',
    description: 'CO 3-bet vs UTG open (~5%)',
    hands: ['AA', 'KK', 'QQ', 'JJ', 'TT', 'AKs', 'AQs', 'A5s', 'AKo']
  },
  {
    id: 'facing_co_3bet_mp',
    name: 'CO - 3Bet MP',
    category: 'Facing RFI',
    subCategory: 'CO',
    description: 'CO 3-bet vs MP open (~6.5%)',
    hands: ['AA', 'KK', 'QQ', 'JJ', 'TT', '99', 'AKs', 'AQs', 'AJs', 'A5s', 'A4s', 'KQs', 'AKo', 'AQo']
  },

  // Facing RFI - BTN
  {
    id: 'facing_btn_3bet_utg',
    name: 'BTN - 3Bet UTG',
    category: 'Facing RFI',
    subCategory: 'BTN',
    description: 'BTN 3-bet vs UTG open (~6%)',
    hands: ['AA', 'KK', 'QQ', 'JJ', 'TT', 'AKs', 'AQs', 'A5s', 'A4s', 'AKo']
  },
  {
    id: 'facing_btn_3bet_mp',
    name: 'BTN - 3Bet MP',
    category: 'Facing RFI',
    subCategory: 'BTN',
    description: 'BTN 3-bet vs MP open (~8%)',
    hands: ['AA', 'KK', 'QQ', 'JJ', 'TT', '99', 'AKs', 'AQs', 'AJs', 'A5s', 'A4s', 'KQs', 'AKo', 'AQo']
  },
  {
    id: 'facing_btn_3bet_co',
    name: 'BTN - 3Bet CO',
    category: 'Facing RFI',
    subCategory: 'BTN',
    description: 'BTN 3-bet vs CO open (~10.5%)',
    hands: ['AA', 'KK', 'QQ', 'JJ', 'TT', '99', '88', 'AKs', 'AQs', 'AJs', 'ATs', 'A5s', 'A4s', 'A3s', 'KQs', 'KJs', 'QJs', 'JTs', 'AKo', 'AQo', 'AJo', 'KQo']
  },
  {
    id: 'facing_btn_flat_utg',
    name: 'BTN - Flat vs UTG',
    category: 'Facing RFI',
    subCategory: 'BTN',
    description: 'BTN call/flat vs UTG (~7%)',
    hands: ['TT', '99', '88', '77', '66', 'AJs', 'ATs', 'KQs', 'KJs', 'QJs', 'JTs', 'T9s', 'AQo']
  },
  {
    id: 'facing_btn_flat_mp',
    name: 'BTN - Flat vs MP',
    category: 'Facing RFI',
    subCategory: 'BTN',
    description: 'BTN call/flat vs MP (~9%)',
    hands: ['TT', '99', '88', '77', '66', '55', 'ATs', 'A9s', 'KJs', 'KTs', 'QJs', 'QTs', 'JTs', 'T9s', '98s', 'AQo', 'AJo']
  },
  {
    id: 'facing_btn_flat_co',
    name: 'BTN - Flat vs CO',
    category: 'Facing RFI',
    subCategory: 'BTN',
    description: 'BTN call/flat vs CO (~12%)',
    hands: ['TT', '99', '88', '77', '66', '55', '44', '33', '22', 'ATs', 'A9s', 'A8s', 'KTs', 'K9s', 'QTs', 'Q9s', 'JTs', 'J9s', 'T9s', '98s', '87s', '76s', 'AJo', 'KQo']
  },

  // Facing RFI - SB
  {
    id: 'facing_sb_3bet_utg',
    name: 'SB - 3Bet UTG',
    category: 'Facing RFI',
    subCategory: 'SB',
    description: 'SB 3-bet vs UTG open (~5%)',
    hands: ['AA', 'KK', 'QQ', 'JJ', 'AKs', 'AQs', 'A5s', 'AKo']
  },
  {
    id: 'facing_sb_3bet_mp',
    name: 'SB - 3Bet MP',
    category: 'Facing RFI',
    subCategory: 'SB',
    description: 'SB 3-bet vs MP open (~7%)',
    hands: ['AA', 'KK', 'QQ', 'JJ', 'TT', 'AKs', 'AQs', 'AJs', 'A5s', 'A4s', 'KQs', 'AKo', 'AQo']
  },

  // Live Cash Presets
  {
    id: 'live_limp_overlimp',
    name: 'Limp / Overlimp',
    category: 'Live Cash',
    description: 'Live cash limp / overlimp behind (~20% hands)',
    hands: [
      '77', '66', '55', '44', '33', '22',
      'A9s', 'A8s', 'A7s', 'A6s', 'A5s', 'A4s', 'A3s', 'A2s',
      'KTs', 'K9s', 'QTs', 'Q9s', 'JTs', 'J9s', 'T9s', 'T8s', '98s', '97s', '87s', '76s', '65s', '54s',
      'QJo', 'JTo'
    ]
  },
  {
    id: 'live_iso_raise',
    name: 'Iso-Raise vs Limpers',
    category: 'Live Cash',
    description: 'Punish live limpers in position (~13% hands)',
    hands: ['AA', 'KK', 'QQ', 'JJ', 'TT', '99', '88', 'AKs', 'AQs', 'AJs', 'ATs', 'KQs', 'KJs', 'QJs', 'JTs', 'AKo', 'AQo', 'AJo', 'KQo']
  },
  {
    id: 'live_bb_defend',
    name: 'BB Defend',
    category: 'Live Cash',
    description: 'Big Blind defense range in live cash (~35% hands)',
    hands: [
      '99', '88', '77', '66', '55', '44', '33', '22',
      'A9s', 'A8s', 'A7s', 'A6s', 'A5s', 'A4s', 'A3s', 'A2s',
      'KTs', 'K9s', 'K8s', 'K7s', 'QTs', 'Q9s', 'Q8s', 'JTs', 'J9s', 'J8s',
      'T9s', 'T8s', '98s', '97s', '87s', '86s', '76s', '65s', '54s',
      'AJo', 'ATo', 'A9o', 'A8o', 'KQo', 'KJo', 'KTo', 'QJo', 'QTo', 'JTo', 'T9o'
    ]
  },
  {
    id: 'live_loose_passive',
    name: 'Loose-Passive / Calling Station',
    category: 'Live Cash',
    description: 'Calling station preflop continuations (~48% hands)',
    hands: [
      'AA', 'KK', 'QQ', 'JJ', 'TT', '99', '88', '77', '66', '55', '44', '33', '22',
      'AKs', 'AQs', 'AJs', 'ATs', 'A9s', 'A8s', 'A7s', 'A6s', 'A5s', 'A4s', 'A3s', 'A2s',
      'KQs', 'KJs', 'KTs', 'K9s', 'K8s', 'K7s', 'K6s', 'K5s',
      'QJs', 'QTs', 'Q9s', 'Q8s', 'Q7s',
      'JTs', 'J9s', 'J8s', 'J7s',
      'T9s', 'T8s', 'T7s', '98s', '97s', '87s', '76s', '65s', '54s',
      'AKo', 'AQo', 'AJo', 'ATo', 'A9o', 'A8o', 'A7o', 'A6o', 'A5o',
      'KQo', 'KJo', 'KTo', 'K9o', 'QJo', 'QTo', 'Q9o', 'JTo', 'J9o', 'T9o'
    ]
  },
  {
    id: 'live_tight_nit',
    name: 'Tight Reg / Nit',
    category: 'Live Cash',
    description: 'Conservative tight-passive range (~11% hands)',
    hands: ['AA', 'KK', 'QQ', 'JJ', 'TT', '99', '88', 'AKs', 'AQs', 'AJs', 'KQs', 'AKo', 'AQo']
  }
];

// Helper to calculate total active combos in range taking dead cards into account
export function calculateRangeMetrics(
  weights: Record<string, number>,
  deadCards: Card[]
): {
  totalCombos: number;
  maxCombos: number;
  percentageOfAllCombos: number;
} {
  let totalActiveCombos = 0;
  let maxPossibleAlive = 0;

  for (const row of GLOBAL_MATRIX) {
    for (const cell of row) {
      const alive = cell.combos.filter(c => !isComboBlocked(c, deadCards));
      maxPossibleAlive += alive.length;

      const w = weights[cell.name] !== undefined ? weights[cell.name] : 0;
      if (w > 0) {
        totalActiveCombos += (alive.length * w) / 100;
      }
    }
  }

  const percentageOfAllCombos = maxPossibleAlive > 0 ? (totalActiveCombos / maxPossibleAlive) * 100 : 0;

  return {
    totalCombos: Math.round(totalActiveCombos * 10) / 10,
    maxCombos: maxPossibleAlive,
    percentageOfAllCombos: Math.round(percentageOfAllCombos * 10) / 10
  };
}
