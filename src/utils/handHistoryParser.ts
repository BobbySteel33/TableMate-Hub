import JSZip from 'jszip';
import {
  Card,
  Rank,
  Suit,
  HandRecord,
  HandAction,
  Player,
  PlayerArchetype,
  Position,
  PotType,
  Street,
  ActionType,
  Session
} from '../types/poker';
import { parseCard, parseCardsList, normalizeCardEmojis } from './handParser';
import { areCardsEqual } from './pokerEvaluator';
import { evaluateShowdownResult, normalizeWinnersList } from './showdownEvaluator';

export interface ParseResult {
  hands: HandRecord[];
  session: Session;
}

// Split multiple hands from raw text
export function splitHandsFromText(rawText: string): string[] {
  if (!rawText) return [];

  // Look for PokerStars hand boundaries
  const psSplits = rawText.split(/(?=PokerStars\s+Hand\s+#)/i).filter(h => h.trim().length > 0);
  if (psSplits.length > 1) {
    return psSplits;
  }

  // Look for generic hand boundaries (e.g. "Hand #" or double blank lines)
  const genericSplits = rawText.split(/(?=(?:^|\n)(?:Hand\s*#|=== Hand|#\d{5,}))/i).filter(h => h.trim().length > 0);
  if (genericSplits.length > 1) {
    return genericSplits;
  }

  // Check if multiple hands separated by triple newlines
  const blockSplits = rawText.split(/\n\s*\n\s*\n/).filter(h => h.trim().length > 0);
  if (blockSplits.length > 1) {
    return blockSplits;
  }

  return [rawText];
}

/**
 * Main parser: parses a text blob containing one or multiple hands.
 */
export function parseHandHistoryFile(
  fileContent: string,
  fileName = 'Session',
  venue = 'PokerStars'
): ParseResult {
  const handBlocks = splitHandsFromText(fileContent);
  const hands: HandRecord[] = [];
  const sessionId = `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const sessionName = fileName.replace(/\.[^/.]+$/, '');
  const sessionDate = new Date().toISOString().split('T')[0];

  let totalNetBB = 0;
  let totalNetUSD = 0;
  let stakesDetected = '$1/$2';

  for (let i = 0; i < handBlocks.length; i++) {
    const block = handBlocks[i].trim();
    if (!block) continue;

    const hand = parseSingleHand(block, sessionId, sessionName, i + 1, venue);
    if (hand) {
      hands.push(hand);
      totalNetBB += hand.netResultBB;
      totalNetUSD += hand.netResult;
      stakesDetected = hand.stakes;
    }
  }

  const session: Session = {
    id: sessionId,
    name: sessionName,
    date: sessionDate,
    room: venue,
    stakes: stakesDetected,
    handCount: hands.length,
    netResultBB: Math.round(totalNetBB * 10) / 10,
    netResultUSD: Math.round(totalNetUSD * 100) / 100
  };

  return { hands, session };
}

/**
 * Process a ZIP file containing multiple hand history text files
 */
export async function parseZipArchive(file: File): Promise<ParseResult[]> {
  const zip = new JSZip();
  const loadedZip = await zip.loadAsync(file);
  const results: ParseResult[] = [];

  for (const [filename, zipEntry] of Object.entries(loadedZip.files)) {
    if (!zipEntry.dir && (filename.endsWith('.txt') || filename.endsWith('.log') || filename.endsWith('.hh'))) {
      const content = await zipEntry.async('text');
      const venue = filename.toLowerCase().includes('stars') ? 'PokerStars' : 'Live Cash';
      const parsed = parseHandHistoryFile(content, filename, venue);
      if (parsed.hands.length > 0) {
        results.push(parsed);
      }
    }
  }

  return results;
}

/**
 * Parse an individual hand text block (PokerStars format or Live Cash log)
 */
export function parseSingleHand(
  text: string,
  sessionId: string,
  sessionName: string,
  handIndex: number,
  defaultVenue = 'PokerStars'
): HandRecord | null {
  const isPokerStars = text.includes('PokerStars Hand #') || text.includes('Hold\'em No Limit');

  if (isPokerStars) {
    return parsePokerStarsHand(text, sessionId, sessionName, handIndex, defaultVenue);
  } else {
    return parseLiveCashHand(text, sessionId, sessionName, handIndex, defaultVenue);
  }
}

// -----------------------------------------------------------------------------
// PokerStars Format Parser
// -----------------------------------------------------------------------------
function parsePokerStarsHand(
  text: string,
  sessionId: string,
  sessionName: string,
  handIndex: number,
  venue: string
): HandRecord | null {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length < 5) return null;

  // 1. Hand Number & Stakes
  const header = lines[0];
  const handNumMatch = header.match(/Hand\s*#(\d+):/i);
  const handNumber = handNumMatch ? handNumMatch[1] : `PS-${Date.now()}-${handIndex}`;

  let sb = 1;
  let bb = 2;
  const stakesMatch = header.match(/\(\$?([0-9.]+)\/\$?([0-9.]+)\s*([A-Z]*)\)/i) || header.match(/\$?([0-9.]+)\/\$?([0-9.]+)/i);
  if (stakesMatch) {
    sb = parseFloat(stakesMatch[1]);
    bb = parseFloat(stakesMatch[2]);
  }
  const stakesStr = `$${sb}/$${bb}`;

  // Date
  let dateStr = new Date().toISOString().split('T')[0];
  const dateMatch = header.match(/-\s*(\d{4}\/\d{2}\/\d{2})/);
  if (dateMatch) {
    dateStr = dateMatch[1].replace(/\//g, '-');
  }

  // Table info
  let buttonSeat = 1;
  let tableSizeStr: '6-max' | '8-max' | '9-max' = '9-max';
  const tableLine = lines.find(l => l.startsWith('Table '));
  if (tableLine) {
    const btnMatch = tableLine.match(/Seat #(\d+) is the button/i);
    if (btnMatch) buttonSeat = parseInt(btnMatch[1], 10);
    if (tableLine.includes('6-max')) tableSizeStr = '6-max';
    else if (tableLine.includes('8-max')) tableSizeStr = '8-max';
    else tableSizeStr = '9-max';
  }

  // 2. Parse Players & Seats
  const playerMap: Record<number, Player> = {};
  const nameToSeat: Record<string, number> = {};
  const seatLines = lines.filter(l => l.match(/^Seat \d+:/i));

  for (const sLine of seatLines) {
    const match = sLine.match(/^Seat (\d+):\s+(.+?)\s+\(\$?([0-9.]+)\s+in chips\)/i);
    if (match) {
      const seat = parseInt(match[1], 10);
      const name = match[2];
      const chips = parseFloat(match[3]);
      nameToSeat[name] = seat;
      playerMap[seat] = {
        id: `p_${seat}`,
        name,
        position: 'UTG', // assigned later
        seatNumber: seat,
        chipStack: chips,
        chipStackBB: Math.round((chips / bb) * 10) / 10,
        isHero: false
      };
    }
  }

  // 3. Dealt to Hero cards
  let heroName = '';
  let heroCards: [Card, Card] = [
    { rank: 'A', suit: 's' },
    { rank: 'K', suit: 'h' }
  ];
  const dealtLine = lines.find(l => l.startsWith('Dealt to '));
  if (dealtLine) {
    const match = dealtLine.match(/^Dealt to\s+(.+?)\s+\[([^\]]+)\]/i);
    if (match) {
      heroName = match[1];
      const cards = parseCardsList(match[2]);
      if (cards.length >= 2) {
        heroCards = [cards[0], cards[1]];
      }
    }
  }

  // If heroName not found in dealt, look for "Hero" or default to first player
  if (!heroName || !nameToSeat[heroName]) {
    const heroCandidate = Object.keys(nameToSeat).find(n => n.toLowerCase().includes('hero') || n.toLowerCase() === 'you');
    heroName = heroCandidate || Object.keys(nameToSeat)[0] || 'Hero';
  }

  const heroSeat = nameToSeat[heroName] || 1;
  if (playerMap[heroSeat]) {
    playerMap[heroSeat].isHero = true;
    playerMap[heroSeat].cards = heroCards;
  }

  // Assign positions relative to buttonSeat
  assignPositionsToPlayers(playerMap, buttonSeat);

  const heroPosition = playerMap[heroSeat]?.position || 'BB';

  // 4. Board cards
  let flop: [Card, Card, Card] | null = null;
  let turn: Card | null = null;
  let river: Card | null = null;
  const board: Card[] = [];

  const flopLine = lines.find(l => l.startsWith('*** FLOP ***'));
  if (flopLine) {
    const match = flopLine.match(/\[([^\]]+)\]/);
    if (match) {
      const cards = parseCardsList(match[1]);
      if (cards.length >= 3) {
        flop = [cards[0], cards[1], cards[2]];
        board.push(cards[0], cards[1], cards[2]);
      }
    }
  }

  const turnLine = lines.find(l => l.startsWith('*** TURN ***'));
  if (turnLine) {
    const match = turnLine.match(/\[[^\]]+\]\s+\[([^\]]+)\]/);
    if (match) {
      const c = parseCard(match[1]);
      if (c) {
        turn = c;
        board.push(c);
      }
    }
  }

  const riverLine = lines.find(l => l.startsWith('*** RIVER ***'));
  if (riverLine) {
    const match = riverLine.match(/\[[^\]]+\]\s+\[([^\]]+)\]/);
    if (match) {
      const c = parseCard(match[1]);
      if (c) {
        river = c;
        board.push(c);
      }
    }
  }

  // 5. Actions parsing
  const actions: HandAction[] = [];
  let currentStreet: Street = 'preflop';
  let runningPot = 0;
  let preflopRaises = 0;
  let heroWon = false;
  let heroTotalInvested = 0;
  let heroTotalCollected = 0;
  let inSummary = false;
  let inShowdown = false;
  const showdownCards: Record<string, [Card, Card]> = {};
  const winners: { name: string; position: Position; amount: number; handRankDescription?: string }[] = [];
  // Track chips put in per player on current street to correctly calculate incremental wagers
  let streetContributed: Record<string, number> = {};

  for (const line of lines) {
    if (line.startsWith('*** HOLE CARDS ***')) {
      currentStreet = 'preflop';
      streetContributed = {};
      continue;
    } else if (line.startsWith('*** FLOP ***')) {
      currentStreet = 'flop';
      streetContributed = {};
      continue;
    } else if (line.startsWith('*** TURN ***')) {
      currentStreet = 'turn';
      streetContributed = {};
      continue;
    } else if (line.startsWith('*** RIVER ***')) {
      currentStreet = 'river';
      streetContributed = {};
      continue;
    } else if (line.startsWith('*** SHOW DOWN ***')) {
      inShowdown = true;
      continue;
    } else if (line.startsWith('*** SUMMARY ***')) {
      inSummary = true;
      inShowdown = false;
      continue;
    }

    // Parse SUMMARY section
    if (inSummary) {
      // Total pot line: "Total pot $161.00 | Rake $2.00"
      const totalPotMatch = line.match(/Total\s+pot\s+\$?([0-9.]+)/i);
      if (totalPotMatch) {
        runningPot = parseFloat(totalPotMatch[1]);
      }

      // Check if position is explicitly written in summary: e.g. "Seat 7: Hero (cutoff)"
      const explicitPosMatch = line.match(/^Seat\s+(\d+):\s+(.+?)\s+\((button|small blind|big blind|cutoff)\)/i);
      if (explicitPosMatch) {
        const sNum = parseInt(explicitPosMatch[1], 10);
        const pPosStr = explicitPosMatch[3].toLowerCase();
        let explicitPos: Position | null = null;
        if (pPosStr === 'cutoff') explicitPos = 'CO';
        else if (pPosStr === 'button') explicitPos = 'BTN';
        else if (pPosStr === 'small blind') explicitPos = 'SB';
        else if (pPosStr === 'big blind') explicitPos = 'BB';
        if (explicitPos && playerMap[sNum]) {
          playerMap[sNum].position = explicitPos;
        }
      }

      // Seat summary: "Seat 4: Hero (button) showed [Ah Kd] and won ($159.00) with a pair of Kings"
      // or "Seat 4: Hero collected ($161.00)"
      const seatSummaryMatch = line.match(/^Seat\s+(\d+):\s+(.+?)(?:\s+\([^\)]+\))?\s+(?:showed\s+\[([^\]]+)\]\s+and\s+)?(?:won|collected)\s+\(\$?([0-9.]+)\)/i);
      if (seatSummaryMatch) {
        const sNum = parseInt(seatSummaryMatch[1], 10);
        const pName = seatSummaryMatch[2].trim();
        const cardsStr = seatSummaryMatch[3];
        const winAmt = parseFloat(seatSummaryMatch[4]);
        const pos = playerMap[sNum]?.position || 'UTG';

        if (cardsStr) {
          const cards = parseCardsList(cardsStr);
          if (cards.length >= 2) {
            showdownCards[pName] = [cards[0], cards[1]];
            if (playerMap[sNum]) playerMap[sNum].cards = [cards[0], cards[1]];
          }
        }

        winners.push({ name: pName, position: pos, amount: winAmt });
        if (pName.toLowerCase() === heroName.toLowerCase() || sNum === heroSeat) {
          heroWon = true;
          heroTotalCollected = Math.max(heroTotalCollected, winAmt);
        }
      }
      continue;
    }

    // Uncalled bet returned (e.g. "Uncalled bet ($15.00) returned to Hero")
    const uncalledMatch = line.match(/Uncalled\s+bet\s+\(\$?([0-9.]+)\)\s+returned\s+to\s+(.+)/i);
    if (uncalledMatch) {
      const uncalledAmt = parseFloat(uncalledMatch[1]);
      const pName = uncalledMatch[2].trim();
      runningPot = Math.max(0, runningPot - uncalledAmt);
      if (pName.toLowerCase() === heroName.toLowerCase() || nameToSeat[pName] === heroSeat) {
        heroTotalInvested = Math.max(0, heroTotalInvested - uncalledAmt);
      }
      continue;
    }

    // Blinds posting
    const blindMatch = line.match(/^(.+?):\s+posts\s+(small blind|big blind|straddle)\s+\$?([0-9.]+)/i);
    if (blindMatch) {
      const pName = blindMatch[1].trim();
      const typeStr = blindMatch[2].toLowerCase();
      const amt = parseFloat(blindMatch[3]);
      const seat = nameToSeat[pName] || 1;
      const pos = playerMap[seat]?.position || 'UTG';
      const isHero = pName.toLowerCase() === heroName.toLowerCase() || seat === heroSeat;

      streetContributed[pName] = (streetContributed[pName] || 0) + amt;
      runningPot += amt;
      if (isHero) heroTotalInvested += amt;

      actions.push({
        id: `act_${actions.length + 1}`,
        street: 'preflop',
        playerSeat: seat,
        playerPosition: pos,
        playerName: pName,
        actionType: typeStr.includes('small') ? 'post_sb' : typeStr.includes('big') ? 'post_bb' : 'post_straddle',
        amount: amt,
        amountBB: Math.round((amt / bb) * 10) / 10,
        potAfter: runningPot,
        potAfterBB: Math.round((runningPot / bb) * 10) / 10,
        isHero,
        description: `${pName} posts ${typeStr} $${amt}`
      });
      continue;
    }

    // Standard player actions: folds, checks, calls, bets, raises
    const actionMatch = line.match(/^(.+?):\s+(folds|checks|calls|bets|raises)\s*(?:\$?([0-9.]+))?(?:\s+to\s+\$?([0-9.]+))?/i);
    if (actionMatch) {
      const pName = actionMatch[1].trim();
      const actVerb = actionMatch[2].toLowerCase();
      const amt1 = actionMatch[3] ? parseFloat(actionMatch[3]) : 0;
      const amt2 = actionMatch[4] ? parseFloat(actionMatch[4]) : 0;

      const seat = nameToSeat[pName] || 1;
      const pos = playerMap[seat]?.position || 'UTG';
      const isHero = pName.toLowerCase() === heroName.toLowerCase() || seat === heroSeat;
      const isAllIn = line.toLowerCase().includes('all-in');

      let actType: ActionType = 'check';
      let actionAmount = 0;
      let incremental = 0;

      const alreadyPut = streetContributed[pName] || 0;

      if (actVerb === 'folds') {
        actType = 'fold';
      } else if (actVerb === 'checks') {
        actType = 'check';
      } else if (actVerb === 'calls') {
        actType = 'call';
        incremental = amt1;
        actionAmount = alreadyPut + incremental;
        streetContributed[pName] = actionAmount;
        runningPot += incremental;
        if (isHero) heroTotalInvested += incremental;
      } else if (actVerb === 'bets') {
        actType = 'bet';
        incremental = amt1;
        actionAmount = amt1;
        streetContributed[pName] = actionAmount;
        runningPot += incremental;
        if (isHero) heroTotalInvested += incremental;
      } else if (actVerb === 'raises') {
        actType = 'raise';
        // In PokerStars: "raises $4 to $6" -> total wagered this round is $6 (amt2)
        const targetTotal = amt2 || (alreadyPut + amt1);
        incremental = targetTotal - alreadyPut;
        actionAmount = targetTotal;
        streetContributed[pName] = targetTotal;
        runningPot += incremental;
        if (isHero) heroTotalInvested += incremental;
        if (currentStreet === 'preflop') preflopRaises++;
      }

      actions.push({
        id: `act_${actions.length + 1}`,
        street: currentStreet,
        playerSeat: seat,
        playerPosition: pos,
        playerName: pName,
        actionType: isAllIn ? 'all-in' : actType,
        amount: actionAmount,
        amountBB: Math.round((actionAmount / bb) * 10) / 10,
        potAfter: runningPot,
        potAfterBB: Math.round((runningPot / bb) * 10) / 10,
        isHero,
        isAllIn,
        description: line
      });
      continue;
    }

    // Showdown cards: "Player: shows [Ah Kd] (a pair of Kings)"
    const showMatch = line.match(/^(.+?):\s+shows\s+\[([^\]]+)\](?:\s+\((.+?)\))?/i);
    if (showMatch) {
      const pName = showMatch[1].trim();
      const cards = parseCardsList(showMatch[2]);
      const rankDesc = showMatch[3] ? showMatch[3].trim() : undefined;
      if (cards.length >= 2) {
        showdownCards[pName] = [cards[0], cards[1]];
        const seat = nameToSeat[pName];
        if (seat && playerMap[seat]) {
          playerMap[seat].cards = [cards[0], cards[1]];
        }
        actions.push({
          id: `act_${actions.length + 1}`,
          street: 'river',
          playerSeat: seat || heroSeat,
          playerPosition: playerMap[seat]?.position || 'UTG',
          playerName: pName,
          actionType: 'showdown',
          amount: 0,
          amountBB: 0,
          potAfter: runningPot,
          potAfterBB: Math.round((runningPot / bb) * 10) / 10,
          isHero: pName.toLowerCase() === heroName.toLowerCase(),
          description: `${pName} shows [${cards[0].rank}${cards[0].suit} ${cards[1].rank}${cards[1].suit}]${rankDesc ? ` (${rankDesc})` : ''}`
        });
      }
      continue;
    }

    // Winner detection: "Hero collected $161.00 from pot" or "Hero wins $161.00"
    const winMatch = line.match(/^(.+?)\s+collected\s+\$?([0-9.]+)\s+from\s+pot/i) || line.match(/^(.+?)\s+wins\s+\$?([0-9.]+)/i);
    if (winMatch) {
      const pName = winMatch[1].trim();
      const winAmt = parseFloat(winMatch[2]);
      const seat = nameToSeat[pName] || 1;
      const pos = playerMap[seat]?.position || 'UTG';
      winners.push({ name: pName, position: pos, amount: winAmt });
      if (pName.toLowerCase() === heroName.toLowerCase() || seat === heroSeat) {
        heroWon = true;
        heroTotalCollected = Math.max(heroTotalCollected, winAmt);
      }
    }
  }

  // Re-verify heroPosition and action positions in case summary updated playerMap positions
  const finalHeroPos = playerMap[heroSeat]?.position || heroPosition;
  for (const act of actions) {
    if (playerMap[act.playerSeat]) {
      act.playerPosition = playerMap[act.playerSeat].position;
    }
    if (act.isHero) {
      act.playerPosition = finalHeroPos;
    }
  }

  // Ensure every dealt street (flop, turn, river) has at least one action so the replayer plays through them cleanly
  const hasFlopAction = actions.some(a => a.street === 'flop');
  const hasTurnAction = actions.some(a => a.street === 'turn');
  const hasRiverAction = actions.some(a => a.street === 'river');

  if (flop && !hasFlopAction) {
    const firstPostFlopIdx = actions.findIndex(a => a.street === 'turn' || a.street === 'river');
    const insertIdx = firstPostFlopIdx >= 0 ? firstPostFlopIdx : actions.length;
    actions.splice(insertIdx, 0, {
      id: `act_deal_flop`,
      street: 'flop',
      playerSeat: heroSeat,
      playerPosition: finalHeroPos,
      playerName: 'Dealer',
      actionType: 'check',
      amount: 0,
      amountBB: 0,
      potAfter: runningPot,
      potAfterBB: Math.round((runningPot / bb) * 10) / 10,
      isHero: false,
      description: `Flop dealt: [${flop[0].rank}${flop[0].suit} ${flop[1].rank}${flop[1].suit} ${flop[2].rank}${flop[2].suit}]`
    });
  }

  if (turn && !hasTurnAction) {
    const firstPostTurnIdx = actions.findIndex(a => a.street === 'river');
    const insertIdx = firstPostTurnIdx >= 0 ? firstPostTurnIdx : actions.length;
    actions.splice(insertIdx, 0, {
      id: `act_deal_turn`,
      street: 'turn',
      playerSeat: heroSeat,
      playerPosition: finalHeroPos,
      playerName: 'Dealer',
      actionType: 'check',
      amount: 0,
      amountBB: 0,
      potAfter: runningPot,
      potAfterBB: Math.round((runningPot / bb) * 10) / 10,
      isHero: false,
      description: `Turn dealt: [${turn.rank}${turn.suit}]`
    });
  }

  if (river && !hasRiverAction) {
    actions.push({
      id: `act_deal_river`,
      street: 'river',
      playerSeat: heroSeat,
      playerPosition: finalHeroPos,
      playerName: 'Dealer',
      actionType: 'check',
      amount: 0,
      amountBB: 0,
      potAfter: runningPot,
      potAfterBB: Math.round((runningPot / bb) * 10) / 10,
      isHero: false,
      description: `River dealt: [${river.rank}${river.suit}]`
    });
  }

  // Calculate net result accurately
  const heroNetUSD = heroWon ? heroTotalCollected - heroTotalInvested : -heroTotalInvested;
  const netResultBB = Math.round((heroNetUSD / bb) * 10) / 10;

  // Determine Pot Type
  let potType: PotType = 'SRP';
  if (preflopRaises === 0) {
    potType = 'LIMPED';
  } else if (preflopRaises === 1) {
    potType = 'SRP';
  } else if (preflopRaises === 2) {
    potType = '3BP';
  } else {
    potType = '4BP';
  }

  // Calculate effective stack
  const activeChips = Object.values(playerMap).map(p => p.chipStack).filter(s => s > 0);
  const effectiveStack = activeChips.length > 1 ? Math.min(...activeChips) : 200;
  const effectiveStackBB = Math.round((effectiveStack / bb) * 10) / 10;

  const handRecord: HandRecord = {
    id: `hand_${handNumber}`,
    handNumber,
    sessionId,
    sessionName,
    date: dateStr,
    room: venue,
    stakes: stakesStr,
    smallBlind: sb,
    bigBlind: bb,
    tableSize: tableSizeStr,
    heroSeat,
    heroPosition: finalHeroPos,
    heroCards,
    board,
    flop,
    turn,
    river,
    potType,
    totalPot: runningPot || 50,
    totalPotBB: Math.round(((runningPot || 50) / bb) * 10) / 10,
    effectiveStack,
    effectiveStackBB,
    netResult: Math.round(heroNetUSD * 100) / 100,
    netResultBB,
    won: heroWon,
    analyzed: false,
    vpip: heroTotalInvested > bb || actions.some(a => a.isHero && a.actionType !== 'fold' && a.actionType !== 'post_bb'),
    tags: [potType],
    notes: '',
    score: heroWon ? 82 : 68,
    players: Object.values(playerMap),
    actions,
    showdownCards,
    winners
  };

  // Authoritatively verify showdown winner & hand rank when 5-card board and showdown cards exist
  const verifiedShowdown = evaluateShowdownResult(handRecord);
  if (verifiedShowdown) {
    handRecord.winners = verifiedShowdown.winners;
    handRecord.won = verifiedShowdown.won;
    if (winners.length === 0) {
      handRecord.netResult = verifiedShowdown.netResult;
      handRecord.netResultBB = verifiedShowdown.netResultBB;
    } else if (heroWon !== verifiedShowdown.won) {
      handRecord.netResult = verifiedShowdown.netResult;
      handRecord.netResultBB = verifiedShowdown.netResultBB;
    }
  } else {
    // Deduplicate winners (e.g. SHOW DOWN + SUMMARY both recording the same winner) & enrich hand rank
    const normalized = normalizeWinnersList(handRecord);
    handRecord.winners = normalized.winners;
  }

  return handRecord;
}

// -----------------------------------------------------------------------------
// Flexible Live Cash Shorthand Parser (TableMate / Reddit / Live Notes Format)
// -----------------------------------------------------------------------------

const LIVE_TABLE_POSITIONS: Record<'6-max' | '8-max' | '9-max', Position[]> = {
  '6-max': ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  '8-max': ['UTG', 'UTG+1', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  '9-max': ['UTG', 'UTG+1', 'UTG+2', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']
};

function parseShorthandOrExplicitCards(raw: string, usedCards: Card[]): [Card, Card] | null {
  const explicit = parseCardsList(raw).filter(
    c => !usedCards.some(u => areCardsEqual(u, c))
  );
  if (explicit.length >= 2) {
    return [explicit[0], explicit[1]];
  }

  // Match shorthand like "Q-9o", "Q9o", "AKs", "10-9s", "QQ", "9-9"
  const clean = normalizeCardEmojis(raw);
  const shorthandMatch = clean.match(/\b(10|[2-9TJQKA])\s*-?\s*(10|[2-9TJQKA])([so])?\b/i);
  if (!shorthandMatch) return null;

  const normRank = (r: string): Rank => (r === '10' ? 'T' : (r.toUpperCase() as Rank));
  const r1 = normRank(shorthandMatch[1]);
  const r2 = normRank(shorthandMatch[2]);
  const qualifier = (shorthandMatch[3] || '').toLowerCase(); // 's' | 'o' | ''
  const suits: Suit[] = ['s', 'h', 'd', 'c'];

  const isFree = (c: Card) => !usedCards.some(u => areCardsEqual(u, c));

  if (r1 === r2) {
    const freeSuits = suits.filter(s => isFree({ rank: r1, suit: s }));
    if (freeSuits.length >= 2) {
      return [
        { rank: r1, suit: freeSuits[0] },
        { rank: r2, suit: freeSuits[1] }
      ];
    }
    return null;
  }

  if (qualifier === 's') {
    for (const s of suits) {
      const c1: Card = { rank: r1, suit: s };
      const c2: Card = { rank: r2, suit: s };
      if (isFree(c1) && isFree(c2)) return [c1, c2];
    }
  } else {
    // Offsuit (or unspecified non-pair -> default offsuit)
    for (const s1 of suits) {
      for (const s2 of suits) {
        if (s1 === s2) continue;
        const c1: Card = { rank: r1, suit: s1 };
        const c2: Card = { rank: r2, suit: s2 };
        if (isFree(c1) && isFree(c2)) return [c1, c2];
      }
    }
  }
  return null;
}

function mapLiveAliasToPosition(
  rawToken: string,
  tableSize: '6-max' | '8-max' | '9-max',
  heroPos: Position
): Position | null {
  const clean = rawToken.trim().toUpperCase().replace(/^\./, '');
  if (!clean) return null;
  if (clean === 'HERO' || clean === 'I' || clean === 'ME' || clean === 'YOU') return heroPos;
  if (clean === 'EP' || clean === 'EP1' || clean === 'UTG') return 'UTG';
  if (clean === 'UTG+1' || clean === 'UTG1' || clean === 'EP2') {
    return tableSize === '6-max' ? 'UTG' : 'UTG+1';
  }
  if (clean === 'UTG+2' || clean === 'UTG2') {
    return tableSize === '9-max' ? 'UTG+2' : tableSize === '8-max' ? 'LJ' : 'HJ';
  }
  if (clean === 'MP' || clean === 'MP1') {
    return tableSize === '6-max' ? 'HJ' : 'UTG+1';
  }
  if (clean === 'MP2' || clean === 'LJ' || clean === 'LOJACK') {
    return tableSize === '6-max' ? 'HJ' : 'LJ';
  }
  if (clean === 'HJ' || clean === 'HIJACK') return 'HJ';
  if (clean === 'CO' || clean === 'CUTOFF') return 'CO';
  if (clean === 'BTN' || clean === 'BU' || clean === 'BUTTON') return 'BTN';
  if (clean === 'SB' || clean === 'SMALL BLIND') return 'SB';
  if (clean === 'BB' || clean === 'BIG BLIND') return 'BB';
  if (clean === 'STR' || clean === 'STRADDLE') return 'STR';
  return null;
}

function inferArchetypeFromNote(noteText: string): PlayerArchetype {
  const lower = noteText.toLowerCase();
  if (lower.includes('maniac') || lower.includes('bluffing frequently') || lower.includes('bluffing a ton') || lower.includes('hyper')) {
    return 'MANIAC';
  }
  if (lower.includes('lag') || lower.includes('loose-aggressive') || lower.includes('aggro')) return 'LAG';
  if (lower.includes('calling station') || lower.includes('station')) return 'CALLING STATION';
  if (lower.includes('nit') || lower.includes('omc') || lower.includes('tight-passive')) return 'NIT';
  if (lower.includes('fish') || lower.includes('limper') || lower.includes('whale')) return 'FISH';
  if (lower.includes('tag') || lower.includes('reg')) return 'TAG';
  return 'STANDARD REC';
}

function parseLiveCashHand(
  text: string,
  sessionId: string,
  sessionName: string,
  handIndex: number,
  venue: string
): HandRecord | null {
  const rawLines = text.split('\n').map(l => l.trim()).filter(Boolean);
  if (rawLines.length < 2) return null;

  // 1. Stakes detection (e.g. "$1/$2", "2/5", "$5/$10")
  let sb = 1;
  let bb = 2;
  const stakesMatch = text.match(/\$?(\d+(?:\.\d+)?)\s*\/\s*\$?(\d+(?:\.\d+)?)/);
  if (stakesMatch) {
    sb = parseFloat(stakesMatch[1]);
    bb = parseFloat(stakesMatch[2]);
  }
  const stakesStr = `$${sb}/$${bb}`;

  // 2. Detect table size from mentioned positions
  const hasNineMaxPos = /\b(UTG\+2|UTG2|MP2)\b/i.test(text);
  const hasEightMaxPos = /\b(UTG\+1|UTG1|LJ|LOJACK|MP|MP1)\b/i.test(text) && /\b(EP|UTG)\b/i.test(text);
  const tableSize: '6-max' | '8-max' | '9-max' = hasNineMaxPos
    ? '9-max'
    : hasEightMaxPos
    ? '8-max'
    : '6-max';
  const tablePositions = LIVE_TABLE_POSITIONS[tableSize];

  // 3. Detect Hero position & Hero cards & Hero stack
  // Pattern A: "HJ / K♣️ 5♣️ / $170+" or ".UTG / A♥ Q♣ / $225"
  let heroPos: Position = 'BTN';
  let heroCards: [Card, Card] | null = null;
  let heroStackUSD: number | null = null;

  const headerLineRegex = /^\.?(UTG\+2|UTG\+1|UTG|EP|MP|LJ|HJ|CO|BTN|BU|SB|BB)\s*\/\s*([^\/\n]+?)(?:\s*\/\s*\$?([0-9.]+)(\+)?)?$/i;
  for (const line of rawLines.slice(0, 6)) {
    const m = line.match(headerLineRegex);
    if (m) {
      const mapped = mapLiveAliasToPosition(m[1], tableSize, 'BTN');
      if (mapped) heroPos = mapped;
      const cards = parseCardsList(m[2]);
      if (cards.length >= 2) {
        heroCards = [cards[0], cards[1]];
      } else {
        heroCards = parseShorthandOrExplicitCards(m[2], []);
      }
      if (m[3]) {
        const baseStack = parseFloat(m[3]);
        // If "$170+", Hero covers the effective stack slightly
        heroStackUSD = m[4] === '+' ? baseStack + 30 : baseStack;
      }
      break;
    }
  }

  // Pattern B: "Hero (HJ) holds [Kc 5c]" or "Hero shows K♣️ 5♣️"
  if (!heroCards) {
    const heroShows = text.match(/Hero(?:\s*\([^\)]+\))?\s*(?:shows|holding|holds|has|cards|with)?:?\s*\[?([^\]\(\n;]+)/i);
    if (heroShows) {
      const cards = parseCardsList(heroShows[1]);
      if (cards.length >= 2) {
        heroCards = [cards[0], cards[1]];
      } else {
        heroCards = parseShorthandOrExplicitCards(heroShows[1], []);
      }
    }
  }

  // Fallback Hero position detection if header line wasn't present
  if (!rawLines.slice(0, 6).some(l => headerLineRegex.test(l))) {
    const heroPosMatch =
      text.match(/Hero\s*\(\s*(UTG\+2|UTG\+1|UTG|EP|MP|LJ|HJ|CO|BTN|BU|SB|BB)\s*\)/i) ||
      text.match(/\b(UTG\+2|UTG\+1|UTG|EP|MP|LJ|HJ|CO|BTN|BU|SB|BB)\b/i);
    if (heroPosMatch) {
      const mapped = mapLiveAliasToPosition(heroPosMatch[1], tableSize, 'BTN');
      if (mapped) heroPos = mapped;
    }
  }

  // 4. Parse Sections: Villains, Preflop, Flop, Turn, River, Result, Total Pot, Notes
  let flop: [Card, Card, Card] | null = null;
  let turn: Card | null = null;
  let river: Card | null = null;
  const board: Card[] = [];

  type SectionName = 'header' | 'villains' | 'preflop' | 'flop' | 'turn' | 'river' | 'result';
  let currentSection: SectionName = 'header';
  const sectionLines: Record<SectionName, string[]> = {
    header: [],
    villains: [],
    preflop: [],
    flop: [],
    turn: [],
    river: [],
    result: []
  };
  const extractedNotes: string[] = [];
  let explicitTotalPot: number | null = null;

  for (const line of rawLines) {
    // Total pot line
    const potMatch = line.match(/^Total\s+Pot:?\s*\$?([0-9.]+)/i);
    if (potMatch) {
      explicitTotalPot = parseFloat(potMatch[1]);
      continue;
    }

    // Standalone note line: "(Note: ...)"
    if (/^\(?Note:/i.test(line)) {
      extractedNotes.push(line.replace(/^\(|\)$/g, '').trim());
      continue;
    }

    // Section headers
    if (/^Villains?:?/i.test(line)) {
      currentSection = 'villains';
      const rest = line.replace(/^Villains?:?\s*/i, '').trim();
      if (rest) sectionLines.villains.push(rest);
      continue;
    }

    if (/^Preflop\b/i.test(line)) {
      currentSection = 'preflop';
      const rest = line.replace(/^Preflop(?:\s*\([^\)]*\))?\s*[:\-–—]?\s*/i, '').trim();
      if (rest) sectionLines.preflop.push(rest);
      continue;
    }

    if (/^Flop\b/i.test(line)) {
      currentSection = 'flop';
      const afterLabel = line.replace(/^Flop(?:\s*\([^\)]*\))?\s*[:\-–—]?\s*/i, '').trim();
      const cards = parseCardsList(afterLabel);
      if (cards.length >= 3 && !flop) {
        flop = [cards[0], cards[1], cards[2]];
        board.push(...flop);
      }
      continue;
    }

    if (/^Turn\b/i.test(line)) {
      currentSection = 'turn';
      const afterLabel = line.replace(/^Turn(?:\s*\([^\)]*\))?\s*[:\-–—]?\s*/i, '').trim();
      const cards = parseCardsList(afterLabel);
      if (cards.length >= 1 && !turn) {
        turn = cards[0];
        board.push(turn);
      }
      continue;
    }

    if (/^River\b/i.test(line)) {
      currentSection = 'river';
      const afterLabel = line.replace(/^River(?:\s*\([^\)]*\))?\s*[:\-–—]?\s*/i, '').trim();
      const cards = parseCardsList(afterLabel);
      if (cards.length >= 1 && !river) {
        river = cards[0];
        board.push(river);
      }
      continue;
    }

    if (/^Result:?\b/i.test(line)) {
      currentSection = 'result';
      const rest = line.replace(/^Result:?\s*/i, '').trim();
      if (rest) sectionLines.result.push(rest);
      continue;
    }

    sectionLines[currentSection].push(line);
  }

  // Fallback hero cards (ensure no collision with board)
  const usedCards: Card[] = [...board];
  if (heroCards) {
    usedCards.push(heroCards[0], heroCards[1]);
  } else {
    const safePool: Card[] = [
      { rank: 'A', suit: 's' },
      { rank: 'K', suit: 's' },
      { rank: 'A', suit: 'h' },
      { rank: 'K', suit: 'h' }
    ];
    const picked = safePool.filter(c => !usedCards.some(u => areCardsEqual(u, c)));
    heroCards = [picked[0], picked[1]];
    usedCards.push(heroCards[0], heroCards[1]);
  }

  // 5. Parse Villains block for per-seat stacks & archetypes
  const seatStackOverride: Partial<Record<Position, number>> = {};
  const seatArchetypeOverride: Partial<Record<Position, PlayerArchetype>> = {};
  const seatCustomName: Partial<Record<Position, string>> = {};
  let effectiveStackUSD: number | null = null;

  const effMatch = text.match(/\$?([0-9]+(?:\.[0-9]+)?)\s*(?:Eff|Effective)/i);
  if (effMatch) {
    effectiveStackUSD = parseFloat(effMatch[1]);
  }

  for (const vLine of sectionLines.villains) {
    const m = vLine.match(/^(UTG\+2|UTG\+1|UTG|EP|MP|LJ|HJ|CO|BTN|BU|SB|BB)\s*[:\-–—]\s*(.+)$/i);
    if (!m) continue;
    const rawPos = m[1].toUpperCase();
    const pos = mapLiveAliasToPosition(rawPos, tableSize, heroPos);
    if (!pos || pos === heroPos) continue;
    const desc = m[2].trim();

    const stkMatch = desc.match(/\$?([0-9]+(?:\.[0-9]+)?)/);
    if (stkMatch && !/unknown/i.test(desc)) {
      seatStackOverride[pos] = parseFloat(stkMatch[1]);
    }
    seatArchetypeOverride[pos] = inferArchetypeFromNote(desc);
    if (rawPos === 'EP' || rawPos === 'MP') {
      seatCustomName[pos] = rawPos;
    }
    if (desc && !/^stack\s+unknown$/i.test(desc)) {
      extractedNotes.push(`${rawPos}: ${desc}`);
    }
  }

  const defaultStackUSD = effectiveStackUSD || heroStackUSD || bb * 100;
  const heroSeat = tablePositions.indexOf(heroPos) + 1;

  // Build players list
  const players: Player[] = tablePositions.map((pos, idx) => {
    const seatNumber = idx + 1;
    const isHero = seatNumber === heroSeat;
    const chipStack = isHero
      ? heroStackUSD || defaultStackUSD
      : seatStackOverride[pos] || defaultStackUSD;
    const name = isHero ? 'Hero' : seatCustomName[pos] || pos;
    return {
      id: `p_${seatNumber}`,
      name,
      position: pos,
      seatNumber,
      chipStack,
      chipStackBB: Math.round((chipStack / bb) * 10) / 10,
      isHero,
      cards: isHero ? heroCards! : undefined,
      archetype: seatArchetypeOverride[pos] || 'STANDARD REC'
    };
  });

  const playerByPos = new Map<Position, Player>();
  players.forEach(p => playerByPos.set(p.position, p));

  // 6. Parse Street-by-Street Actions & Compute Accurate Running Pot & Stacks
  const actions: HandAction[] = [];
  const stacks: Record<number, number> = {};
  players.forEach(p => {
    stacks[p.seatNumber] = p.chipStack;
  });

  let runningPot = 0;
  let preflopRaises = 0;
  const foldedSeats = new Set<number>();

  // Post blinds
  const sbPlayer = playerByPos.get('SB');
  const bbPlayer = playerByPos.get('BB');
  const preflopWagers: Record<number, number> = {};
  let preflopMaxBet = 0;

  if (sbPlayer) {
    const amt = Math.min(sb, stacks[sbPlayer.seatNumber]);
    stacks[sbPlayer.seatNumber] = Math.max(0, Math.round((stacks[sbPlayer.seatNumber] - amt) * 100) / 100);
    preflopWagers[sbPlayer.seatNumber] = amt;
    preflopMaxBet = Math.max(preflopMaxBet, amt);
    runningPot = Math.round((runningPot + amt) * 100) / 100;
    actions.push({
      id: `live_act_sb`,
      street: 'preflop',
      playerSeat: sbPlayer.seatNumber,
      playerPosition: 'SB',
      playerName: sbPlayer.name,
      actionType: 'post_sb',
      amount: amt,
      amountBB: Math.round((amt / bb) * 10) / 10,
      potAfter: runningPot,
      potAfterBB: Math.round((runningPot / bb) * 10) / 10,
      isHero: sbPlayer.isHero,
      description: `${sbPlayer.name} posts SB $${amt}`
    });
  }

  if (bbPlayer) {
    const amt = Math.min(bb, stacks[bbPlayer.seatNumber]);
    stacks[bbPlayer.seatNumber] = Math.max(0, Math.round((stacks[bbPlayer.seatNumber] - amt) * 100) / 100);
    preflopWagers[bbPlayer.seatNumber] = amt;
    preflopMaxBet = Math.max(preflopMaxBet, amt);
    runningPot = Math.round((runningPot + amt) * 100) / 100;
    actions.push({
      id: `live_act_bb`,
      street: 'preflop',
      playerSeat: bbPlayer.seatNumber,
      playerPosition: 'BB',
      playerName: bbPlayer.name,
      actionType: 'post_bb',
      amount: amt,
      amountBB: Math.round((amt / bb) * 10) / 10,
      potAfter: runningPot,
      potAfterBB: Math.round((runningPot / bb) * 10) / 10,
      isHero: bbPlayer.isHero,
      description: `${bbPlayer.name} posts BB $${amt}`
    });
  }

  const parseStreetActionTokens = (street: Street, linesList: string[]) => {
    const streetWagers: Record<number, number> = street === 'preflop' ? { ...preflopWagers } : {};
    let streetMaxBet = street === 'preflop' ? preflopMaxBet : 0;

    // Split on "/", ";", "->", or newlines (strip trailing "(5 players)" annotations)
    const rawTokens: string[] = [];
    for (const ln of linesList) {
      const cleaned = ln.replace(/\(\s*\d+\s+players?\s*\)/gi, '').trim();
      if (!cleaned) continue;
      const parts = cleaned.split(/\s*(?:\/|;|->|→)\s*/).map(p => p.trim()).filter(Boolean);
      rawTokens.push(...parts);
    }

    for (const token of rawTokens) {
      // Match "<Actor> <verb> [optional amount]"
      const actRegex = /^(Hero|I|Me|You|UTG\+2|UTG\+1|UTG|EP\d?|MP\d?|LJ|LOJACK|HJ|HIJACK|CO|CUTOFF|BTN|BU|BUTTON|SB|BB)\s+(.+)$/i;
      const m = token.match(actRegex);
      if (!m) continue;

      const actorPos = mapLiveAliasToPosition(m[1], tableSize, heroPos);
      if (!actorPos) continue;
      const player = playerByPos.get(actorPos);
      if (!player) continue;

      const rest = m[2].trim();
      const lower = rest.toLowerCase();
      const isAllIn = /all[\s-]?in|shove|jam/i.test(lower);

      // Extract dollar or BB amount if present
      let parsedAmt = 0;
      const dollarMatch = rest.match(/\$\s*([0-9]+(?:\.[0-9]+)?)/);
      const bbMatch = rest.match(/([0-9]+(?:\.[0-9]+)?)\s*bb\b/i);
      const plainNumMatch = rest.match(/(?:to|for|bets?|calls?|raises?|shoves?|jams?)\s+([0-9]+(?:\.[0-9]+)?)/i);
      if (dollarMatch) parsedAmt = parseFloat(dollarMatch[1]);
      else if (bbMatch) parsedAmt = parseFloat(bbMatch[1]) * bb;
      else if (plainNumMatch) parsedAmt = parseFloat(plainNumMatch[1]);

      const prevWager = streetWagers[player.seatNumber] || 0;
      let actType: ActionType = 'check';
      let recordedAmount = 0;
      let incremental = 0;

      if (/\b(folds?|mucks?)\b/i.test(lower)) {
        actType = 'fold';
        foldedSeats.add(player.seatNumber);
      } else if (/\bchecks?\b/i.test(lower) && !/\bcheck[\s-]?raises?\b/i.test(lower)) {
        actType = 'check';
      } else if (/\b(calls?|tank[\s-]?calls?|flats?|limps?)\b/i.test(lower)) {
        actType = 'call';
        let targetTotal: number;
        if (parsedAmt <= 0) {
          targetTotal = Math.max(streetMaxBet, bb);
        } else if (prevWager > 0 && Math.abs(prevWager + parsedAmt - streetMaxBet) <= 0.5) {
          // Incremental call amount (e.g. SB already posted $1 and "calls $14" to reach $15; Hero already put $10 on turn and "calls $20" to reach $30)
          targetTotal = prevWager + parsedAmt;
        } else if (prevWager > 0 && parsedAmt < streetMaxBet) {
          targetTotal = prevWager + parsedAmt;
        } else {
          // Total wager on street (e.g. "CO calls $15" when prevWager is 0)
          targetTotal = parsedAmt;
        }

        const needed = Math.max(0, targetTotal - prevWager);
        // If player's stack was unknown (default) and they call more than default, bump stack cleanly
        if (needed > stacks[player.seatNumber] && !seatStackOverride[player.position]) {
          const extra = needed - stacks[player.seatNumber];
          player.chipStack += extra;
          player.chipStackBB = Math.round((player.chipStack / bb) * 10) / 10;
          stacks[player.seatNumber] += extra;
        }
        incremental = Math.min(needed, stacks[player.seatNumber]);
        recordedAmount = Math.round((prevWager + incremental) * 100) / 100;
        streetWagers[player.seatNumber] = recordedAmount;
        streetMaxBet = Math.max(streetMaxBet, recordedAmount);
        stacks[player.seatNumber] = Math.max(0, Math.round((stacks[player.seatNumber] - incremental) * 100) / 100);
        runningPot = Math.round((runningPot + incremental) * 100) / 100;
      } else if (/\b(raises?|check[\s-]?raises?|3[\s-]?bets?|4[\s-]?bets?|opens?|isos?|isolates?|squeezes?)\b/i.test(lower)) {
        actType = 'raise';
        const targetTotal = parsedAmt > 0 ? Math.max(parsedAmt, streetMaxBet) : Math.max(streetMaxBet * 2, bb * 3);
        const needed = Math.max(0, targetTotal - prevWager);
        if (needed > stacks[player.seatNumber] && !seatStackOverride[player.position]) {
          const extra = needed - stacks[player.seatNumber];
          player.chipStack += extra;
          player.chipStackBB = Math.round((player.chipStack / bb) * 10) / 10;
          stacks[player.seatNumber] += extra;
        }
        incremental = Math.min(needed, stacks[player.seatNumber]);
        recordedAmount = Math.round((prevWager + incremental) * 100) / 100;
        streetWagers[player.seatNumber] = recordedAmount;
        streetMaxBet = Math.max(streetMaxBet, recordedAmount);
        stacks[player.seatNumber] = Math.max(0, Math.round((stacks[player.seatNumber] - incremental) * 100) / 100);
        runningPot = Math.round((runningPot + incremental) * 100) / 100;
        if (street === 'preflop') preflopRaises++;
      } else if (/\b(bets?|c[\s-]?bets?|leads?|donks?|shoves?|jams?|all[\s-]?in)\b/i.test(lower)) {
        actType = isAllIn ? 'all-in' : 'bet';
        const targetTotal =
          parsedAmt > 0
            ? prevWager + parsedAmt
            : prevWager + stacks[player.seatNumber];
        const needed = Math.max(0, targetTotal - prevWager);
        if (needed > stacks[player.seatNumber] && !seatStackOverride[player.position]) {
          const extra = needed - stacks[player.seatNumber];
          player.chipStack += extra;
          player.chipStackBB = Math.round((player.chipStack / bb) * 10) / 10;
          stacks[player.seatNumber] += extra;
        }
        incremental = Math.min(needed, stacks[player.seatNumber]);
        recordedAmount = Math.round((prevWager + incremental) * 100) / 100;
        streetWagers[player.seatNumber] = recordedAmount;
        streetMaxBet = Math.max(streetMaxBet, recordedAmount);
        stacks[player.seatNumber] = Math.max(0, Math.round((stacks[player.seatNumber] - incremental) * 100) / 100);
        runningPot = Math.round((runningPot + incremental) * 100) / 100;
        if (street === 'preflop') preflopRaises++;
      } else {
        continue;
      }

      const finalIsAllIn = isAllIn || (actType !== 'fold' && actType !== 'check' && stacks[player.seatNumber] <= 0.01);
      const amtBB = Math.round((recordedAmount / bb) * 10) / 10;
      const potBB = Math.round((runningPot / bb) * 10) / 10;

      actions.push({
        id: `live_act_${actions.length + 1}`,
        street,
        playerSeat: player.seatNumber,
        playerPosition: player.position,
        playerName: player.name,
        actionType: finalIsAllIn && actType !== 'call' && actType !== 'fold' && actType !== 'check' ? 'all-in' : actType,
        amount: recordedAmount,
        amountBB: amtBB,
        potAfter: runningPot,
        potAfterBB: potBB,
        isHero: player.isHero,
        isAllIn: finalIsAllIn,
        description: `${player.name} ${rest}`
      });
    }
  };

  parseStreetActionTokens('preflop', sectionLines.preflop);
  parseStreetActionTokens('flop', sectionLines.flop);
  parseStreetActionTokens('turn', sectionLines.turn);
  parseStreetActionTokens('river', sectionLines.river);

  // 7. Parse Result & Villain Showdown Cards (e.g. "BB shows Q-9o (Full House...) and wins $395")
  const showdownCards: Record<string, [Card, Card]> = {};
  const resultText = sectionLines.result.join(' ; ') || text;
  const showRegex = /\b(UTG\+2|UTG\+1|UTG|EP|MP|LJ|HJ|CO|BTN|BU|SB|BB)\s+shows?\s+([^\(\n;]+)/gi;
  let showMatch: RegExpExecArray | null;
  while ((showMatch = showRegex.exec(resultText)) !== null) {
    const vPos = mapLiveAliasToPosition(showMatch[1], tableSize, heroPos);
    if (!vPos || vPos === heroPos) continue;
    const vPlayer = playerByPos.get(vPos);
    if (!vPlayer) continue;

    const parsedCards = parseShorthandOrExplicitCards(showMatch[2], usedCards);
    if (parsedCards) {
      usedCards.push(parsedCards[0], parsedCards[1]);
      vPlayer.cards = parsedCards;
      showdownCards[vPlayer.name] = parsedCards;
      actions.push({
        id: `live_sd_${vPlayer.seatNumber}`,
        street: 'river',
        playerSeat: vPlayer.seatNumber,
        playerPosition: vPlayer.position,
        playerName: vPlayer.name,
        actionType: 'showdown',
        amount: 0,
        amountBB: 0,
        potAfter: explicitTotalPot || runningPot,
        potAfterBB: Math.round(((explicitTotalPot || runningPot) / bb) * 10) / 10,
        isHero: false,
        description: `${vPlayer.name} shows [${parsedCards[0].rank}${parsedCards[0].suit} ${parsedCards[1].rank}${parsedCards[1].suit}]`
      });
    }
  }

  // Pot type detection
  let potType: PotType = 'SRP';
  if (preflopRaises === 0) potType = 'LIMPED';
  else if (preflopRaises === 1) potType = 'SRP';
  else if (preflopRaises === 2) potType = '3BP';
  else potType = '4BP';

  const finalPot = explicitTotalPot && explicitTotalPot > 0 ? explicitTotalPot : runningPot;
  const finalPotBB = Math.round((finalPot / bb) * 10) / 10;
  const effStack = effectiveStackUSD || defaultStackUSD;
  const effStackBB = Math.round((effStack / bb) * 10) / 10;

  // Headline from first line if descriptive
  const firstLineTitle = rawLines[0].length <= 60 ? rawLines[0] : `LIVE-${handIndex}`;

  const liveHand: HandRecord = {
    id: `hand_live_${Date.now()}_${handIndex}`,
    handNumber: firstLineTitle,
    sessionId,
    sessionName,
    date: new Date().toISOString().split('T')[0],
    room: venue === 'PokerStars' ? 'Live Cash Game' : venue,
    stakes: stakesStr,
    smallBlind: sb,
    bigBlind: bb,
    tableSize,
    heroSeat,
    heroPosition: heroPos,
    heroCards,
    board,
    flop,
    turn,
    river,
    potType,
    totalPot: finalPot,
    totalPotBB: finalPotBB,
    effectiveStack: effStack,
    effectiveStackBB: effStackBB,
    netResult: 0,
    netResultBB: 0,
    won: false,
    analyzed: false,
    vpip: actions.some(a => a.isHero && a.actionType !== 'fold' && a.actionType !== 'post_sb' && a.actionType !== 'post_bb'),
    tags: Array.from(new Set(['Live Cash', potType])),
    notes: extractedNotes.length > 0 ? extractedNotes.join('\n') : 'Imported live cash hand',
    score: 75,
    players,
    actions,
    showdownCards,
    winners: []
  };

  // Authoritatively evaluate showdown winner, hand rank, and Hero net result
  const verifiedLive = evaluateShowdownResult(liveHand);
  if (verifiedLive) {
    liveHand.winners = verifiedLive.winners;
    liveHand.won = verifiedLive.won;
    liveHand.netResult = verifiedLive.netResult;
    liveHand.netResultBB = verifiedLive.netResultBB;
  } else {
    // Fallback parse of explicit win/loss amount from header/result (e.g. "loses -$170" or "WTSD -$170")
    const lossMatch = text.match(/loses?\s*-?\$?([0-9]+(?:\.[0-9]+)?)/i) || text.match(/-\$([0-9]+(?:\.[0-9]+)?)/);
    const winMatch = text.match(/Hero\s+wins?\s+\+?\$?([0-9]+(?:\.[0-9]+)?)/i) || text.match(/\+\$([0-9]+(?:\.[0-9]+)?)/);
    if (winMatch) {
      const amt = parseFloat(winMatch[1]);
      liveHand.won = true;
      liveHand.netResult = amt;
      liveHand.netResultBB = Math.round((amt / bb) * 10) / 10;
    } else if (lossMatch) {
      const amt = parseFloat(lossMatch[1]);
      liveHand.won = false;
      liveHand.netResult = -amt;
      liveHand.netResultBB = -Math.round((amt / bb) * 10) / 10;
    }
  }

  return liveHand;
}

function assignPositionsToPlayers(playerMap: Record<number, Player>, buttonSeat: number) {
  const seats = Object.keys(playerMap).map(Number).sort((a, b) => a - b);
  const n = seats.length;
  if (n === 0) return;

  const btnIdx = seats.indexOf(buttonSeat) >= 0 ? seats.indexOf(buttonSeat) : 0;

  // Exact position sequence starting from BTN (offset 0) going clockwise
  let order: Position[] = [];
  if (n === 2) {
    order = ['BTN', 'BB'];
  } else if (n === 3) {
    order = ['BTN', 'SB', 'BB'];
  } else if (n === 4) {
    order = ['BTN', 'SB', 'BB', 'CO'];
  } else if (n === 5) {
    order = ['BTN', 'SB', 'BB', 'UTG', 'CO'];
  } else if (n === 6) {
    order = ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO'];
  } else if (n === 7) {
    order = ['BTN', 'SB', 'BB', 'UTG', 'LJ', 'HJ', 'CO'];
  } else if (n === 8) {
    order = ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'LJ', 'HJ', 'CO'];
  } else {
    order = ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'UTG+2', 'LJ', 'HJ', 'CO'];
  }

  for (let i = 0; i < n; i++) {
    const seatIdx = (btnIdx + i) % n;
    const seat = seats[seatIdx];
    const pos = order[i] || 'UTG';
    if (playerMap[seat]) {
      playerMap[seat].position = pos;
    }
  }
}
