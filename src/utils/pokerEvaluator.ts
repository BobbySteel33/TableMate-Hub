import { Card, Rank, Suit, MadeHandCategory, DrawCategory } from '../types/poker';

export const ALL_RANKS: Rank[] = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
export const ALL_SUITS: Suit[] = ['s', 'h', 'd', 'c'];

export const RANK_VALUE: Record<Rank, number> = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
  'T': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14
};

export const VALUE_TO_RANK: Record<number, Rank> = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9',
  10: 'T', 11: 'J', 12: 'Q', 13: 'K', 14: 'A'
};

export const RANK_NAMES: Record<Rank, string> = {
  '2': 'Deuces', '3': 'Threes', '4': 'Fours', '5': 'Fives', '6': 'Sixes',
  '7': 'Sevens', '8': 'Eights', '9': 'Nines', 'T': 'Tens', 'J': 'Jacks',
  'Q': 'Queens', 'K': 'Kings', 'A': 'Aces'
};

export const RANK_SINGULAR: Record<Rank, string> = {
  '2': 'Two', '3': 'Three', '4': 'Four', '5': 'Five', '6': 'Six',
  '7': 'Seven', '8': 'Eight', '9': 'Nine', 'T': 'Ten', 'J': 'Jack',
  'Q': 'Queen', 'K': 'King', 'A': 'Ace'
};

export function cardToString(c: Card): string {
  return `${c.rank}${c.suit}`;
}

export function stringToCard(str: string): Card {
  let rank = str[0].toUpperCase() as Rank;
  if (str.startsWith('10')) {
    rank = 'T';
  }
  const suit = str[str.length - 1].toLowerCase() as Suit;
  return { rank, suit };
}

export function areCardsEqual(c1: Card, c2: Card): boolean {
  return c1.rank === c2.rank && c1.suit === c2.suit;
}

export function getFullDeck(): Card[] {
  const deck: Card[] = [];
  for (const r of ALL_RANKS) {
    for (const s of ALL_SUITS) {
      deck.push({ rank: r, suit: s });
    }
  }
  return deck;
}

export enum HandRank {
  HIGH_CARD = 1,
  PAIR = 2,
  TWO_PAIR = 3,
  THREE_OF_A_KIND = 4,
  STRAIGHT = 5,
  FLUSH = 6,
  FULL_HOUSE = 7,
  FOUR_OF_A_KIND = 8,
  STRAIGHT_FLUSH = 9
}

export interface EvaluationResult {
  score: number; // Single integer for direct comparison (higher is better)
  handRank: HandRank;
  rankName: string;
  description: string;
  bestFiveCards: Card[];
}

// 5-7 Card Hand Evaluator
export function evaluateHand(cards: Card[]): EvaluationResult {
  if (cards.length < 5) {
    // If fewer than 5 cards, evaluate based on available cards
    return evaluateSubFive(cards);
  }

  // If exactly 5 cards
  if (cards.length === 5) {
    return evaluate5(cards);
  }

  // If 6 or 7 cards, find the best combination of 5 cards
  const combinations = get5CardCombinations(cards);
  let bestResult: EvaluationResult | null = null;

  for (const comb of combinations) {
    const res = evaluate5(comb);
    if (!bestResult || res.score > bestResult.score) {
      bestResult = res;
    }
  }

  return bestResult!;
}

function get5CardCombinations(cards: Card[]): Card[][] {
  const n = cards.length;
  const result: Card[][] = [];

  if (n === 6) {
    for (let i = 0; i < 6; i++) {
      result.push(cards.filter((_, idx) => idx !== i));
    }
  } else if (n === 7) {
    for (let i = 0; i < 7; i++) {
      for (let j = i + 1; j < 7; j++) {
        result.push(cards.filter((_, idx) => idx !== i && idx !== j));
      }
    }
  } else {
    // Generic combination generator for 8+ cards if needed
    const combine = (start: number, chosen: Card[]) => {
      if (chosen.length === 5) {
        result.push([...chosen]);
        return;
      }
      for (let i = start; i < cards.length; i++) {
        chosen.push(cards[i]);
        combine(i + 1, chosen);
        chosen.pop();
      }
    };
    combine(0, []);
  }

  return result;
}

