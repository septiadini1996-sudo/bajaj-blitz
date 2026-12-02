// The race itself: countdown, acceleration, steering, drift, speed bumps,
// traffic, rival AI, laps, positions and championship points. No drawing here.
import {
  CAM_HEIGHT, CENTRIFUGAL, LAPS, OFFROAD_LIMIT, POINTS, ROAD_HALF, SEG_LEN, STEP,
} from './config.js';
import { RACERS, pointsForPosition } from './racers.js';
import { buildRoad, mulberry32 } from './road.js';

export const TOP_SPEED = 300; // world units per second at full throttle (132 km/h).
// One lap of Kota Tua is 14,000 units, so a lap takes ~50 s at race pace.
const KMH_AT_TOP = 132;
const ACCEL = TOP_SPEED / 3.2;
const BRAKE = TOP_SPEED / 1.4;
const DRAG = TOP_SPEED / 9;
const STEER_RATE = 2.1;

/** km/h shown on the speedometer for a world speed. */
export function kmh(speed) {
  return Math.round((speed / TOP_SPEED) * KMH_AT_TOP);
}

export function createRace(track, seed, options = {}) {
  const road = buildRoad(track, seed);
  const rng = mulberry32(seed + 77);
  const aiHandicap = options.aiHandicap ?? 1;
  const racers = RACERS.map((def, i) => ({
    def,
    name: def.name,
    color: def.color,
    hue: def.hue,
    topKmh: def.topKmh * (def.player ? 1 : aiHandicap),
    topSpeed: (def.topKmh * (def.player ? 1 : aiHandicap) / KMH_AT_TOP) * TOP_SPEED,
    accel: ACCEL * def.accel,
    // Grid: the player starts last (6th), rivals ahead, staggered by 400 units.
    x: i === 0 ? 0 : -0.55 + i * 0.22,
    z: def.player ? 0 : (5 - i) * 400,
    speed: 0,
    lap: 1,
    finished: false,
    finishTime: null,
    bumped: false,
    bumpCooldown: 0,
    wanderPhase: rng() * Math.PI * 2,
    wanderRate: 0.25 + rng() * 0.35,
  }));
  const race = {
    track,
    road,
    seed,
    racers,
    player: racers[0],
    time: 0,
    countdown: 3.2,
    phase: 'countdown',
    traffic: [],
    particles: [],
    speedLines: [],
    shake: 0,
    airborne: 0,
    airborneTime: 0,
    drift: false,
    driftTime: 0,
    boost: 0,
    horn: 0,
    bumpWarn: false,
    crashFlash: 0,
    message: '',
    messageTime: 0,
    skyOffset: 0,
    results: null,
    standings: options.standings ? options.standings.map((s) => ({ ...s })) : RACERS.map((d) => ({ name: d.name, color: d.color, points: 0 })),
    raceIndex: options.raceIndex ?? 0,
    demo: !!options.demo,
  };
  spawnTraffic(race, rng);
  return race;
}

/** Fill the road with moving traffic: angkot, gerobak and bus. */
function spawnTraffic(race, rng) {
  const kinds = ['angkot', 'angkot', 'angkot', 'gerobak', 'bus'];
  const count = race.track.traffic;
  for (let i = 0; i < count; i += 1) {
    const kind = kinds[Math.floor(rng() * kinds.length)];
    race.traffic.push({
      kind,
      z: 3000 + rng() * (race.road.totalLength - 6000),
      offset: (rng() < 0.5 ? -1 : 1) * (0.15 + rng() * 0.55),
      speed: (kind === 'gerobak' ? 0.1 : kind === 'bus' ? 0.22 : 0.3) * TOP_SPEED,
      wobble: rng() * Math.PI * 2,
      hit: false,
    });
  }
}

function totalDistance(racer, trackLength) {
  return (racer.lap - 1) * trackLength + racer.z;
}

/** Live positions, 1st first, by distance covered (finishers by finish time). */
export function positions(race) {
  const done = race.racers.filter((r) => r.finished).sort((a, b) => a.finishTime - b.finishTime);
  const racing = race.racers.filter((r) => !r.finished)
    .sort((a, b) => totalDistance(b, race.road.totalLength) - totalDistance(a, race.road.totalLength));
  return [...done, ...racing];
}

export function playerPosition(race) {
  return positions(race).indexOf(race.player) + 1;
}

function segmentAt(race, z) {
  const idx = Math.floor(z / SEG_LEN) % race.road.segments.length;
  return race.road.segments[idx];
}

function showMessage(race, text, seconds = 2) {
  race.message = text;
  race.messageTime = seconds;
}

