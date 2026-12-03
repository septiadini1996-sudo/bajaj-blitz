// The twelve fire engines of the Engine No. 9 championship. The player is
// ASH (red); eleven rivals run their own liveries, each with a real top
// speed, acceleration and grip, so the field has an order to fight through.
// `topKmh` is the real number the HUD and dossier show. In each cup's final
// race, one rival runs as THE CHIEF — faster, and marked on the road.
export const RACERS = [
  { name: 'ASH', color: '#E23B2E', hue: 0, topKmh: 132, accel: 1.0, handling: 1.0, player: true },
  { name: 'EMBER', color: '#F07B1D', hue: 25, topKmh: 131, accel: 0.99, handling: 0.98 },
  { name: 'FLINT', color: '#F2C230', hue: 45, topKmh: 130, accel: 1.01, handling: 1.04 },
  { name: 'CINDER', color: '#E8E4DA', hue: 0, topKmh: 129, accel: 0.98, handling: 1.02 },
  { name: 'SMOKE', color: '#8A8D93', hue: 0, topKmh: 128, accel: 1.0, handling: 0.96 },
  { name: 'BLAZE', color: '#3FA7D6', hue: 200, topKmh: 127, accel: 0.97, handling: 1.06 },
  { name: 'COAL', color: '#4A4E57', hue: 0, topKmh: 126, accel: 1.02, handling: 0.97 },
  { name: 'SPARK', color: '#B388E6', hue: 270, topKmh: 125, accel: 0.96, handling: 1.03 },
  { name: 'HOSE', color: '#2FBF9B', hue: 160, topKmh: 124, accel: 1.0, handling: 0.99 },
  { name: 'LADDER', color: '#D64570', hue: 335, topKmh: 123, accel: 0.95, handling: 1.05 },
  { name: 'PUMPER', color: '#7AC74F', hue: 95, topKmh: 122, accel: 1.01, handling: 0.94 },
  { name: 'TILLER', color: '#C96F2E', hue: 30, topKmh: 121, accel: 0.94, handling: 1.07 },
];

/** Points for a finishing position (1st..12th), from config's POINTS table. */
export function pointsForPosition(position, pointsTable) {
  return pointsTable[Math.min(Math.max(position - 1, 0), pointsTable.length - 1)];
}
