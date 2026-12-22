import { Player } from '../types/poker';

export const POSITION_COLORS: Record<string, string> = {
  BTN: '#F97316',  // Vibrant Burnt Orange (exact match to user screenshot)
  CO:  '#38BDF8',  // Sky Blue
  HJ:  '#A855F7',  // Vibrant Purple
  LJ:  '#EC4899',  // Rose / Pink
  UTG: '#10B981',  // Emerald Green
  'UTG+1': '#06B6D4', // Cyan
  'UTG+2': '#14B8A6', // Teal
  SB:  '#F59E0B',  // Amber / Warm Gold
  BB:  '#EF4444',  // Crimson Red
};

export const SEAT_INDEX_PALETTE = [
  '#F97316', // Orange
  '#38BDF8', // Sky Blue
  '#A855F7', // Purple
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#EC4899', // Pink
  '#06B6D4', // Cyan
  '#EF4444', // Red
  '#14B8A6', // Teal
];

/**
 * Returns a unique, vibrant coordinating color for a player.
 * Position-based so each table seat has an instantly recognizable color theme.
 */
export function getPlayerColor(player: Player, seatIndex: number = 0): string {
  if (player.avatarColor) {
    return player.avatarColor;
  }
  if (player.position && POSITION_COLORS[player.position]) {
    return POSITION_COLORS[player.position];
  }
  return SEAT_INDEX_PALETTE[seatIndex % SEAT_INDEX_PALETTE.length];
}
