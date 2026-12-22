import { Card, Rank, Suit } from '../types/poker';

// Normalize all emoji variations into standard single character suit representations ('s', 'h', 'd', 'c')
export function normalizeCardEmojis(text: string): string {
  if (!text) return '';
  return text
    // Remove variation selector 15/16 (which emoji keyboards append to symbols)
    .replace(/\uFE0F|\uFE0E/g, '')
    // Hearts: standard red heart (U+2764), card heart (U+2665), white heart (U+2661), pink hearts
    .replace(/[\u2764\u2665\u2661\uD83D\uDC96\uD83D\uDC93]/g, 'h')
    // Spades: card spade (U+2660), white spade (U+2664)
    .replace(/[\u2660\u2664]/g, 's')
    // Diamonds: card diamond (U+2666), white diamond (U+2662), gem / diamond shape
    .replace(/[\u2666\u2662\uD83D\uDC8E\uD83D\uDD36\uD83D\uDD37]/g, 'd')
    // Clubs: card club (U+2663), white club (U+2667), clover (U+1F340), shamrock (U+2618)
    .replace(/[\u2663\u2667\uD83C\uDF40\u2618]/g, 'c');
}

// Standardize card text into Card object
export function parseCard(cardStr: string): Card | null {
  if (!cardStr) return null;
  const normalized = normalizeCardEmojis(cardStr);
  const clean = normalized.trim().replace(/[\,\-\[\]\(\)\s]/g, '');
  if (clean.length < 2) return null;

  let rankChar = clean[0].toUpperCase();
  if (clean.startsWith('10')) {
    rankChar = 'T';
  }

  const validRanks: Rank[] = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
  if (!validRanks.includes(rankChar as Rank)) return null;

  const suitChar = clean[clean.length - 1].toLowerCase();
  const validSuits: Suit[] = ['s', 'h', 'd', 'c'];
  if (!validSuits.includes(suitChar as Suit)) return null;

  return { rank: rankChar as Rank, suit: suitChar as Suit };
}

// Parse string containing multiple cards with emoji or letter suits (e.g. "A♠️ K❤️" or "K♣️-10♦️-4❤️")
export function parseCardsList(rawText: string): Card[] {
  if (!rawText) return [];
  const text = normalizeCardEmojis(rawText);
  // Matches cards like 10s, As, Kh, 2c, strictly avoiding words like "with" or "stack"
  const matches = text.match(/(?:^|[^a-z0-9])(10|[2-9TJQKA])\s*([shdc])(?![a-z0-9])/gi);
  if (!matches) return [];

  const cards: Card[] = [];
  for (const m of matches) {
    const cleanStr = m.replace(/[^a-z0-9]/gi, '');
    const c = parseCard(cleanStr);
    if (c) cards.push(c);
  }
  return cards;
}

export interface ParsedHandData {
  heroHand: [Card, Card] | null;
  flopCards: [Card, Card, Card] | null;
  turnCard: Card | null;
  riverCard: Card | null;
  heroPosition: string;
  villainPosition: string;
  stakes: string;
  effectiveStack: number;
  initialPot: number;
  turnPot: number;
  riverPot: number;
  flopAction: string;
  turnAction: string;
  riverAction: string;
}

