import React, { useState, useEffect } from 'react';
import { Scenario, Venue, PlayerArchetype, Card } from '../types/poker';
import { parseRawHandHistory, parseCardsList } from '../utils/handParser';
import { PlayingCard } from './PlayingCard';
import { FileText, Plus, Sparkles, X, Check, Eye, Trash2, ArrowRight } from 'lucide-react';

interface HandHistoryImporterProps {
  isOpen: boolean;
  onClose: () => void;
  onImportScenario: (scenario: Scenario) => void;
}

const SAMPLE_RAW_HANDS = [
  {
    title: 'PBKC $1/$2: UTG Top Two Pair (A❤️ Q♣️ on Q❤️ 9♦️ 4♦️)',
    venue: 'PBKC (Palm Beach Kennel Club)' as Venue,
    archetype: 'Standard Live Rec' as PlayerArchetype,
    text: `PBKC $1/$2 No-Limit ($1,000 eff) .UTG / A❤️ Q♣️ / $225
Villains: BTN - $225 (Rec) LJ - $200 (Rec Girl) BB - $150 (Old School Rec)
Preflop: Hero raises to $8 / LJ calls $8 / CO folds / BTN calls $8 / SB folds / BB calls $6 (4 players)
Flop ($33 | SPR: 7.3) - Q❤️ 9♦️ 4♦️ BB checks / Hero checks / LJ checks / BTN bets $20 / BB folds / Hero raises to $60 / LJ folds / BTN calls $40 (2 players)
Turn ($153 | SPR: 1.2) - 4♠️ Hero bets $157 (All-In) / BTN calls $182 (2 players)
River ($467) - 2♣️ Total Pot: $467 Result: Hero shows A❤️ Q♣️ (Two Pair) and splits $467 pot; BTN shows A-Q (Two Pair). Hero wins +$8.`
  },
  {
    title: 'Coconut Creek $2/$5: Limped Multiway Nut Straight (6h 5h on 8-7-4)',
    venue: 'Seminole Casino Coconut Creek' as Venue,
    archetype: 'Standard Live Rec' as PlayerArchetype,
    text: `Creek $2/$5 No-Limit ($500 eff).
UTG limps, Hero in BTN with 6h-5h calls, SB completes, BB checks ($20 pot).
Flop ($20) - 8s 7d 4c: SB checks, BB bets $15, UTG calls, Hero raises to $65. BB calls.
Turn ($150) - Kd: BB checks, Hero bets $90. BB calls.
River ($330) - 2c: BB checks, Hero shoves $330.`
  },
  {
    title: 'Hard Rock Hollywood $5/$10: Capped River Bluff-Raise (8s 7s)',
    venue: 'Seminole Hard Rock Hollywood' as Venue,
    archetype: 'Aggro Young Reg' as PlayerArchetype,
    text: `Hard Rock $5/$10 No-Limit ($1,500 eff).
Hero in CO with 8s-7s opens to $30. BTN calls ($75 pot).
Flop ($75) - Kc Td 4d: Hero checks, BTN checks back.
Turn ($75) - 2h: Hero checks, BTN bets $45. Hero calls ($165 pot).
River ($165) - 2s: Hero checks, BTN bets $110.`
  }
];

