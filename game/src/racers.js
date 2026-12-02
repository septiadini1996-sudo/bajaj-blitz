// The six bajaj racers. The player is DINI (orange, the hero painting); the five
// rivals are the same painting re-tinted in code, each with its own top speed,
// acceleration and handling. `topKmh` is the real number the HUD and dossier show.
export const RACERS = [
  { name: 'DINI', color: '#FF7A1A', hue: 0, topKmh: 132, accel: 1.0, handling: 1.0, player: true },
  { name: 'BUDI', color: '#2E86FF', hue: 190, topKmh: 130, accel: 0.97, handling: 0.98 },
  { name: 'SARI', color: '#E83E8C', hue: 300, topKmh: 128, accel: 1.02, handling: 1.05 },
  { name: 'JOKO', color: '#22B573', hue: 120, topKmh: 126, accel: 0.95, handling: 1.02 },
  { name: 'DEWI', color: '#FFC93C', hue: 45, topKmh: 124, accel: 1.0, handling: 0.95 },
  { name: 'AGUS', color: '#8E44AD', hue: 260, topKmh: 122, accel: 0.93, handling: 1.08 },
];

/** Points for a finishing position (1st..6th), from config's POINTS table. */
export function pointsForPosition(position, pointsTable) {
  return pointsTable[Math.min(Math.max(position - 1, 0), pointsTable.length - 1)];
}
