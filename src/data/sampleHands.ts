import { HandRecord, Session, PlayerProfile, SpotStatistic } from '../types/poker';

export const SAMPLE_SESSIONS: Session[] = [
  {
    id: 'session_seminole_live',
    name: 'Seminole Hard Rock $1/$2 Evening',
    date: '2026-11-20',
    room: 'Seminole Hard Rock Hollywood',
    stakes: '$1/$2',
    handCount: 1,
    netResultBB: -86.0,
    netResultUSD: -172.00
  },
  {
    id: 'session_stars_grind',
    name: 'PokerStars 200NL Cash Review',
    date: '2026-11-18',
    room: 'PokerStars',
    stakes: '$1/$2',
    handCount: 4,
    netResultBB: 52.1,
    netResultUSD: 104.10
  }
];

export const SAMPLE_HANDS: HandRecord[] = [
  // HAND 1: The AA vs 64s river all-in
  {
    id: 'hand_vinton_aa',
    handNumber: 'SHR-84920',
    sessionId: 'session_seminole_live',
    sessionName: 'Seminole Hard Rock $1/$2 Evening',
    date: '2026-11-20',
    room: 'Seminole Hard Rock Hollywood',
    stakes: '$1/$2',
    smallBlind: 1,
    bigBlind: 2,
    tableSize: '6-max',
    heroSeat: 6,
    heroPosition: 'BB',
    heroCards: [{ rank: 'A', suit: 'c' }, { rank: 'A', suit: 'h' }],
    board: [
      { rank: '8', suit: 's' },
      { rank: '7', suit: 's' },
      { rank: '8', suit: 'c' },
      { rank: '5', suit: 'd' },
      { rank: 'K', suit: 'h' }
    ],
    flop: [{ rank: '8', suit: 's' }, { rank: '7', suit: 's' }, { rank: '8', suit: 'c' }],
    turn: { rank: '5', suit: 'd' },
    river: { rank: 'K', suit: 'h' },
    potType: '3BP',
    totalPot: 345,
    totalPotBB: 172.5,
    effectiveStack: 172,
    effectiveStackBB: 86,
    netResult: -172,
    netResultBB: -86,
    won: false,
    analyzed: true,
    vpip: true,
    tags: ['Live Cash', '3BP', 'River All-In', 'Overpair'],
    notes: 'Hero 3-bets Pocket Aces in BB. Flop is 8s 7s 8c. Villain floats flop with gutshot (6c 4c), turns the 8-high straight on 5d, and calls river all-in to beat Hero\'s Two Pair (Aces and Eights).',
    score: 84,
    players: [
      { id: 'p_utg', name: 'UTG', position: 'UTG', seatNumber: 1, chipStack: 198, chipStackBB: 99, isHero: false, archetype: 'TAG' },
      { id: 'p_hj', name: 'HJ', position: 'HJ', seatNumber: 2, chipStack: 198, chipStackBB: 99, isHero: false, archetype: 'STANDARD REC' },
      { id: 'p_co', name: 'CO', position: 'CO', seatNumber: 3, chipStack: 1175, chipStackBB: 587.5, isHero: false, archetype: 'LAG' },
      { id: 'p_btn', name: 'BTN', position: 'BTN', seatNumber: 4, chipStack: 172, chipStackBB: 86, isHero: false, cards: [{ rank: '6', suit: 'c' }, { rank: '4', suit: 'c' }], archetype: 'MANIAC' },
      { id: 'p_sb', name: 'SB', position: 'SB', seatNumber: 5, chipStack: 599, chipStackBB: 299.5, isHero: false, archetype: 'NIT' },
      { id: 'p_hero', name: 'Hero', position: 'BB', seatNumber: 6, chipStack: 450, chipStackBB: 225, isHero: true, cards: [{ rank: 'A', suit: 'c' }, { rank: 'A', suit: 'h' }] }
    ],
    actions: [
      // Preflop
      { id: 'a1', street: 'preflop', playerSeat: 5, playerPosition: 'SB', playerName: 'SB', actionType: 'post_sb', amount: 1, amountBB: 0.5, potAfter: 1, potAfterBB: 0.5, isHero: false, description: 'SB posts $1' },
      { id: 'a2', street: 'preflop', playerSeat: 6, playerPosition: 'BB', playerName: 'Hero', actionType: 'post_bb', amount: 2, amountBB: 1, potAfter: 3, potAfterBB: 1.5, isHero: true, description: 'Hero posts $2' },
      { id: 'a3', street: 'preflop', playerSeat: 1, playerPosition: 'UTG', playerName: 'UTG', actionType: 'fold', amount: 0, amountBB: 0, potAfter: 3, potAfterBB: 1.5, isHero: false, description: 'UTG folds' },
      { id: 'a4', street: 'preflop', playerSeat: 2, playerPosition: 'HJ', playerName: 'HJ', actionType: 'fold', amount: 0, amountBB: 0, potAfter: 3, potAfterBB: 1.5, isHero: false, description: 'HJ folds' },
      { id: 'a5', street: 'preflop', playerSeat: 3, playerPosition: 'CO', playerName: 'CO', actionType: 'fold', amount: 0, amountBB: 0, potAfter: 3, potAfterBB: 1.5, isHero: false, description: 'CO folds' },
      { id: 'a6', street: 'preflop', playerSeat: 4, playerPosition: 'BTN', playerName: 'BTN', actionType: 'raise', amount: 6, amountBB: 3, potAfter: 9, potAfterBB: 4.5, isHero: false, description: 'BTN raises to $6' },
      { id: 'a7', street: 'preflop', playerSeat: 5, playerPosition: 'SB', playerName: 'SB', actionType: 'fold', amount: 0, amountBB: 0, potAfter: 9, potAfterBB: 4.5, isHero: false, description: 'SB folds' },
      { id: 'a8', street: 'preflop', playerSeat: 6, playerPosition: 'BB', playerName: 'Hero', actionType: 'raise', amount: 22, amountBB: 11, potAfter: 29, potAfterBB: 14.5, isHero: true, description: 'Hero 3-bets to $22' },
      { id: 'a9', street: 'preflop', playerSeat: 4, playerPosition: 'BTN', playerName: 'BTN', actionType: 'call', amount: 22, amountBB: 11, potAfter: 45, potAfterBB: 22.5, isHero: false, description: 'BTN calls $16' },
      // Flop: [8s 7s 8c]
      { id: 'a10', street: 'flop', playerSeat: 6, playerPosition: 'BB', playerName: 'Hero', actionType: 'bet', amount: 25, amountBB: 12.5, potAfter: 70, potAfterBB: 35, isHero: true, description: 'Hero bets $25' },
      { id: 'a11', street: 'flop', playerSeat: 4, playerPosition: 'BTN', playerName: 'BTN', actionType: 'call', amount: 25, amountBB: 12.5, potAfter: 95, potAfterBB: 47.5, isHero: false, description: 'BTN calls $25' },
      // Turn: [5d]
      { id: 'a12', street: 'turn', playerSeat: 6, playerPosition: 'BB', playerName: 'Hero', actionType: 'bet', amount: 50, amountBB: 25, potAfter: 145, potAfterBB: 72.5, isHero: true, description: 'Hero bets $50' },
      { id: 'a13', street: 'turn', playerSeat: 4, playerPosition: 'BTN', playerName: 'BTN', actionType: 'call', amount: 50, amountBB: 25, potAfter: 195, potAfterBB: 97.5, isHero: false, description: 'BTN calls $50' },
      // River: [Kh]
      { id: 'a14', street: 'river', playerSeat: 6, playerPosition: 'BB', playerName: 'Hero', actionType: 'bet', amount: 75, amountBB: 37.5, potAfter: 270, potAfterBB: 135, isHero: true, description: 'Hero bets $75' },
      { id: 'a15', street: 'river', playerSeat: 4, playerPosition: 'BTN', playerName: 'BTN', actionType: 'all-in', amount: 75, amountBB: 37.5, potAfter: 345, potAfterBB: 172.5, isHero: false, isAllIn: true, description: 'BTN calls $75 (all-in)' }
    ],
    showdownCards: {
      BTN: [{ rank: '6', suit: 'c' }, { rank: '4', suit: 'c' }]
    },
    winners: [{ name: 'BTN', position: 'BTN', amount: 345, handRankDescription: 'Straight, Eight High' }]
  },

  // HAND 2: Limped multiway pot from Railbird screenshot (5.58.55 / 5.59.18)
  {
    id: 'hand_railbird_j9s',
    handNumber: 'PS-042026',
    sessionId: 'session_stars_grind',
    sessionName: 'PokerStars 200NL Cash Review',
    date: '2026-07-01',
    room: 'PokerStars',
    stakes: '$1/$2',
    smallBlind: 1,
    bigBlind: 2,
    tableSize: '9-max',
    heroSeat: 8,
    heroPosition: 'SB',
    heroCards: [{ rank: 'J', suit: 's' }, { rank: '9', suit: 's' }],
    board: [
      { rank: 'T', suit: 'c' },
      { rank: '8', suit: 's' },
      { rank: '4', suit: 's' },
      { rank: 'Q', suit: 'd' },
      { rank: '7', suit: 'h' }
    ],
    flop: [{ rank: 'T', suit: 'c' }, { rank: '8', suit: 's' }, { rank: '4', suit: 's' }],
    turn: { rank: 'Q', suit: 'd' },
    river: { rank: '7', suit: 'h' },
    potType: 'LIMPED',
    totalPot: 32.6,
    totalPotBB: 16.3,
    effectiveStack: 198,
    effectiveStackBB: 99,
    netResult: 32.6,
    netResultBB: 16.3,
    won: true,
    analyzed: true,
    vpip: true,
    tags: ['LIMPED', 'Combo Draw', 'Multiway', 'Turn Nut Straight'],
    notes: "Don't overplay the nuts. Hero calls in SB with J9s in 5-way limped pot. Monster flop straight-flush draw, turn nuts Q straight, extracted river value.",
    score: 88,
    players: [
      { id: 'p1', name: 'UTG', position: 'UTG', seatNumber: 1, chipStack: 200, chipStackBB: 100, isHero: false, archetype: 'TAG' },
      { id: 'p2', name: 'UTG+1', position: 'UTG+1', seatNumber: 2, chipStack: 200, chipStackBB: 100, isHero: false, archetype: 'NIT' },
      { id: 'p3', name: 'LJ', position: 'LJ', seatNumber: 3, chipStack: 200, chipStackBB: 100, isHero: false, archetype: 'STANDARD REC' },
      { id: 'p4', name: 'HJ', position: 'HJ', seatNumber: 4, chipStack: 198, chipStackBB: 99, isHero: false, archetype: 'STANDARD REC' },
      { id: 'p5', name: 'CO', position: 'CO', seatNumber: 5, chipStack: 45, chipStackBB: 22.5, isHero: false, archetype: 'FISH' },
      { id: 'p6', name: 'BTN', position: 'BTN', seatNumber: 6, chipStack: 198, chipStackBB: 99, isHero: false, archetype: 'LAG' },
      { id: 'p7', name: 'Limper3', position: 'BTN', seatNumber: 7, chipStack: 198, chipStackBB: 99, isHero: false, archetype: 'CALLING STATION' },
      { id: 'p8', name: 'SB · YOU', position: 'SB', seatNumber: 8, chipStack: 198, chipStackBB: 99, isHero: true, cards: [{ rank: 'J', suit: 's' }, { rank: '9', suit: 's' }] },
      { id: 'p9', name: 'BB', position: 'BB', seatNumber: 9, chipStack: 198, chipStackBB: 99, isHero: false, archetype: 'CALLING STATION' }
    ],
    actions: [
      { id: 'b1', street: 'preflop', playerSeat: 8, playerPosition: 'SB', playerName: 'SB · YOU', actionType: 'post_sb', amount: 1, amountBB: 0.5, potAfter: 1, potAfterBB: 0.5, isHero: true, description: 'SB posts $1' },
      { id: 'b2', street: 'preflop', playerSeat: 9, playerPosition: 'BB', playerName: 'BB', actionType: 'post_bb', amount: 2, amountBB: 1, potAfter: 3, potAfterBB: 1.5, isHero: false, description: 'BB posts $2' },
      { id: 'b3', street: 'preflop', playerSeat: 1, playerPosition: 'UTG', playerName: 'UTG', actionType: 'fold', amount: 0, amountBB: 0, potAfter: 3, potAfterBB: 1.5, isHero: false, description: 'UTG folds' },
      { id: 'b4', street: 'preflop', playerSeat: 2, playerPosition: 'UTG+1', playerName: 'UTG+1', actionType: 'fold', amount: 0, amountBB: 0, potAfter: 3, potAfterBB: 1.5, isHero: false, description: 'UTG+1 folds' },
      { id: 'b5', street: 'preflop', playerSeat: 3, playerPosition: 'LJ', playerName: 'LJ', actionType: 'call', amount: 2, amountBB: 1, potAfter: 5, potAfterBB: 2.5, isHero: false, description: 'LJ calls $2' },
      { id: 'b6', street: 'preflop', playerSeat: 4, playerPosition: 'HJ', playerName: 'HJ', actionType: 'call', amount: 2, amountBB: 1, potAfter: 7, potAfterBB: 3.5, isHero: false, description: 'HJ calls $2' },
      { id: 'b7', street: 'preflop', playerSeat: 5, playerPosition: 'CO', playerName: 'CO', actionType: 'call', amount: 2, amountBB: 1, potAfter: 9, potAfterBB: 4.5, isHero: false, description: 'CO calls $2' },
      { id: 'b8', street: 'preflop', playerSeat: 6, playerPosition: 'BTN', playerName: 'BTN', actionType: 'call', amount: 2, amountBB: 1, potAfter: 11, potAfterBB: 5.5, isHero: false, description: 'BTN calls $2' },
      { id: 'b9', street: 'preflop', playerSeat: 8, playerPosition: 'SB', playerName: 'SB · YOU', actionType: 'call', amount: 2, amountBB: 1, potAfter: 12, potAfterBB: 6, isHero: true, description: 'SB calls $1' },
      { id: 'b10', street: 'preflop', playerSeat: 9, playerPosition: 'BB', playerName: 'BB', actionType: 'check', amount: 0, amountBB: 0, potAfter: 12, potAfterBB: 6, isHero: false, description: 'BB checks' },
      // Flop: [10c 8s 4s]
      { id: 'b11', street: 'flop', playerSeat: 8, playerPosition: 'SB', playerName: 'SB · YOU', actionType: 'check', amount: 0, amountBB: 0, potAfter: 12, potAfterBB: 6, isHero: true, description: 'SB checks' },
      { id: 'b12', street: 'flop', playerSeat: 9, playerPosition: 'BB', playerName: 'BB', actionType: 'check', amount: 0, amountBB: 0, potAfter: 12, potAfterBB: 6, isHero: false, description: 'BB checks' },
      { id: 'b13', street: 'flop', playerSeat: 3, playerPosition: 'LJ', playerName: 'LJ', actionType: 'bet', amount: 10, amountBB: 5, potAfter: 22, potAfterBB: 11, isHero: false, description: 'LJ bets 5.0 BB' },
      { id: 'b14', street: 'flop', playerSeat: 4, playerPosition: 'HJ', playerName: 'HJ', actionType: 'call', amount: 10, amountBB: 5, potAfter: 32, potAfterBB: 16, isHero: false, description: 'HJ calls 5.0 BB' },
      { id: 'b15', street: 'flop', playerSeat: 5, playerPosition: 'CO', playerName: 'CO', actionType: 'call', amount: 10, amountBB: 5, potAfter: 42, potAfterBB: 21, isHero: false, description: 'CO calls 5.0 BB' },
      { id: 'b16', street: 'flop', playerSeat: 6, playerPosition: 'BTN', playerName: 'BTN', actionType: 'fold', amount: 0, amountBB: 0, potAfter: 42, potAfterBB: 21, isHero: false, description: 'BTN folds' },
      { id: 'b17', street: 'flop', playerSeat: 8, playerPosition: 'SB', playerName: 'SB · YOU', actionType: 'call', amount: 10, amountBB: 5, potAfter: 52, potAfterBB: 26, isHero: true, description: 'SB calls 5.0 BB' },
      { id: 'b18', street: 'flop', playerSeat: 9, playerPosition: 'BB', playerName: 'BB', actionType: 'fold', amount: 0, amountBB: 0, potAfter: 52, potAfterBB: 26, isHero: false, description: 'BB folds' },
      // Turn: [Qd]
      { id: 'b19', street: 'turn', playerSeat: 8, playerPosition: 'SB', playerName: 'SB · YOU', actionType: 'bet', amount: 35, amountBB: 17.5, potAfter: 87, potAfterBB: 43.5, isHero: true, description: 'SB bets 17.5 BB' },
      { id: 'b20', street: 'turn', playerSeat: 3, playerPosition: 'LJ', playerName: 'LJ', actionType: 'fold', amount: 0, amountBB: 0, potAfter: 87, potAfterBB: 43.5, isHero: false, description: 'LJ folds' },
      { id: 'b21', street: 'turn', playerSeat: 4, playerPosition: 'HJ', playerName: 'HJ', actionType: 'call', amount: 35, amountBB: 17.5, potAfter: 122, potAfterBB: 61, isHero: false, description: 'HJ calls 17.5 BB' }
    ],
    showdownCards: {},
    winners: [{ name: 'SB · YOU', position: 'SB', amount: 32.6, handRankDescription: 'Straight, Queen High' }]
  },

  // HAND 3: Big win with KJs on BTN
  {
    id: 'hand_stars_kjs',
    handNumber: 'PS-108274',
    sessionId: 'session_stars_grind',
    sessionName: 'PokerStars 200NL Cash Review',
    date: '2026-07-02',
    room: 'PokerStars',
    stakes: '$1/$2',
    smallBlind: 1,
    bigBlind: 2,
    tableSize: '8-max',
    heroSeat: 6,
    heroPosition: 'BTN',
    heroCards: [{ rank: 'K', suit: 's' }, { rank: 'J', suit: 's' }],
    board: [
      { rank: 'T', suit: 'c' },
      { rank: '6', suit: 's' },
      { rank: '5', suit: 's' },
      { rank: 'A', suit: 'd' },
      { rank: '6', suit: 'c' }
    ],
    flop: [{ rank: 'T', suit: 'c' }, { rank: '6', suit: 's' }, { rank: '5', suit: 's' }],
    turn: { rank: 'A', suit: 'd' },
    river: { rank: '6', suit: 'c' },
    potType: 'SRP',
    totalPot: 201,
    totalPotBB: 100.5,
    effectiveStack: 100,
    effectiveStackBB: 50,
    netResult: 100.5,
    netResultBB: 50.3,
    won: true,
    analyzed: true,
    vpip: true,
    tags: ['SRP', 'Flush Draw', 'Bluff Catch', 'Overcard'],
    notes: 'Opened BTN with KJs. Called flop c-bet on Ts 6s 5s flush draw, checked back turn A, won showdown with Pair of Sixes (King kicker) over CO\'s 98s.',
    score: 78,
    players: [
      { id: 'p_co3', name: 'CO', position: 'CO', seatNumber: 5, chipStack: 220, chipStackBB: 110, isHero: false, archetype: 'TAG' },
      { id: 'p_hero3', name: 'Hero', position: 'BTN', seatNumber: 6, chipStack: 200, chipStackBB: 100, isHero: true, cards: [{ rank: 'K', suit: 's' }, { rank: 'J', suit: 's' }] },
      { id: 'p_bb3', name: 'BB', position: 'BB', seatNumber: 8, chipStack: 180, chipStackBB: 90, isHero: false, archetype: 'FISH' }
    ],
    actions: [
      { id: 'c1', street: 'preflop', playerSeat: 5, playerPosition: 'CO', playerName: 'CO', actionType: 'raise', amount: 5, amountBB: 2.5, potAfter: 8, potAfterBB: 4, isHero: false, description: 'CO raises to $5' },
      { id: 'c2', street: 'preflop', playerSeat: 6, playerPosition: 'BTN', playerName: 'Hero', actionType: 'call', amount: 5, amountBB: 2.5, potAfter: 13, potAfterBB: 6.5, isHero: true, description: 'Hero calls $5' },
      { id: 'c3', street: 'flop', playerSeat: 5, playerPosition: 'CO', playerName: 'CO', actionType: 'bet', amount: 8, amountBB: 4, potAfter: 21, potAfterBB: 10.5, isHero: false, description: 'CO bets $8' },
      { id: 'c4', street: 'flop', playerSeat: 6, playerPosition: 'BTN', playerName: 'Hero', actionType: 'call', amount: 8, amountBB: 4, potAfter: 29, potAfterBB: 14.5, isHero: true, description: 'Hero calls $8' }
    ],
    showdownCards: {
      CO: [{ rank: '9', suit: 's' }, { rank: '8', suit: 's' }]
    },
    winners: [{ name: 'Hero', position: 'BTN', amount: 201, handRankDescription: 'Pair of Sixes' }]
  },

  // HAND 4: 3-Bet Pot loss with QQ
  {
    id: 'hand_stars_qq',
    handNumber: 'PS-108290',
    sessionId: 'session_stars_grind',
    sessionName: 'PokerStars 200NL Cash Review',
    date: '2026-07-02',
    room: 'PokerStars',
    stakes: '$1/$2',
    smallBlind: 1,
    bigBlind: 2,
    tableSize: '8-max',
    heroSeat: 6,
    heroPosition: 'BTN',
    heroCards: [{ rank: 'Q', suit: 'c' }, { rank: 'Q', suit: 'd' }],
    board: [
      { rank: 'J', suit: 's' },
      { rank: '8', suit: 'c' },
      { rank: '6', suit: 'h' },
      { rank: '5', suit: 'd' },
      { rank: 'T', suit: 's' }
    ],
    flop: [{ rank: 'J', suit: 's' }, { rank: '8', suit: 'c' }, { rank: '6', suit: 'h' }],
    turn: { rank: '5', suit: 'd' },
    river: { rank: 'T', suit: 's' },
    potType: '3BP',
    totalPot: 200,
    totalPotBB: 100,
    effectiveStack: 200,
    effectiveStackBB: 100,
    netResult: -100,
    netResultBB: -50,
    won: false,
    analyzed: true,
    vpip: true,
    tags: ['3BP', 'Cooler', 'Overpair'],
    notes: 'Hero 3-bets QQ on BTN vs aggressive CO. Villain floated flop and hit gutshot on river.',
    score: 83,
    players: [
      { id: 'p_co4', name: 'CO', position: 'CO', seatNumber: 5, chipStack: 200, chipStackBB: 100, isHero: false, cards: [{ rank: '9', suit: 'h' }, { rank: '7', suit: 'h' }], archetype: 'LAG' },
      { id: 'p_hero4', name: 'Hero', position: 'BTN', seatNumber: 6, chipStack: 200, chipStackBB: 100, isHero: true, cards: [{ rank: 'Q', suit: 'c' }, { rank: 'Q', suit: 'd' }] }
    ],
    actions: [
      { id: 'd1', street: 'preflop', playerSeat: 5, playerPosition: 'CO', playerName: 'CO', actionType: 'raise', amount: 5, amountBB: 2.5, potAfter: 8, potAfterBB: 4, isHero: false, description: 'CO raises to $5' },
      { id: 'd2', street: 'preflop', playerSeat: 6, playerPosition: 'BTN', playerName: 'Hero', actionType: 'raise', amount: 18, amountBB: 9, potAfter: 26, potAfterBB: 13, isHero: true, description: 'Hero 3-bets to $18' },
      { id: 'd3', street: 'preflop', playerSeat: 5, playerPosition: 'CO', playerName: 'CO', actionType: 'call', amount: 13, amountBB: 6.5, potAfter: 39, potAfterBB: 19.5, isHero: false, description: 'CO calls $13' }
    ],
    showdownCards: {
      CO: [{ rank: '9', suit: 'h' }, { rank: '7', suit: 'h' }]
    },
    winners: [{ name: 'CO', position: 'CO', amount: 200, handRankDescription: 'Straight, Jack High' }]
  },

  // HAND 5: Suited Connectors straight in BB
  {
    id: 'hand_stars_75s',
    handNumber: 'PS-108311',
    sessionId: 'session_stars_grind',
    sessionName: 'PokerStars 200NL Cash Review',
    date: '2026-07-16',
    room: 'PokerStars',
    stakes: '$1/$2',
    smallBlind: 1,
    bigBlind: 2,
    tableSize: '8-max',
    heroSeat: 8,
    heroPosition: 'BB',
    heroCards: [{ rank: '7', suit: 'd' }, { rank: '6', suit: 'd' }],
    board: [
      { rank: 'A', suit: 's' },
      { rank: 'T', suit: 'd' },
      { rank: '9', suit: 'd' },
      { rank: '8', suit: 'c' },
      { rank: '4', suit: 's' }
    ],
    flop: [{ rank: 'A', suit: 's' }, { rank: 'T', suit: 'd' }, { rank: '9', suit: 'd' }],
    turn: { rank: '8', suit: 'c' },
    river: { rank: '4', suit: 's' },
    potType: 'LIMPED',
    totalPot: 71,
    totalPotBB: 35.5,
    effectiveStack: 150,
    effectiveStackBB: 75,
    netResult: 71,
    netResultBB: 35.5,
    won: true,
    analyzed: false,
    vpip: true,
    tags: ['LIMPED', 'Straight', 'Multiway'],
    notes: 'Defended BB in limped pot with 76dd. Flopped gutshot + flush draw, turned Ten-high straight!',
    score: 70,
    players: [
      { id: 'p_co5', name: 'CO', position: 'CO', seatNumber: 5, chipStack: 150, chipStackBB: 75, isHero: false, archetype: 'FISH' },
      { id: 'p_hero5', name: 'Hero', position: 'BB', seatNumber: 8, chipStack: 150, chipStackBB: 75, isHero: true, cards: [{ rank: '7', suit: 'd' }, { rank: '6', suit: 'd' }] }
    ],
    actions: [],
    showdownCards: {},
    winners: [{ name: 'Hero', position: 'BB', amount: 71, handRankDescription: 'Straight, Ten High' }]
  }
];

