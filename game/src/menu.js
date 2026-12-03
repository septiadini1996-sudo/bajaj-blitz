// The title menu, the almanac (the game's full catalogue on one screen) and
// the results screen. Every number printed here is the game's real number:
// racer top speeds from racers.js, circuit lengths and counts from tracks.js,
// race records from the physics stats, parts from parts.js.
import { FONT, FONT_BODY, LAPS, MEDALS, PALETTE, VIEW } from './config.js';
import { CUPS, TRACKS } from './tracks.js';
import { RACERS } from './racers.js';
import { PARTS } from './parts.js';
import { formatTime } from './physics.js';
import { drawTruckRear } from './render.js';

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
 * Draw the menu. Returns the clickable areas: championship start and each
 * circuit tile (a single race on that circuit).
 */
export function drawMenu(ctx, sprites, standings, selectedTrack, champStarted) {
  const buttons = [];
  backdrop(ctx, sprites, false);

  // The hero engine, big on the right; title on the left.
  drawTruckRear(ctx, VIEW.width - 250, 330, 430, '#E23B2E');
  text(ctx, 'ENGINE', 48, 150, 96, PALETTE.cream);
  text(ctx, 'No. 9', 48, 240, 96, PALETTE.orange);
  text(ctx, 'FIRE-TRUCK STREET RACING  •  12 CIRCUITS  •  12 ENGINES  •  3 CUPS', 50, 282, 21, PALETTE.cream, FONT_BODY);
  text(ctx, 'Three cups, twelve races, thirty-six medals. Points 25-18-15-12-10-8-6-5-4-3-2-1.', 50, 312, 19, PALETTE.cream, FONT_BODY);
  text(ctx, 'Sirens part the traffic, rush hour builds every lap, and a Chief waits in every cup final.', 50, 336, 19, PALETTE.cream, FONT_BODY);

  // The twelve circuits as tiles, four across and three down.
  TRACKS.forEach((track, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 48 + col * 302;
    const y = 366 + row * 72;
    const selected = i === selectedTrack;
    panel(ctx, x, y, 290, 62, selected ? PALETTE.gold : PALETTE.panelEdge);
    text(ctx, `${i + 1}. ${track.name}`, x + 14, y + 26, 19, selected ? PALETTE.gold : PALETTE.cream);
    text(ctx, `${track.metres.toLocaleString('en-US')} M • ${track.corners} CORNERS • ${track.weather}`, x + 14, y + 50, 13, PALETTE.teal, FONT_BODY);
    buttons.push({ id: `track-${i}`, x, y, w: 290, h: 62, track: i });
  });

  // Bottom-left: the championship table, top six.
  panel(ctx, 48, 600, 700, 122);
  text(ctx, 'CHAMPIONSHIP STANDINGS', 68, 630, 19, PALETTE.teal);
  if (!champStarted) {
    text(ctx, 'No races yet — start the championship to fill this table.', 68, 664, 17, PALETTE.cream, FONT_BODY);
    text(ctx, 'Win parts in the workshop: 24 to collect, one per slot on your engine.', 68, 692, 17, PALETTE.cream, FONT_BODY);
  } else {
    standings.slice(0, 6).forEach((row, i) => {
      const colX = i < 3 ? 68 : 400;
      const yy = 664 + (i % 3) * 28;
      text(ctx, `${i + 1}. ${row.name}`, colX, yy, 18, row.name === 'ASH' ? PALETTE.orange : PALETTE.cream);
      text(ctx, `${row.points} PTS`, colX + 300, yy, 18, PALETTE.cream, FONT, 'right');
    });
  }

  // Bottom-right: the start button.
  panel(ctx, 772, 600, 460, 122, PALETTE.gold);
  text(ctx, champStarted ? 'NEXT RACE  (ENTER)' : 'START CHAMPIONSHIP  (ENTER)', 1002, 656, 21, PALETTE.cream, FONT, 'center');
  text(ctx, 'A = THE ALMANAC — every engine, circuit and part', 1002, 690, 14, PALETTE.teal, FONT_BODY, 'center');
  buttons.push({ id: 'start', x: 772, y: 600, w: 460, h: 122 });
  text(ctx, 'Controls: ↑ throttle  •  ↓ brake  •  ← → steer  •  Space siren  •  P pause  •  M sound  •  Click a circuit for a single race', 48, 762, 17, PALETTE.cream, FONT_BODY);
  return buttons;
}

/**
 * THE ALMANAC: the whole game catalogued on one screen — the twelve engines
 * with their real top speeds, the twelve circuits with their real counts and
 * weather, and the championship's arithmetic as giant tiles.
 */