/** One fixed physics step. `input` is { steer, gas, brake, horn } (-1..1). */
export function stepRace(race, input, dt = STEP) {
  const road = race.road;
  const player = race.player;
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    race.time += dt;
    if (race.countdown <= 0) {
      race.phase = 'race';
      race.time = 0;
      showMessage(race, 'GASSS!', 1.2);
    }
    return;
  }
  if (race.phase === 'finished') return;
  race.time += dt;
  if (race.messageTime > 0) race.messageTime -= dt;
  if (race.shake > 0) race.shake = Math.max(0, race.shake - dt * 2.2);
  if (race.crashFlash > 0) race.crashFlash -= dt;
  if (race.horn > 0) race.horn -= dt;
  if (race.boost > 0) race.boost -= dt;

  const playerSeg = segmentAt(race, player.z);
  const speedRatio = player.speed / TOP_SPEED;

  // --- Player drive: gas, brake, drag, off-road and curve speed caps. ---
  if (input.gas) player.speed += player.accel * dt;
  else if (input.brake) player.speed -= BRAKE * dt;
  else player.speed -= DRAG * dt * 0.6;
  const curveCap = TOP_SPEED * (1 - Math.min(Math.abs(playerSeg.curve) * 0.045, 0.34));
  if (player.speed > curveCap && Math.abs(playerSeg.curve) > 1.5) {
    player.speed -= (player.speed - curveCap) * dt * 1.4;
  }
  if (Math.abs(player.x) > 1) player.speed -= TOP_SPEED * 0.35 * dt; // rumbling the shoulder
  if (race.boost > 0) player.speed += TOP_SPEED * 0.12 * dt;
  player.speed = Math.max(0, Math.min(player.speed, TOP_SPEED * 1.06));

  // --- Steering, centrifugal pull and the drift (bajaj leans into the bend). ---
  const steer = input.steer;
  const steerAuthority = 0.35 + 0.65 * speedRatio;
  player.x += steer * STEER_RATE * steerAuthority * dt * player.def.handling;
  player.x -= dt * speedRatio * playerSeg.curve * CENTRIFUGAL * 0.9;
  player.x = Math.max(-OFFROAD_LIMIT - 0.6, Math.min(OFFROAD_LIMIT + 0.6, player.x));
  const hardSteer = Math.abs(steer) > 0.72 && speedRatio > 0.55 && Math.abs(playerSeg.curve) > 0.8;
  if (hardSteer && !race.drift) {
    race.drift = true;
    race.driftTime = 0;
  }
  if (race.drift) {
    race.driftTime += dt;
    player.speed = Math.min(player.speed + TOP_SPEED * 0.05 * dt, TOP_SPEED * 1.06);
    if (!hardSteer || speedRatio < 0.4) {
      race.drift = false;
      if (race.driftTime > 0.7) {
        race.boost = 1.6;
        showMessage(race, 'DRIFT BOOST!', 1.2);
      }
    }
  }
  race.playerSteer = steer;

  // --- Horn: clears a little traffic ahead, mostly it just feels great. ---
  if (input.horn && race.horn <= 0) {
    race.horn = 0.5;
    for (const t of race.traffic) {
      const ahead = (t.z - player.z + road.totalLength) % road.totalLength;
      if (ahead > 0 && ahead < 1500) t.offset += (t.offset >= 0 ? 1 : -1) * 0.25;
    }
  }

  // --- Speed bumps (polisi tidur): hit one fast and the bajaj flies. ---
  const segIndex = Math.floor(player.z / SEG_LEN) % road.segments.length;
  if (playerSeg.bump && race.lastBumpSegment !== segIndex) {
    race.lastBumpSegment = segIndex;
    if (speedRatio > 0.55) {
      race.airborne = 0.62;
      race.airborneTime = 0.62;
      player.speed *= 0.94;
      showMessage(race, 'POLISI TIDUR! TERBANG!', 1.4);
    } else {
      race.shake = 0.35;
    }
  }
  if (race.airborne > 0) race.airborne -= dt;
  race.bumpWarn = false;
  for (let n = 1; n <= 8; n += 1) {
    if (road.segments[(segIndex + n) % road.segments.length].bump) race.bumpWarn = true;
  }

  // --- Move the player along the road; wrap a lap. ---
  const prevZ = player.z;
  player.z += player.speed * dt;
  if (player.z >= road.totalLength) {
    player.z -= road.totalLength;
    player.lap += 1;
    if (player.lap > LAPS) {
      player.finished = true;
      player.finishTime = race.time;
      player.z = road.totalLength - 1;
      player.lap = LAPS;
    }
  }
  void prevZ;

  // --- Traffic: rolling obstacles the player must dodge. ---
  for (const t of race.traffic) {
    t.z += t.speed * dt;
    if (t.z >= road.totalLength) t.z -= road.totalLength;
    const dz = Math.abs(((t.z - player.z + road.totalLength * 1.5) % road.totalLength) - road.totalLength / 2);
    const near = dz < 260;
    if (!t.hit && near && Math.abs(t.offset - player.x) < 0.5 && player.speed > TOP_SPEED * 0.08) {
      t.hit = true;
      t.offset += t.offset >= 0 ? 0.8 : -0.8;
      player.speed *= 0.5;
      race.shake = 1;
      race.crashFlash = 0.5;
      showMessage(race, t.kind === 'gerobak' ? 'BRAK! GEROBAK!' : 'BRAK! ANGKOT!', 1.4);
      spawnSmoke(race, 14);
    }
    if (dz > road.totalLength / 2 - 500) t.hit = false;
  }

  // --- Rival AI: each holds its own line, pace and wander. ---
  for (const r of race.racers) {
    if (r.def.player) continue;
    if (r.finished) continue;
    const seg = segmentAt(race, r.z);
    let target = r.topSpeed * (1 - Math.min(Math.abs(seg.curve) * 0.04, 0.3));
    // Rubber band: the pack never runs away from the player completely.
    const gap = totalDistance(player, road.totalLength) - totalDistance(r, road.totalLength);
    if (gap > 3000) target *= 1.05;
    if (gap < -3000) target *= 0.96;
    if (r.speed < target) r.speed += r.accel * 0.8 * dt;
    else r.speed -= TOP_SPEED * 0.25 * dt;
    r.speed = Math.max(TOP_SPEED * 0.15, Math.min(r.speed, r.topSpeed));
    // Wander across the road, and dodge traffic ahead.
    let want = Math.sin(race.time * r.wanderRate + r.wanderPhase) * 0.55 - seg.curve * 0.06;
    for (const t of race.traffic) {
      const ahead = (t.z - r.z + road.totalLength) % road.totalLength;
      if (ahead > 0 && ahead < 900 && Math.abs(t.offset - r.x) < 0.6) {
        want = t.offset >= 0 ? t.offset - 0.85 : t.offset + 0.85;
      }
    }
    r.x += Math.max(-1, Math.min(1, want - r.x)) * dt * 1.4;
    r.x = Math.max(-0.95, Math.min(0.95, r.x));
    r.z += r.speed * dt;
    if (r.z >= road.totalLength) {
      r.z -= road.totalLength;
      r.lap += 1;
      if (r.lap > LAPS) {
        r.finished = true;
        r.finishTime = race.time + (r.z / Math.max(r.speed, 1)) * 0.1;
        r.z = road.totalLength - 1;
        r.lap = LAPS;
      }
    }
    // Bump into a rival: a shove, not a crash (cooldown so it cannot repeat).
    if (r.bumpCooldown > 0) r.bumpCooldown -= dt;
    const dz = Math.abs(((r.z - player.z + road.totalLength * 1.5) % road.totalLength) - road.totalLength / 2);
    if (r.bumpCooldown <= 0 && dz < 220 && Math.abs(r.x - player.x) < 0.42) {
      r.bumpCooldown = 1.2;
      player.speed *= 0.82;
      player.x += player.x <= r.x ? -0.25 : 0.25;
      race.shake = 0.5;
    }
  }

  // --- Two-stroke smoke, speed lines and the sky's slow parallax. ---
  if (player.speed > TOP_SPEED * 0.12 && Math.random() < (race.drift ? 0.9 : 0.45)) {
    spawnSmoke(race, race.drift ? 3 : 1);
  }
  race.skyOffset += playerSeg.curve * speedRatio * dt * 60;
  updateParticles(race, dt);

  // --- Finish: when the player crosses the line, the race is scored. ---
  if (player.finished && race.phase !== 'finished') {
    finishRace(race);
  }
}

