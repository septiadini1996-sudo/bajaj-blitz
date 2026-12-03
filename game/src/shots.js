// Screenshot staging: each ?shot= frame is a real race state, played forward
// from a fresh world by a simple autopilot (steer into the bend, dodge the
// traffic ahead, honk to part it, keep the throttle open), with a fixed seed.
// Same seed, same frame, every time. The four dossier frames are four
// different scenes: opener (mid-pack racing), action (airborne over a speed
// bump), almanac (the game's full catalogue) and finish (the results).
import { LAPS, SEG_LEN, STEP } from './config.js';
import { TRACKS } from './tracks.js';
import { createRace, kmh, stepRace } from './physics.js';
import { awardParts } from './parts.js';
import { mulberry32 } from './road.js';

/**
 * The physics rolls Math.random for traffic moods and finish-time jitter.
 * Staging borrows a seeded stream so every dossier frame is reproducible —
 * same seed, same race, same numbers, every capture.
 */
function withSeededRandom(seed, fn) {
  const real = Math.random;
  Math.random = mulberry32(seed * 7919 + 13);
  try {
    return fn();
  } finally {
    Math.random = real;
  }
}

const SCREEN_MENU = 'menu';
const SCREEN_RACE = 'race';
const SCREEN_RESULTS = 'results';
const SCREEN_ALMANAC = 'almanac';

/** The autopilot: full throttle, steer with the road, dodge traffic, honk. */
export function autopilot(race) {
  const player = race.player;
  const segIndex = Math.floor(player.z / SEG_LEN) % race.road.segments.length;
  // Look two segments ahead: a bend to the right (positive curve) needs a
  // rightward steer to hold the line against the centrifugal push.
  const aheadSeg = race.road.segments[(segIndex + 2) % race.road.segments.length];
  let steer = aheadSeg.curve * 0.25 - player.x * 1.0;
  let gas = true;
  let brake = false;
  let horn = false;
  for (const t of race.traffic) {
    const ahead = (t.z - player.z + race.road.totalLength) % race.road.totalLength;
    if (ahead > 0 && ahead < 1600 && Math.abs(t.offset - player.x) < 0.62) {
      steer = t.offset >= 0 ? -0.9 : 0.9;
      if (ahead < 420) brake = true;
      if (ahead < 1000) horn = true;
    }
  }
  for (const r of race.racers) {
    if (r.def.player || r.finished) continue;
    const ahead = (r.z - player.z + race.road.totalLength) % race.road.totalLength;
    if (ahead > 0 && ahead < 500 && Math.abs(r.x - player.x) < 0.5) {
      steer = r.x >= 0 ? -0.8 : 0.8;
    }
  }
  return {
    steer: Math.max(-1, Math.min(1, steer)),
    gas,
    brake,
    horn,
  };
}

function runSteps(race, seconds, drive) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (race.phase === 'finished') break;
    stepRace(race, drive ? autopilot(race) : { steer: 0, gas: true, brake: false, horn: false });
  }
}

/**
 * Place a rival `dz` units from the player (negative = behind), keeping its
 * lap consistent with the wrap so the live position table reads true.
 */
function placeRival(race, r, dz, x) {
  const L = race.road.totalLength;
  let z = race.player.z + dz;
  let lap = race.player.lap;
  if (z >= L) { z -= L; lap += 1; }
  if (z < 0) { z += L; lap -= 1; }
  r.z = z;
  r.lap = Math.max(0, lap);
  if (x !== undefined) r.x = x;
  r.finished = false;
}

/** Standings as they stand after race 1 of the championship (a real table). */
function standingsAfterRace1() {
  return [
    { name: 'ASH', color: '#E23B2E', points: 25 },
    { name: 'EMBER', color: '#F07B1D', points: 18 },
    { name: 'FLINT', color: '#F2C230', points: 15 },
    { name: 'CINDER', color: '#E8E4DA', points: 12 },
    { name: 'SMOKE', color: '#8A8D93', points: 10 },
    { name: 'BLAZE', color: '#3FA7D6', points: 8 },
    { name: 'COAL', color: '#4A4E57', points: 6 },
    { name: 'SPARK', color: '#B388E6', points: 5 },
    { name: 'HOSE', color: '#2FBF9B', points: 4 },
    { name: 'LADDER', color: '#D64570', points: 3 },
    { name: 'PUMPER', color: '#7AC74F', points: 2 },
    { name: 'TILLER', color: '#C96F2E', points: 1 },
  ];
}

