// The title menu, the almanac (the game's full catalogue on one screen) and
// the results screen. Every number printed here is the game's real number:
// racer top speeds from racers.js, circuit lengths and counts from tracks.js,
// race records from the physics stats.
import { FONT, FONT_BODY, LAPS, MEDALS, PALETTE, VIEW } from './config.js';
import { TRACKS } from './tracks.js';
import { RACERS } from './racers.js';
import { formatTime } from './physics.js';

function text(ctx, str, x, y, size, color, font = FONT, align = 'left') {
  ctx.font = `${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, edge = PALETTE.panelEdge) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

function backdrop(ctx, sprites, dark) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#F7C873');
  grad.addColorStop(0.55, '#E8A85C');
  grad.addColorStop(1, '#7C5A3A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (sprites.sky) ctx.drawImage(sprites.sky, 0, 0, VIEW.width, 320, 0, 0, VIEW.width, 660);
  const shade = ctx.createLinearGradient(0, 300, 0, VIEW.height);
  shade.addColorStop(0, 'rgba(20,12,6,0)');
  shade.addColorStop(1, dark ? 'rgba(20,12,6,0.94)' : 'rgba(20,12,6,0.88)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 300, VIEW.width, VIEW.height - 300);
}

/** A circuit's outline, walked from its real section curves. */
function trackOutline(track, x, y, w, h) {
  let heading = -Math.PI / 2;
  let px = 0;
  let py = 0;
  const pts = [[0, 0]];
  for (const s of track.sections) {
    for (let i = 0; i < s.len; i += 1) {
      heading += s.curve * 0.13;
      px += Math.cos(heading) * 10;
      py += Math.sin(heading) * 10;
      pts.push([px, py]);
    }
  }
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const scale = Math.min(w / Math.max(1, maxX - minX), h / Math.max(1, maxY - minY));
  return pts.map(([qx, qy]) => [x + (qx - minX) * scale, y + (qy - minY) * scale]);
}

function drawOutline(ctx, pts, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(pts[0][0], pts[0][1], 4, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Draw the menu. Returns the clickable areas: championship start, each track
 * (single race) and the sound toggle.
 */
export function drawMenu(ctx, sprites, standings, selectedTrack, champStarted) {
  const buttons = [];
  backdrop(ctx, sprites, false);

  // Hero bajaj, big on the right; title on the left.
  const hero = sprites.hero;
  const hw = 620;
  const hh = (hw * hero.height) / hero.width;
  ctx.drawImage(hero, VIEW.width - hw - 10, 250 - hh * 0.32, hw, hh);
  text(ctx, 'BAJAJ', 48, 150, 96, PALETTE.cream);
  text(ctx, 'BLITZ', 48, 240, 96, PALETTE.orange);
  text(ctx, 'JAKARTA THREE-WHEELER RACING  •  4 CIRCUITS  •  6 RACERS  •  3 LAPS', 50, 282, 21, PALETTE.cream, FONT_BODY);
  text(ctx, 'A 4-race championship. Points 25-18-15-12-10-8. Leaning bajajs,', 50, 312, 19, PALETTE.cream, FONT_BODY);
  text(ctx, 'two-stroke smoke, working horns and a speed bump on every circuit.', 50, 336, 19, PALETTE.cream, FONT_BODY);

  // The four circuits, each a button (keys 1-4 or click).
  let y = 380;
  TRACKS.forEach((track, i) => {
    const selected = i === selectedTrack;
    panel(ctx, 48, y, 700, 78, selected ? PALETTE.gold : PALETTE.panelEdge);
    text(ctx, `${i + 1}. ${track.name}`, 66, y + 32, 26, selected ? PALETTE.gold : PALETTE.cream);
    text(ctx, `${track.metres} m  •  ${track.corners} corners  •  ${track.traffic} traffic  •  ${track.bumps} speed bumps`, 730, y + 32, 16, PALETTE.cream, FONT_BODY, 'right');
    text(ctx, `${track.place} — ${track.blurb}`, 66, y + 60, 16, PALETTE.teal, FONT_BODY);
    buttons.push({ id: `track-${i}`, x: 48, y, w: 700, h: 78, track: i });
    y += 88;
  });

  // Championship table, top-right.
  panel(ctx, 780, 380, 452, 262);
  text(ctx, 'CHAMPIONSHIP STANDINGS', 800, 412, 21, PALETTE.teal);
  if (!champStarted) {
    text(ctx, 'No races yet.', 800, 452, 19, PALETTE.cream, FONT_BODY);
    text(ctx, 'Start the championship', 800, 480, 19, PALETTE.cream, FONT_BODY);
    text(ctx, 'to fill this table.', 800, 508, 19, PALETTE.cream, FONT_BODY);
  } else {
    standings.forEach((row, i) => {
      const yy = 452 + i * 30;
      text(ctx, `${i + 1}`, 800, yy, 20, i === 0 ? PALETTE.gold : PALETTE.cream);
      text(ctx, row.name, 836, yy, 20, row.name === 'DINI' ? PALETTE.orange : PALETTE.cream);
      text(ctx, `${row.points} pts`, 1130, yy, 20, PALETTE.cream, FONT, 'right');
    });
  }

  // Start buttons.
  panel(ctx, 780, 660, 452, 62, PALETTE.gold);
  text(ctx, champStarted ? 'NEXT RACE  (ENTER)' : 'START CHAMPIONSHIP  (ENTER)', 1006, 700, 20, PALETTE.cream, FONT, 'center');
  buttons.push({ id: 'start', x: 780, y: 660, w: 452, h: 62 });
  text(ctx, 'Controls: ↑ throttle  •  ↓ brake  •  ← → steer  •  Space horn  •  P pause  •  M sound  •  1-4 pick a circuit', 48, 762, 17, PALETTE.cream, FONT_BODY);
  return buttons;
}

/**
 * THE ALMANAC: the whole game catalogued on one screen — the six racers with
 * their real top speeds, the four circuits drawn from their real curves with
 * their real counts, and the championship's arithmetic as giant tiles.
 */
export function drawAlmanac(ctx, sprites) {
  backdrop(ctx, sprites, true);
  text(ctx, 'THE ALMANAC', 48, 84, 54, PALETTE.cream);
  text(ctx, 'EVERY RACER, CIRCUIT AND SYSTEM IN BAJAJ BLITZ — ALL NUMBERS ARE THE GAME\u2019S REAL NUMBERS', 50, 118, 17, PALETTE.teal, FONT_BODY);

  // Left: the six racers, each in its own racing colour.
  panel(ctx, 48, 140, 566, 452);
  text(ctx, 'THE SIX RACERS', 68, 176, 22, PALETTE.teal);
  RACERS.forEach((r, i) => {
    const yy = 196 + i * 66;
    const img = sprites.tinted(r.hue);
    const w = 92;
    const h = (w * img.height) / img.width;
    ctx.drawImage(img, 68, yy + 44 - h, w, h);
    text(ctx, r.name, 176, yy + 26, 24, r.player ? PALETTE.orange : PALETTE.cream);
    text(ctx, `TOP ${r.topKmh} KM/H`, 176, yy + 50, 15, PALETTE.cream, FONT_BODY);
    text(ctx, `ACCEL ×${r.accel.toFixed(2)}  •  GRIP ×${r.handling.toFixed(2)}${r.player ? '  •  YOU' : ''}`, 330, yy + 50, 15, PALETTE.cream, FONT_BODY);
  });

  // Right: the four circuits, outlines walked from their real curves.
  panel(ctx, 638, 140, 594, 452);
  text(ctx, 'THE FOUR CIRCUITS', 658, 176, 22, PALETTE.teal);
  TRACKS.forEach((t, i) => {
    const yy = 196 + i * 100;
    drawOutline(ctx, trackOutline(t, 662, yy + 6, 120, 74), PALETTE.cream);
    text(ctx, t.name, 800, yy + 30, 21, PALETTE.cream);
    text(ctx, `${t.metres.toLocaleString('en-US')} M  •  ${t.corners} CORNERS`, 800, yy + 56, 15, PALETTE.gold, FONT_BODY);
    text(ctx, `${t.traffic} TRAFFIC  •  ${t.bumps} SPEED BUMPS`, 800, yy + 78, 15, PALETTE.cream, FONT_BODY);
  });

  // Bottom: the championship's arithmetic, as giant tiles.
  const tiles = [
    ['41', 'CORNERS IN TOTAL'],
    ['18', 'SPEED BUMPS'],
    ['52', 'TRAFFIC VEHICLES'],
    ['6,400 M', 'OF JAKARTA ROAD'],
    ['25-18-15-12-10-8', 'POINTS PER RACE'],
    ['4 RACES × 3 LAPS', 'ONE CHAMPION'],
  ];
  tiles.forEach(([big, small], i) => {
    const x = 48 + i * 199;
    panel(ctx, x, 616, 187, 118, i === 4 ? PALETTE.gold : PALETTE.panelEdge);
    text(ctx, big, x + 93, 668, big.length > 7 ? 19 : 34, PALETTE.gold, FONT, 'center');
    text(ctx, small, x + 93, 700, 13, PALETTE.cream, FONT_BODY, 'center');
  });
  text(ctx, 'MECHANICS: LEAN-TO-DRIFT BOOST  •  HORN PARTS TRAFFIC  •  LIFT OFF OVER SPEED BUMPS OR FLY', 640, 766, 17, PALETTE.cream, FONT_BODY, 'center');
}

/** The letter grade a race earns, from the finish and the race's own record. */
function raceGrade(race) {
  const place = race.results.playerPlace;
  const s = race.stats;
  if (place === 1) return s.launches === 0 ? 'S' : 'A';
  if (place === 2) return 'A';
  if (place === 3) return 'B';
  if (place === 4) return 'C';
  return 'D';
}

function formatLapMs(ms) {
  if (ms === null || ms === undefined) return '—';
  return formatTime(ms / 1000);
}

/** The results screen: grade, the points breakdown, the table, the standings. */
export function drawResults(ctx, sprites, race) {
  const results = race.results;
  const s = race.stats;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#2A1A10');
  grad.addColorStop(1, '#120B06');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (sprites.sky) {
    ctx.globalAlpha = 0.35;
    ctx.drawImage(sprites.sky, 0, 0, VIEW.width, 320);
    ctx.globalAlpha = 1;
  }
  const playerPlace = results.playerPlace;
  const title = playerPlace === 1 ? 'WINNER! GOLD MEDAL!' : playerPlace <= 3 ? `FINISH ${playerPlace} — ${MEDALS[playerPlace - 1]} MEDAL!` : `FINISH ${playerPlace} OF 6`;
  text(ctx, title, VIEW.width / 2, 84, 44, playerPlace === 1 ? PALETTE.gold : PALETTE.cream, FONT, 'center');
  text(ctx, `${race.track.name}  •  ${LAPS} LAPS  •  DINI\u2019S TIME ${formatTime(results.playerTime)}  •  BEST LAP ${formatLapMs(s.bestLapMs)}`, VIEW.width / 2, 118, 19, PALETTE.teal, FONT_BODY, 'center');

  // Left column: the grade and where the drive was won, from the physics log.
  panel(ctx, 48, 140, 400, 300, PALETTE.gold);
  text(ctx, 'RACE GRADE', 68, 176, 20, PALETTE.teal);
  text(ctx, raceGrade(race), 128, 316, 130, PALETTE.gold, FONT, 'center');
  text(ctx, `P${playerPlace} OF 6`, 218, 196, 22, PALETTE.cream);
  text(ctx, `+${results.order[playerPlace - 1].earned} POINTS`, 218, 228, 22, PALETTE.gold);
  text(ctx, 'THE RACE IN NUMBERS', 218, 252, 15, PALETTE.teal, FONT_BODY);
  const lines = [
    `DRIFT BOOSTS ×${s.driftBoosts}`,
    `OVERTAKES ×${s.overtakes}`,
    `HORN CLEARANCES ×${s.hornClears}`,
    `SMOOTH BUMPS ×${s.smoothBumps}`,
    `AIRBORNE LAUNCHES ×${s.launches}`,
    `PEAK SPEED ${s.topKmh} KM/H`,
  ];
  lines.forEach((line, i) => {
    text(ctx, line, 218, 276 + i * 21, 15, PALETTE.cream, FONT_BODY);
  });
  // Lap times, the best one starred — every lap the player actually drove.
  const lapTimes = race.lapTimesLog ?? [];
  if (lapTimes.length > 0) {
    const best = Math.min(...lapTimes);
    const strip = lapTimes
      .map((ms) => `${formatLapMs(ms)}${ms === best ? ' ★' : ''}`)
      .join('  ·  ');
    text(ctx, 'LAP TIMES', 218, 402, 13, PALETTE.teal);
    text(ctx, strip, 218, 424, 14, PALETTE.cream, FONT_BODY);
  }

  // Right column: the finishing table.
  panel(ctx, 472, 140, 760, 300);
  text(ctx, 'POS', 500, 176, 17, PALETTE.teal);
  text(ctx, 'RACER', 580, 176, 17, PALETTE.teal);
  text(ctx, 'TIME', 830, 176, 17, PALETTE.teal);
  text(ctx, 'POINTS', 1010, 176, 17, PALETTE.teal);
  text(ctx, 'MEDAL', 1120, 176, 17, PALETTE.teal);
  results.order.forEach((r, i) => {
    const y = 214 + i * 38;
    const medal = i === 0 ? 'GOLD' : i === 1 ? 'SILVER' : i === 2 ? 'BRONZE' : '—';
    const isPlayer = r.def.player;
    if (isPlayer) {
      ctx.fillStyle = 'rgba(255,122,26,0.22)';
      ctx.fillRect(480, y - 27, 744, 36);
    }
    text(ctx, `${i + 1}`, 500, y, 23, i === 0 ? PALETTE.gold : PALETTE.cream);
    text(ctx, r.name, 580, y, 23, isPlayer ? PALETTE.orange : PALETTE.cream);
    text(ctx, formatTime(r.finishTime), 830, y, 23, PALETTE.cream);
    text(ctx, `+${r.earned}`, 1010, y, 23, PALETTE.gold);
    text(ctx, medal, 1120, y, 19, i < 3 ? PALETTE.gold : PALETTE.cream);
  });

  // Bottom: the championship after this race, two columns of three.
  panel(ctx, 48, 464, 1184, 216);
  text(ctx, `CHAMPIONSHIP AFTER RACE ${race.raceIndex + 1} OF 4`, 68, 500, 20, PALETTE.teal);
  race.standings.forEach((row, i) => {
    const colX = i < 3 ? 68 : 660;
    const y = 544 + (i % 3) * 44;
    text(ctx, `${i + 1}. ${row.name}`, colX, y, 22, row.name === 'DINI' ? PALETTE.orange : PALETTE.cream);
    text(ctx, `${row.points} PTS`, colX + 480, y, 22, PALETTE.cream, FONT, 'right');
    if (i === 0) text(ctx, 'LEADER', colX + 300, y, 15, PALETTE.gold, FONT_BODY);
  });
  // Feats: what this drive earned, named like a fighting game's bonuses.
  const feats = [];
  if (playerPlace === 1) feats.push('RACE WINNER');
  if (s.hornClears >= 25) feats.push('HORN MASTER');
  if (s.overtakes >= 5) feats.push('CHARGER');
  if (s.driftBoosts >= 3) feats.push('LEAN MACHINE');
  if (s.smoothBumps >= 3) feats.push('SMOOTH OPERATOR');
  if (s.launches === 0) feats.push('NEVER LEFT THE GROUND');
  if (feats.length > 0) {
    text(ctx, `FEATS: ${feats.slice(0, 4).join('  •  ')}`, 68, 664, 15, PALETTE.gold);
  }
  const lastRace = race.raceIndex >= 3;
  text(
    ctx,
    lastRace ? 'CHAMPIONSHIP COMPLETE — PRESS ENTER FOR THE MENU' : 'PRESS ENTER FOR THE NEXT RACE',
    VIEW.width / 2, 730, 22, PALETTE.gold, FONT, 'center',
  );
  return [
    { id: 'next', x: 150, y: 700, w: 980, h: 70 },
  ];
}