// Evaluate exactly 5 cards
export function evaluate5(cards: Card[]): EvaluationResult {
  const sorted = [...cards].sort((a, b) => RANK_VALUE[b.rank] - RANK_VALUE[a.rank]);
  const values = sorted.map(c => RANK_VALUE[c.rank]);
  const suits = sorted.map(c => c.suit);

  const isFlush = suits.every(s => s === suits[0]);

  // Check straight
  let isStraight = false;
  let straightHigh = 0;

  // Normal straight
  if (
    values[0] - values[1] === 1 &&
    values[1] - values[2] === 1 &&
    values[2] - values[3] === 1 &&
    values[3] - values[4] === 1
  ) {
    isStraight = true;
    straightHigh = values[0];
  } else if (
    values[0] === 14 && // Ace
    values[1] === 5 &&
    values[2] === 4 &&
    values[3] === 3 &&
    values[4] === 2
  ) {
    // Wheel (A-2-3-4-5)
    isStraight = true;
    straightHigh = 5;
  }

  // Straight Flush
  if (isFlush && isStraight) {
    const isRoyal = straightHigh === 14;
    const score = HandRank.STRAIGHT_FLUSH * 100000000 + straightHigh;
    return {
      score,
      handRank: HandRank.STRAIGHT_FLUSH,
      rankName: isRoyal ? 'Royal Flush' : 'Straight Flush',
      description: isRoyal ? 'Royal Flush' : `Straight Flush, ${RANK_SINGULAR[VALUE_TO_RANK[straightHigh]]} High`,
      bestFiveCards: sorted
    };
  }

  // Counts of ranks
  const counts: Record<number, number> = {};
  for (const v of values) {
    counts[v] = (counts[v] || 0) + 1;
  }

  const countEntries = Object.entries(counts)
    .map(([val, cnt]) => ({ value: Number(val), count: cnt }))
    .sort((a, b) => b.count - a.count || b.value - a.value);

  // Four of a kind
  if (countEntries[0].count === 4) {
    const quadVal = countEntries[0].value;
    const kickerVal = countEntries[1].value;
    const score = HandRank.FOUR_OF_A_KIND * 100000000 + quadVal * 100 + kickerVal;
    return {
      score,
      handRank: HandRank.FOUR_OF_A_KIND,
      rankName: 'Four of a Kind',
      description: `Four of a Kind, ${RANK_NAMES[VALUE_TO_RANK[quadVal]]}`,
      bestFiveCards: sorted
    };
  }

  // Full house
  if (countEntries[0].count === 3 && countEntries[1].count === 2) {
    const tripsVal = countEntries[0].value;
    const pairVal = countEntries[1].value;
    const score = HandRank.FULL_HOUSE * 100000000 + tripsVal * 100 + pairVal;
    return {
      score,
      handRank: HandRank.FULL_HOUSE,
      rankName: 'Full House',
      description: `Full House, ${RANK_NAMES[VALUE_TO_RANK[tripsVal]]} full of ${RANK_NAMES[VALUE_TO_RANK[pairVal]]}`,
      bestFiveCards: sorted
    };
  }

  // Flush
  if (isFlush) {
    let tiebreaker = 0;
    for (let i = 0; i < 5; i++) {
      tiebreaker = tiebreaker * 15 + values[i];
    }
    const score = HandRank.FLUSH * 100000000 + tiebreaker;
    return {
      score,
      handRank: HandRank.FLUSH,
      rankName: 'Flush',
      description: `Flush, ${RANK_SINGULAR[VALUE_TO_RANK[values[0]]]} High`,
      bestFiveCards: sorted
    };
  }

  // Straight
  if (isStraight) {
    const score = HandRank.STRAIGHT * 100000000 + straightHigh;
    return {
      score,
      handRank: HandRank.STRAIGHT,
      rankName: 'Straight',
      description: `Straight, ${RANK_SINGULAR[VALUE_TO_RANK[straightHigh]]} High`,
      bestFiveCards: sorted
    };
  }

  // Three of a kind
  if (countEntries[0].count === 3) {
    const tripsVal = countEntries[0].value;
    const k1 = countEntries[1].value;
    const k2 = countEntries[2].value;
    const score = HandRank.THREE_OF_A_KIND * 100000000 + tripsVal * 10000 + k1 * 100 + k2;
    return {
      score,
      handRank: HandRank.THREE_OF_A_KIND,
      rankName: 'Three of a Kind',
      description: `Three of a Kind, ${RANK_NAMES[VALUE_TO_RANK[tripsVal]]}`,
      bestFiveCards: sorted
    };
  }

  // Two pair
  if (countEntries[0].count === 2 && countEntries[1].count === 2) {
    const p1 = Math.max(countEntries[0].value, countEntries[1].value);
    const p2 = Math.min(countEntries[0].value, countEntries[1].value);
    const kicker = countEntries[2].value;
    const score = HandRank.TWO_PAIR * 100000000 + p1 * 10000 + p2 * 100 + kicker;
    return {
      score,
      handRank: HandRank.TWO_PAIR,
      rankName: 'Two Pair',
      description: `Two Pair, ${RANK_NAMES[VALUE_TO_RANK[p1]]} and ${RANK_NAMES[VALUE_TO_RANK[p2]]}`,
      bestFiveCards: sorted
    };
  }

  // One pair
  if (countEntries[0].count === 2) {
    const pairVal = countEntries[0].value;
    const k1 = countEntries[1].value;
    const k2 = countEntries[2].value;
    const k3 = countEntries[3].value;
    const score = HandRank.PAIR * 100000000 + pairVal * 1000000 + k1 * 10000 + k2 * 100 + k3;
    return {
      score,
      handRank: HandRank.PAIR,
      rankName: 'One Pair',
      description: `Pair of ${RANK_NAMES[VALUE_TO_RANK[pairVal]]}`,
      bestFiveCards: sorted
    };
  }

  // High card
  let tiebreaker = 0;
  for (let i = 0; i < 5; i++) {
    tiebreaker = tiebreaker * 15 + values[i];
  }
  const score = HandRank.HIGH_CARD * 100000000 + tiebreaker;
  return {
    score,
    handRank: HandRank.HIGH_CARD,
    rankName: 'High Card',
    description: `${RANK_SINGULAR[VALUE_TO_RANK[values[0]]]} High`,
    bestFiveCards: sorted
  };
}

