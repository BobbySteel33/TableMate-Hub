import { Card, HandRecord, Player, Position, Street } from '../types/poker';
import { evaluateHand, EvaluationResult } from './pokerEvaluator';

export interface ComputedShowdownResult {
  winners: { name: string; position: Position; amount: number; handRankDescription?: string }[];
  won: boolean;
  netResult: number;
  netResultBB: number;
  totalPot: number;
  totalPotBB: number;
  heroEvaluation?: EvaluationResult;
}

/**
 * Calculate total dollars Hero invested across all actions in the hand.
 */
export function calculateHeroInvested(hand: HandRecord): number {
  if (!hand.actions || hand.actions.length === 0) return 0;

  let currentStreet: Street = 'preflop';
  let heroStreetWager = 0;
  let totalInvested = 0;

  for (const act of hand.actions) {
    if (act.street !== currentStreet) {
      currentStreet = act.street;
      heroStreetWager = 0;
    }

    const isHeroAction = act.isHero || act.playerSeat === hand.heroSeat;
    if (!isHeroAction) continue;

    if (
      act.actionType === 'post_sb' ||
      act.actionType === 'post_bb' ||
      act.actionType === 'post_straddle'
    ) {
      heroStreetWager += act.amount;
      totalInvested += act.amount;
    } else if (
      act.actionType === 'bet' ||
      act.actionType === 'call' ||
      act.actionType === 'raise' ||
      act.actionType === 'all-in'
    ) {
      const incremental = Math.max(0, act.amount - heroStreetWager);
      heroStreetWager = Math.max(heroStreetWager, act.amount);
      totalInvested += incremental;
    }
  }

  return Math.round(totalInvested * 100) / 100;
}

/**
 * Resolve the hole cards for a player at showdown if known.
 */
function getPlayerShowdownCards(player: Player, hand: HandRecord): [Card, Card] | null {
  if (player.isHero || player.seatNumber === hand.heroSeat) {
    return hand.heroCards && hand.heroCards.length === 2 ? hand.heroCards : null;
  }

  if (player.cards && player.cards.length === 2) {
    return player.cards;
  }

  const sd = hand.showdownCards || {};
  const byName = sd[player.name];
  if (byName && byName.length === 2) return byName;

  const byPos = sd[player.position];
  if (byPos && byPos.length === 2) return byPos;

  // Case-insensitive fallback
  const lowerName = player.name.toLowerCase();
  for (const [key, cards] of Object.entries(sd)) {
    if (key.toLowerCase() === lowerName && cards && cards.length === 2) {
      return cards;
    }
  }

  return null;
}

/**
 * Authoritatively evaluate a hand's showdown outcome using the 7-card hand evaluator.
 * Returns null if the hand did not reach a 5-card showdown with at least 2 known hands.
 */
