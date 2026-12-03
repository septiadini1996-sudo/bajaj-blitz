// The six fire engines of the Engine No. 9 championship. The player is ASH
// (red); the five rivals run their own liveries, each with a real top speed,
// acceleration and grip, so the field has an order to fight through.
// `topKmh` is the real number the HUD and dossier show.
export const RACERS = [
  { name: 'ASH', color: '#E23B2E', hue: 0, topKmh: 132, accel: 1.0, handling: 1.0, player: true },
  { name: 'EMBER', color: '#F07B1D', hue: 25, topKmh: 130, accel: 0.97, handling: 0.98 },
  { name: 'FLINT', color: '#F2C230', hue: 45, topKmh: 128, accel: 1.02, handling: 1.05 },
  { name: 'CINDER', color: '#E8E4DA', hue: 0, topKmh: 126, accel: 0.95, handling: 1.02 },
  { name: 'SMOKE', color: '#8A8D93', hue: 0, topKmh: 124, accel: 1.0, handling: 0.95 },
  { name: 'BLAZE', color: '#3FA7D6', hue: 200, topKmh: 122, accel: 0.93, handling: 1.08 },
];

/** Points for a finishing position (1st..6th), from config's POINTS table. */
export function pointsForPosition(position, pointsTable) {
  return pointsTable[Math.min(Math.max(position - 1, 0), pointsTable.length - 1)];
}
