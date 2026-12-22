import { Card, MadeHandCategory, DrawCategory, NarrowingBucket } from '../types/poker';
import {
  evaluateComboCategories,
  CategorizedComboResult
} from './pokerEvaluator';
import {
  HAND_MAP,
  GLOBAL_MATRIX,
  isComboBlocked,
  comboToString,
  stringToCombo
} from './rangeMatrixUtils';

export const ALL_MADE_HAND_BUCKETS: MadeHandCategory[] = [
  'Straight Flush / Quads',
  'Full House',
  'Flush',
  'Straight',
  'Set / Trips',
  'Two Pair',
  'Overpair',
  'Top Pair (Good Kicker)',
  'Top Pair (Weak Kicker)',
  'Middle Pair',
  'Bottom Pair / Underpair',
  'Ace-High / King-High',
  'Air / No Made Hand'
];

export const ALL_DRAW_BUCKETS: DrawCategory[] = [
  'Combo Draw',
  'Nut Flush Draw',
  'Flush Draw',
  'Open-Ended Straight Draw (OESD)',
  'Double Gutshot',
  'Gutshot',
  'Backdoor Flush Draw',
  'Backdoor Straight Draw',
  'Overcards',
  'Missed Combo Draw',
  'Missed Flush Draw',
  'Missed Straight Draw'
];

export interface EvaluatedRangeBreakdown {
  madeBuckets: NarrowingBucket[];
  drawBuckets: NarrowingBucket[];
  totalCombosInRange: number;
  comboClassification: Record<string, CategorizedComboResult>; // "AsKd" -> result
  comboWeightMap: Record<string, number>; // "AsKd" -> weight (0-100)
}

/**
 * Expand 13x13 matrix weights (e.g. "AKs": 100) into exact per-combo weights (e.g. "AsKs": 100, "AcKc": 100).
 */
export function expandMatrixWeightsToComboWeights(
  matrixWeights: Record<string, number>,
  deadCards: Card[] = []
): Record<string, number> {
  const comboWeights: Record<string, number> = {};
  for (const [handName, weight] of Object.entries(matrixWeights)) {
    if (!weight || weight <= 0) continue;
    const handInfo = HAND_MAP[handName];
    if (!handInfo) continue;

    for (const combo of handInfo.combos) {
      if (deadCards.length > 0 && isComboBlocked(combo, deadCards)) continue;
      comboWeights[comboToString(combo)] = weight;
    }
  }
  return comboWeights;
}

/**
 * Summarize exact per-combo weights back into 13x13 matrix display weights (average weight across alive combos).
 */
export function summarizeComboWeightsToMatrixWeights(
  comboWeights: Record<string, number>,
  deadCards: Card[] = []
): Record<string, number> {
  const matrixWeights: Record<string, number> = {};

  for (const row of GLOBAL_MATRIX) {
    for (const cell of row) {
      const aliveCombos =
        deadCards.length > 0
          ? cell.combos.filter(c => !isComboBlocked(c, deadCards))
          : cell.combos;
      if (aliveCombos.length === 0) continue;

      let sumWeight = 0;
      for (const combo of aliveCombos) {
        const w = comboWeights[comboToString(combo)] || 0;
        if (w > 0) sumWeight += w;
      }

      if (sumWeight > 0) {
        matrixWeights[cell.name] = Math.round(sumWeight / aliveCombos.length);
      }
    }
  }

  return matrixWeights;
}

/**
 * Count total alive weighted combos from an exact comboWeights map (respecting dead cards).
 */
export function countAliveCombosFromComboWeights(
  comboWeights: Record<string, number>,
  deadCards: Card[] = []
): number {
  let total = 0;
  for (const [comboStr, weight] of Object.entries(comboWeights)) {
    if (!weight || weight <= 0) continue;
    const combo = stringToCombo(comboStr);
    if (deadCards.length > 0 && isComboBlocked(combo, deadCards)) continue;
    total += weight / 100;
  }
  return Math.round(total * 10) / 10;
}

/**
 * Categorize all alive combos currently in a player's range against the live board.
 * Uses exact per-combo weights when provided so suit-narrowed combos keep their full 1.0 combo weight.
 */