export function evaluateShowdownResult(hand: HandRecord): ComputedShowdownResult | null {
  if (!hand.board || hand.board.length < 5) return null;
  const fullBoard = hand.board.slice(0, 5);

  // Determine which seats folded or did not participate
  const foldedSeats = new Set<number>();
  const actedSeats = new Set<number>();

  for (const act of hand.actions || []) {
    if (act.playerName === 'Dealer') continue;
    actedSeats.add(act.playerSeat);
    if (act.actionType === 'fold' || act.actionType === 'muck') {
      foldedSeats.add(act.playerSeat);
    }
  }

  const hasActions = actedSeats.size > 0;

  // Collect all active (unfolded) players with known cards
  const contenders: { player: Player; cards: [Card, Card]; evalResult: EvaluationResult }[] = [];

  for (const player of hand.players || []) {
    if (foldedSeats.has(player.seatNumber)) continue;
    if (hasActions && !actedSeats.has(player.seatNumber) && !player.isHero && player.seatNumber !== hand.heroSeat) {
      continue;
    }

    const cards = getPlayerShowdownCards(player, hand);
    if (!cards) continue;

    const evalResult = evaluateHand([...cards, ...fullBoard]);
    contenders.push({ player, cards, evalResult });
  }

  // Need at least 2 known hands (e.g. Hero + at least one showdown villain) to authoritatively determine winner
  if (contenders.length < 2) return null;

  const maxScore = Math.max(...contenders.map(c => c.evalResult.score));
  const trueWinners = contenders.filter(c => c.evalResult.score === maxScore);

  const lastActionPot =
    hand.actions && hand.actions.length > 0
      ? hand.actions[hand.actions.length - 1].potAfter
      : 0;
  const totalPot = Math.max(hand.totalPot || 0, lastActionPot || 0);
  const bb = hand.bigBlind || 2;
  const totalPotBB = Math.round((totalPot / bb) * 10) / 10;

  const winShare = Math.round((totalPot / trueWinners.length) * 100) / 100;

  const winners = trueWinners.map(w => ({
    name: w.player.isHero || w.player.seatNumber === hand.heroSeat ? 'Hero' : w.player.name,
    position: w.player.position,
    amount: winShare,
    handRankDescription: w.evalResult.description
  }));

  const heroContender = contenders.find(
    c => c.player.isHero || c.player.seatNumber === hand.heroSeat
  );
  const heroWon = trueWinners.some(
    w => w.player.isHero || w.player.seatNumber === hand.heroSeat
  );

  const heroInvested = calculateHeroInvested(hand);
  const actionsCoverFullPot = lastActionPot > 0 && lastActionPot >= totalPot * 0.85;

  let netResult: number;
  if (actionsCoverFullPot && heroInvested > 0) {
    netResult = heroWon
      ? Math.round((winShare - heroInvested) * 100) / 100
      : -Math.round(heroInvested * 100) / 100;
  } else {
    // Fallback for hands with partial/incomplete action history
    const estimatedInvested = Math.round((totalPot / 2) * 100) / 100;
    netResult = heroWon
      ? Math.round((winShare - estimatedInvested) * 100) / 100
      : -estimatedInvested;
  }

  const netResultBB = Math.round((netResult / bb) * 10) / 10;

  return {
    winners,
    won: heroWon,
    netResult,
    netResultBB,
    totalPot,
    totalPotBB,
    heroEvaluation: heroContender?.evalResult
  };
}

/**
 * Deduplicate duplicate winner entries (e.g. from both SHOW DOWN and SUMMARY lines)
 * and enrich missing handRankDescription when the winner's cards and 5-card board are known.
 */
export function normalizeWinnersList(
  hand: HandRecord
): { winners: { name: string; position: Position; amount: number; handRankDescription?: string }[]; changed: boolean } {
  const raw = hand.winners || [];
  if (raw.length === 0) return { winners: [], changed: false };

  const map = new Map<string, { name: string; position: Position; amount: number; handRankDescription?: string }>();
  let changed = false;

  for (const w of raw) {
    const key = w.name.trim().toLowerCase();
    const existing = map.get(key);
    if (existing) {
      changed = true;
      existing.amount = Math.max(existing.amount, w.amount);
      if (!existing.handRankDescription && w.handRankDescription) {
        existing.handRankDescription = w.handRankDescription;
      }
      if (existing.position === 'UTG' && w.position !== 'UTG') {
        existing.position = w.position;
      }
    } else {
      map.set(key, { ...w });
    }
  }

  const deduped = Array.from(map.values());

  // Enrich missing handRankDescription if 5-card board & winner's hole cards are known
  if (hand.board && hand.board.length >= 5) {
    const fullBoard = hand.board.slice(0, 5);
    for (const w of deduped) {
      if (!w.handRankDescription) {
        const player = (hand.players || []).find(
          p =>
            p.name.toLowerCase() === w.name.toLowerCase() ||
            (w.name.toLowerCase() === 'hero' && (p.isHero || p.seatNumber === hand.heroSeat))
        );
        if (player) {
          const cards = getPlayerShowdownCards(player, hand);
          if (cards) {
            w.handRankDescription = evaluateHand([...cards, ...fullBoard]).description;
            changed = true;
          }
        }
      }
    }
  }

  return { winners: deduped, changed };
}
