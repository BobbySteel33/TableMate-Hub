import { GoogleGenAI } from '@google/genai';
import {
  Card,
  HandAction,
  HandRecord,
  Player,
  PlayerArchetype,
  Position,
  PotType,
  Street,
  ActionType
} from '../types/poker';
import { parseCard } from './handParser';
import { areCardsEqual } from './pokerEvaluator';
import { evaluateShowdownResult } from './showdownEvaluator';

export const AI_VOICE_SESSION_ID = 'session_ai_voice_lab';
export const AI_VOICE_SESSION_NAME = 'AI Voice Lab';

export interface GeminiModelOption {
  id: string;
  label: string;
  description: string;
}

export const GEMINI_MODELS: GeminiModelOption[] = [
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite (Fast & Recommended)',
    description: 'Ultra-fast, lowest cost — matches TableMate default'
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (Balanced)',
    description: 'Fast, balanced daily driver for complex multiway spots'
  },
  {
    id: 'gemini-4-argon',
    label: 'Gemini 4 Argon (Fast Reasoning)',
    description: 'Efficient frontier reasoning for tricky spoken hand lines'
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon (Frontier Intelligence)',
    description: 'Maximum comprehension for long, detailed narrations'
  }
];

const FALLBACK_MODEL_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
  'gemini-4-argon'
];

export function normalizeGeminiModel(model?: string): string {
  const validIds = GEMINI_MODELS.map(m => m.id);
  if (model && validIds.includes(model)) return model;
  return 'gemini-3.5-flash-lite';
}