// Player profiles matching Screenshot 2026-11-25 at 5.59.30 PM.png
export const SAMPLE_PROFILES: PlayerProfile[] = [
  {
    id: 'profile_hero',
    name: 'You',
    isHero: true,
    archetype: 'MANIAC',
    handsCount: 300,
    winrateBB100: 602.2,
    vpip: 98,
    pfr: 71,
    threeBet: 39,
    wtsd: 51,
    defaultPreflopPreset: 'rfi_btn',
    notes: 'No leaks flagged in the last 30 days. Super aggressive in position.'
  },
  {
    id: 'profile_ps2800',
    name: 'SB (PS-2800)',
    isHero: false,
    archetype: 'TAG',
    handsCount: 272,
    winrateBB100: -187.4,
    vpip: 18,
    pfr: 2,
    threeBet: 4,
    wtsd: 33,
    defaultPreflopPreset: 'rfi_sb',
    notes: 'Tight-aggressive reg from early position, folds frequently to 3-bets.'
  },
  {
    id: 'profile_ps2801',
    name: 'BB (PS-2801)',
    isHero: false,
    archetype: 'LAG',
    handsCount: 245,
    winrateBB100: -174.0,
    vpip: 34,
    pfr: 3,
    threeBet: 8,
    wtsd: 25,
    defaultPreflopPreset: 'live_bb_defend',
    notes: 'Loose-aggressive blind defender. Attacks limpers relentlessly.'
  },
  {
    id: 'profile_ps2802',
    name: 'CO (PS-2802)',
    isHero: false,
    archetype: 'FISH',
    handsCount: 220,
    winrateBB100: -60.3,
    vpip: 37,
    pfr: 2,
    threeBet: 3,
    wtsd: 19,
    defaultPreflopPreset: 'live_limp_overlimp',
    notes: 'Passive limper, rarely raises preflop unless holding premium pairs.'
  },
  {
    id: 'profile_ps2803',
    name: 'UTG (PS-2803)',
    isHero: false,
    archetype: 'CALLING STATION',
    handsCount: 217,
    winrateBB100: -301.2,
    vpip: 58,
    pfr: 7,
    threeBet: 2,
    wtsd: 31,
    defaultPreflopPreset: 'live_loose_passive',
    notes: 'Station who never folds bottom pair or weak draws on flop.'
  },
  {
    id: 'profile_ps2804',
    name: 'HJ (PS-2804)',
    isHero: false,
    archetype: 'LAG',
    handsCount: 215,
    winrateBB100: -53.6,
    vpip: 33,
    pfr: 6,
    threeBet: 9,
    wtsd: 26,
    defaultPreflopPreset: 'rfi_mp',
    notes: 'Capable of multi-barrel bluffs when scare cards hit.'
  },
  {
    id: 'profile_ps2805',
    name: 'BTN (PS-2805)',
    isHero: false,
    archetype: 'FISH',
    handsCount: 207,
    winrateBB100: -124.4,
    vpip: 53,
    pfr: 7,
    threeBet: 4,
    wtsd: 27,
    defaultPreflopPreset: 'live_loose_passive',
    notes: 'Plays far too many offsuit broadways and weak aces on the button.'
  },
  {
    id: 'profile_ps2806',
    name: 'UTG1 (PS-2806)',
    isHero: false,
    archetype: 'LAG',
    handsCount: 202,
    winrateBB100: -79.5,
    vpip: 32,
    pfr: 6,
    threeBet: 7,
    wtsd: 18,
    defaultPreflopPreset: 'rfi_mp',
    notes: 'Aggressive preflop, gives up on turn if called.'
  },
  {
    id: 'profile_ps2807',
    name: 'LJ (PS-2807)',
    isHero: false,
    archetype: 'FISH',
    handsCount: 166,
    winrateBB100: -52.0,
    vpip: 40,
    pfr: 5,
    threeBet: 2,
    wtsd: 14,
    defaultPreflopPreset: 'live_limp_overlimp',
    notes: 'Recreational player, limps behind often.'
  },
  {
    id: 'profile_ps2808',
    name: 'MP (PS-2808)',
    isHero: false,
    archetype: 'FISH',
    handsCount: 104,
    winrateBB100: -301.1,
    vpip: 59,
    pfr: 3,
    threeBet: 1,
    wtsd: 28,
    defaultPreflopPreset: 'live_loose_passive',
    notes: 'Major whale at the table. Value bet large against him.'
  }
];