function spawnSmoke(race, count) {
  for (let i = 0; i < count; i += 1) {
    race.particles.push({
      x: (Math.random() - 0.5) * 90,
      y: -Math.random() * 30,
      size: 14 + Math.random() * 22,
      life: 0.7 + Math.random() * 0.6,
      maxLife: 1.3,
      vx: (Math.random() - 0.5) * 40,
      vy: -30 - Math.random() * 40,
    });
  }
}

function updateParticles(race, dt) {
  for (const p of race.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.size += 26 * dt;
  }
  race.particles = race.particles.filter((p) => p.life > 0);
  if (race.particles.length > 90) race.particles.splice(0, race.particles.length - 90);
}

/** Score the race: finishing order, points, medals, championship table. */
function finishRace(race) {
  race.phase = 'finished';
  const order = positions(race);
  // Any rival still racing gets an estimated finish time behind the player.
  order.forEach((r, i) => {
    if (!r.finished) {
      r.finished = true;
      r.finishTime = race.time + (i + 1) * 4 + Math.random() * 3;
    }
  });
  const finalOrder = [...race.racers].sort((a, b) => a.finishTime - b.finishTime);
  finalOrder.forEach((r, i) => {
    r.place = i + 1;
    r.earned = pointsForPosition(i + 1, POINTS);
    const row = race.standings.find((s) => s.name === r.name);
    if (row) row.points += r.earned;
  });
  race.standings.sort((a, b) => b.points - a.points);
  race.standings.forEach((s, i) => { s.champPlace = i + 1; });
  race.results = {
    order: finalOrder,
    playerPlace: race.player.place,
    playerTime: race.player.finishTime,
  };
}

/** Format a race time as M:SS.cc. */
export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}