const TABLE_POSITIONS: Record<'6-max' | '8-max' | '9-max', Position[]> = {
  '6-max': ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  '8-max': ['UTG', 'UTG+1', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  '9-max': ['UTG', 'UTG+1', 'UTG+2', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']
};

const VALID_ARCHETYPES: PlayerArchetype[] = [
  'TAG',
  'LAG',
  'FISH',
  'CALLING STATION',
  'MANIAC',
  'NIT',
  'STANDARD REC'
];

const HAND_PARSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    headline: {
      type: 'string',
      description: 'Short punchy title for the hand, e.g. "BTN AQs 3BP vs UTG"'
    },
    tableSize: {
      type: 'string',
      enum: ['6-max', '8-max', '9-max'],
      description: 'Table size; default 6-max unless 8-max/9-max/full ring or UTG+1/UTG+2/LJ is mentioned.'
    },
    smallBlind: { type: 'number', description: 'Small blind in dollars (e.g. 1 for $1/$2, 2 for $2/$5).' },
    bigBlind: { type: 'number', description: 'Big blind in dollars (e.g. 2 for $1/$2, 5 for $2/$5).' },
    defaultStackBB: {
      type: 'number',
      description: 'Default effective starting stack in Big Blinds (e.g. 100 or 150). Convert dollars to BB using bigBlind.'
    },
    heroPosition: {
      type: 'string',
      enum: ['UTG', 'UTG+1', 'UTG+2', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
      description: 'Hero seat position.'
    },
    heroCards: {
      type: 'array',
      items: { type: 'string' },
      description: 'Exactly 2 cards in rank+suit notation like ["As", "Qs"]. If suits are unspecified (e.g. "pocket jacks" or "AK suited"), pick concrete distinct suits that do not collide with board cards.'
    },
    board: {
      type: 'array',
      items: { type: 'string' },
      description: 'Community board cards in order (0 cards for preflop, 3 for flop, 4 for turn, 5 for river), e.g. ["Qh", "8s", "3s"].'
    },
    players: {
      type: 'array',
      description: 'Optional custom stack or archetype overrides for specific seats mentioned by the user.',
      items: {
        type: 'object',
        properties: {
          position: { type: 'string' },
          name: { type: 'string' },
          stackBB: { type: 'number' },
          archetype: {
            type: 'string',
            enum: ['TAG', 'LAG', 'FISH', 'CALLING STATION', 'MANIAC', 'NIT', 'STANDARD REC']
          },
          cards: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional 2 cards if this villain showed their hand at showdown.'
          }
        },
        required: ['position']
      }
    },
    actions: {
      type: 'array',
      description: 'Chronological list of voluntary actions (do NOT include post_sb or post_bb blinds; those are added automatically). For raise/bet/call/all-in, amountUSD is the TOTAL dollars wagered by that player on that street (e.g. raise to $22 -> 22; if caller calls a $22 raise -> 22; if user gives BB like "bets 12 BB" at $1/$2 -> 24).',
      items: {
        type: 'object',
        properties: {
          street: { type: 'string', enum: ['preflop', 'flop', 'turn', 'river'] },
          position: {
            type: 'string',
            enum: ['UTG', 'UTG+1', 'UTG+2', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']
          },
          actionType: {
            type: 'string',
            enum: ['fold', 'check', 'call', 'bet', 'raise', 'all-in']
          },
          amountUSD: {
            type: 'number',
            description: 'Total dollar amount wagered by this player on this street (0 for fold/check).'
          },
          isAllIn: { type: 'boolean' }
        },
        required: ['street', 'position', 'actionType', 'amountUSD']
      }
    },
    notes: {
      type: 'string',
      description: 'Clean 1-2 sentence summary of the spot and key strategic context.'
    },
    tags: {
      type: 'array',
      items: { type: 'string' },
      description: '2-4 short poker study tags like ["3BP", "Live Cash", "C-Bet"]'
    }
  },
  required: ['tableSize', 'smallBlind', 'bigBlind', 'defaultStackBB', 'heroPosition', 'heroCards', 'board', 'actions']
};

interface ParsedGeminiPayload {
  headline?: string;
  tableSize: '6-max' | '8-max' | '9-max';
  smallBlind: number;
  bigBlind: number;
  defaultStackBB: number;
  heroPosition: string;
  heroCards: string[];
  board: string[];
  players?: {
    position: string;
    name?: string;
    stackBB?: number;
    archetype?: string;
    cards?: string[];
  }[];
  actions: {
    street: Street;
    position: string;
    actionType: 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'all-in';
    amountUSD: number;
    isAllIn?: boolean;
  }[];
  notes?: string;
  tags?: string[];
}

function normalizePositionForTable(posRaw: string, tableSize: '6-max' | '8-max' | '9-max'): Position {
  const upper = (posRaw || '').trim().toUpperCase();
  const allowed = TABLE_POSITIONS[tableSize];
  if (allowed.includes(upper as Position)) return upper as Position;
  if (upper === 'BU' || upper === 'BUTTON') return 'BTN';
  if (upper === 'MP' || upper === 'MP1' || upper === 'LJ') {
    if (allowed.includes('LJ')) return 'LJ';
    return 'HJ';
  }
  if (upper === 'MP2') return 'HJ';
  if (upper === 'UTG+1' || upper === 'UTG1') {
    return allowed.includes('UTG+1') ? 'UTG+1' : 'UTG';
  }
  if (upper === 'UTG+2' || upper === 'UTG2') {
    return allowed.includes('UTG+2') ? 'UTG+2' : allowed.includes('LJ') ? 'LJ' : 'HJ';
  }
  return 'BTN';
}

function extractTextFromInteraction(interaction: any): string {
  if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text;
  }
  if (Array.isArray(interaction?.outputs)) {
    const texts = interaction.outputs
      .filter((o: any) => o?.type === 'text' && typeof o?.text === 'string')
      .map((o: any) => o.text);
    if (texts.length > 0) return texts.join('\n');
  }
  if (Array.isArray(interaction?.steps)) {
    for (let i = interaction.steps.length - 1; i >= 0; i--) {
      const step = interaction.steps[i];
      if (Array.isArray(step?.content)) {
        const textPart = step.content.find((c: any) => c?.type === 'text' && typeof c?.text === 'string');
        if (textPart?.text) return textPart.text;
      }
    }
  }
  return '';
}

/**
 * Test a Gemini API key and model using the @google/genai Interactions API.
 */