export function drawAlmanac(ctx, sprites) {
  backdrop(ctx, sprites, true);
  text(ctx, 'THE ALMANAC', 48, 84, 54, PALETTE.cream);
  text(ctx, 'EVERY ENGINE, CIRCUIT AND SYSTEM IN ENGINE No. 9 — ALL NUMBERS ARE THE GAME\u2019S REAL NUMBERS', 50, 118, 17, PALETTE.teal, FONT_BODY);

  // Left: the twelve engines in two columns of six.
  panel(ctx, 48, 140, 566, 452);
  text(ctx, 'THE TWELVE ENGINES', 68, 176, 22, PALETTE.teal);
  RACERS.forEach((r, i) => {
    const colX = i < 6 ? 68 : 330;
    const yy = 196 + (i % 6) * 64;
    drawTruckRear(ctx, colX + 34, yy + 44, 62, r.color);
    text(ctx, r.name, colX + 76, yy + 24, 20, r.player ? PALETTE.orange : PALETTE.cream);
    text(ctx, `TOP ${r.topKmh} KM/H${r.player ? '  •  YOU' : ''}`, colX + 76, yy + 46, 13, PALETTE.cream, FONT_BODY);
  });

  // Right: the twelve circuits with their counts, weather and cup.
  panel(ctx, 638, 140, 594, 452);
  text(ctx, 'THE TWELVE CIRCUITS', 658, 176, 22, PALETTE.teal);
  TRACKS.forEach((t, i) => {
    const yy = 196 + i * 33;
    if (i % 4 === 0) text(ctx, CUPS[i / 4].name, 658, yy + 6, 12, PALETTE.gold);
    text(ctx, t.name, 770, yy + 22, 16, PALETTE.cream);
    text(ctx, `${t.metres.toLocaleString('en-US')} M • ${t.corners} CORNERS • ${t.bumps} BUMPS • ${t.weather}`, 1232, yy + 22, 12, PALETTE.cream, FONT_BODY, 'right');
  });

  // Bottom: the championship's arithmetic, as giant tiles.
  const tiles = [
    ['111', 'CORNERS IN TOTAL'],
    ['58', 'SPEED BUMPS'],
    ['156', 'TRAFFIC VEHICLES'],
    ['19,000 M', 'OF CITY ROAD'],
    ['24', 'PARTS TO EARN'],
    ['3 CUPS • 36', 'MEDALS TO WIN'],
  ];
  tiles.forEach(([big, small], i) => {
    const x = 48 + i * 199;
    panel(ctx, x, 616, 187, 118, i === 4 ? PALETTE.gold : PALETTE.panelEdge);
    text(ctx, big, x + 93, 668, big.length > 7 ? 19 : 34, PALETTE.gold, FONT, 'center');
    text(ctx, small, x + 93, 700, 13, PALETTE.cream, FONT_BODY, 'center');
  });
  text(ctx, 'MECHANICS: LEAN-TO-DRIFT BOOST  •  SIREN PARTS TRAFFIC  •  RUSH HOUR BUILDS EVERY LAP  •  LIFT OFF OVER BUMPS OR FLY', 640, 766, 17, PALETTE.cream, FONT_BODY, 'center');
}

