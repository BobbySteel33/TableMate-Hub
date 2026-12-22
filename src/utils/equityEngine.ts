import { Card, Street } from '../types/poker';
import {
  evaluateHand,
  getFullDeck,
  areCardsEqual,
  cardToString
} from './pokerEvaluator';
import {
  HAND_MAP,
  isComboBlocked,
  stringToCombo,
  GLOBAL_MATRIX
} from './rangeMatrixUtils';

export interface EquityResult {
  heroEquity: number; // e.g. 90.9
  villainEquity: number;
  tieEquity: number;
  runoutsCount: number;
  heroWins: number;
  villainWins: number;
  ties: number;
}

export interface PlayerEquitySpec {
  id: string;
  isHero: boolean;
  cards?: [Card, Card];
  rangeWeights?: Record<string, number>; // combo name -> weight (0-100)
}

// Check if a card is in list of cards
function containsCard(list: Card[], card: Card): boolean {
  return list.some(c => areCardsEqual(c, card));
}

// Get undealt remaining cards in deck
export function getRemainingDeck(deadCards: Card[]): Card[] {
  const fullDeck = getFullDeck();
  return fullDeck.filter(c => !containsCard(deadCards, c));
}

// Expand range weights into an array of concrete alive 2-card combos with weights
export function getAliveWeightedCombos(
  rangeWeights: Record<string, number>,
  deadCards: Card[]
): { combo: [Card, Card]; weight: number }[] {
  const result: { combo: [Card, Card]; weight: number }[] = [];

  for (const [handName, weight] of Object.entries(rangeWeights)) {
    if (!weight || weight <= 0) continue;
    const handInfo = HAND_MAP[handName];
    if (!handInfo) continue;

    for (const combo of handInfo.combos) {
      if (!isComboBlocked(combo, deadCards)) {
        result.push({ combo, weight });
      }
    }
  }

  return result;
}

/**
 * Fast Equity Calculation:
 * - River (5 board cards): Exact comparison across all alive villain combos.
 * - Turn (4 board cards): Exact enumeration across 44 remaining river cards * alive villain combos.
 * - Flop (3 board cards): Exact or sample simulation (up to 2,000 runouts).
 * - Preflop (0 board cards): Fast Monte Carlo simulation (up to 2,500 runouts).
 */