function evaluateSubFive(cards: Card[]): EvaluationResult {
  const sorted = [...cards].sort((a, b) => RANK_VALUE[b.rank] - RANK_VALUE[a.rank]);
  const values = sorted.map(c => RANK_VALUE[c.rank]);
  if (values.length === 2 && values[0] === values[1]) {
    return {
      score: HandRank.PAIR * 100000000 + values[0],
      handRank: HandRank.PAIR,
      rankName: 'One Pair',
      description: `Pair of ${RANK_NAMES[VALUE_TO_RANK[values[0]]]}`,
      bestFiveCards: sorted
    };
  }
  return {
    score: HandRank.HIGH_CARD * 100000000 + (values[0] || 0),
    handRank: HandRank.HIGH_CARD,
    rankName: 'High Card',
    description: values[0] ? `${RANK_SINGULAR[VALUE_TO_RANK[values[0]]]} High` : 'Empty',
    bestFiveCards: sorted
  };
}

// ==============================================================================
// Section 4: Board-Aware Hand & Draw Categorization Engine
// ==============================================================================

export interface CategorizedComboResult {
  madeHand: MadeHandCategory;
  draws: DrawCategory[];
  handRankName: string;
}

export function evaluateComboCategories(holeCards: [Card, Card], board: Card[]): CategorizedComboResult {
  if (board.length === 0) {
    const [c1, c2] = holeCards;
    const isPair = c1.rank === c2.rank;
    return {
      madeHand: isPair ? 'Overpair' : 'Air / No Made Hand',
      draws: [],
      handRankName: isPair ? `Pair of ${c1.rank}` : `${c1.rank}${c2.rank}`
    };
  }

  const allCards = [...holeCards, ...board];
  const evalResult = evaluateHand(allCards);
  const boardRanks = board.map(c => RANK_VALUE[c.rank]).sort((a, b) => b - a);
  const highestBoardVal = boardRanks[0];
  const secondBoardVal = boardRanks[1] || 0;
  const thirdBoardVal = boardRanks[2] || 0;

  const h1Val = RANK_VALUE[holeCards[0].rank];
  const h2Val = RANK_VALUE[holeCards[1].rank];
  const holeVals = [Math.max(h1Val, h2Val), Math.min(h1Val, h2Val)];
  const isPocketPair = holeCards[0].rank === holeCards[1].rank;

  // 1. Determine Made Hand Category
  let madeHand: MadeHandCategory = 'Air / No Made Hand';

  switch (evalResult.handRank) {
    case HandRank.STRAIGHT_FLUSH:
    case HandRank.FOUR_OF_A_KIND:
      madeHand = 'Straight Flush / Quads';
      break;

    case HandRank.FULL_HOUSE:
      madeHand = 'Full House';
      break;

    case HandRank.FLUSH:
      madeHand = 'Flush';
      break;

    case HandRank.STRAIGHT:
      madeHand = 'Straight';
      break;

    case HandRank.THREE_OF_A_KIND:
      madeHand = 'Set / Trips';
      break;

    case HandRank.TWO_PAIR: {
      // Check whether the board itself is paired (1 pair or 2 pairs on board)
      const boardCounts: Record<number, number> = {};
      for (const r of boardRanks) boardCounts[r] = (boardCounts[r] || 0) + 1;
      const boardPairRanks = Object.entries(boardCounts)
        .filter(([, cnt]) => cnt >= 2)
        .map(([val]) => Number(val))
        .sort((a, b) => b - a);

      if (boardPairRanks.length === 0) {
        // Genuine two pair on an unpaired board
        madeHand = 'Two Pair';
      } else {
        // Single-paired or double-paired board: classify by what the hole cards actually contribute
        const unpairedBoardRanks = Object.entries(boardCounts)
          .filter(([, cnt]) => cnt === 1)
          .map(([val]) => Number(val))
          .sort((a, b) => b - a);
        const uniqueBoardRanks = Array.from(new Set(boardRanks)).sort((a, b) => b - a);

        if (isPocketPair) {
          if (holeVals[0] > highestBoardVal) {
            madeHand = 'Overpair';
          } else if (
            boardPairRanks.length >= 2 &&
            holeVals[0] < boardPairRanks[0]
          ) {
            madeHand = 'Bottom Pair / Underpair';
          } else if (holeVals[0] < uniqueBoardRanks[uniqueBoardRanks.length - 1]) {
            madeHand = 'Bottom Pair / Underpair';
          } else {
            madeHand = 'Middle Pair';
          }
        } else {
          // Did hole cards pair one of the unpaired board cards?
          const hitUnpaired = unpairedBoardRanks.find(r => holeVals.includes(r));
          if (hitUnpaired !== undefined) {
            const kicker = holeVals[0] === hitUnpaired ? holeVals[1] : holeVals[0];
            if (hitUnpaired === highestBoardVal || hitUnpaired === unpairedBoardRanks[0]) {
              // Top pair (either highest card on board, or highest unpaired card)
              if (hitUnpaired === highestBoardVal) {
                madeHand = kicker >= 10 ? 'Top Pair (Good Kicker)' : 'Top Pair (Weak Kicker)';
              } else {
                madeHand = 'Middle Pair';
              }
            } else if (hitUnpaired === unpairedBoardRanks[unpairedBoardRanks.length - 1]) {
              madeHand = 'Bottom Pair / Underpair';
            } else {
              madeHand = 'Middle Pair';
            }
          } else {
            // Double-paired board where player missed completely (playing the board!)
            if (holeVals[0] === 14 || (holeVals[0] === 13 && highestBoardVal < 13)) {
              madeHand = 'Ace-High / King-High';
            } else {
              madeHand = 'Air / No Made Hand';
            }
          }
        }
      }
      break;
    }

    case HandRank.PAIR: {
      if (isPocketPair) {
        if (holeVals[0] > highestBoardVal) {
          madeHand = 'Overpair';
        } else if (holeVals[0] < boardRanks[boardRanks.length - 1]) {
          madeHand = 'Bottom Pair / Underpair';
        } else {
          madeHand = 'Middle Pair';
        }
      } else {
        // Did we hit one of the board cards?
        const hitsHighest = holeVals.includes(highestBoardVal);
        const hitsSecond = holeVals.includes(secondBoardVal);
        const hitsThird = holeVals.includes(thirdBoardVal);

        if (hitsHighest) {
          const kicker = holeVals[0] === highestBoardVal ? holeVals[1] : holeVals[0];
          madeHand = kicker >= 10 ? 'Top Pair (Good Kicker)' : 'Top Pair (Weak Kicker)';
        } else if (hitsSecond) {
          madeHand = 'Middle Pair';
        } else if (hitsThird || boardRanks.some(br => holeVals.includes(br))) {
          madeHand = 'Bottom Pair / Underpair';
        } else {
          // Board has a pair, player has nothing
          if (holeVals[0] >= 13) {
            madeHand = 'Ace-High / King-High';
          } else {
            madeHand = 'Air / No Made Hand';
          }
        }
      }
      break;
    }

    case HandRank.HIGH_CARD:
    default: {
      if (holeVals[0] === 14 || holeVals[0] === 13) {
        madeHand = 'Ace-High / King-High';
      } else {
        madeHand = 'Air / No Made Hand';
      }
      break;
    }
  }

  // 2. Determine Draw Categories (on Flop or Turn)
  const draws: DrawCategory[] = [];

  if (board.length >= 3 && board.length <= 4) {
    const isFlop = board.length === 3;
    const suitCounts: Record<Suit, number> = { s: 0, h: 0, d: 0, c: 0 };
    const boardSuitCounts: Record<Suit, number> = { s: 0, h: 0, d: 0, c: 0 };

    for (const c of allCards) suitCounts[c.suit]++;
    for (const c of board) boardSuitCounts[c.suit]++;

    let hasFlushDraw = false;
    let hasNutFlushDraw = false;
    let hasBackdoorFD = false;

    for (const s of ALL_SUITS) {
      if (suitCounts[s] === 4 && boardSuitCounts[s] < 4) {
        hasFlushDraw = true;
        // Find the highest rank of suit s NOT on the board (A normally, K if A of suit s is on board, etc.)
        const boardRanksOfSuit = new Set(board.filter(c => c.suit === s).map(c => c.rank));
        const highToLow: Rank[] = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];
        const nutRank = highToLow.find(r => !boardRanksOfSuit.has(r));
        if (nutRank && holeCards.some(c => c.suit === s && c.rank === nutRank)) {
          hasNutFlushDraw = true;
        }
      } else if (isFlop && suitCounts[s] === 3 && boardSuitCounts[s] === 1 && holeCards.filter(c => c.suit === s).length === 2) {
        hasBackdoorFD = true;
      }
    }

    if (hasNutFlushDraw) {
      draws.push('Nut Flush Draw');
    } else if (hasFlushDraw) {
      draws.push('Flush Draw');
    } else if (hasBackdoorFD) {
      draws.push('Backdoor Flush Draw');
    }

    // Straight draws
    const straightDrawType = getStraightDrawType(holeCards, board);
    if (straightDrawType === 'OESD') {
      draws.push('Open-Ended Straight Draw (OESD)');
    } else if (straightDrawType === 'Double Gutshot') {
      draws.push('Double Gutshot');
    } else if (straightDrawType === 'Gutshot') {
      draws.push('Gutshot');
    } else if (isFlop && straightDrawType === 'Backdoor') {
      draws.push('Backdoor Straight Draw');
    }

    // Combo Draw check: (FD or NFD) AND (OESD or Gutshot or Double Gutshot or Pair)
    if ((hasFlushDraw || hasNutFlushDraw) && (straightDrawType === 'OESD' || straightDrawType === 'Gutshot' || straightDrawType === 'Double Gutshot' || evalResult.handRank === HandRank.PAIR)) {
      draws.push('Combo Draw');
    }

    // Overcards check: both hole cards > highest board card and no pair made
    if (holeVals[1] > highestBoardVal && evalResult.handRank === HandRank.HIGH_CARD) {
      draws.push('Overcards');
    }
  } else if (board.length === 5) {
    // RIVER: Detect missed draws (bluff candidates) from the Turn board (first 4 cards)
    // Only tag as missed draw if the hand did NOT complete a straight, flush, full house, or quads on the river
    const turnBoard = board.slice(0, 4);
    const turnAll = [...holeCards, ...turnBoard];
    const turnSuitCounts: Record<Suit, number> = { s: 0, h: 0, d: 0, c: 0 };
    const turnBoardSuitCounts: Record<Suit, number> = { s: 0, h: 0, d: 0, c: 0 };
    for (const c of turnAll) turnSuitCounts[c.suit]++;
    for (const c of turnBoard) turnBoardSuitCounts[c.suit]++;

    const madeFlushOrBetter = evalResult.handRank >= HandRank.FLUSH;
    const madeStraightOrBetter = evalResult.handRank >= HandRank.STRAIGHT;

    let missedFD = false;
    if (!madeFlushOrBetter) {
      for (const s of ALL_SUITS) {
        // Had a 4-card flush draw on the turn (using at least 1 hole card) that bricked on the river
        if (turnSuitCounts[s] === 4 && turnBoardSuitCounts[s] < 4) {
          missedFD = true;
          break;
        }
      }
    }

    let missedSD = false;
    if (!madeStraightOrBetter) {
      const turnSD = getStraightDrawType(holeCards, turnBoard);
      if (turnSD === 'OESD' || turnSD === 'Double Gutshot' || turnSD === 'Gutshot') {
        missedSD = true;
      }
    }

    if (missedFD && missedSD) {
      draws.push('Missed Combo Draw');
    }
    if (missedFD) {
      draws.push('Missed Flush Draw');
    }
    if (missedSD) {
      draws.push('Missed Straight Draw');
    }
  }

  return {
    madeHand,
    draws,
    handRankName: evalResult.description
  };
}