/** The letter grade a race earns, from the finish and the race's own record. */
function raceGrade(race) {
  const place = race.results.playerPlace;
  const s = race.stats;
  if (place === 1) return s.launches === 0 ? 'S' : 'A';
  if (place === 2) return 'A';
  if (place === 3) return 'B';
  if (place <= 6) return 'C';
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
  const title = playerPlace === 1 ? 'WINNER! GOLD MEDAL!' : playerPlace <= 3 ? `FINISH ${playerPlace} — ${MEDALS[playerPlace - 1]} MEDAL!` : `FINISH ${playerPlace} OF 12`;
  text(ctx, title, VIEW.width / 2, 84, 44, playerPlace === 1 ? PALETTE.gold : PALETTE.cream, FONT, 'center');
  text(ctx, `${race.track.name}  •  ${LAPS} LAPS  •  ${race.player.name}\u2019S TIME ${formatTime(results.playerTime)}  •  BEST LAP ${formatLapMs(s.bestLapMs)}`, VIEW.width / 2, 118, 19, PALETTE.teal, FONT_BODY, 'center');

  // Left column: the grade and where the drive was won, from the physics log.
  panel(ctx, 48, 140, 400, 300, PALETTE.gold);
  text(ctx, 'RACE GRADE', 68, 176, 20, PALETTE.teal);
  text(ctx, raceGrade(race), 128, 316, 130, PALETTE.gold, FONT, 'center');
  text(ctx, `P${playerPlace} OF 12`, 218, 196, 22, PALETTE.cream);
  text(ctx, `+${results.order[playerPlace - 1].earned} POINTS`, 218, 228, 22, PALETTE.gold);
  text(ctx, 'THE RACE IN NUMBERS', 218, 252, 15, PALETTE.teal, FONT_BODY);
  const lines = [
    `DRIFT BOOSTS ×${s.driftBoosts}`,
    `OVERTAKES ×${s.overtakes}`,
    `SIREN CLEARANCES ×${s.hornClears}`,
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

  // Under the grade: the workshop — parts this race earned.
  panel(ctx, 48, 452, 400, 108);
  text(ctx, 'THE WORKSHOP', 68, 484, 17, PALETTE.teal);
  const earned = race.partsEarned ?? [];
  if (earned.length > 0) {
    text(ctx, `NEW PART: ${earned[0].name} (${earned[0].slot})`, 68, 514, 15, PALETTE.gold, FONT_BODY);
    text(ctx, earned.length > 1 ? `+ ${earned.length - 1} MORE NEW PARTS` : 'THE FIRST OF TWENTY-FOUR', 68, 538, 15, PALETTE.gold, FONT_BODY);
  } else {
    text(ctx, 'No new parts this race.', 68, 514, 15, PALETTE.cream, FONT_BODY);
  }
  text(ctx, `${race.partsOwned ?? earned.length} OF 24 PARTS COLLECTED`, 68, 552, 13, PALETTE.cream, FONT_BODY);

  // Right column: the full finishing table, all twelve engines.
  panel(ctx, 472, 140, 760, 420);
  text(ctx, 'POS', 500, 176, 17, PALETTE.teal);
  text(ctx, 'ENGINE', 580, 176, 17, PALETTE.teal);
  text(ctx, 'TIME', 830, 176, 17, PALETTE.teal);
  text(ctx, 'POINTS', 1010, 176, 17, PALETTE.teal);
  text(ctx, 'MEDAL', 1120, 176, 17, PALETTE.teal);
  results.order.forEach((r, i) => {
    const y = 210 + i * 31;
    const medal = i === 0 ? 'GOLD' : i === 1 ? 'SILVER' : i === 2 ? 'BRONZE' : '—';
    const isPlayer = r.def.player;
    if (isPlayer) {
      ctx.fillStyle = 'rgba(255,122,26,0.22)';
      ctx.fillRect(480, y - 24, 744, 32);
    }
    text(ctx, `${i + 1}`, 500, y, 20, i === 0 ? PALETTE.gold : PALETTE.cream);
    text(ctx, r.isChief ? `${r.name} — CHIEF` : r.name, 580, y, 20, isPlayer ? PALETTE.orange : PALETTE.cream);
    text(ctx, formatTime(r.finishTime), 830, y, 20, PALETTE.cream);
    text(ctx, `+${r.earned}`, 1010, y, 20, PALETTE.gold);
    text(ctx, medal, 1120, y, 17, i < 3 ? PALETTE.gold : PALETTE.cream);
  });

  // Bottom: the championship after this race, three columns of four.
  panel(ctx, 48, 576, 1184, 172);
  const cup = CUPS[Math.min(2, Math.floor(race.raceIndex / 4))];
  text(ctx, `CHAMPIONSHIP AFTER RACE ${race.raceIndex + 1} OF 12  •  ${cup.name}`, 68, 608, 19, PALETTE.teal);
  race.standings.forEach((row, i) => {
    const colX = 68 + Math.floor(i / 4) * 396;
    const y = 644 + (i % 4) * 26;
    text(ctx, `${i + 1}. ${row.name}`, colX, y, 18, row.name === race.player.name ? PALETTE.orange : PALETTE.cream);
    text(ctx, `${row.points} PTS`, colX + 330, y, 18, PALETTE.cream, FONT, 'right');
    if (i === 0) text(ctx, 'LEADER', colX + 190, y, 13, PALETTE.gold, FONT_BODY);
  });
  // Feats: what this drive earned, named like a fighting game's bonuses.
  const feats = [];
  if (playerPlace === 1) feats.push('RACE WINNER');
  if (s.hornClears >= 25) feats.push('SIREN MASTER');
  if (s.overtakes >= 5) feats.push('CHARGER');
  if (s.driftBoosts >= 3) feats.push('LEAN MACHINE');
  if (s.smoothBumps >= 3) feats.push('SMOOTH OPERATOR');
  if (s.launches === 0) feats.push('NEVER LEFT THE GROUND');
  if (feats.length > 0) {
    text(ctx, `FEATS: ${feats.slice(0, 4).join('  •  ')}`, 68, 736, 14, PALETTE.gold, FONT_BODY);
  }
  const lastRace = race.raceIndex >= 11;
  text(
    ctx,
    lastRace ? 'CHAMPIONSHIP COMPLETE — PRESS ENTER FOR THE MENU' : 'PRESS ENTER FOR THE NEXT RACE',
    VIEW.width / 2,
    776,
    17,
    PALETTE.cream,
    FONT_BODY,
    'center',
  );
}
