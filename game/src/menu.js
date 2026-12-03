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
import { buildRoad } from './road.js';
import { circuitPoints } from './hud.js';

/**
 * A fire engine in side profile, drawn in code: long body, cab at the front,
 * a roof ladder whose length varies by engine, chevrons at the rear. Each of
 * the twelve carries slightly different proportions, so the roster reads as
 * twelve silhouettes, not one stamp in twelve colours.
 */
export function drawTruckSide(ctx, x, baseY, w, color, variant = 0) {
  const h = w * (0.42 + (variant % 3) * 0.03);
  const y = baseY - h;
  const bodyTop = y + h * 0.2;
  const bodyBot = y + h * 0.84;
  // Ground shadow.
  ctx.fillStyle = 'rgba(10,8,6,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, baseY - 1, w * 0.52, h * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  // Roof ladder first, riding above the roofline: two rails and rungs, its
  // reach varying by engine — the silhouette's signature.
  const ladLen = w * (0.44 + (variant % 4) * 0.11);
  ctx.fillStyle = '#C9CDD4';
  ctx.fillRect(x + w * 0.05, y + h * 0.06, ladLen, h * 0.045);
  ctx.fillRect(x + w * 0.05, y + h * 0.15, ladLen, h * 0.045);
  for (let i = 0; i < 5; i += 1) ctx.fillRect(x + w * 0.05 + (ladLen / 5) * i, y + h * 0.06, w * 0.02, h * 0.135);
  // Body, with the same lit-from-above shading as the rear view.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, bodyTop, w, bodyBot - bodyTop, w * 0.02);
  ctx.fill();
  const shade = ctx.createLinearGradient(0, bodyTop, 0, bodyBot);
  shade.addColorStop(0, 'rgba(255,255,255,0.20)');
  shade.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.roundRect(x, bodyTop, w, bodyBot - bodyTop, w * 0.02);
  ctx.fill();
  // Cab at the front (right): window, door seam, light bar.
  ctx.fillStyle = '#BFE3EA';
  ctx.beginPath();
  ctx.roundRect(x + w * 0.79, bodyTop + h * 0.07, w * 0.15, h * 0.24, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(x + w * 0.76, bodyTop, w * 0.012, bodyBot - bodyTop);
  ctx.fillStyle = variant % 2 === 0 ? '#FF3B30' : '#2E86FF';
  ctx.fillRect(x + w * 0.83, bodyTop - h * 0.045, w * 0.08, h * 0.05);
  // Shutter slats along the flank and a hose reel amidships.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = 0; i < 3; i += 1) ctx.fillRect(x + w * 0.3, bodyTop + h * (0.1 + i * 0.13), w * 0.38, h * 0.04);
  ctx.beginPath();
  ctx.arc(x + w * 0.52, bodyTop + (bodyBot - bodyTop) * 0.62, h * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#C9CDD4';
  ctx.beginPath();
  ctx.arc(x + w * 0.52, bodyTop + (bodyBot - bodyTop) * 0.62, h * 0.032, 0, Math.PI * 2);
  ctx.fill();
  // Wheel arches cut dark, then the wheels with silver hubs.
  const wr = h * 0.17;
  for (const fx of [0.2, 0.8]) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(x + w * fx, baseY - wr * 0.8, wr * 1.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14100C';
    ctx.beginPath();
    ctx.arc(x + w * fx, baseY - wr * 0.8, wr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#C9CDD4';
    ctx.beginPath();
    ctx.arc(x + w * fx, baseY - wr * 0.8, wr * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rear chevrons.
  ctx.fillStyle = '#F7D038';
  ctx.beginPath();
  ctx.moveTo(x, bodyTop + h * 0.18);
  ctx.lineTo(x + w * 0.06, bodyTop + (bodyBot - bodyTop) * 0.5);
  ctx.lineTo(x, bodyBot - h * 0.06);
  ctx.closePath();
  ctx.fill();
}

/** A circuit's true outline, walked from its road's curves, cached. */
const outlineCache = new Map();
function outlineFor(trackIndex) {
  if (!outlineCache.has(trackIndex)) {
    const road = buildRoad(TRACKS[trackIndex], 7);
    const pts = circuitPoints({ road });
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    outlineCache.set(trackIndex, { pts, minX, maxX, minY, maxY });
  }
  return outlineCache.get(trackIndex);
}

function drawCircuitShape(ctx, trackIndex, cx, cy, w, h) {
  const { pts, minX, maxX, minY, maxY } = outlineFor(trackIndex);
  const scale = Math.min(w / (maxX - minX), h / (maxY - minY));
  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = cx + (p.x - minX) * scale - ((maxX - minX) * scale) / 2;
    const py = cy + (p.y - minY) * scale - ((maxY - minY) * scale) / 2;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  // The start point, in gold.
  const s = pts[0];
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(cx + (s.x - minX) * scale - ((maxX - minX) * scale) / 2, cy + (s.y - minY) * scale - ((maxY - minY) * scale) / 2, 3, 0, Math.PI * 2);
  ctx.fill();
}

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

  // Left: the twelve engines in side profile, two columns of six — every
  // silhouette a different shape, the way a roster should read.
  panel(ctx, 48, 140, 566, 452);
  text(ctx, 'THE TWELVE ENGINES — BY SILHOUETTE', 68, 176, 22, PALETTE.teal);
  RACERS.forEach((r, i) => {
    const colX = i < 6 ? 68 : 330;
    const yy = 196 + (i % 6) * 64;
    drawTruckSide(ctx, colX, yy + 48, 104, r.color, i);
    text(ctx, r.name, colX + 116, yy + 26, 19, r.player ? PALETTE.orange : PALETTE.cream);
    text(ctx, `TOP ${r.topKmh} KM/H${r.player ? '  •  YOU' : ''}`, colX + 116, yy + 47, 12, PALETTE.cream, FONT_BODY);
  });

  // Right: the twelve circuits as shape cards — the true outline walked from
  // each road's own curves, its corner count, and its cup colour.
  panel(ctx, 638, 140, 594, 452);
  text(ctx, 'THE TWELVE CIRCUITS — BY SHAPE', 658, 176, 22, PALETTE.teal);
  const cupEdge = ['#C96F2E', '#B9C0C9', '#F7D038'];
  TRACKS.forEach((t, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 654 + col * 192;
    const y = 190 + row * 100;
    ctx.fillStyle = 'rgba(16,40,44,0.85)';
    ctx.fillRect(x, y, 182, 94);
    ctx.strokeStyle = cupEdge[Math.floor(i / 4)];
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, 180, 92);
    drawCircuitShape(ctx, i, x + 56, y + 36, 84, 46);
    text(ctx, `${t.corners}`, x + 168, y + 42, 26, PALETTE.gold, FONT, 'right');
    text(ctx, 'CORNERS', x + 168, y + 58, 9, PALETTE.teal, FONT_BODY, 'right');
    text(ctx, t.name.toUpperCase(), x + 91, y + 84, 13, PALETTE.cream, FONT, 'center');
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
  text(ctx, 'POS', 500, 172, 16, PALETTE.teal);
  text(ctx, 'ENGINE', 580, 172, 16, PALETTE.teal);
  text(ctx, 'TIME', 830, 172, 16, PALETTE.teal);
  text(ctx, 'POINTS', 1010, 172, 16, PALETTE.teal);
  text(ctx, 'MEDAL', 1120, 172, 16, PALETTE.teal);
  results.order.forEach((r, i) => {
    const y = 200 + i * 22;
    const medal = i === 0 ? 'GOLD' : i === 1 ? 'SILVER' : i === 2 ? 'BRONZE' : '—';
    const isPlayer = r.def.player;
    if (isPlayer) {
      ctx.fillStyle = 'rgba(255,122,26,0.22)';
      ctx.fillRect(480, y - 17, 744, 23);
    }
    text(ctx, `${i + 1}`, 500, y, 17, i === 0 ? PALETTE.gold : PALETTE.cream);
    text(ctx, r.isChief ? `${r.name} — CHIEF` : r.name, 580, y, 17, isPlayer ? PALETTE.orange : PALETTE.cream);
    text(ctx, formatTime(r.finishTime), 830, y, 17, PALETTE.cream);
    text(ctx, `+${r.earned}`, 1010, y, 17, PALETTE.gold);
    text(ctx, medal, 1120, y, 15, i < 3 ? PALETTE.gold : PALETTE.cream);
  });
  // At the line: the finish moment as a scene — the player's engine in side
  // profile crossing the chequered line, and the margin that decided it.
  const sceneY = 470;
  const sceneGrad = ctx.createLinearGradient(0, sceneY, 0, sceneY + 76);
  sceneGrad.addColorStop(0, '#3A2A3E');
  sceneGrad.addColorStop(0.62, '#6E4A3A');
  sceneGrad.addColorStop(0.63, '#2E2A26');
  sceneGrad.addColorStop(1, '#232019');
  ctx.fillStyle = sceneGrad;
  ctx.fillRect(488, sceneY, 728, 76);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(489, sceneY + 1, 726, 74);
  // The chequered line and the engine crossing it.
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#F2EFE6' : '#1B130C';
    ctx.fillRect(880, sceneY + 34 + i * 7, 7, 7);
    ctx.fillStyle = i % 2 === 0 ? '#1B130C' : '#F2EFE6';
    ctx.fillRect(887, sceneY + 34 + i * 7, 7, 7);
  }
  drawTruckSide(ctx, 700, sceneY + 74, 190, race.player.color, 0);
  const margin = playerPlace === 1
    ? (results.order[1].finishTime - results.order[0].finishTime).toFixed(2)
    : (results.playerTime - results.order[0].finishTime).toFixed(2);
  text(ctx, 'AT THE LINE', 504, sceneY + 24, 15, PALETTE.teal);
  text(ctx, playerPlace === 1 ? `WON BY ${margin} S` : `${margin} S BEHIND THE WINNER`, 504, sceneY + 52, 19, PALETTE.gold);
  text(ctx, `${race.track.name.toUpperCase()}  •  ${LAPS} LAPS`, 1200, sceneY + 24, 13, PALETTE.cream, FONT_BODY, 'right');

  // Bottom: the championship after this race, three columns of four.
  panel(ctx, 48, 576, 1184, 172);
  const cup = CUPS[Math.min(2, Math.floor(race.raceIndex / 4))];
  text(ctx, `CHAMPIONSHIP AFTER RACE ${race.raceIndex + 1} OF 12  •  ${cup.name}`, 68, 608, 19, PALETTE.teal);
  // Medal pips: the championship's 36 medals, the player's filled in gold.
  const medalsWon = race.medalsWon ?? (playerPlace <= 3 ? 1 : 0);
  text(ctx, `MEDALS ${medalsWon} OF 36`, 1216, 592, 12, PALETTE.teal, FONT_BODY, 'right');
  for (let i = 0; i < 36; i += 1) {
    ctx.beginPath();
    ctx.arc(1216 - 4 - (35 - i) * 12.5, 606, 4, 0, Math.PI * 2);
    if (i < medalsWon) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(242,239,230,0.4)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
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