export async function testGeminiConnection(
  apiKey: string,
  model?: string
): Promise<{ success: boolean; message: string }> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    return { success: false, message: 'Enter your Gemini API key first.' };
  }

  const targetModel = normalizeGeminiModel(model);
  try {
    const client = new GoogleGenAI({ apiKey: cleanKey });
    const interaction = await client.interactions.create({
      model: targetModel,
      input: 'Reply with OK',
      store: false
    });
    const reply = extractTextFromInteraction(interaction);
    return {
      success: true,
      message: `Connected to ${targetModel}!${reply ? '' : ' (Ready)'}`
    };
  } catch (err: any) {
    const rawMsg = err?.message || String(err);
    return {
      success: false,
      message: rawMsg.length > 160 ? `${rawMsg.slice(0, 160)}...` : rawMsg
    };
  }
}

/**
 * Parse a spoken or typed poker hand description using Gemini AI into a complete HandRecord.
 */
export async function parseSpokenHandWithGemini(
  rawTranscript: string,
  apiKey: string,
  model?: string,
  customPrompt?: string
): Promise<{ hand: HandRecord; modelUsed: string }> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Add your Gemini API key in Settings or the API Key bar first.');
  }

  const cleanText = rawTranscript.trim();
  if (cleanText.length < 6) {
    throw new Error('Describe a hand first — e.g. stakes, your cards, board, and action.');
  }

  const selectedModel = normalizeGeminiModel(model);
  const candidates = [selectedModel, ...FALLBACK_MODEL_CHAIN.filter(m => m !== selectedModel)];

  const extraRules = customPrompt?.trim()
    ? `\n\nUSER PERSONAL POKER PREFERENCES:\n${customPrompt.trim()}`
    : '';

  const systemInstruction = `You are an expert live & online No-Limit Hold'em poker hand history parser.
Convert the player's spoken dictation or shorthand note into a clean, mathematically accurate structured poker hand JSON.

RULES:
1. "Hero", "I", "me", "my" always refer to the user dictating the hand.
2. Cards MUST use standard 2-character ASCII format like "As", "Kh", "Qd", "Jc", "Ts", "9c", "2h" (use "T" for ten, lowercase suit s/h/d/c).
   - NEVER use duplicate cards anywhere across heroCards, board, and villain cards.
   - If the user says "pocket jacks" or "AK suited" without exact suits, pick clean distinct suits that do NOT collide with any board cards.
3. Determine tableSize ("6-max", "8-max", or "9-max"):
   - Use "9-max" if UTG+2 or 9-handed/full ring is mentioned.
   - Use "8-max" if UTG+1 or LJ or 8-handed is mentioned.
   - Otherwise default to "6-max".
4. Convert all bet/raise/call amounts cleanly into USD using bigBlind:
   - If the user says "raises to 6" at $1/$2, amountUSD = 6.
   - If the user says "opens to 3x" or "3 BB" at $2/$5, amountUSD = 15.
   - If the user says "calls", set amountUSD equal to the current highest street wager on that street!
   - If the user says "bets half pot", calculate approximately 50% of the current pot in USD.
   - Do NOT emit post_sb or post_bb actions (blinds are automatically posted).
5. Preserve exact chronological order across preflop, flop, turn, and river.
   - Only include board cards for streets that were actually dealt (0 for preflop-only, 3 for flop, 4 for turn, 5 for river).
   - If the user mentions a villain's archetype (e.g. "fish", "maniac", "nit", "calling station", "LAG", "TAG") or stack size, put it in the players array.
   - If a villain reveals cards at showdown, put their 2 cards in that villain's players entry.${extraRules}`;

  const client = new GoogleGenAI({ apiKey: cleanKey });
  let lastError: any = null;
  let parsedPayload: ParsedGeminiPayload | null = null;
  let usedModel = selectedModel;

  for (const candidateModel of candidates) {
    try {
      const interaction = await client.interactions.create({
        model: candidateModel,
        system_instruction: systemInstruction,
        input: `Parse this spoken poker hand into structured JSON:\n\n"""\n${cleanText}\n"""`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: HAND_PARSE_JSON_SCHEMA
        },
        store: false
      });

      const rawJson = extractTextFromInteraction(interaction)
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      if (!rawJson) {
        throw new Error(`Empty response from ${candidateModel}`);
      }

      parsedPayload = JSON.parse(rawJson) as ParsedGeminiPayload;
      usedModel = candidateModel;
      break;
    } catch (err: any) {
      lastError = err;
      const msg = String(err?.message || '').toLowerCase();
      // Only retry fallback models on transient capacity/rate errors
      if (msg.includes('429') || msg.includes('503') || msg.includes('overload') || msg.includes('unavailable') || msg.includes('not found')) {
        continue;
      }
      break;
    }
  }

  if (!parsedPayload) {
    throw new Error(lastError?.message || 'Failed to parse hand with Gemini AI.');
  }

  const hand = buildHandRecordFromPayload(parsedPayload, cleanText);
  return { hand, modelUsed: usedModel };
}

