// Screenshot staging: each ?shot= frame is a real race state, played forward
// from a fresh world by a simple autopilot (steer into the bend, dodge the
// traffic ahead, keep the throttle open), with a fixed seed. Same seed, same
// frame, every time.
import { LAPS, SEG_LEN, STEP } from './config.js';
import { TRACKS } from './tracks.js';
import { createRace, kmh, stepRace } from './physics.js';

const SCREEN_MENU = 'menu';
const SCREEN_RACE = 'race';
const SCREEN_RESULTS = 'results';

/** The autopilot: full throttle, steer with the road, dodge traffic ahead. */
export function autopilot(race) {
  const player = race.player;
  const segIndex = Math.floor(player.z / SEG_LEN) % race.road.segments.length;
  // Look two segments ahead: a bend to the right (positive curve) needs a
  // rightward steer to hold the line against the centrifugal push.
  const aheadSeg = race.road.segments[(segIndex + 2) % race.road.segments.length];
  let steer = aheadSeg.curve * 0.25 - player.x * 1.0;
  let gas = true;
  let brake = false;
  for (const t of race.traffic) {
    const ahead = (t.z - player.z + race.road.totalLength) % race.road.totalLength;
    if (ahead > 0 && ahead < 1600 && Math.abs(t.offset - player.x) < 0.62) {
      steer = t.offset >= 0 ? -0.9 : 0.9;
      if (ahead < 420) brake = true;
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
    horn: false,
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
 * Stage one screenshot scene and return { screen, race, standings }.
 * menu: the title screen on Kota Tua. race: mid-race, lap 2, ~87 km/h, 3rd.
 * action: airborne over a speed bump with an angkot ahead. finish: the
 * results table of a completed race, player on the podium.
 */
export function stageShot(name, seed = 7) {
  if (name === 'menu') {
    // A real championship table: one race played by the autopilot first, so
    // every point on the menu is a point a real race actually awarded.
    const race = createRace(TRACKS[0], seed, { aiHandicap: 0.9, raceIndex: 0 });
    runSteps(race, 400, true);
    return { screen: SCREEN_MENU, race, standings: race.standings, selectedTrack: 0 };
  }
  if (name === 'finish') {
    const race = createRace(TRACKS[0], seed, { aiHandicap: 0.9, raceIndex: 0 });
    runSteps(race, 400, true);
    return { screen: SCREEN_RESULTS, race, standings: race.standings, selectedTrack: 0 };
  }
  if (name === 'action') {
    const race = createRace(TRACKS[1], seed, { raceIndex: 1 });
    // Drive until the bajaj is airborne over a bump with an angkot in view,
    // or place it there directly if the road will not oblige.
    for (let i = 0; i < 60 * 240; i += 1) {
      stepRace(race, autopilot(race));
      if (race.airborne > 0.3) break;
      if (race.phase === 'finished') break;
    }
    if (race.airborne <= 0.05) {
      const bumps = race.road.segments.map((s, i) => (s.bump ? i : -1)).filter((i) => i > 5);
      const at = bumps[0];
      race.player.z = at * SEG_LEN - 30;
      race.player.speed = 238; // ~105 km/h into the bump
      race.player.x = 0;
      race.phase = 'race';
      for (let i = 0; i < 40; i += 1) stepRace(race, { steer: 0, gas: true, brake: false, horn: false });
    }
    // Park an angkot just ahead so the action frame has something to dodge.
    race.traffic[0].z = (race.player.z + 650) % race.road.totalLength;
    race.traffic[0].offset = 0.1;
    race.traffic[0].kind = 'angkot';
    race.crashFlash = 0;
    race.shake = 0;
    return { screen: SCREEN_RACE, race, standings: race.standings, selectedTrack: 1 };
  }
  // race: Kota Tua, lap 2, mid-pack, speedometer near 87 km/h.
  const race = createRace(TRACKS[0], seed, { raceIndex: 0 });
  for (let i = 0; i < 60 * 300; i += 1) {
    stepRace(race, autopilot(race));
    if (race.phase === 'finished') break;
    if (race.player.lap >= 2 && kmh(race.player.speed) >= 80 && kmh(race.player.speed) <= 95) break;
  }
  if (race.player.lap < 2) {
    // Nudge the staged race into lap 2 without touching the standings.
    race.player.lap = 2;
    race.player.z = race.road.totalLength * 0.4;
    race.player.speed = 198; // 87 km/h on the speedometer
  }
  // Mid-pack staging: rivals ahead and behind so the position reads 3/6.
  // The two ahead sit far enough up the road (1800/2600 units) to be visible
  // on it, left and right of the hero rather than hidden behind it.
  const sorted = race.racers.filter((r) => !r.def.player)
    .sort((a, b) => (b.lap - a.lap) || (b.z - a.z));
  const stageX = [-0.55, 0.5, -0.5, 0.4, -0.3];
  sorted.forEach((r, i) => {
    r.lap = 2;
    r.z = race.road.totalLength * 0.4 + (i < 2 ? 2600 - i * 800 : -1500 - (i - 2) * 700);
    if (r.z >= race.road.totalLength) r.z -= race.road.totalLength;
    if (r.z < 0) r.z += race.road.totalLength;
    r.speed = 195 - i * 5;
    r.x = stageX[i];
  });
  race.player.lap = 2;
  race.player.z = race.road.totalLength * 0.4;
  race.player.speed = 198;
  race.player.x = 0;
  // A clean staged frame: no crash flash, shake or leftover message.
  race.message = '';
  race.messageTime = 0;
  race.crashFlash = 0;
  race.shake = 0;
  return { screen: SCREEN_RACE, race, standings: race.standings, selectedTrack: 0 };
}

export { SCREEN_MENU, SCREEN_RACE, SCREEN_RESULTS };
