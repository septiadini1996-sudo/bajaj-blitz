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

/** Weather is a grip multiplier: rain is the great leveller. */
const WEATHER_GRIP = { CLEAR: 1, RAIN: 0.92, FOG: 0.97, DUST: 0.96 };

export function createRace(track, seed, options = {}) {
  const road = buildRoad(track, seed);
  const rng = mulberry32(seed + 77);
  const aiHandicap = options.aiHandicap ?? 1;
  // The player's bolted-on parts (options.mods) and the weather both reach
  // the physics through the player's own numbers — nothing cosmetic.
  const mods = options.mods ?? { topKmh: 0, accel: 0, grip: 0 };
  const weatherGrip = WEATHER_GRIP[track.weather] ?? 1;
  const racers = RACERS.map((baseDef, i) => {
    const def = { ...baseDef };
    const isChief = !!options.chiefName && def.name === options.chiefName;
    if (isChief) def.topKmh += 4;
    if (def.player) {
      def.topKmh += mods.topKmh;
      def.accel *= 1 + mods.accel;
      def.handling *= (1 + mods.grip) * weatherGrip;
    }
    return {
      def,
      name: def.name,
      color: def.color,
      hue: def.hue,
      isChief,
      topKmh: def.topKmh * (def.player ? 1 : aiHandicap),
      topSpeed: (def.topKmh * (def.player ? 1 : aiHandicap) / KMH_AT_TOP) * TOP_SPEED,
      accel: ACCEL * def.accel,
      // Grid: the player starts last (12th), rivals ahead in two rows,
      // staggered over the first 1,600 units.
      x: i === 0 ? 0 : -0.6 + (i % 6) * 0.24,
      z: def.player ? 0 : (RACERS.length - i) * 145,
      speed: 0,
      lap: 1,
      finished: false,
      finishTime: null,
      bumped: false,
      bumpCooldown: 0,
      wanderPhase: rng() * Math.PI * 2,
      wanderRate: 0.25 + rng() * 0.35,
    };
  });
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
    roll: 0,
    landSquash: 0,
    drift: false,
    driftTime: 0,
    boost: 0,
    horn: 0,
    // The race's own record, shown in the results breakdown: every number is
    // counted here, in the physics, never invented by the screens.
    stats: {
      driftBoosts: 0,
      smoothBumps: 0,
      launches: 0,
      hornClears: 0,
      overtakes: 0,
      topKmh: 0,
      bestLapMs: null,
    },
    lapStart: 0,
    lapTimesLog: [],
    lastPos: 12,
    weatherGrip,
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
      // Rush hour: only part of the field is on the road on lap 1; the rest
      // joins as the laps pass, so the circuit gets busier as it goes.
      activeLap: i < count * 0.55 ? 1 : i < count * 0.8 ? 2 : 3,
      z: 3000 + rng() * (race.road.totalLength - 6000),
      offset: (rng() < 0.5 ? -1 : 1) * (0.15 + rng() * 0.55),
      speed: (kind === 'gerobak' ? 0.1 : kind === 'bus' ? 0.22 : 0.3) * TOP_SPEED,
      cruiseSpeed: (kind === 'gerobak' ? 0.1 : kind === 'bus' ? 0.22 : 0.3) * TOP_SPEED,
      wobble: rng() * Math.PI * 2,
      hit: false,
      // Living traffic state: angkot stop for passengers and pull away again;
      // any vehicle can be yielding to the player's horn.
      mode: 'go',
      modeTime: 2 + rng() * 5,
      yieldTime: 0,
      yieldDir: 1,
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
      race.lapStart = 0;
      showMessage(race, 'GO!', 1.2);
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
        race.stats.driftBoosts += 1;
        showMessage(race, 'DRIFT BOOST!', 1.2);
      }
    }
  }
  race.playerSteer = steer;
  // Body roll: the bajaj leans with steer, speed and the bend itself. The
  // renderer reads race.roll, so the lean in every screenshot is this number.
  const rollTarget = steer * speedRatio * (1 + Math.min(Math.abs(playerSeg.curve), 6) * 0.1);
  race.roll += (rollTarget - race.roll) * Math.min(1, dt * 8);
  if (race.landSquash > 0) race.landSquash = Math.max(0, race.landSquash - dt * 3);

  // --- Horn: a real tool. Traffic ahead pulls over to the shoulder for a
  // moment, opening the line; every vehicle that parts is counted. ---
  if (input.horn && race.horn <= 0) {
    race.horn = 0.5;
    let cleared = 0;
    for (const t of race.traffic) {
      if (t.activeLap > player.lap) continue;
      const ahead = (t.z - player.z + road.totalLength) % road.totalLength;
      if (ahead > 0 && ahead < 1800 && t.yieldTime <= 0) {
        t.yieldTime = 0.9;
        t.yieldDir = t.offset >= 0 ? 1 : -1;
        cleared += 1;
      }
    }
    if (cleared > 0) {
      race.stats.hornClears += cleared;
      showMessage(race, 'SIREN! TRAFFIC PARTS!', 1.1);
    }
  }

  // --- Speed bumps: lift off the throttle and roll over smooth; stay on the
  // gas and the bajaj launches, lands hard and pays for it in speed. ---
  const segIndex = Math.floor(player.z / SEG_LEN) % road.segments.length;
  if (playerSeg.bump && race.lastBumpSegment !== segIndex) {
    race.lastBumpSegment = segIndex;
    if (!input.gas || input.brake) {
      race.shake = Math.max(race.shake, 0.18);
      race.stats.smoothBumps += 1;
      showMessage(race, 'SMOOTH!', 0.9);
    } else if (speedRatio > 0.55) {
      race.airborne = 0.62;
      race.airborneTime = 0.62;
      player.speed *= 0.88;
      race.stats.launches += 1;
      showMessage(race, 'SPEED BUMP! AIRBORNE!', 1.4);
    } else {
      race.shake = 0.35;
    }
  }
  const wasAirborne = race.airborne > 0;
  if (race.airborne > 0) race.airborne -= dt;
  if (wasAirborne && race.airborne <= 0) {
    // Touchdown: suspension squash and a burst of dust.
    race.landSquash = 1;
    race.shake = Math.max(race.shake, 0.3);
    spawnSmoke(race, 10);
  }
  race.bumpWarn = false;
  for (let n = 1; n <= 8; n += 1) {
    if (road.segments[(segIndex + n) % road.segments.length].bump) race.bumpWarn = true;
  }

  // --- Move the player along the road; wrap a lap. ---
  player.z += player.speed * dt;
  if (player.z >= road.totalLength) {
    player.z -= road.totalLength;
    player.lap += 1;
    const lapMs = Math.round((race.time - race.lapStart) * 1000);
    race.lapStart = race.time;
    // Every genuine crossing completes a lap (including the final one).
    race.lapTimesLog.push(lapMs);
    if (race.stats.bestLapMs === null || lapMs < race.stats.bestLapMs) {
      race.stats.bestLapMs = lapMs;
    }
    // Rush hour: each new lap releases more of the circuit's traffic.
    if (player.lap >= 2 && player.lap <= LAPS) {
      const joined = race.traffic.filter((t) => t.activeLap === player.lap).length;
      if (joined > 0) showMessage(race, `RUSH HOUR BUILDS — ${joined} MORE VEHICLES ON THE ROAD`, 2.2);
    }
    if (player.lap > LAPS) {
      player.finished = true;
      player.finishTime = race.time;
      player.z = road.totalLength - 1;
      player.lap = LAPS;
    }
  }
  // The record: top speed reached and every place gained, counted live.
  const nowKmh = kmh(player.speed);
  if (nowKmh > race.stats.topKmh) race.stats.topKmh = nowKmh;
  const posNow = playerPosition(race);
  if (posNow < race.lastPos) race.stats.overtakes += race.lastPos - posNow;
  race.lastPos = posNow;
  // Puddles throw spray when crossed at pace.
  if (playerSeg.puddle && speedRatio > 0.3 && Math.random() < 0.6) {
    spawnSpray(race, 2);
  }

  // --- Traffic: living obstacles. Angkot stop and pull away again, carts
  // sway as they are pedalled, and a vehicle the horn has parted holds the
  // shoulder until its yield timer runs out. ---
  for (const t of race.traffic) {
    if (t.activeLap > player.lap) continue; // rush hour has not released it yet
    if (t.kind === 'angkot') {
      t.modeTime -= dt;
      if (t.modeTime <= 0) {
        if (t.mode === 'go') { t.mode = 'stop'; t.modeTime = 1 + Math.random() * 1.2; }
        else { t.mode = 'go'; t.modeTime = 4 + Math.random() * 3; }
      }
    }
    const targetSpeed = t.mode === 'stop' ? 0 : t.cruiseSpeed;
    t.speed += (targetSpeed - t.speed) * Math.min(1, dt * 2.5);
    if (t.yieldTime > 0) {
      t.yieldTime -= dt;
      const shoulder = t.yieldDir * 1.15;
      t.offset += (shoulder - t.offset) * Math.min(1, dt * 5);
    } else if (t.kind === 'gerobak') {
      t.offset += Math.sin(race.time * 1.7 + t.wobble) * 0.05 * dt;
    }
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
      showMessage(race, t.kind === 'gerobak' ? 'CRUNCH! STREET CART!' : 'CRUNCH! ANGKOT!', 1.4);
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
      if (t.activeLap > player.lap) continue;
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

function spawnSpray(race, count) {
  for (let i = 0; i < count; i += 1) {
    race.particles.push({
      x: (Math.random() - 0.5) * 160,
      y: -Math.random() * 14,
      size: 8 + Math.random() * 14,
      life: 0.4 + Math.random() * 0.3,
      maxLife: 0.7,
      vx: (Math.random() - 0.5) * 130,
      vy: -60 - Math.random() * 60,
      spray: true,
    });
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
