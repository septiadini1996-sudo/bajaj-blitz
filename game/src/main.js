// Boot and the one loop: input is read every frame, the race advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: menu, race, paused and results.
//
// ?shot=opener|action|almanac|finish stages that frame instead of running the loop
// and sets window.__shotReady for a screenshot. ?demo=1 starts a full race
// with the autopilot driving, three physics steps per frame, and logs every
// lap and the finish to the console and window.__demoLog.
import { BEST_KEY, CHAMP_KEY, STEP, VIEW } from './config.js';
import { TRACKS } from './tracks.js';
import { RACERS } from './racers.js';
import { PARTS, PART_SLOTS, awardParts, partsBonus } from './parts.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRace, playerPosition, stepRace, TOP_SPEED } from './physics.js';
import { createRenderer } from './render.js';
import { drawCountdown, drawHud, drawPaused } from './hud.js';
import { drawAlmanac, drawMenu, drawResults } from './menu.js';
import { loadSprites } from './sprites.js';
import { SCREEN_ALMANAC, SCREEN_MENU, SCREEN_RACE, SCREEN_RESULTS, autopilot, stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const demo = params.get('demo') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();

function announce(message) {
  status.textContent = message;
}

function readJson(key, fallback) {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'null') ?? fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch { /* private windows: standings last this visit only */ }
}

async function boot() {
  const sprites = await loadSprites();
  const renderer = createRenderer(canvas, sprites);
  const ctx = renderer.ctx;

  if (shot) {
    runShot(sprites, renderer, ctx);
    return;
  }
  runGame(sprites, renderer, ctx);
}

/** Screenshot mode: stage one frame, paint it twice, flag readiness. */
function runShot(sprites, renderer, ctx) {
  const scene = stageShot(shot, seed);
  let painted = 0;
  function paint() {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    if (scene.screen === SCREEN_MENU) {
      drawMenu(ctx, sprites, scene.standings, scene.selectedTrack, true);
    } else if (scene.screen === SCREEN_ALMANAC) {
      drawAlmanac(ctx, sprites);
    } else if (scene.screen === SCREEN_RESULTS) {
      drawResults(ctx, sprites, scene.race);
    } else {
      renderer.drawRace(scene.race);
      drawHud(ctx, scene.race);
    }
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      document.title = `ENGINE No. 9 shot=${shot}`;
      console.log(`SHOT ready: ${shot}`);
    }
  }
  requestAnimationFrame(paint);
}