// Straight draw detection helper
function getStraightDrawType(holeCards: [Card, Card], board: Card[]): 'OESD' | 'Double Gutshot' | 'Gutshot' | 'Backdoor' | 'None' {
  const allCards = [...holeCards, ...board];
  const uniqueValues = Array.from(new Set(allCards.map(c => RANK_VALUE[c.rank]))).sort((a, b) => a - b);

  // If wheel ace present, add 1
  if (uniqueValues.includes(14)) {
    uniqueValues.unshift(1);
  }

  // Count how many single card additions complete a 5-card straight
  let completingOuts = 0;
  for (let testVal = 2; testVal <= 14; testVal++) {
    if (uniqueValues.includes(testVal)) continue;
    const testSet = [...uniqueValues, testVal].sort((a, b) => a - b);
    if (hasConsecutive5(testSet)) {
      completingOuts++;
    }
  }

  if (completingOuts >= 2) {
    // 8 outs straight draw
    // If it's 4 consecutive (e.g. 5-6-7-8), it's OESD; if gapped (e.g. 5-7-8-9-J), Double Gutshot
    return isConsecutive4(uniqueValues) ? 'OESD' : 'Double Gutshot';
  } else if (completingOuts === 1) {
    return 'Gutshot';
  }

  // Backdoor check on flop (3 cards to a straight requiring 2 runner cards)
  if (board.length === 3) {
    for (let low = 1; low <= 10; low++) {
      let count = 0;
      for (let offset = 0; offset < 5; offset++) {
        if (uniqueValues.includes(low + offset)) count++;
      }
      if (count >= 3) {
        return 'Backdoor';
      }
    }
  }

  return 'None';
}

function hasConsecutive5(vals: number[]): boolean {
  for (let i = 0; i <= vals.length - 5; i++) {
    if (
      vals[i + 1] === vals[i] + 1 &&
      vals[i + 2] === vals[i] + 2 &&
      vals[i + 3] === vals[i] + 3 &&
      vals[i + 4] === vals[i] + 4
    ) {
      return true;
    }
  }
  return false;
}

function isConsecutive4(vals: number[]): boolean {
  for (let i = 0; i <= vals.length - 4; i++) {
    if (
      vals[i + 1] === vals[i] + 1 &&
      vals[i + 2] === vals[i] + 2 &&
      vals[i + 3] === vals[i] + 3
    ) {
      return true;
    }
  }
  return false;
}