function buildHandRecordFromPayload(payload: ParsedGeminiPayload, originalTranscript: string): HandRecord {
  const tableSize: '6-max' | '8-max' | '9-max' =
    payload.tableSize === '8-max' || payload.tableSize === '9-max' ? payload.tableSize : '6-max';
  const positions = TABLE_POSITIONS[tableSize];

  const sb = payload.smallBlind > 0 ? payload.smallBlind : 1;
  const bb = payload.bigBlind > 0 ? payload.bigBlind : Math.max(2, sb * 2);
  const defaultStackBB = payload.defaultStackBB > 5 ? payload.defaultStackBB : 100;

  // Resolve unique cards across board, hero, and villains
  const usedCards: Card[] = [];
  const takeCard = (raw: string): Card | null => {
    const parsed = parseCard(raw);
    if (!parsed) return null;
    if (usedCards.some(u => areCardsEqual(u, parsed))) return null;
    usedCards.push(parsed);
    return parsed;
  };

  // Board cards
  const board: Card[] = [];
  for (const raw of (payload.board || []).slice(0, 5)) {
    const c = takeCard(raw);
    if (c) board.push(c);
  }
  const flop: [Card, Card, Card] | null = board.length >= 3 ? [board[0], board[1], board[2]] : null;
  const turn: Card | null = board.length >= 4 ? board[3] : null;
  const river: Card | null = board.length >= 5 ? board[4] : null;

  // Hero cards (fallback to safe unused Aces if AI couldn't parse 2 unique cards)
  const heroCardsList: Card[] = [];
  for (const raw of (payload.heroCards || []).slice(0, 2)) {
    const c = takeCard(raw);
    if (c) heroCardsList.push(c);
  }
  const fallbackCards: Card[] = [
    { rank: 'A', suit: 's' },
    { rank: 'K', suit: 's' },
    { rank: 'A', suit: 'h' },
    { rank: 'K', suit: 'h' },
    { rank: 'Q', suit: 'd' },
    { rank: 'J', suit: 'c' }
  ];
  for (const fc of fallbackCards) {
    if (heroCardsList.length >= 2) break;
    if (!usedCards.some(u => areCardsEqual(u, fc))) {
      usedCards.push(fc);
      heroCardsList.push(fc);
    }
  }
  const heroCards: [Card, Card] = [heroCardsList[0], heroCardsList[1]];

  const heroPos = normalizePositionForTable(payload.heroPosition, tableSize);
  const heroSeat = positions.indexOf(heroPos) + 1;

  // Build player map with overrides from payload.players
  const overridesByPos: Record<string, NonNullable<ParsedGeminiPayload['players']>[number]> = {};
  for (const ov of payload.players || []) {
    const normPos = normalizePositionForTable(ov.position, tableSize);
    overridesByPos[normPos] = ov;
  }

  const showdownCards: Record<string, [Card, Card]> = {};

  const players: Player[] = positions.map((pos, idx) => {
    const seatNumber = idx + 1;
    const isHero = seatNumber === heroSeat;
    const ov = overridesByPos[pos];
    const stackBB = ov?.stackBB && ov.stackBB > 0 ? ov.stackBB : defaultStackBB;
    const chipStack = Math.round(stackBB * bb * 100) / 100;
    const archetype: PlayerArchetype =
      ov?.archetype && VALID_ARCHETYPES.includes(ov.archetype as PlayerArchetype)
        ? (ov.archetype as PlayerArchetype)
        : 'STANDARD REC';
    const name = isHero ? 'Hero' : ov?.name?.trim() || pos;

    let vCards: [Card, Card] | undefined = isHero ? heroCards : undefined;
    if (!isHero && ov?.cards && ov.cards.length >= 2) {
      const c1 = takeCard(ov.cards[0]);
      const c2 = takeCard(ov.cards[1]);
      if (c1 && c2) {
        vCards = [c1, c2];
        showdownCards[name] = vCards;
      }
    }

    return {
      id: `p_${seatNumber}`,
      name,
      position: pos,
      seatNumber,
      chipStack,
      chipStackBB: Math.round(stackBB * 10) / 10,
      isHero,
      cards: vCards,
      archetype
    };
  });

  const playerByPos = new Map<Position, Player>();
  players.forEach(p => playerByPos.set(p.position, p));

  // Build actions with accurate pot & stack simulation
  const stacks: Record<number, number> = {};
  players.forEach(p => {
    stacks[p.seatNumber] = p.chipStack;
  });

  const actions: HandAction[] = [];
  let runningPot = 0;
  let curStreet: Street = 'preflop';
  let streetWagers: Record<number, number> = {};
  let streetMaxBet = 0;
  let preflopRaises = 0;
  const foldedSeats = new Set<number>();

  // Post blinds first
  const sbPlayer = playerByPos.get('SB');
  const bbPlayer = playerByPos.get('BB');
  if (sbPlayer) {
    const amt = Math.min(sb, stacks[sbPlayer.seatNumber]);
    stacks[sbPlayer.seatNumber] = Math.max(0, Math.round((stacks[sbPlayer.seatNumber] - amt) * 100) / 100);
    streetWagers[sbPlayer.seatNumber] = amt;
    streetMaxBet = Math.max(streetMaxBet, amt);
    runningPot = Math.round((runningPot + amt) * 100) / 100;
    actions.push({
      id: `ai_act_sb`,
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
    streetWagers[bbPlayer.seatNumber] = amt;
    streetMaxBet = Math.max(streetMaxBet, amt);
    runningPot = Math.round((runningPot + amt) * 100) / 100;
    actions.push({
      id: `ai_act_bb`,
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

  // Sort incoming actions by street order
  const streetOrder: Street[] = ['preflop', 'flop', 'turn', 'river'];
  const sortedRawActions = [...(payload.actions || [])].sort(
    (a, b) => streetOrder.indexOf(a.street) - streetOrder.indexOf(b.street)
  );

  // Determine which seats voluntarily participated preflop so non-mentioned seats fold cleanly
  const involvedSeats = new Set<number>([heroSeat]);
  for (const a of sortedRawActions) {
    const p = playerByPos.get(normalizePositionForTable(a.position, tableSize));
    if (p) involvedSeats.add(p.seatNumber);
  }

  // Insert clean folds for non-involved players before voluntary preflop actions if none are listed
  const hasExplicitFolds = sortedRawActions.some(a => a.street === 'preflop' && a.actionType === 'fold');
  if (!hasExplicitFolds) {
    for (const p of players) {
      if (!involvedSeats.has(p.seatNumber)) {
        foldedSeats.add(p.seatNumber);
        actions.push({
          id: `ai_fold_${p.seatNumber}`,
          street: 'preflop',
          playerSeat: p.seatNumber,
          playerPosition: p.position,
          playerName: p.name,
          actionType: 'fold',
          amount: 0,
          amountBB: 0,
          potAfter: runningPot,
          potAfterBB: Math.round((runningPot / bb) * 10) / 10,
          isHero: p.isHero,
          description: `${p.name} folds`
        });
      }
    }
  }

  // Replay each AI-parsed action
  sortedRawActions.forEach((rawAct, idx) => {
    const actStreet: Street = streetOrder.includes(rawAct.street) ? rawAct.street : 'preflop';
    if (actStreet !== curStreet) {
      curStreet = actStreet;
      streetWagers = {};
      streetMaxBet = 0;
    }

    const normPos = normalizePositionForTable(rawAct.position, tableSize);
    const player = playerByPos.get(normPos);
    if (!player) return;

    const prevWager = streetWagers[player.seatNumber] || 0;
    let actType: ActionType = rawAct.actionType;
    let recordedAmount = 0;
    let incremental = 0;
    let isAllIn = Boolean(rawAct.isAllIn || actType === 'all-in');

    if (actType === 'fold') {
      foldedSeats.add(player.seatNumber);
    } else if (actType === 'check') {
      recordedAmount = 0;
    } else if (actType === 'call') {
      const target = rawAct.amountUSD > prevWager ? rawAct.amountUSD : Math.max(streetMaxBet, bb);
      const needed = Math.max(0, target - prevWager);
      incremental = Math.min(needed, stacks[player.seatNumber]);
      recordedAmount = Math.round((prevWager + incremental) * 100) / 100;
      streetWagers[player.seatNumber] = recordedAmount;
      streetMaxBet = Math.max(streetMaxBet, recordedAmount);
      stacks[player.seatNumber] = Math.max(0, Math.round((stacks[player.seatNumber] - incremental) * 100) / 100);
      runningPot = Math.round((runningPot + incremental) * 100) / 100;
      if (stacks[player.seatNumber] <= 0.01) isAllIn = true;
    } else {
      // bet / raise / all-in
      const maxTotal = prevWager + stacks[player.seatNumber];
      const desiredTotal =
        isAllIn && (!rawAct.amountUSD || rawAct.amountUSD <= 0)
          ? maxTotal
          : Math.max(rawAct.amountUSD || bb, prevWager);
      const needed = Math.max(0, desiredTotal - prevWager);
      incremental = Math.min(needed, stacks[player.seatNumber]);
      recordedAmount = Math.round((prevWager + incremental) * 100) / 100;
      streetWagers[player.seatNumber] = recordedAmount;
      streetMaxBet = Math.max(streetMaxBet, recordedAmount);
      stacks[player.seatNumber] = Math.max(0, Math.round((stacks[player.seatNumber] - incremental) * 100) / 100);
      runningPot = Math.round((runningPot + incremental) * 100) / 100;
      if (stacks[player.seatNumber] <= 0.01) isAllIn = true;
      if (curStreet === 'preflop' && (actType === 'raise' || actType === 'bet' || actType === 'all-in')) {
        preflopRaises++;
      }
    }

    const amtBB = Math.round((recordedAmount / bb) * 10) / 10;
    const potBB = Math.round((runningPot / bb) * 10) / 10;
    const verb =
      actType === 'fold'
        ? 'folds'
        : actType === 'check'
        ? 'checks'
        : actType === 'call'
        ? `calls $${Math.round(incremental * 100) / 100}`
        : actType === 'bet'
        ? `bets $${recordedAmount}`
        : actType === 'raise'
        ? `raises to $${recordedAmount}`
        : `goes all-in ($${recordedAmount})`;

    actions.push({
      id: `ai_act_${idx + 1}`,
      street: actStreet,
      playerSeat: player.seatNumber,
      playerPosition: player.position,
      playerName: player.name,
      actionType: isAllIn && actType !== 'fold' && actType !== 'check' ? 'all-in' : actType,
      amount: recordedAmount,
      amountBB: amtBB,
      potAfter: runningPot,
      potAfterBB: potBB,
      isHero: player.isHero,
      isAllIn,
      description: `${player.name} ${verb}`
    });
  });

  // Ensure dealt streets without actions get a Dealer deal step so the replayer visits them
  const ensureStreetDealAction = (st: Street, desc: string) => {
    if (actions.some(a => a.street === st)) return;
    const targetIdx = streetOrder.indexOf(st);
    let prevPot = runningPot;
    for (const a of actions) {
      if (streetOrder.indexOf(a.street) < targetIdx) prevPot = a.potAfter;
    }
    const insertAt = actions.findIndex(a => streetOrder.indexOf(a.street) > targetIdx);
    const dealAction: HandAction = {
      id: `ai_deal_${st}`,
      street: st,
      playerSeat: heroSeat,
      playerPosition: heroPos,
      playerName: 'Dealer',
      actionType: 'check',
      amount: 0,
      amountBB: 0,
      potAfter: prevPot,
      potAfterBB: Math.round((prevPot / bb) * 10) / 10,
      isHero: false,
      description: desc
    };
    if (insertAt >= 0) actions.splice(insertAt, 0, dealAction);
    else actions.push(dealAction);
  };

  if (flop) ensureStreetDealAction('flop', `Flop dealt: [${flop.map(c => `${c.rank}${c.suit}`).join(' ')}]`);
  if (turn) ensureStreetDealAction('turn', `Turn dealt: [${turn.rank}${turn.suit}]`);
  if (river) ensureStreetDealAction('river', `River dealt: [${river.rank}${river.suit}]`);

  // Add showdown actions if villain cards were revealed on river
  if (river && Object.keys(showdownCards).length > 0) {
    for (const [vName, vCards] of Object.entries(showdownCards)) {
      const vp = players.find(p => p.name === vName);
      actions.push({
        id: `ai_sd_${vName}`,
        street: 'river',
        playerSeat: vp?.seatNumber || heroSeat,
        playerPosition: vp?.position || 'BTN',
        playerName: vName,
        actionType: 'showdown',
        amount: 0,
        amountBB: 0,
        potAfter: runningPot,
        potAfterBB: Math.round((runningPot / bb) * 10) / 10,
        isHero: false,
        description: `${vName} shows [${vCards[0].rank}${vCards[0].suit} ${vCards[1].rank}${vCards[1].suit}]`
      });
    }
  }

  let potType: PotType = 'SRP';
  if (preflopRaises === 0) potType = 'LIMPED';
  else if (preflopRaises === 1) potType = 'SRP';
  else if (preflopRaises === 2) potType = '3BP';
  else potType = '4BP';

  const activeStacks = players.filter(p => !foldedSeats.has(p.seatNumber)).map(p => p.chipStack);
  const effectiveStack = activeStacks.length > 0 ? Math.min(...activeStacks) : defaultStackBB * bb;
  const effectiveStackBB = Math.round((effectiveStack / bb) * 10) / 10;

  const builtHand: HandRecord = {
    id: `hand_ai_${Date.now()}`,
    handNumber: payload.headline?.trim() || `AI-${Math.floor(1000 + Math.random() * 9000)}`,
    sessionId: AI_VOICE_SESSION_ID,
    sessionName: AI_VOICE_SESSION_NAME,
    date: new Date().toISOString().split('T')[0],
    room: 'AI Voice Lab',
    stakes: `$${sb}/$${bb}`,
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
    totalPot: runningPot || sb + bb,
    totalPotBB: Math.round(((runningPot || sb + bb) / bb) * 10) / 10,
    effectiveStack,
    effectiveStackBB,
    netResult: 0,
    netResultBB: 0,
    won: true,
    analyzed: false,
    vpip: true,
    tags: Array.from(new Set([...(payload.tags || []), potType, 'AI Voice', 'Hypothetical'])),
    notes: `${payload.notes ? payload.notes + '\n\n' : ''}Voice Transcript: "${originalTranscript}"`,
    players,
    actions,
    showdownCards,
    winners: []
  };

  // Authoritatively verify showdown winner & net result if 5-card board & villain cards exist
  const evaluated = evaluateShowdownResult(builtHand);
  if (evaluated) {
    builtHand.winners = evaluated.winners;
    builtHand.won = evaluated.won;
    builtHand.netResult = evaluated.netResult;
    builtHand.netResultBB = evaluated.netResultBB;
  }

  return builtHand;
}