export function calculateEquity(
  heroCards: [Card, Card],
  board: Card[],
  villainSpec: {
    exactCards?: [Card, Card];
    rangeWeights?: Record<string, number>;
    comboWeights?: Record<string, number>;
  },
  maxIterations = 2000
): EquityResult {
  const deadCards: Card[] = [...heroCards, ...board];
  if (villainSpec.exactCards) {
    deadCards.push(...villainSpec.exactCards);
  }

  // If villain has exact showdown cards
  if (villainSpec.exactCards) {
    return calculateHeadToHeadEquity(heroCards, villainSpec.exactCards, board, maxIterations);
  }

  // Villain is defined by exact per-combo weights (post-flop narrowed) or 13x13 matrix weights
  let aliveCombos: { combo: [Card, Card]; weight: number }[] = [];
  if (villainSpec.comboWeights && Object.keys(villainSpec.comboWeights).length > 0) {
    for (const [comboStr, weight] of Object.entries(villainSpec.comboWeights)) {
      if (!weight || weight <= 0) continue;
      const combo = stringToCombo(comboStr);
      if (!isComboBlocked(combo, deadCards)) {
        aliveCombos.push({ combo, weight });
      }
    }
  } else {
    aliveCombos = getAliveWeightedCombos(villainSpec.rangeWeights || {}, deadCards);
  }
  if (aliveCombos.length === 0) {
    return {
      heroEquity: 100,
      villainEquity: 0,
      tieEquity: 0,
      runoutsCount: 1,
      heroWins: 1,
      villainWins: 0,
      ties: 0
    };
  }

  const remainingDeck = getRemainingDeck(deadCards);
  const streetLength = board.length;

  let totalHeroWinsWeight = 0;
  let totalVillainWinsWeight = 0;
  let totalTiesWeight = 0;
  let totalWeight = 0;
  let runoutsCount = 0;

  if (streetLength === 5) {
    // RIVER: 0 cards left to deal. Exact evaluation against every alive villain combo!
    const heroEval = evaluateHand([...heroCards, ...board]);

    for (const { combo, weight } of aliveCombos) {
      const villainEval = evaluateHand([...combo, ...board]);
      totalWeight += weight;
      runoutsCount++;

      if (heroEval.score > villainEval.score) {
        totalHeroWinsWeight += weight;
      } else if (heroEval.score < villainEval.score) {
        totalVillainWinsWeight += weight;
      } else {
        totalTiesWeight += weight;
      }
    }
  } else if (streetLength === 4) {
    // TURN: 1 river card to deal (44 river cards).
    // Exact enumeration: 44 cards * aliveCombos
    for (const riverCard of remainingDeck) {
      const curBoard = [...board, riverCard];
      const heroEval = evaluateHand([...heroCards, ...curBoard]);

      for (const { combo, weight } of aliveCombos) {
        // Check if villain combo conflicts with riverCard
        if (areCardsEqual(combo[0], riverCard) || areCardsEqual(combo[1], riverCard)) {
          continue;
        }

        const villainEval = evaluateHand([...combo, ...curBoard]);
        totalWeight += weight;
        runoutsCount++;

        if (heroEval.score > villainEval.score) {
          totalHeroWinsWeight += weight;
        } else if (heroEval.score < villainEval.score) {
          totalVillainWinsWeight += weight;
        } else {
          totalTiesWeight += weight;
        }
      }
    }
  } else if (streetLength === 3) {
    // FLOP: 2 cards to deal. Run fast Monte Carlo sampling across runouts & combos
    const targetSamples = Math.min(maxIterations, 1500);
    const nDeck = remainingDeck.length;

    for (let i = 0; i < targetSamples; i++) {
      // Pick random villain combo proportional to weights
      const randomComboIdx = Math.floor(Math.random() * aliveCombos.length);
      const { combo, weight } = aliveCombos[randomComboIdx];

      // Draw 2 unique random cards from deck not conflicting with villain combo
      let c1: Card, c2: Card;
      do {
        const i1 = Math.floor(Math.random() * nDeck);
        let i2 = Math.floor(Math.random() * (nDeck - 1));
        if (i2 >= i1) i2++;
        c1 = remainingDeck[i1];
        c2 = remainingDeck[i2];
      } while (
        areCardsEqual(c1, combo[0]) ||
        areCardsEqual(c1, combo[1]) ||
        areCardsEqual(c2, combo[0]) ||
        areCardsEqual(c2, combo[1])
      );

      const runoutBoard = [...board, c1, c2];
      const heroEval = evaluateHand([...heroCards, ...runoutBoard]);
      const villainEval = evaluateHand([...combo, ...runoutBoard]);

      totalWeight += weight;
      runoutsCount++;

      if (heroEval.score > villainEval.score) {
        totalHeroWinsWeight += weight;
      } else if (heroEval.score < villainEval.score) {
        totalVillainWinsWeight += weight;
      } else {
        totalTiesWeight += weight;
      }
    }
  } else {
    // PREFLOP: 5 board cards to deal. Fast Monte Carlo sampling
    const targetSamples = Math.min(maxIterations, 1800);
    const nDeck = remainingDeck.length;

    for (let i = 0; i < targetSamples; i++) {
      const randomComboIdx = Math.floor(Math.random() * aliveCombos.length);
      const { combo, weight } = aliveCombos[randomComboIdx];

      // Pick 5 distinct cards from deck
      const availableCards = remainingDeck.filter(
        c => !areCardsEqual(c, combo[0]) && !areCardsEqual(c, combo[1])
      );

      // Shuffle 5 cards
      const chosenBoard: Card[] = [];
      const availCopy = [...availableCards];
      for (let k = 0; k < 5; k++) {
        const pickIdx = Math.floor(Math.random() * availCopy.length);
        chosenBoard.push(availCopy[pickIdx]);
        availCopy.splice(pickIdx, 1);
      }

      const heroEval = evaluateHand([...heroCards, ...chosenBoard]);
      const villainEval = evaluateHand([...combo, ...chosenBoard]);

      totalWeight += weight;
      runoutsCount++;

      if (heroEval.score > villainEval.score) {
        totalHeroWinsWeight += weight;
      } else if (heroEval.score < villainEval.score) {
        totalVillainWinsWeight += weight;
      } else {
        totalTiesWeight += weight;
      }
    }
  }

  if (totalWeight === 0) {
    return {
      heroEquity: 50,
      villainEquity: 50,
      tieEquity: 0,
      runoutsCount: 0,
      heroWins: 0,
      villainWins: 0,
      ties: 0
    };
  }

  const heroEquity = Math.round(((totalHeroWinsWeight + totalTiesWeight / 2) / totalWeight) * 1000) / 10;
  const villainEquity = Math.round(((totalVillainWinsWeight + totalTiesWeight / 2) / totalWeight) * 1000) / 10;
  const tieEquity = Math.round((totalTiesWeight / totalWeight) * 1000) / 10;

  return {
    heroEquity,
    villainEquity,
    tieEquity,
    runoutsCount,
    heroWins: totalHeroWinsWeight,
    villainWins: totalVillainWinsWeight,
    ties: totalTiesWeight
  };
}