export const HandHistoryImporter: React.FC<HandHistoryImporterProps> = ({
  isOpen,
  onClose,
  onImportScenario
}) => {
  // Start with empty text by default so pasted hand histories are never mixed with samples!
  const [rawText, setRawText] = useState('');
  const [venue, setVenue] = useState<Venue>('PBKC (Palm Beach Kennel Club)');
  const [archetype, setArchetype] = useState<PlayerArchetype>('Standard Live Rec');

  // Parsed and user-editable cards
  const [heroCards, setHeroCards] = useState<[Card, Card]>([
    { rank: 'A', suit: 'h' },
    { rank: 'Q', suit: 'c' }
  ]);
  const [flopCards, setFlopCards] = useState<[Card, Card, Card]>([
    { rank: 'Q', suit: 'h' },
    { rank: '9', suit: 'd' },
    { rank: '4', suit: 'd' }
  ]);
  const [turnCard, setTurnCard] = useState<Card>({ rank: '4', suit: 's' });
  const [riverCard, setRiverCard] = useState<Card>({ rank: '2', suit: 'c' });

  // Direct manual text inputs for quick override
  const [heroInputText, setHeroInputText] = useState('A❤️ Q♣️');
  const [flopInputText, setFlopInputText] = useState('Q❤️ 9♦️ 4♦️');
  const [turnInputText, setTurnInputText] = useState('4♠️');
  const [riverInputText, setRiverInputText] = useState('2♣️');

  const [heroPos, setHeroPos] = useState('UTG');
  const [villainPos, setVillainPos] = useState('BTN');
  const [stakes, setStakes] = useState('$1/$2 Live');
  const [stack, setStack] = useState(225);
  const [flopPot, setFlopPot] = useState(33);
  const [turnPot, setTurnPot] = useState(153);
  const [riverPot, setRiverPot] = useState(467);

  // Auto-parse whenever rawText changes
  useEffect(() => {
    if (!rawText.trim()) return;
    const parsed = parseRawHandHistory(rawText);

    if (parsed.heroHand) {
      setHeroCards(parsed.heroHand);
      setHeroInputText(`${parsed.heroHand[0].rank}${parsed.heroHand[0].suit} ${parsed.heroHand[1].rank}${parsed.heroHand[1].suit}`);
    }
    if (parsed.flopCards) {
      setFlopCards(parsed.flopCards);
      setFlopInputText(parsed.flopCards.map(c => `${c.rank}${c.suit}`).join(' '));
    }
    if (parsed.turnCard) {
      setTurnCard(parsed.turnCard);
      setTurnInputText(`${parsed.turnCard.rank}${parsed.turnCard.suit}`);
    }
    if (parsed.riverCard) {
      setRiverCard(parsed.riverCard);
      setRiverInputText(`${parsed.riverCard.rank}${parsed.riverCard.suit}`);
    }
    if (parsed.heroPosition) setHeroPos(parsed.heroPosition);
    if (parsed.villainPosition) setVillainPos(parsed.villainPosition);
    if (parsed.effectiveStack) setStack(parsed.effectiveStack);
    if (parsed.stakes) setStakes(parsed.stakes);
    if (parsed.initialPot) setFlopPot(parsed.initialPot);
    if (parsed.turnPot) setTurnPot(parsed.turnPot);
    if (parsed.riverPot) setRiverPot(parsed.riverPot);
  }, [rawText]);

  // Handle manual input edits
  const handleHeroInputChange = (val: string) => {
    setHeroInputText(val);
    const parsed = parseCardsList(val);
    if (parsed.length >= 2) setHeroCards([parsed[0], parsed[1]]);
  };

  const handleFlopInputChange = (val: string) => {
    setFlopInputText(val);
    const parsed = parseCardsList(val);
    if (parsed.length >= 3) setFlopCards([parsed[0], parsed[1], parsed[2]]);
  };

  const handleTurnInputChange = (val: string) => {
    setTurnInputText(val);
    const parsed = parseCardsList(val);
    if (parsed.length >= 1) setTurnCard(parsed[0]);
  };

  const handleRiverInputChange = (val: string) => {
    setRiverInputText(val);
    const parsed = parseCardsList(val);
    if (parsed.length >= 1) setRiverCard(parsed[0]);
  };

  if (!isOpen) return null;

  const handleCreateAndLoad = () => {
    const lines = rawText.split('\n').filter(Boolean);
    const firstLine = lines[0] || `${venue} ${stakes} Hand`;

    const customScenario: Scenario = {
      id: `custom-${Date.now()}`,
      title: firstLine.slice(0, 50).trim(),
      venue: venue,
      stakes: stakes,
      heroPosition: heroPos,
      villainPosition: villainPos,
      villainArchetype: archetype,
      heroHand: heroCards,
      preflopAction: rawText || `Hero in ${heroPos} with ${heroCards[0].rank}${heroCards[0].suit} ${heroCards[1].rank}${heroCards[1].suit} vs ${villainPos} (${archetype}).`,
      initialPot: flopPot,
      effectiveStack: stack,
      flopCards: flopCards,
      flopDrill: {
        villainAction: `${villainPos} acts on flop: ${flopCards.map(c => `${c.rank}${c.suit}`).join(' ')}`,
        textureDescription: `Board: ${flopCards.map(c => `${c.rank}${c.suit}`).join('-')}`,
        actionContextQuestion: `How does ${villainPos}'s action interact with this board against their preflop range?`,
        correctRangeAssessment: 'Standard Action (Assessing continuance range and draws based on player archetype)',
        rangeAssessmentOptions: [
          'Standard Action (Assessing continuance range and draws based on player archetype)',
          '100% Nutted Monster (Cannot be bluffed or outdrawn)',
          'Complete Air that folds to any bet'
        ],
        rangeAssessmentExplanation: `Against this ${archetype}, assess how their range connects with ${flopCards.map(c => `${c.rank}${c.suit}`).join(' ')}.`,
        correctHandObjective: 'Pure Value Bet',
        objectiveExplanation: `Identify whether Hero's [${heroCards[0].rank}${heroCards[0].suit} ${heroCards[1].rank}${heroCards[1].suit}] wants to extract value, protect equity, or pot-control.`,
        recommendedAction: 'Bet / Raise for Value',
        actionOptions: [
          { label: 'Check Behind', sizingPct: 0, isOptimal: false, reasoning: 'Allows villain to realize free equity.' },
          { label: 'Bet / Raise for Value', sizingPct: 66, isOptimal: true, reasoning: 'Optimal line: builds the pot with value while charging draws.' },
          { label: 'Fold', sizingPct: 0, isOptimal: false, reasoning: 'Hero has significant equity; folding is -EV.' }
        ],
        retainedBuckets: ['Monsters & Sets', 'Top Pair', 'Middle & Weak Pair', 'Strong Draws (FD/OESD)']
      },
      turnDrill: {
        turnCard: turnCard,
        actionBeforeTurn: `Flop action concluded. Pot is ~$${turnPot}.`,
        villainTurnAction: `${villainPos} acts on the ${turnCard.rank}${turnCard.suit} turn.`,
        potOnTurn: turnPot,
        villainStackOnTurn: Math.max(stack - Math.round(flopPot * 0.5), 50),
        turnThoughtQuestion: `The turn is the ${turnCard.rank}${turnCard.suit}. How does this alter the range narrative?`,
        correctTurnAssessment: 'Condensed Showdown Value & High Equity Draws',
        turnAssessmentOptions: [
          'Condensed Showdown Value & High Equity Draws',
          'Monsters only (Sets and Straights)',
          'Complete Air'
        ],
        turnAssessmentExplanation: `Continuance past the flop narrows ${villainPos}'s range to made hands and draws.`,
        recommendedTurnAction: 'Bet / Jam All-in',
        turnActionOptions: [
          { label: 'Check', sizingPct: 0, isOptimal: false, reasoning: 'Gives a free card to drawing hands.' },
          { label: 'Bet / Jam All-in', sizingPct: 80, isOptimal: true, reasoning: 'Commits remaining chips with high equity against calling range.' }
        ],
        retainedBuckets: ['Monsters & Sets', 'Top Pair', 'Middle & Weak Pair', 'Strong Draws (FD/OESD)'],
        eliminatedBuckets: ['Air & Missed'],
        explanation: 'Range narrows to hands that continue on the turn.'
      },
      riverDrill: {
        riverCard: riverCard,
        actionOnTurn: `Turn action concluded. Pot is ~$${riverPot}.`,
        villainRiverAction: `${villainPos} checks on the ${riverCard.rank}${riverCard.suit} river.`,
        potOnRiver: riverPot,
        villainStackOnRiver: Math.max(stack - Math.round(turnPot * 0.8), 0),
        riverThoughtQuestion: `River is ${riverCard.rank}${riverCard.suit}. Review final range and sizing:`,
        recommendedRiverAction: 'Targeted Value Bet or Showdown',
        riverActionOptions: [
          { label: 'Showdown / Check', sizingPct: 0, dollarAmount: 0, isOptimal: true, reasoning: 'Takes showdown with two pair.' },
          { label: 'Targeted Value Bet (~45% pot)', sizingPct: 45, dollarAmount: Math.round(riverPot * 0.45), isOptimal: false, reasoning: 'May only be called by hands that chop or beat you.' }
        ],
        remainingCombosPreview: ['Two Pair (AQ)', 'Top Pair (KQ, QJ)', 'Busted Flush Draws'],
        rangeNarrowingSummary: `Hand replayer loaded: Hero [${heroCards[0].rank}${heroCards[0].suit} ${heroCards[1].rank}${heroCards[1].suit}] on ${flopCards.map(c => `${c.rank}${c.suit}`).join('')}-${turnCard.rank}${turnCard.suit}-${riverCard.rank}${riverCard.suit}.`
      }
    };

    onImportScenario(customScenario);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl max-h-[92vh] overflow-y-auto p-5 sm:p-7 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg text-slate-100">
                Import Hand History (Supports Emojis ♠️ ❤️ ♦️ ♣️)
              </h3>
              <p className="text-[11px] text-slate-400">
                Paste your notes or hand history below. Cards and stacks will parse automatically.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* PRESET SAMPLES */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400 font-semibold">
            <span className="flex items-center gap-1.5 uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Click a Preset to Try:</span>
            </span>
            {rawText && (
              <button
                onClick={() => setRawText('')}
                className="text-rose-400 hover:text-rose-300 flex items-center gap-1 text-[11px]"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear Text</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {SAMPLE_RAW_HANDS.map((sample, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setRawText(sample.text);
                  setVenue(sample.venue);
                  setArchetype(sample.archetype);
                }}
                className="p-2.5 bg-slate-950/90 border border-slate-800 hover:border-emerald-500/60 rounded-xl text-left transition-all"
              >
                <div className="text-xs font-bold text-emerald-300 line-clamp-1">{sample.title}</div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">{sample.venue}</div>
              </button>
            ))}
          </div>
        </div>

        {/* PASTE TEXTAREA */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
            <span>Paste Hand History Text:</span>
            <span className="text-[11px] text-emerald-400 font-mono">Emoji & Letter Support Active ✓</span>
          </label>
          <textarea
            rows={5}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste your hand here, e.g.:
PBKC $1/$2 .UTG / A❤️ Q♣️ / $225
Flop ($33) - Q❤️ 9♦️ 4♦️ ...
Turn ($153) - 4♠️ ...
River ($467) - 2♣️ ..."
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs sm:text-sm text-slate-200 font-mono focus:border-emerald-500 focus:outline-none"
          />
        </div>

        {/* PARSED CARDS PREVIEW & MANUAL OVERRIDE */}
        <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
              <Eye className="w-4 h-4 text-emerald-400" />
              <span>Parsed Cards Preview (Loaded into Felt Table & Matrix):</span>
            </div>
            <span className="text-[10px] text-emerald-400 font-mono">Live Sync</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* HERO CARDS */}
            <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-bold text-slate-300">Hero Cards ({heroPos}):</span>
                <input
                  type="text"
                  value={heroInputText}
                  onChange={(e) => handleHeroInputChange(e.target.value)}
                  placeholder="e.g. A❤️ Q♣️"
                  className="w-24 bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-xs font-mono text-emerald-300 text-center"
                />
              </div>
              <div className="flex items-center gap-2">
                <PlayingCard card={heroCards[0]} size="md" />
                <PlayingCard card={heroCards[1]} size="md" />
                <div className="text-xs font-mono font-bold text-emerald-400 ml-1">
                  {heroCards[0].rank}{heroCards[0].suit} {heroCards[1].rank}{heroCards[1].suit}
                </div>
              </div>
            </div>

            {/* BOARD CARDS */}
            <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-bold text-slate-300">Board Cards (Flop / Turn / River):</span>
              </div>
              <div className="flex items-center gap-1.5">
                <PlayingCard card={flopCards[0]} size="sm" />
                <PlayingCard card={flopCards[1]} size="sm" />
                <PlayingCard card={flopCards[2]} size="sm" />
                <div className="w-[1px] h-8 bg-slate-700 mx-1" />
                <PlayingCard card={turnCard} size="sm" />
                <div className="w-[1px] h-8 bg-slate-700 mx-1" />
                <PlayingCard card={riverCard} size="sm" />
              </div>
              <div className="grid grid-cols-3 gap-1 pt-1">
                <input
                  type="text"
                  value={flopInputText}
                  onChange={(e) => handleFlopInputChange(e.target.value)}
                  placeholder="Flop"
                  className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] font-mono text-center text-slate-200"
                />
                <input
                  type="text"
                  value={turnInputText}
                  onChange={(e) => handleTurnInputChange(e.target.value)}
                  placeholder="Turn"
                  className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] font-mono text-center text-slate-200"
                />
                <input
                  type="text"
                  value={riverInputText}
                  onChange={(e) => handleRiverInputChange(e.target.value)}
                  placeholder="River"
                  className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] font-mono text-center text-slate-200"
                />
              </div>
            </div>
          </div>
        </div>

        {/* METADATA: POSITIONS, POT & STACKS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="text-[11px] font-semibold text-slate-400 block mb-1">Hero Position</label>
            <input
              type="text"
              value={heroPos}
              onChange={(e) => setHeroPos(e.target.value.toUpperCase())}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-slate-200 font-mono"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-400 block mb-1">Villain Position</label>
            <input
              type="text"
              value={villainPos}
              onChange={(e) => setVillainPos(e.target.value.toUpperCase())}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-slate-200 font-mono"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-400 block mb-1">Flop Pot ($)</label>
            <input
              type="number"
              value={flopPot}
              onChange={(e) => setFlopPot(Number(e.target.value))}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-slate-200 font-mono"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-400 block mb-1">Effective Stack ($)</label>
            <input
              type="number"
              value={stack}
              onChange={(e) => setStack(Number(e.target.value))}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-slate-200 font-mono"
            />
          </div>
        </div>

        {/* ACTION BUTTON */}
        <button
          onClick={handleCreateAndLoad}
          className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all hover:scale-[1.01]"
        >
          <span>Load Hand into Replayer & Range Trainer</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
