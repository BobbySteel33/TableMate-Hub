import { PlayerArchetype } from '../types/poker';

export interface PokerAvatar {
  id: string;
  name: string;
  defaultArchetype: PlayerArchetype;
  label: string;
  accentColor: string;
  bgGradient: string;
  iconSymbol: string;
  description: string;
}

export const AVATAR_BATCH: PokerAvatar[] = [
  {
    id: 'avatar_omc',
    name: 'Old Man Coffee (OMC)',
    defaultArchetype: 'NIT',
    label: 'OMC',
    accentColor: '#94A3B8',
    bgGradient: 'from-slate-700 to-slate-950',
    iconSymbol: '☕',
    description: 'Tight-Passive veteran. Only raises with QQ+ and AK. Never bluffs.'
  },
  {
    id: 'avatar_aggro_reg',
    name: 'Aggro Reg (Young Gun)',
    defaultArchetype: 'LAG',
    label: 'AGGRO',
    accentColor: '#F59E0B',
    bgGradient: 'from-amber-600 to-stone-900',
    iconSymbol: '🕶️',
    description: 'Black hoodie, sunglasses, AirPods. High 3-bet frequency and multi-barrel bluffs.'
  },
  {
    id: 'avatar_calling_station',
    name: 'Calling Station',
    defaultArchetype: 'CALLING STATION',
    label: 'STATION',
    accentColor: '#FB923C',
    bgGradient: 'from-orange-600 to-amber-950',
    iconSymbol: '🪑',
    description: 'Sticky recreational player. Loves seeing flops and never folds bottom pair.'
  },
  {
    id: 'avatar_whale',
    name: 'Party Whale',
    defaultArchetype: 'FISH',
    label: 'WHALE',
    accentColor: '#38BDF8',
    bgGradient: 'from-sky-600 to-blue-950',
    iconSymbol: '🐳',
    description: 'Playing for fun, drinking cocktails, limps 60% of hands, huge action generator.'
  },
  {
    id: 'avatar_maniac',
    name: 'Wild Maniac',
    defaultArchetype: 'MANIAC',
    label: 'MANIAC',
    accentColor: '#A855F7',
    bgGradient: 'from-purple-600 to-fuchsia-950',
    iconSymbol: '⚡',
    description: 'Relentless aggression, wild overbets, constant pressure, high variance.'
  },
  {
    id: 'avatar_tag_grinder',
    name: 'Solid TAG Pro',
    defaultArchetype: 'TAG',
    label: 'PRO',
    accentColor: '#10B981',
    bgGradient: 'from-emerald-600 to-teal-950',
    iconSymbol: '🎯',
    description: 'Disciplined solid regular. Tight preflop, selective aggressive postflop.'
  },
  {
    id: 'avatar_cowboy',
    name: 'Texas Cowboy',
    defaultArchetype: 'STANDARD REC',
    label: 'COWBOY',
    accentColor: '#D97706',
    bgGradient: 'from-yellow-700 to-stone-900',
    iconSymbol: '🤠',
    description: 'Live cash regular in Stetson hat. Plays any suited ace and pocket pair.'
  },
  {
    id: 'avatar_shark',
    name: 'Apex Shark',
    defaultArchetype: 'LAG',
    label: 'SHARK',
    accentColor: '#06B6D4',
    bgGradient: 'from-cyan-600 to-indigo-950',
    iconSymbol: '🦈',
    description: 'Exploitative crusher who hunts recreational players and punishes weaknesses.'
  },
  {
    id: 'avatar_gto_bot',
    name: 'GTO Wizard',
    defaultArchetype: 'TAG',
    label: 'GTO',
    accentColor: '#3B82F6',
    bgGradient: 'from-blue-600 to-slate-900',
    iconSymbol: '🤖',
    description: 'Solver disciple. Perfectly mixed frequencies, geometric sizings, balanced ranges.'
  },
  {
    id: 'avatar_luckbox',
    name: 'Luckbox Rec',
    defaultArchetype: 'FISH',
    label: 'LUCKBOX',
    accentColor: '#84CC16',
    bgGradient: 'from-lime-600 to-emerald-950',
    iconSymbol: '🍀',
    description: 'Hits two-outers on the river and smiles. Plays suited gappers.'
  },
  {
    id: 'avatar_cardroom_boss',
    name: 'Cardroom Boss',
    defaultArchetype: 'TAG',
    label: 'BOSS',
    accentColor: '#EC4899',
    bgGradient: 'from-pink-600 to-purple-950',
    iconSymbol: '👑',
    description: 'Deep-stacked table captain. Commands respect and controls pot sizes.'
  },
  {
    id: 'avatar_stealth_ninja',
    name: 'Silent Trapper',
    defaultArchetype: 'NIT',
    label: 'TRAPPER',
    accentColor: '#64748B',
    bgGradient: 'from-gray-700 to-zinc-950',
    iconSymbol: '🥷',
    description: 'Checks top sets and monster hands to induce aggressive bluffs from villains.'
  }
];

export function getAvatarById(id?: string): PokerAvatar {
  return AVATAR_BATCH.find(a => a.id === id) || AVATAR_BATCH[0];
}

export function getAvatarForPlayer(playerName: string, archetype?: PlayerArchetype, avatarSeed?: string): PokerAvatar {
  if (avatarSeed) {
    const found = AVATAR_BATCH.find(a => a.id === avatarSeed);
    if (found) return found;
  }

  // Pick by archetype or player name hash
  if (archetype === 'NIT' || archetype === 'Nit (Tight-Passive / OMC)') return AVATAR_BATCH[0];
  if (archetype === 'CALLING STATION' || archetype === 'Sticky Calling Station') return AVATAR_BATCH[2];
  if (archetype === 'FISH') return AVATAR_BATCH[3];
  if (archetype === 'MANIAC' || archetype === 'Loose-Aggressive Maniac') return AVATAR_BATCH[4];
  if (archetype === 'LAG' || archetype === 'Aggro Young Reg') return AVATAR_BATCH[1];
  if (archetype === 'TAG') return AVATAR_BATCH[5];

  // Hash player name
  let hash = 0;
  for (let i = 0; i < playerName.length; i++) {
    hash = (hash << 5) - hash + playerName.charCodeAt(i);
  }
  const idx = Math.abs(hash) % AVATAR_BATCH.length;
  return AVATAR_BATCH[idx];
}