export function analyzeRangeAgainstBoard(
  currentWeights: Record<string, number>,
  board: Card[],
  deadCards: Card[],
  activeBucketState: Record<string, boolean> = {},
  exactComboWeights?: Record<string, number>
): EvaluatedRangeBreakdown {
  const madeGroups: Record<MadeHandCategory, string[]> = {
    'Straight Flush / Quads': [],
    'Full House': [],
    'Flush': [],
    'Straight': [],
    'Set / Trips': [],
    'Two Pair': [],
    'Overpair': [],
    'Top Pair (Good Kicker)': [],
    'Top Pair (Weak Kicker)': [],
    'Middle Pair': [],
    'Bottom Pair / Underpair': [],
    'Ace-High / King-High': [],
    'Air / No Made Hand': []
  };

  const drawGroups: Record<DrawCategory, string[]> = {
    'Combo Draw': [],
    'Nut Flush Draw': [],
    'Flush Draw': [],
    'Open-Ended Straight Draw (OESD)': [],
    'Double Gutshot': [],
    'Gutshot': [],
    'Backdoor Flush Draw': [],
    'Backdoor Straight Draw': [],
    'Overcards': [],
    'Missed Combo Draw': [],
    'Missed Flush Draw': [],
    'Missed Straight Draw': []
  };

  const comboClassification: Record<string, CategorizedComboResult> = {};
  const comboWeightMap: Record<string, number> = {};
  let totalCombosInRange = 0;

  const hasExactCombos = exactComboWeights && Object.keys(exactComboWeights).length > 0;
  const sourceComboWeights = hasExactCombos
    ? exactComboWeights!
    : expandMatrixWeightsToComboWeights(currentWeights, deadCards);

  for (const [comboStr, weight] of Object.entries(sourceComboWeights)) {
    if (!weight || weight <= 0) continue;
    const combo = stringToCombo(comboStr);
    if (isComboBlocked(combo, deadCards)) continue;

    comboWeightMap[comboStr] = weight;
    totalCombosInRange += weight / 100;

    // Evaluate this specific 2-card combo against board
    const catResult = evaluateComboCategories(combo, board);
    comboClassification[comboStr] = catResult;

    if (madeGroups[catResult.madeHand]) {
      madeGroups[catResult.madeHand].push(comboStr);
    }

    for (const d of catResult.draws) {
      if (drawGroups[d]) {
        drawGroups[d].push(comboStr);
      }
    }
  }

  // Format into NarrowingBucket items
  const formatBucketList = (
    labels: string[],
    groupMap: Record<string, string[]>,
    categoryType: 'made' | 'draw'
  ): NarrowingBucket[] => {
    return labels
      .map(label => {
        const combos = groupMap[label] || [];
        const comboCount = combos.reduce((sum, cStr) => {
          const w = comboWeightMap[cStr] || 0;
          return sum + w / 100;
        }, 0);

        const roundedCount = Math.round(comboCount * 10) / 10;
        const percentage = totalCombosInRange > 0 ? Math.round((comboCount / totalCombosInRange) * 100) : 0;
        const isEnabled = activeBucketState[label] !== undefined ? activeBucketState[label] : true;

        return {
          id: label,
          label,
          category: categoryType,
          comboCount: roundedCount,
          percentageOfRange: percentage,
          isEnabled,
          combos
        };
      })
      .filter(b => b.comboCount > 0);
  };

  const madeBuckets = formatBucketList(ALL_MADE_HAND_BUCKETS, madeGroups, 'made');
  const drawBuckets = formatBucketList(ALL_DRAW_BUCKETS, drawGroups, 'draw');

  return {
    madeBuckets,
    drawBuckets,
    totalCombosInRange: Math.round(totalCombosInRange * 10) / 10,
    comboClassification,
    comboWeightMap
  };
}

// Find hand name (e.g. "AKs", "AKo", "AA") for a specific combo [Card, Card]
export function getHandNameForCombo(combo: [Card, Card]): string {
  const [c1, c2] = combo;
  if (c1.rank === c2.rank) {
    return `${c1.rank}${c2.rank}`;
  }
  const suited = c1.suit === c2.suit;
  const ranks = [c1.rank, c2.rank].sort((a, b) => {
    const order = 'AKQJT98765432';
    return order.indexOf(a) - order.indexOf(b);
  });
  return `${ranks[0]}${ranks[1]}${suited ? 's' : 'o'}`;
}

/**
 * Compute exact surviving per-combo weights AND 13x13 matrix summary weights when narrowing buckets are toggled.
 * Each retained combo keeps its full incoming weight (e.g. Ac5c stays 100%, while As5s/Ah5h/Ad5d become 0%).
 */
export function applyNarrowingToCombos(
  baseWeights: Record<string, number>,
  board: Card[],
  deadCards: Card[],
  bucketState: Record<string, boolean>,
  baseComboWeights?: Record<string, number>
): {
  comboWeights: Record<string, number>;
  matrixWeights: Record<string, number>;
} {
  const breakdown = analyzeRangeAgainstBoard(
    baseWeights,
    board,
    deadCards,
    bucketState,
    baseComboWeights
  );

  const retainedComboWeights: Record<string, number> = {};

  for (const [comboStr, weight] of Object.entries(breakdown.comboWeightMap)) {
    if (!weight || weight <= 0) continue;
    const cat = breakdown.comboClassification[comboStr];
    if (!cat) continue;

    // A combo is retained if its made hand bucket is enabled OR any of its draw buckets is enabled
    const isMadeActive = bucketState[cat.madeHand] !== false;
    const isDrawActive = cat.draws.some(d => bucketState[d] !== false);

    if (isMadeActive || isDrawActive) {
      retainedComboWeights[comboStr] = weight;
    }
  }

  const matrixWeights = summarizeComboWeightsToMatrixWeights(retainedComboWeights, deadCards);
  return {
    comboWeights: retainedComboWeights,
    matrixWeights
  };
}

/**
 * Legacy wrapper returning 13x13 summary weights.
 */
export function applyNarrowingToWeights(
  baseWeights: Record<string, number>,
  board: Card[],
  deadCards: Card[],
  bucketState: Record<string, boolean>,
  baseComboWeights?: Record<string, number>
): Record<string, number> {
  return applyNarrowingToCombos(baseWeights, board, deadCards, bucketState, baseComboWeights).matrixWeights;
}
