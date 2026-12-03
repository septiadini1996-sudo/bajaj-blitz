// The eighteen sports cars of the REDLINE championship. The player drives
// TEMPEST (red); seventeen rivals run their own liveries, each with a real
// top speed, acceleration and grip, so the field has an order to fight
// through. `topKmh` is the real number the HUD and dossier show. In each
// cup's final race, one rival runs as THE ACE — faster, and marked on the
// road.
export const RACERS = [
  { name: 'TEMPEST', color: '#E23B2E', hue: 0, topKmh: 132, accel: 1.0, handling: 1.0, player: true },
  { name: 'INFERNO', color: '#F07B1D', hue: 25, topKmh: 131, accel: 0.99, handling: 0.98 },
  { name: 'CYCLONE', color: '#F2C230', hue: 45, topKmh: 130, accel: 1.01, handling: 1.04 },
  { name: 'VORTEX', color: '#E8E4DA', hue: 0, topKmh: 129, accel: 0.98, handling: 1.02 },
  { name: 'MONSOON', color: '#8A8D93', hue: 0, topKmh: 128, accel: 1.0, handling: 0.96 },
  { name: 'TYPHOON', color: '#3FA7D6', hue: 200, topKmh: 127, accel: 0.97, handling: 1.06 },
  { name: 'COMET', color: '#4A4E57', hue: 0, topKmh: 126, accel: 1.02, handling: 0.97 },
  { name: 'APEX', color: '#B388E6', hue: 270, topKmh: 125, accel: 0.96, handling: 1.03 },
  { name: 'SURGE', color: '#2FBF9B', hue: 160, topKmh: 124, accel: 1.0, handling: 0.99 },
  { name: 'HAVOC', color: '#D64570', hue: 335, topKmh: 123, accel: 0.95, handling: 1.05 },
  { name: 'ONYX', color: '#7AC74F', hue: 95, topKmh: 122, accel: 1.01, handling: 0.94 },
  { name: 'VECTOR', color: '#C96F2E', hue: 30, topKmh: 121, accel: 0.94, handling: 1.07 },
  { name: 'PULSE', color: '#C73E6D', hue: 340, topKmh: 120, accel: 1.0, handling: 0.98 },
  { name: 'ZEPHYR', color: '#4E598C', hue: 228, topKmh: 119, accel: 0.97, handling: 1.01 },
  { name: 'QUARTZ', color: '#F18F01', hue: 38, topKmh: 118, accel: 1.02, handling: 0.96 },
  { name: 'METEOR', color: '#6A8EAE', hue: 207, topKmh: 117, accel: 0.95, handling: 1.03 },
  { name: 'DRIFT', color: '#7D5BA6', hue: 262, topKmh: 116, accel: 0.99, handling: 0.95 },
  { name: 'BLAZE', color: '#8C5E58', hue: 8, topKmh: 115, accel: 0.93, handling: 1.05 },
];

/** Points for a finishing position (1st..18th), from config's POINTS table. */
export function pointsForPosition(position, pointsTable) {
  return pointsTable[Math.min(Math.max(position - 1, 0), pointsTable.length - 1)];
}
