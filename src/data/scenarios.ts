import { Scenario } from '../types/poker';

export const SCENARIOS: Scenario[] = [
  {
    id: 'pbkc-top-pair-wet',
    title: 'Top Pair Good Kicker in Position vs Out-of-Position Check',
    venue: 'PBKC (Palm Beach Kennel Club)',
    stakes: '$2/$5 Live ($600 Eff)',
    heroPosition: 'BTN',
    villainPosition: 'BB',
    villainArchetype: 'Standard Live Rec',
    heroHand: [
      { rank: 'A', suit: 'h' },
      { rank: 'K', suit: 'd' }
    ],
    preflopAction: 'Hero opens to $15 on BTN with AhKd. SB folds, BB calls. Heads-up to flop. Pot is $32.',
    initialPot: 32,
    effectiveStack: 585,
    flopCards: [
      { rank: 'K', suit: 's' },
      { rank: 'J', suit: 'c' },
      { rank: '8', suit: 'd' }
    ],
    flopDrill: {
      villainAction: 'BB checks to Hero in position.',
      textureDescription: 'Dry-to-coordinated Broadway texture (K-J-8 rainbow) with open-ended straight draws (QT, T9, 97) and broadway pairs.',
      actionContextQuestion: 'BB checks out of position to you. How should we interpret this check before deciding our line?',
      correctRangeAssessment: 'Standard Defensive Check (Wide range containing pairs, draws, and air looking to see what you do)',
      rangeAssessmentOptions: [
        'Standard Defensive Check (Wide range containing pairs, draws, and air looking to see what you do)',
        'Definite Monster Trap (Check-raise incoming 100% of the time)',
        'Pure Air with Zero Equity (Guaranteed fold to any bet)'
      ],
      rangeAssessmentExplanation: 'In live cash, out-of-position preflop callers check virtually 100% of their range to the in-position raiser on K-high broadway boards. Their check does not cap them yet, but contains a huge portion of marginal hands (Jx, 8x, underpairs, straight draws, and gutshots) that must be charged.',
      correctHandObjective: 'Pure Value Bet',
      objectiveExplanation: 'Our hand has top pair top kicker on a dynamic board. Our hand wants to extract value from worse pairs (Kx, Jx, 8x) and charge equity from open-enders (QT, T9) and gutshots before bad turn cards peel.',
      recommendedAction: 'Bet 66% Pot ($22)',
      actionOptions: [
        { label: 'Check Behind', sizingPct: 0, isOptimal: false, reasoning: 'Checking gives a free card to massive draw equity (QT, T9, gutshots) and misses value from Jx and 8x.' },
        { label: 'Bet 33% Pot ($10)', sizingPct: 33, isOptimal: false, reasoning: 'Too cheap on a wet K-J-8 texture; offers too high of pot odds for draws.' },
        { label: 'Bet 66% Pot ($22)', sizingPct: 66, isOptimal: true, reasoning: 'Optimal sizing: extracts solid value from Jx, 8x, and King-weaker kickers, while charging straight draws.' },
        { label: 'Bet 125% Overbet ($40)', sizingPct: 125, isOptimal: false, reasoning: 'Overkill that folds out the weak middle pairs (8x, 77-TT) we want calls from.' }
      ],
      retainedBuckets: ['Monsters & Sets', 'Top Pair', 'Middle & Weak Pair', 'Strong Draws (FD/OESD)', 'Pair + Draw']
    },
    turnDrill: {
      turnCard: { rank: '4', suit: 'h' },
      actionBeforeTurn: 'Hero bets $22, BB calls. Pot is $76.',
      villainTurnAction: 'BB checks quickly on the 4h turn.',
      potOnTurn: 76,
      villainStackOnTurn: 563,
      turnThoughtQuestion: 'The 4h is a complete blank. BB checks again. What does BB\'s range look like after calling flop and checking turn?',
      correctTurnAssessment: 'Condensed to Showdown Value (Jx, 8x, Kx) and Retained Straight Draws',
      turnAssessmentOptions: [
        'Condensed to Showdown Value (Jx, 8x, Kx) and Retained Straight Draws',
        'Polarized to Straights or Pure Air',
        'Capped at complete air that will fold to any bet'
      ],
      turnAssessmentExplanation: 'Calling a 66% flop bet on K-J-8 filtered out complete air and underpairs below the 8. His range is now concentrated in Jx, 8x, King with weak kicker, and straight draws (QT, T9, 97). Checking the turn confirms he has no interest in seizing the initiative.',
      recommendedTurnAction: 'Bet 66% Pot ($50)',
      turnActionOptions: [
        { label: 'Check Behind', sizingPct: 0, isOptimal: false, reasoning: 'Checking gives a free river card to gutshots and open-enders, and gives up direct value from sticky Jx and Kx.' },
        { label: 'Bet 33% Pot ($25)', sizingPct: 33, isOptimal: false, reasoning: 'Too small; allows draws to call profitably.' },
        { label: 'Bet 66% Pot ($50)', sizingPct: 66, isOptimal: true, reasoning: 'Targeted size: keeps Jx and Kx in calling mode while building a healthy pot for a river value bet.' },
        { label: 'Jam All-in ($563)', sizingPct: 740, isOptimal: false, reasoning: 'Massive overbet that isolates yourself against only two pairs and sets.' }
      ],
      retainedBuckets: ['Top Pair', 'Middle & Weak Pair', 'Strong Draws (FD/OESD)'],
      eliminatedBuckets: ['Air & Missed', 'Gutshots & Overcards'],
      explanation: 'BB\'s check-call confirms he has a piece of the board or a draw. We continue extracting value.'
    },
    riverDrill: {
      riverCard: { rank: '2', suit: 's' },
      actionOnTurn: 'Hero bets $50, BB calls. Pot is $176.',
      villainRiverAction: 'BB checks for the third time with $513 behind.',
      potOnRiver: 176,
      villainStackOnRiver: 513,
      riverThoughtQuestion: 'The 2s is another brick. Straight draws (QT, T9, 97) have completely missed. BB checks. Choose our river action:',
      recommendedRiverAction: 'Bet 45% Pot ($80) for Thin Value',
      riverActionOptions: [
        { label: 'Check Behind (Take Showdown)', sizingPct: 0, dollarAmount: 0, isOptimal: false, reasoning: 'Checking wins at showdown, but leaves significant money on the table against live recs who hate folding Jx.' },
        { label: 'Bet 45% Pot ($80)', sizingPct: 45, dollarAmount: 80, isOptimal: true, reasoning: 'Sweet-spot sizing: missed draws fold regardless, but sticky one-pair hands (K9, QJ, J10, 8x) can sigh-call $80 in a $176 pot.' },
        { label: 'Bet 80% Pot ($140)', sizingPct: 80, dollarAmount: 140, isOptimal: false, reasoning: 'At $140, recreational players will find a fold with weak Jx and 8x, only calling with hands that beat you (KJ, 88).' },
        { label: 'All-in Jam ($513)', sizingPct: 290, dollarAmount: 513, isOptimal: false, reasoning: 'Disastrous: only sets and two pairs call $513.' }
      ],
      remainingCombosPreview: ['KTs', 'K9s', 'QJ', 'JTs', 'J9s', '87s', 'missed T9s (folds)'],
      rangeNarrowingSummary: 'Villain is narrowed to one-pair showdown value. A sized bet of $75-$85 captures maximum expected value without causing him to fold second pair.'
    }
  },
  {
    id: 'creek-multiway-monster',
    title: 'Multiway Donk into Uncapped Field (Identifying Strength)',
    venue: 'Seminole Casino Coconut Creek',
    stakes: '$2/$5 Live ($700 Eff)',
    heroPosition: 'MP',
    villainPosition: 'UTG',
    villainArchetype: 'Standard Live Rec',
    heroHand: [
      { rank: 'K', suit: 's' },
      { rank: 'Q', suit: 's' }
    ],
    preflopAction: 'UTG limps $5, Hero raises to $25 with KsQs in MP. BTN (Aggro Reg) calls, SB folds, UTG calls. 3-way to flop. Pot is $82.',
    initialPot: 82,
    effectiveStack: 675,
    flopCards: [
      { rank: 'K', suit: 'c' },
      { rank: 'Q', suit: 'd' },
      { rank: '9', suit: 'h' }
    ],
    flopDrill: {
      villainAction: 'UTG leads out with a $60 donk bet into 2 players with BTN left to act behind Hero.',
      textureDescription: 'High-connectivity broadway texture (K-Q-9 rainbow) with straights (JT), two pairs, and combo draws.',
      actionContextQuestion: 'UTG leads out $60 multiway with players left to act behind you. What does this lead mean?',
      correctRangeAssessment: 'Strong & Inelastic (Two pairs, sets, JT straight, strong top pairs)',
      rangeAssessmentOptions: [
        'Strong & Inelastic (Two pairs, sets, JT straight, strong top pairs)',
        'Weak Probe / Steal Attempt (Testing the waters with air)',
        'Random Bluff with Zero Equity'
      ],
      rangeAssessmentExplanation: 'Leading out into multiple players—especially when an aggressive preflop raiser and button are still to act—is overwhelmingly strong in live cash. Recreations do not bluff multiway into strength; they have two pairs, big draws (J10, Q9), or sets, and they will not fold them.',
      correctHandObjective: 'Pure Value Bet',
      objectiveExplanation: 'Hero holds Top Two Pair (Kings and Queens). Against a strong, inelastic leading range that will call with Kx and straight draws, we want to fast-play and build the pot immediately.',
      recommendedAction: 'Raise to $190',
      actionOptions: [
        { label: 'Just Call ($60)', sizingPct: 0, isOptimal: false, reasoning: 'Calling invites the aggressive BTN to squeeze or peel, and gives cheap turn cards to JT, T8, and pair+draw combos.' },
        { label: 'Raise to $190', sizingPct: 220, isOptimal: true, reasoning: 'Optimal fast-play: UTG\'s range is inelastic. He will call with AK, KJ, K10, Q9, and straight draws. Charge them now.' },
        { label: 'Fold', sizingPct: 0, isOptimal: false, reasoning: 'Hero has top two pair; folding is massively -EV.' }
      ],
      retainedBuckets: ['Monsters & Sets', 'Top Pair', 'Strong Draws (FD/OESD)']
    },
    turnDrill: {
      turnCard: { rank: '3', suit: 'c' },
      actionBeforeTurn: 'Hero raises to $190, BTN folds, UTG calls. Pot is $462.',
      villainTurnAction: 'UTG checks with $485 remaining behind (SPR ~ 1.05).',
      potOnTurn: 462,
      villainStackOnTurn: 485,
      turnThoughtQuestion: 'The 3c changes nothing. Pot is $462 and UTG has $485 behind (SPR ~ 1.05). What is our hand objective and action?',
      correctTurnAssessment: 'Commitment Point: Stack-to-Pot Ratio is ~1, villain cannot fold top pair or strong draws.',
      turnAssessmentOptions: [
        'Commitment Point: Stack-to-Pot Ratio is ~1, villain cannot fold top pair or strong draws.',
        'Pot Control: Check back to avoid getting check-raised by a set.',
        'Give up because villain called the flop raise.'
      ],
      turnAssessmentExplanation: 'At SPR ~ 1, stop overthinking coolers. UTG called a huge flop raise multiway; his range is completely committed. Any bet size should aim to get his remaining stack in.',
      recommendedTurnAction: 'Bet $240 (Setting up River Jam)',
      turnActionOptions: [
        { label: 'Check Behind', sizingPct: 0, isOptimal: false, reasoning: 'Gives a free card to gutshots and open-enders when we are ahead of his calling range.' },
        { label: 'Bet $240 (Half Pot)', sizingPct: 52, isOptimal: true, reasoning: 'Commits UTG while keeping him locked into calling with Kx and Qx.' },
        { label: 'All-in Jam ($485)', sizingPct: 105, isOptimal: true, reasoning: 'Direct shove is also highly profitable given the SPR and inelastic calling range.' }
      ],
      retainedBuckets: ['Monsters & Sets', 'Top Pair', 'Strong Draws (FD/OESD)'],
      eliminatedBuckets: ['Middle & Weak Pair', 'Air & Missed', 'Gutshots & Overcards'],
      explanation: 'Villain is down to top pairs and made monsters.'
    },
    riverDrill: {
      riverCard: { rank: '2', suit: 'd' },
      actionOnTurn: 'Hero bet $240, UTG called. Pot is $942.',
      villainRiverAction: 'UTG checks with his last $245.',
      potOnRiver: 942,
      villainStackOnRiver: 245,
      riverThoughtQuestion: 'Blank river. Pot is $942, UTG has $245 left. What is our action?',
      recommendedRiverAction: 'All-in Jam ($245)',
      riverActionOptions: [
        { label: 'Check Behind', sizingPct: 0, dollarAmount: 0, isOptimal: false, reasoning: 'UTG will sigh-call his remaining $245 into a $1,000 pot with any King.' },
        { label: 'All-in Jam ($245)', sizingPct: 26, dollarAmount: 245, isOptimal: true, reasoning: 'He has less than 25% of the pot behind. Snap shove for the rest of his stack.' }
      ],
      remainingCombosPreview: ['AK', 'KJ', 'KTs', 'K9s', 'Q9s', 'rare 99/QQ sets'],
      rangeNarrowingSummary: 'Fast-playing top two pair against an inelastic multiway lead captured maximum value across all three streets.'
    }
  },
  {
    id: 'hardrock-polarized-river-bluff',
    title: 'The Capped River Spot: Capitalizing on Range Polarization',
    venue: 'Seminole Hard Rock Hollywood',
    stakes: '$5/$10 Live ($1,500 Eff)',
    heroPosition: 'CO',
    villainPosition: 'BTN',
    villainArchetype: 'Aggro Young Reg',
    heroHand: [
      { rank: '8', suit: 's' },
      { rank: '7', suit: 's' }
    ],
    preflopAction: 'Hero opens to $30 in CO with 8s7s. BTN (Aggro Young Reg) flats, Blinds fold. Pot is $75.',
    initialPot: 75,
    effectiveStack: 1470,
    flopCards: [
      { rank: 'K', suit: 'c' },
      { rank: 'T', suit: 'd' },
      { rank: '4', suit: 's' }
    ],
    flopDrill: {
      villainAction: 'Hero checks flop with gutshot; BTN checks back in position.',
      textureDescription: 'High-connectivity broadway texture (K-T-4 rainbow) where BTN checks behind.',
      actionContextQuestion: 'BTN checked behind on K-T-4 rainbow. How does this check back shape BTN\'s range?',
      correctRangeAssessment: 'Capped at Marginal Showdown Value (Weak pairs, A-high, pot-controlling hands)',
      rangeAssessmentOptions: [
        'Capped at Marginal Showdown Value (Weak pairs, A-high, pot-controlling hands)',
        'Uncapped Monster Value (Slowplaying sets and top two pair 100% of the time)',
        'Pure Air that gave up completely'
      ],
      rangeAssessmentExplanation: 'On K-T-4 rainbow in position against a preflop raiser\'s check, an Aggressive Young Reg will bet their monsters (sets, two pairs) and high-equity draws almost 100% of the time to build a pot. Checking behind strongly caps him away from monster value.',
      correctHandObjective: 'Pot Control / Realize Equity',
      objectiveExplanation: 'With 8-high and a gutshot on a high board, checking flop allowed us to see a free turn card in flow.',
      recommendedAction: 'Check (Completed)',
      actionOptions: [
        { label: 'Check (Completed)', sizingPct: 0, isOptimal: true, reasoning: 'Taking the free card and watching BTN cap their range.' },
        { label: 'C-Bet 33% Pot ($25)', sizingPct: 33, isOptimal: false, reasoning: 'Marginal EV on K-T-4 against an in-position caller.' }
      ],
      retainedBuckets: ['Middle & Weak Pair', 'Top Pair', 'Gutshots & Overcards', 'Air & Missed']
    },
    turnDrill: {
      turnCard: { rank: '2', suit: 'h' },
      actionBeforeTurn: 'Checked through on flop. Pot is $75.',
      villainTurnAction: 'Hero checks, BTN bets $45 (60% pot). Hero calls with gutshot + backdoor bluff equity.',
      potOnTurn: 165,
      villainStackOnTurn: 1425,
      turnThoughtQuestion: 'BTN delayed c-bets $45 on a blank 2h after checking flop. What is BTN\'s range here?',
      correctTurnAssessment: 'Thin Value (Tx, weak Kx) or Delayed Semi-Bluffs (QJ, J9, gutshots)',
      turnAssessmentOptions: [
        'Thin Value (Tx, weak Kx) or Delayed Semi-Bluffs (QJ, J9, gutshots)',
        'Monsters (Sets of 2s, AA, KK)',
        '100% Pure Bluff with Zero Pair'
      ],
      turnAssessmentExplanation: 'Because BTN checked the flop, he cannot suddenly have AA, KK, TT, or top two pair. His delayed bet is either thin value trying to pick up the pot or a float stab.',
      recommendedTurnAction: 'Call $45 (Floating in Flow)',
      turnActionOptions: [
        { label: 'Fold', sizingPct: 0, isOptimal: false, reasoning: 'We have odds with a gutshot and position awareness of his capped range.' },
        { label: 'Call $45', sizingPct: 60, isOptimal: true, reasoning: 'Floats to put immense pressure on rivers if he remains capped.' },
        { label: 'Check-Raise to $150', sizingPct: 200, isOptimal: false, reasoning: 'High risk on turn before his river range is fully committed.' }
      ],
      retainedBuckets: ['Top Pair', 'Middle & Weak Pair', 'Gutshots & Overcards'],
      eliminatedBuckets: ['Monsters & Sets'],
      explanation: 'BTN holds marginal one-pair holdings.'
    },
    riverDrill: {
      riverCard: { rank: '2', suit: 'c' },
      actionOnTurn: 'Hero called $45. Pot is $165.',
      villainRiverAction: 'Hero checks with 8-high air. BTN fires $110 on the blank 2c.',
      potOnRiver: 275,
      villainStackOnRiver: 1315,
      riverThoughtQuestion: 'BTN fires $110 on the river. Calling with 8-high is -$EV. Folding wins $0. Notice BTN is capped at one pair. What exploitative sizing achieves maximum fold equity?',
      recommendedRiverAction: 'Check-Raise to $380 (Bluff-Raise vs Capped Range)',
      riverActionOptions: [
        { label: 'Fold ($0 EV)', sizingPct: 0, dollarAmount: 0, isOptimal: false, reasoning: 'Standard ABC play, but yields exactly $0 EV and forfeits the pot.' },
        { label: 'Call $110', sizingPct: 40, dollarAmount: 110, isOptimal: false, reasoning: 'Cannot call with 8-high busted straight draw.' },
        { label: 'Check-Raise to $380', sizingPct: 140, dollarAmount: 380, isOptimal: true, reasoning: 'Exploitative masterclass: BTN is capped at one pair (KJ, KT, Tx). He cannot call a $380 check-raise without turning his hand into a hero call.' }
      ],
      remainingCombosPreview: ['KJ', 'QJ', 'JT', 'T9s', 'missed gutshots'],
      rangeNarrowingSummary: 'Because BTN was capped from the flop check, a check-raise leverages asymmetric fold equity, converting a 0 EV fold into a massive +EV bluff.'
    }
  }
];
