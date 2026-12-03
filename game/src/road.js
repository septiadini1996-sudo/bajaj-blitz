// The pseudo-3D road: builds a track's segments from its sections, projects
// world points onto the screen, and hands the renderer the visible slice.
import { CAM_DEPTH, CAM_HEIGHT, DRAW_DISTANCE, ROAD_HALF, SEG_LEN, VIEW } from './config.js';
import { trackSegments } from './tracks.js';

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

/** A seeded random generator (mulberry32) so a track builds the same every run. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Build one track's segments. Each segment knows its world position, curve and
 * hill, plus the roadside props and speed bumps (polisi tidur) placed on it.
 */
export function buildRoad(track, seed) {
  const rng = mulberry32(seed);
  const count = trackSegments(track);
  const segments = [];
  let y = 0;
  let built = 0;
  for (const section of track.sections) {
    for (let i = 0; i < section.len; i += 1) {
      const t = section.len === 1 ? 1 : i / (section.len - 1);
      const dy = section.hill * (smoothstep(Math.min(t + 1 / section.len, 1)) - smoothstep(t));
      // The road is straight in world x; its bends come from the renderer's
      // per-segment camera shift (see visibleSegments), never from world x.
      const segment = {
        index: built,
        curve: section.curve,
        p1: { world: { x: 0, y, z: built * SEG_LEN }, camera: {}, screen: {} },
        p2: { world: { x: 0, y: y + dy, z: (built + 1) * SEG_LEN }, camera: {}, screen: {} },
        sprites: [],
        bump: false,
        shade: built % 2 === 0,
      };
      segments.push(segment);
      y += dy;
      built += 1;
    }
  }
  // Close the loop: the last segment leads back to the start line.
  const totalLength = count * SEG_LEN;
  segments[segments.length - 1].p2.world.y = segments[0].p1.world.y;
  segments[segments.length - 1].p2.world.z = totalLength;

  // Speed bumps (polisi tidur): yellow-striped humps, evenly spread, never on
  // the start straight.
  for (let b = 0; b < track.bumps; b += 1) {
    const at = Math.floor(((b + 1) * count) / (track.bumps + 1));
    segments[at].bump = true;
  }

  // Puddles: rain water pooled on the asphalt, reflecting the sky. Spread
  // deterministically, never on a bump or the start straight.
  segments.forEach((seg, i) => {
    seg.puddle = i > 10 && i % (track.weather === 'RAIN' ? 7 : 13) === (track.weather === 'RAIN' ? 3 : 7) && !seg.bump;
  });

  // Street banners strung over the road: warung and workshop signs, drawn in
  // code by the renderer. A handful per lap, deterministic.
  const BANNERS = ['DINER', 'GARAGE', 'BBQ', 'COFFEE', 'TYRES'];
  segments.forEach((seg, i) => {
    if (i > 12 && i % 23 === 11) seg.banner = BANNERS[Math.floor(i / 23) % BANNERS.length];
  });

  // Roadside props: warung, palm and parked angkot, alternating sides, placed
  // by the seeded random so the same track always looks the same.
  const mix = track.propMix;
  for (let i = 6; i < count - 4; i += 1) {
    if (i % 3 !== 0) continue;
    const roll = rng();
    const kind = roll < mix.warung ? 'warung' : roll < mix.warung + mix.palm ? 'palm' : 'angkot';
    const side = rng() < 0.5 ? -1 : 1;
    segments[i].sprites.push({
      kind,
      offset: side * (1.35 + rng() * 0.9),
      scale: kind === 'palm' ? 1.5 + rng() * 0.7 : 1.0 + rng() * 0.35,
      wobble: rng() * Math.PI * 2,
    });
  }
  // The finish gantry (gapura) stands over the start line, segment 0.
  segments[0].sprites.push({ kind: 'gapura', offset: 0, scale: 1.0, wobble: 0 });
  return { segments, totalLength, count };
}

/** Project one world point into camera space, wrapping past the finish line. */
export function projectPoint(point, camX, camY, camZ, trackLength) {
  let z = point.world.z - camZ;
  if (z < 0) z += trackLength;
  point.camera.x = point.world.x - camX;
  point.camera.y = point.world.y - camY;
  point.camera.z = z;
  point.screen.scale = CAM_DEPTH / Math.max(z, 0.0001);
  point.screen.x = Math.round(VIEW.width / 2 + point.screen.scale * point.camera.x * (VIEW.width / 2));
  point.screen.y = Math.round(VIEW.height / 2 - point.screen.scale * point.camera.y * (VIEW.height / 2));
  point.screen.w = Math.round(point.screen.scale * ROAD_HALF * (VIEW.width / 2));
}

/** The road slice the camera can see from `baseIndex` at `basePercent`. */
export function visibleSegments(road, baseIndex, basePercent, playerX) {
  const { segments, totalLength } = road;
  const base = segments[baseIndex];
  const baseSegment = segments[baseIndex];
  const camY = CAM_HEIGHT + base.p1.world.y + basePercent * (base.p2.world.y - base.p1.world.y);
  const camZ = baseIndex * SEG_LEN + basePercent * SEG_LEN;
  const camX = playerX * ROAD_HALF;
  const out = [];
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  let maxY = VIEW.height;
  for (let n = 0; n < DRAW_DISTANCE; n += 1) {
    const seg = segments[(baseIndex + n) % segments.length];
    const looped = seg.index < baseIndex;
    seg.looped = looped;
    seg.fog = n / DRAW_DISTANCE;
    projectPoint(seg.p1, camX - x, camY, camZ, totalLength);
    projectPoint(seg.p2, camX - x - dx, camY, camZ, totalLength);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    out.push(seg);
    maxY = seg.p1.screen.y;
  }
  return { list: out, camY, camZ };
}

/** Screen position of a racer or vehicle at world `z` and lateral `offset`. */
export function projectRacer(road, baseIndex, basePercent, playerX, z, offset) {
  const { segments, totalLength } = road;
  const base = segments[baseIndex];
  const camY = CAM_HEIGHT + base.p1.world.y + basePercent * (base.p2.world.y - base.p1.world.y);
  const camZ = baseIndex * SEG_LEN + basePercent * SEG_LEN;
  // Walk the curve accumulation forward to the target's segment: the shift
  // applied to a segment's p1 is the same one visibleSegments applies.
  let targetIndex = Math.floor(z / SEG_LEN) % segments.length;
  let dz = z - Math.floor(z / SEG_LEN) * SEG_LEN;
  let x = 0;
  let dx = -(base.curve * basePercent);
  let steps = (targetIndex - baseIndex + segments.length) % segments.length;
  for (let n = 0; n < steps; n += 1) {
    const seg = segments[(baseIndex + n) % segments.length];
    x += dx;
    dx += seg.curve;
  }
  x += (dz / SEG_LEN) * dx;
  const seg = segments[targetIndex];
  const worldX = offset * ROAD_HALF;
  const worldY = seg.p1.world.y + (seg.p2.world.y - seg.p1.world.y) * (dz / SEG_LEN);
  const point = { world: { x: worldX, y: worldY, z }, camera: {}, screen: {} };
  projectPoint(point, playerX * ROAD_HALF - x, camY, camZ, totalLength);
  return { x: point.screen.x, y: point.screen.y, scale: point.screen.scale, behind: point.camera.z <= CAM_DEPTH };
}