// Head-to-head exact cards equity calculation
export function calculateHeadToHeadEquity(
  heroCards: [Card, Card],
  villainCards: [Card, Card],
  board: Card[],
  maxIterations = 2000
): EquityResult {
  const deadCards = [...heroCards, ...villainCards, ...board];
  const remainingDeck = getRemainingDeck(deadCards);
  const streetLength = board.length;

  let heroWins = 0;
  let villainWins = 0;
  let ties = 0;
  let runoutsCount = 0;

  if (streetLength === 5) {
    const heroEval = evaluateHand([...heroCards, ...board]);
    const villainEval = evaluateHand([...villainCards, ...board]);
    runoutsCount = 1;
    if (heroEval.score > villainEval.score) heroWins++;
    else if (heroEval.score < villainEval.score) villainWins++;
    else ties++;
  } else if (streetLength === 4) {
    // 44 river cards
    for (const riverCard of remainingDeck) {
      const curBoard = [...board, riverCard];
      const heroEval = evaluateHand([...heroCards, ...curBoard]);
      const villainEval = evaluateHand([...villainCards, ...curBoard]);
      runoutsCount++;
      if (heroEval.score > villainEval.score) heroWins++;
      else if (heroEval.score < villainEval.score) villainWins++;
      else ties++;
    }
  } else if (streetLength === 3) {
    // Flop: 45 * 44 / 2 = 990 total turn+river combinations. We can do exact enumeration easily!
    const n = remainingDeck.length;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const curBoard = [...board, remainingDeck[i], remainingDeck[j]];
        const heroEval = evaluateHand([...heroCards, ...curBoard]);
        const villainEval = evaluateHand([...villainCards, ...curBoard]);
        runoutsCount++;
        if (heroEval.score > villainEval.score) heroWins++;
        else if (heroEval.score < villainEval.score) villainWins++;
        else ties++;
      }
    }
  } else {
    // Preflop: Monte Carlo
    const targetSamples = Math.min(maxIterations, 2500);
    const n = remainingDeck.length;

    for (let i = 0; i < targetSamples; i++) {
      const availCopy = [...remainingDeck];
      const chosenBoard: Card[] = [];
      for (let k = 0; k < 5; k++) {
        const pickIdx = Math.floor(Math.random() * availCopy.length);
        chosenBoard.push(availCopy[pickIdx]);
        availCopy.splice(pickIdx, 1);
      }

      const heroEval = evaluateHand([...heroCards, ...chosenBoard]);
      const villainEval = evaluateHand([...villainCards, ...chosenBoard]);
      runoutsCount++;
      if (heroEval.score > villainEval.score) heroWins++;
      else if (heroEval.score < villainEval.score) villainWins++;
      else ties++;
    }
  }

  const total = runoutsCount || 1;
  const heroEquity = Math.round(((heroWins + ties / 2) / total) * 1000) / 10;
  const villainEquity = Math.round(((villainWins + ties / 2) / total) * 1000) / 10;
  const tieEquity = Math.round((ties / total) * 1000) / 10;

  return {
    heroEquity,
    villainEquity,
    tieEquity,
    runoutsCount,
    heroWins,
    villainWins,
    ties
  };
}