export function parseRawHandHistory(text: string): ParsedHandData {
  if (!text || !text.trim()) {
    return {
      heroHand: null,
      flopCards: null,
      turnCard: null,
      riverCard: null,
      heroPosition: 'BTN',
      villainPosition: 'BB',
      stakes: '$1/$2 Live',
      effectiveStack: 500,
      initialPot: 45,
      turnPot: 150,
      riverPot: 450,
      flopAction: '',
      turnAction: '',
      riverAction: ''
    };
  }

  // 1. Detect Stakes & Stacks
  let stakes = '$1/$2 Live';
  const stakesMatch = text.match(/\$?([125])\/\$?([250]+)/i);
  if (stakesMatch) {
    stakes = `$${stakesMatch[1]}/$${stakesMatch[2]} Live`;
  }

  let effectiveStack = 500;
  const stackMatch = text.match(/\$?([0-9]{2,4})\s*(?:eff|effective)/i) || 
                     text.match(/\/\s*\$?([0-9]{2,4})\s*(?:Villains|Preflop)/i) ||
                     text.match(/Hero\s*\(\$?([0-9]{2,4})\)/i);
  if (stackMatch) {
    effectiveStack = parseInt(stackMatch[1], 10);
  }

  // 2. Detect Hero Cards
  let heroHand: [Card, Card] | null = null;

  // A) Look for "Result: Hero shows [cards]" or "Hero shows [cards]"
  const heroShowsMatch = text.match(/Hero\s+shows\s+([^\(\n\r]+)/i);
  if (heroShowsMatch) {
    const cards = parseCardsList(heroShowsMatch[1]);
    if (cards.length >= 2) heroHand = [cards[0], cards[1]];
  }

  // B) Look for header format: ".POS / Cards / Stack" e.g. ".UTG / A❤️ Q♣️ / $225"
  if (!heroHand) {
    const headerSlashMatch = text.match(/(?:\.|\b)(?:UTG|MP|LJ|HJ|CO|BTN|SB|BB)\s*\/\s*([^\/]+?)\s*\/\s*\$?[0-9]+/i);
    if (headerSlashMatch) {
      const cards = parseCardsList(headerSlashMatch[1]);
      if (cards.length >= 2) heroHand = [cards[0], cards[1]];
    }
  }

  // C) Look for "Hero ... with [cards]" or "Hero holds [cards]" or "Dealt to Hero [cards]"
  if (!heroHand) {
    const withMatch = text.match(/(?:with|holds|holding|dealt to hero|hero.*has)\s*[:\[]?\s*([102-9TJQKA][^\n\r]+)/i);
    if (withMatch) {
      const cards = parseCardsList(withMatch[1]);
      if (cards.length >= 2) heroHand = [cards[0], cards[1]];
    }
  }

  // D) Look for bracketed cards [Ac Kd]
  if (!heroHand) {
    const bracketMatch = text.match(/\[\s*([102-9TJQKA][^\]]+)\s*\]/);
    if (bracketMatch) {
      const cards = parseCardsList(bracketMatch[1]);
      if (cards.length >= 2) heroHand = [cards[0], cards[1]];
    }
  }

  // 3. Detect Positions
  let heroPosition = 'BTN';
  const heroDotMatch = text.match(/\.(UTG\+?1?|UTG\+?2?|MP|LJ|HJ|CO|BTN|BU|SB|BB)\b/i);
  if (heroDotMatch) {
    heroPosition = heroDotMatch[1].toUpperCase().replace('BU', 'BTN');
  } else {
    const heroWordMatch = text.match(/Hero\s+(?:is\s+)?(?:in|on)\s+(UTG\+?1?|MP|LJ|HJ|CO|BTN|BU|SB|BB)\b/i);
    if (heroWordMatch) heroPosition = heroWordMatch[1].toUpperCase().replace('BU', 'BTN');
  }

  // 4. Sectional Extraction: Flop, Turn, River
  // Match Flop block: from "\bFlop\b" to "\bTurn\b"
  const flopBlockMatch = text.match(/\bFlop\b[^\w]*([^\n\r]*?)(?=\bTurn\b|$)/i);
  let flopCards: [Card, Card, Card] | null = null;
  let flopAction = 'BB checks / Hero checks / BTN bets';
  let initialPot = 33;

  if (flopBlockMatch) {
    const block = flopBlockMatch[1];
    const cards = parseCardsList(block);
    if (cards.length >= 3) {
      flopCards = [cards[0], cards[1], cards[2]];
    }
    const potMatch = block.match(/\(\$?([0-9]+)/);
    if (potMatch) initialPot = parseInt(potMatch[1], 10);
    flopAction = block.trim();
  }

  // Match Turn block: from "\bTurn\b" to "\bRiver\b"
  const turnBlockMatch = text.match(/\bTurn\b[^\w]*([^\n\r]*?)(?=\bRiver\b|$)/i);
  let turnCard: Card | null = null;
  let turnAction = 'Hero bets / Villain calls';
  let turnPot = Math.round(initialPot * 3);

  if (turnBlockMatch) {
    const block = turnBlockMatch[1];
    const cards = parseCardsList(block);
    if (cards.length >= 1) {
      turnCard = cards[0];
    }
    const potMatch = block.match(/\(\$?([0-9]+)/);
    if (potMatch) turnPot = parseInt(potMatch[1], 10);
    turnAction = block.trim();
  }

  // Match River block: from "\bRiver\b" to "\bResult\b" or end
  const riverBlockMatch = text.match(/\bRiver\b[^\w]*([^\n\r]*?)(?=\bResult\b|\bTotal\b|$)/i);
  let riverCard: Card | null = null;
  let riverAction = 'River action reached';
  let riverPot = Math.round(turnPot * 2.5);

  if (riverBlockMatch) {
    const block = riverBlockMatch[1];
    const cards = parseCardsList(block);
    if (cards.length >= 1) {
      riverCard = cards[0];
    }
    const potMatch = block.match(/\(\$?([0-9]+)/);
    if (potMatch) riverPot = parseInt(potMatch[1], 10);
    riverAction = block.trim();
  }

  // 5. Detect Villain Position (look for who is betting/calling against Hero)
  let villainPosition = 'BTN';
  const posRegex = /\b(BTN|CO|HJ|LJ|MP|UTG|SB|BB)\s*(?:bets|calls|raises|shoves)/gi;
  const activeOpponents = [...text.matchAll(posRegex)]
    .map(m => m[1].toUpperCase())
    .filter(p => p !== heroPosition);
  
  if (activeOpponents.length > 0) {
    villainPosition = activeOpponents[0];
  } else if (heroPosition === 'BTN') {
    villainPosition = 'BB';
  } else {
    villainPosition = 'BTN';
  }

  return {
    heroHand,
    flopCards,
    turnCard,
    riverCard,
    heroPosition,
    villainPosition,
    stakes,
    effectiveStack,
    initialPot,
    turnPot,
    riverPot,
    flopAction,
    turnAction,
    riverAction
  };
}