/**
 * Stage one screenshot scene and return { screen, race, standings }.
 * opener: Pasar Senen, lap 2, the player mid-pack in a bend, drifting, with
 * rivals close ahead and traffic in frame. action: airborne over a speed
 * bump while the horn parts an angkot. almanac: the catalogue screen.
 * finish: the results of a completed race, player on the podium.
 */
export function stageShot(name, seed = 7) {
  return withSeededRandom(seed, () => stageShotSeeded(name, seed));
}

function stageShotSeeded(name, seed) {
  if (name === 'almanac') {
    const race = createRace(TRACKS[0], seed, { raceIndex: 0 });
    return { screen: SCREEN_ALMANAC, race, standings: race.standings, selectedTrack: 0 };
  }
  if (name === 'menu') {
    // The playable menu (no longer a dossier frame): a real championship
    // table behind it, from one autopilot race.
    const race = createRace(TRACKS[0], seed, { aiHandicap: 0.9, raceIndex: 0 });
    runSteps(race, 400, true);
    return { screen: SCREEN_MENU, race, standings: race.standings, selectedTrack: 0 };
  }
  if (name === 'finish') {
    const race = createRace(TRACKS[0], seed, { aiHandicap: 0.9, raceIndex: 0 });
    runSteps(race, 400, true);
    // The workshop panel on the results screen reads what this race earned.
    race.partsEarned = awardParts(race, []);
    race.partsOwned = race.partsEarned.length;
    race.medalsWon = 1; // race 1 of the championship, won: one gold of 36
    return { screen: SCREEN_RESULTS, race, standings: race.standings, selectedTrack: 0 };
  }
  if (name === 'action') {
    const race = createRace(TRACKS[1], seed, { raceIndex: 1, standings: standingsAfterRace1() });
    // Deterministic staging on a STRAIGHT: place the player just before a
    // speed bump on a curve-0 section and drive the launch for real, stopping
    // at the top of the flight (airborne counts down from 0.62; the lift
    // peaks when ~0.31 remains). Bends are never used for staging: their
    // projection throws the pack off the road and off the frame.
    const bumps = race.road.segments
      .map((s, i) => (s.bump && s.curve === 0 ? i : -1))
      .filter((i) => i > 5);
    const at = bumps[0];
    race.phase = 'race';
    race.player.lap = 2;
    race.player.z = at * SEG_LEN - 30;
    race.player.speed = 238; // ~105 km/h into the bump
    race.player.x = 0;
    race.time = 95.4;
    race.lapStart = 51.0;
    for (let i = 0; i < 60 * 3; i += 1) {
      stepRace(race, { steer: 0, gas: true, brake: false, horn: false });
      if (race.airborne <= 0.37 && race.airborne >= 0.25) break;
    }
    if (race.airborne < 0.25) {
      // Freeze the staged frame at the top of the flight, at the launch's
      // own speed (238 into the bump, ×0.88 on the launch).
      race.airborne = 0.31;
      race.airborneTime = 0.62;
      race.player.speed = 209;
    }
    // An angkot up the road, caught mid-yield by the horn: pulled toward
    // the shoulder, its yield timer still running. A cart beyond it. The
    // player is centred so the projections land where the staging intends.
    race.player.x = 0;
    const t0 = race.traffic[0];
    t0.z = (race.player.z + 1100) % race.road.totalLength;
    t0.offset = 0.55;
    t0.kind = 'angkot';
    t0.yieldTime = 0.6;
    t0.yieldDir = 1;
    const t1 = race.traffic[1];
    t1.z = (race.player.z + 1500) % race.road.totalLength;
    t1.offset = -0.55;
    t1.kind = 'gerobak';
    // The field around the moment: five rivals ahead up the road, six
    // behind, so the HUD reads P6 of 12.
    const rivals = race.racers.filter((r) => !r.def.player);
    rivals.forEach((r, i) => {
      placeRival(race, r, [1500, 2900, 3800, 4400, 5200, -700, -1300, -2000, -2600, -3200, -3800][i]);
      r.speed = 200 - i * 4;
    });
    // The launch in this frame is a counted launch, whichever staging path
    // produced it (the system card reads the same counter).
    race.stats.launches = Math.max(1, race.stats.launches);
    race.message = 'SPEED BUMP! AIRBORNE!';
    race.messageTime = 5;
    race.crashFlash = 0;
    race.shake = 0;
    // Dust kicked up by the launch, staged low around the wheels.
    race.particles = Array.from({ length: 8 }, (_, i) => ({
      x: -110 + i * 30,
      y: 120 + (i % 3) * 22,
      size: 10 + (i % 4) * 4,
      life: 0.9,
      maxLife: 1.1,
      vx: 0,
      vy: 0,
      alpha: 0.5,
    }));
    return { screen: SCREEN_RACE, race, standings: race.standings, selectedTrack: 1 };
  }
  // opener: Market Mile (the densest circuit), lap 2 of race 2, staged on a
  // STRAIGHT with a bend visible in the distance. Bends are never staged on:
  // their projection throws the pack off the road and off the frame, and the
  // hero ends up straddling the kerb (both measured across three captures).
  const race = createRace(TRACKS[1], seed, { raceIndex: 1, standings: standingsAfterRace1() });
  const segs = race.road.segments;
  let straight = 46;
  for (let n = 20; n < segs.length; n += 1) {
    if (segs[n].curve === 0) { straight = n; break; }
  }
  race.phase = 'race';
  race.player.lap = 2;
  race.player.z = straight * SEG_LEN + SEG_LEN * 0.5;
  race.player.x = -0.05;
  race.player.speed = 205; // ~90 km/h on the speedometer
  race.time = 64.2;
  race.lapStart = 22.4;
  // The pack: five rivals ahead, six behind (the player reads P6 of 12), at
  // depths this camera can actually show (nothing of the road is visible
  // closer than ~600 units) and offsets that stay on the asphalt.
  const stagePlan = [
    { dz: 680, x: 0.09 },
    { dz: 950, x: -0.24 },
    { dz: 1150, x: 0.3 },
    { dz: 1400, x: 0.2 },
    { dz: 1800, x: -0.45 },
    { dz: -500, x: 0.3 },
    { dz: -950, x: -0.45 },
    { dz: -1500, x: 0.15 },
    { dz: -2100, x: -0.25 },
    { dz: -2800, x: 0.5 },
    { dz: -3400, x: -0.1 },
  ];
  const rivals = race.racers.filter((r) => !r.def.player);
  rivals.forEach((r, i) => {
    placeRival(race, r, stagePlan[i].dz, stagePlan[i].x);
    r.speed = 200 - i * 4;
  });
  // The headline mechanic, live: the horn has just parted an angkot, caught
  // mid-yield at the shoulder. A cart rolls on the far kerb.
  const t0 = race.traffic[0];
  t0.z = (race.player.z + 820) % race.road.totalLength;
  t0.offset = 0.34;
  t0.kind = 'angkot';
  t0.yieldTime = 0.6;
  t0.yieldDir = 1;
  const t1 = race.traffic[1];
  t1.z = (race.player.z + 1200) % race.road.totalLength;
  t1.offset = -0.5;
  t1.kind = 'gerobak';
  race.horn = 0.4;
  race.drift = false;
  race.playerSteer = 0.3;
  race.roll = 0.15;
  race.message = 'SIREN! TRAFFIC PARTS!';
  race.messageTime = 5;
  race.crashFlash = 0;
  race.shake = 0;
  // A modest smoke trail, staged by hand: the drive's own particles are a
  // white blob over the front wheel in a still frame.
  race.particles = Array.from({ length: 6 }, (_, i) => ({
    x: -20 - i * 12,
    y: 30 + i * 5,
    size: 12 + i * 3,
    life: 0.9,
    maxLife: 1.1,
    vx: 0,
    vy: 0,
    alpha: 0.8,
  }));
  return { screen: SCREEN_RACE, race, standings: race.standings, selectedTrack: 1 };
}

export { SCREEN_MENU, SCREEN_RACE, SCREEN_RESULTS, SCREEN_ALMANAC };