/** The playable game: menu, championship, pause, results, demo autoplay. */
function runGame(sprites, renderer, ctx) {
  let screen = 'menu';
  let standings = readJson(CHAMP_KEY, null);
  let champStarted = standings !== null;
  if (!standings || standings.length !== RACERS.length) {
    standings = RACERS.map((d) => ({ name: d.name, color: d.color, points: 0 }));
    champStarted = false;
  }
  // The workshop: parts owned and equipped, kept between sessions.
  let garage = readJson('engine-no9.garage', null) ?? { owned: [], equipped: [], chiefsBeaten: 0 };
  let raceIndex = champStarted ? readJson('engine-no9.raceIndex', 0) : 0;
  let medals = 0;
  let selectedTrack = 0;
  let race = null;
  let menuButtons = [];
  let paused = false;
  let accumulator = 0;
  let last = performance.now();
  let lastLap = 1;
  let demoLog = [];
  let demoDone = false;
  window.__demoLog = demoLog;

  function demoSay(text) {
    demoLog.push(text);
    console.log(`DEMO ${text}`);
  }

  // Cup finals (races 4, 8, 12) run a Chief: a faster marked rival.
  const CHIEFS = { 3: 'EMBER', 7: 'FLINT', 11: 'CINDER' };

  function startRace(index, singleTrack) {
    const track = singleTrack ?? TRACKS[index];
    race = createRace(track, seed + index * 13 + Math.floor(Math.random() * 1000), {
      standings,
      raceIndex: index,
      demo,
      chiefName: singleTrack ? null : (CHIEFS[index] ?? null),
      mods: partsBonus(garage.equipped),
    });
    raceIndex = index;
    saveJson('engine-no9.raceIndex', index);
    screen = 'race';
    lastLap = 1;
    audio.unlock();
    announce(`Race ${index + 1} of 12: ${track.name}. ${track.metres} metres, 3 laps${CHIEFS[index] && !singleTrack ? `. The Chief, ${CHIEFS[index]}, runs this final.` : '.'}`);
  }

  function endRace() {
    screen = 'results';
    saveJson(CHAMP_KEY, race.standings);
    standings = race.standings;
    audio.engine(0, false, false);
    audio.fanfare();
    const pos = race.results.playerPlace;
    // The workshop judges this race and hands over any parts it earned.
    const chief = race.racers.find((r) => r.isChief);
    if (chief && pos < race.results.order.indexOf(chief) + 1) {
      garage.chiefsBeaten = Math.max(garage.chiefsBeaten, Math.floor(race.raceIndex / 4) + 1);
    }
    const cupComplete = [3, 7, 11].includes(race.raceIndex)
      ? ['BRONZE', 'SILVER', 'GOLD'][Math.floor(race.raceIndex / 4)]
      : null;
    const champion = race.raceIndex >= 11 && standings[0]?.name === 'ASH';
    const earned = awardParts(race, garage.owned, {
      cupComplete,
      champion,
      chiefsBeaten: garage.chiefsBeaten,
    });
    garage.owned = [...garage.owned, ...earned.map((p) => p.id)];
    // Auto-equip: the strongest part per slot goes on the engine.
    garage.equipped = PART_SLOTS.map((slot) => {
      const candidates = PARTS.filter((p) => p.slot === slot && garage.owned.includes(p.id));
      candidates.sort((a, b) => (b.topKmh + b.accel * 30 + b.grip * 30) - (a.topKmh + a.accel * 30 + a.grip * 30));
      return candidates[0]?.id;
    }).filter(Boolean);
    race.partsEarned = earned;
    race.partsOwned = garage.owned.length;
    // Medals across this championship, for the results screen's pips.
    if (race.raceIndex === 0) medals = 0;
    if (pos <= 3) medals += 1;
    race.medalsWon = medals;
    saveJson('engine-no9.garage', garage);
    announce(`Finished ${pos} of 12. ${pos <= 3 ? 'Medal!' : ''} ASH championship points: ${standings.find((s) => s.name === 'ASH').points}.${earned.length ? ` New parts: ${earned.map((p) => p.name).join(', ')}.` : ''}`);
    if (demo) {
      demoSay(`finish pos=${pos} time=${race.results.playerTime.toFixed(2)} points=${standings.find((s) => s.name === 'ASH').points}`);
      demoDone = true;
      window.__demoDone = true;
    }
  }

  function backToMenu() {
    screen = 'menu';
    race = null;
    announce('ENGINE No. 9 main menu.');
  }

  function driveInput() {
    if (demo) return autopilot(race);
    return {
      steer: input.steer(),
      gas: input.gas(),
      brake: input.brake(),
      horn: input.horn(),
    };
  }

  function handleMenuKeys() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (click) {
      for (const b of menuButtons) {
        if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
          if (b.id === 'start') {
            startRace(raceIndex);
            return;
          }
          if (b.id.startsWith('track-')) {
            selectedTrack = b.track;
            startRace(b.track, TRACKS[b.track]);
            return;
          }
        }
      }
    }
    if (actions & ACTION_CONFIRM) {
      startRace(raceIndex);
      return;
    }
    if (input.keyDown('Digit1')) { selectedTrack = 0; startRace(0, TRACKS[0]); }
    if (input.keyDown('Digit2')) { selectedTrack = 1; startRace(1, TRACKS[1]); }
    if (input.keyDown('Digit3')) { selectedTrack = 2; startRace(2, TRACKS[2]); }
    if (input.keyDown('Digit4')) { selectedTrack = 3; startRace(3, TRACKS[3]); }
  }

  function handleRaceKeys() {
    const actions = input.takeActions();
    input.takeClick();
    if (actions & ACTION_PAUSE) {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Racing again.');
    }
    if (input.keyDown('KeyM')) audio.toggleMute();
  }

  function handleResultsKeys() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if ((actions & ACTION_CONFIRM) || click) {
      if (race.raceIndex >= 11) {
        try { window.localStorage.removeItem(CHAMP_KEY); } catch { /* ignore */ }
        standings = RACERS.map((d) => ({ name: d.name, color: d.color, points: 0 }));
        champStarted = false;
        raceIndex = 0;
        backToMenu();
      } else {
        startRace(race.raceIndex + 1);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    // Demo autoplay runs the physics three times as fast, so one full race
    // fits in a short verification run.
    accumulator += Math.min((now - last) / 1000, MAX_FRAME) * (demo ? 3 : 1);
    last = now;
    // Live state for automated play-testing (demo, keyboard checks).
    window.__raceState = race
      ? { screen, phase: race.phase, lap: race.player.lap, pos: playerPosition(race), speedKmh: Math.round((race.player.speed / TOP_SPEED) * 132), time: race.time, finished: race.phase === 'finished' }
      : { screen, phase: null, lap: 0, pos: 0, speedKmh: 0, time: 0, finished: false };

    if (screen === 'menu') {
      handleMenuKeys();
      menuButtons = drawMenu(ctx, sprites, standings, selectedTrack, champStarted);
      return;
    }
    if (screen === 'results' && race) {
      handleResultsKeys();
      drawResults(ctx, sprites, race);
      return;
    }
    if (!race) return;
    handleRaceKeys();
    if (!paused) {
      while (accumulator >= STEP) {
        const before = race.phase;
        stepRace(race, driveInput());
        accumulator -= STEP;
        if (before === 'countdown' && race.phase === 'race') audio.countBeep(true);
        if (race.player.lap !== lastLap && race.phase === 'race') {
          lastLap = race.player.lap;
          if (demo) demoSay(`lap ${lastLap} pos=${playerPosition(race)}`);
          announce(`Lap ${Math.min(lastLap, 3)} of 3.`);
        }
        if (race.airborne > 0 && !race.airborneLogged) {
          race.airborneLogged = true;
          if (demo) demoSay('airborne over a speed bump');
        }
        if (race.airborne <= 0) race.airborneLogged = false;
        if (race.phase === 'finished') {
          endRace();
          break;
        }
      }
      if (race.phase !== 'finished') {
        audio.engine(race.player.speed / TOP_SPEED, race.drift, race.phase === 'race');
        if (race.horn > 0.42 && !race.hornPlayed) {
          race.hornPlayed = true;
          audio.horn();
        }
        if (race.horn <= 0) race.hornPlayed = false;
      }
    }
    if (screen === 'results') return;
    renderer.drawRace(race);
    drawHud(ctx, race);
    if (race.phase === 'countdown') drawCountdown(ctx, race);
    if (paused) drawPaused(ctx);
    if (demo && !demoDone && race.phase === 'race' && race.time > 0 && Math.floor(race.time) % 20 === 0 && race.time - Math.floor(race.time) < 0.05) {
      demoSay(`t=${Math.floor(race.time)}s lap=${race.player.lap} pos=${playerPosition(race)}`);
    }
  }

  if (demo) {
    // Autoplay: straight into race 1, the autopilot driving the player's bajaj.
    demoSay('start race 1 Kota Tua, autopilot driving');
    startRace(0);
  }
  announce('ENGINE No. 9. Press Enter or click to start the championship.');
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  console.error('ENGINE No. 9 failed to start:', err);
  document.title = 'ENGINE No. 9 failed to start';
});