// Spot statistics matching Screenshot 2026-11-25 at 5.59.45 PM.png
export const SAMPLE_SPOTS: SpotStatistic[] = [
  // Preflop
  {
    id: 'spot_rfi',
    name: 'RFI',
    street: 'preflop',
    category: 'Openings',
    description: 'You opened first in with no action before you',
    percentage: 94,
    opportunities: 66,
    taken: 62,
    matchingHandIds: ['hand_stars_kjs', 'hand_stars_qq']
  },
  {
    id: 'spot_limp',
    name: 'Limp',
    street: 'preflop',
    category: 'Openings',
    description: 'You limped in first with no raises before you',
    percentage: 6,
    opportunities: 66,
    taken: 4,
    matchingHandIds: []
  },
  {
    id: 'spot_iso_raise',
    name: 'Iso-Raise',
    street: 'preflop',
    category: 'Facing Limpers',
    description: 'You raised over one or more limpers',
    percentage: 83,
    opportunities: 145,
    taken: 121,
    matchingHandIds: ['hand_vinton_aa']
  },
  {
    id: 'spot_limp_behind',
    name: 'Limp Behind',
    street: 'preflop',
    category: 'Facing Limpers',
    description: 'You called the big blind behind existing limpers',
    percentage: 12,
    opportunities: 145,
    taken: 18,
    matchingHandIds: ['hand_railbird_j9s', 'hand_stars_75s']
  },
  {
    id: 'spot_3bet',
    name: '3-Bet',
    street: 'preflop',
    category: 'Facing Open',
    description: 'You re-raised a single opener',
    percentage: 39,
    opportunities: 36,
    taken: 14,
    matchingHandIds: ['hand_vinton_aa', 'hand_stars_qq']
  },
  {
    id: 'spot_blind_def',
    name: 'Blind Def',
    street: 'preflop',
    category: 'Defense',
    description: 'You called a raise from the small or big blind',
    percentage: 55,
    opportunities: 20,
    taken: 11,
    matchingHandIds: ['hand_stars_75s']
  },
  {
    id: 'spot_4bet',
    name: '4-Bet',
    street: 'preflop',
    category: 'Facing 3-Bet',
    description: 'You re-raised a 3-bet',
    percentage: 22,
    opportunities: 9,
    taken: 2,
    matchingHandIds: []
  },
  {
    id: 'spot_call_3b',
    name: 'Call 3B',
    street: 'preflop',
    category: 'Facing 3-Bet',
    description: 'You called a 3-bet after opening',
    percentage: 44,
    opportunities: 9,
    taken: 4,
    matchingHandIds: []
  },
  {
    id: 'spot_fold_3b',
    name: 'Fold 3B',
    street: 'preflop',
    category: 'Facing 3-Bet',
    description: 'You folded your open to a 3-bet',
    percentage: 33,
    opportunities: 9,
    taken: 3,
    matchingHandIds: []
  },

  // Postflop
  {
    id: 'spot_cbet',
    name: 'C-Bet',
    street: 'postflop',
    category: 'Flop Aggression',
    description: 'You bet the flop as the preflop aggressor',
    percentage: 53,
    opportunities: 161,
    taken: 85,
    matchingHandIds: ['hand_vinton_aa']
  },
  {
    id: 'spot_2barrel',
    name: '2-Barrel',
    street: 'postflop',
    category: 'Turn Aggression',
    description: 'You bet the turn after c-betting the flop',
    percentage: 67,
    opportunities: 67,
    taken: 45,
    matchingHandIds: ['hand_vinton_aa']
  },
  {
    id: 'spot_3barrel',
    name: '3-Barrel',
    street: 'postflop',
    category: 'River Aggression',
    description: 'You bet the river after barreling flop and turn',
    percentage: 71,
    opportunities: 55,
    taken: 39,
    matchingHandIds: ['hand_vinton_aa']
  },
  {
    id: 'spot_delay_cb',
    name: 'Delay CB',
    street: 'postflop',
    category: 'Turn Aggression',
    description: 'You checked the flop and bet the turn as aggressor',
    percentage: 83,
    opportunities: 30,
    taken: 25,
    matchingHandIds: ['hand_railbird_j9s']
  },
  {
    id: 'spot_xraise',
    name: 'X-Raise',
    street: 'postflop',
    category: 'Defense',
    description: 'You check-raised a bet from the aggressor',
    percentage: 18,
    opportunities: 51,
    taken: 9,
    matchingHandIds: []
  },
  {
    id: 'spot_call_cb',
    name: 'Call CB',
    street: 'postflop',
    category: 'Defense',
    description: 'You called a c-bet on the flop',
    percentage: 42,
    opportunities: 26,
    taken: 11,
    matchingHandIds: ['hand_stars_kjs']
  },
  {
    id: 'spot_raise_cb',
    name: 'Raise CB',
    street: 'postflop',
    category: 'Defense',
    description: 'You raised a c-bet on the flop',
    percentage: 50,
    opportunities: 26,
    taken: 13,
    matchingHandIds: []
  },
  {
    id: 'spot_fold_cb',
    name: 'Fold CB',
    street: 'postflop',
    category: 'Defense',
    description: 'You folded the flop to a c-bet',
    percentage: 8,
    opportunities: 26,
    taken: 2,
    matchingHandIds: []
  },
  {
    id: 'spot_call_2b',
    name: 'Call 2B',
    street: 'postflop',
    category: 'Turn Defense',
    description: 'You called a second barrel on the turn',
    percentage: 36,
    opportunities: 25,
    taken: 9,
    matchingHandIds: []
  },
  {
    id: 'spot_raise_2b',
    name: 'Raise 2B',
    street: 'postflop',
    category: 'Turn Defense',
    description: 'You raised a second barrel on the turn',
    percentage: 40,
    opportunities: 25,
    taken: 10,
    matchingHandIds: []
  },
  {
    id: 'spot_fold_2b',
    name: 'Fold 2B',
    street: 'postflop',
    category: 'Turn Defense',
    description: 'You folded the turn to a second barrel',
    percentage: 24,
    opportunities: 25,
    taken: 6,
    matchingHandIds: []
  },
  {
    id: 'spot_call_rb',
    name: 'Call RB',
    street: 'postflop',
    category: 'River Defense',
    description: 'You called a bet on the river',
    percentage: 36,
    opportunities: 22,
    taken: 8,
    matchingHandIds: []
  },
  {
    id: 'spot_raise_rb',
    name: 'Raise RB',
    street: 'postflop',
    category: 'River Defense',
    description: 'You raised a bet on the river',
    percentage: 23,
    opportunities: 22,
    taken: 5,
    matchingHandIds: []
  },
  {
    id: 'spot_fold_rb',
    name: 'Fold RB',
    street: 'postflop',
    category: 'River Defense',
    description: 'You folded the river to a bet',
    percentage: 41,
    opportunities: 22,
    taken: 9,
    matchingHandIds: []
  }
];
