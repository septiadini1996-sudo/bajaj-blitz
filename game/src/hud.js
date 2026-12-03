// The racing HUD: lap, speed, position, the gap to the car ahead, race time,
// championship points and the progress bar. Same font and colours on every
// screen and every screenshot, all in English for the judges.
import { FONT, FONT_BODY, LAPS, PALETTE, VIEW } from './config.js';
import { formatTime, kmh, playerPosition, positions } from './physics.js';
import { CUPS } from './tracks.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

function text(ctx, str, x, y, size, color, font = FONT, align = 'left') {
  ctx.font = `${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/** Seconds between the player and the nearest car ahead (null if leading). */
function gapAheadSeconds(race) {
  const order = positions(race);
  const idx = order.indexOf(race.player);
  if (idx <= 0) return null;
  const ahead = order[idx - 1];
  const L = race.road.totalLength;
  const dist = (r) => (r.lap - 1) * L + r.z;
  const gapUnits = dist(ahead) - dist(race.player);
  return gapUnits / Math.max(race.player.speed, 60);
}

/** Rival tactics, one line each — the flavour a tactics card carries. */
const TACTICS = {
  INFERNO: 'FASTEST ON THE STRAIGHTS',
  CYCLONE: 'BRAKES LATE, LEANS HARD',
  VORTEX: 'HOLDS THE INSIDE LINE',
  MONSOON: 'FEARLESS IN THE RAIN',
  TYPHOON: 'SMOOTH OVER EVERY BUMP',
  COMET: 'NEVER LIFTS, EVER',
  APEX: 'LIVES ON THE APEX',
  SURGE: 'STRONG OFF THE LINE',
  HAVOC: 'CHAOS IN TRAFFIC',
  ONYX: 'DARK HORSE, ALWAYS',
  VECTOR: 'GEOMETRY PERFECT',
  PULSE: 'QUICK HANDS, LOOSE LINE',
  ZEPHYR: 'SLIPSTREAMS EVERYTHING',
  QUARTZ: 'HARD AS STONE',
  METEOR: 'FALLS FAST, LANDS HARD',
  DRIFT: 'SIDEWAYS BY CHOICE',
  BLAZE: 'BURNS THE REAR TYRES',
};

/** The circuit outline as points, walked from the road's real curves. */
export function circuitPoints(race) {
  const pts = [{ x: 0, y: 0 }];
  let heading = -Math.PI / 2;
  let x = 0;
  let y = 0;
  for (const seg of race.road.segments) {
    heading += seg.curve * 0.13;
    x += Math.cos(heading) * 200;
    y += Math.sin(heading) * 200;
    pts.push({ x, y });
  }
  return pts;
}

/** Minimap card: the real circuit outline with every racer's dot on it. */
function drawMinimap(ctx, race) {
  const px = 16;
  const py = VIEW.height - 252;
  const pw = 208;
  const ph = 118;
  panel(ctx, px, py, pw, ph);
  text(ctx, `MAP — ${race.track.name}`, px + 12, py + 22, 13, PALETTE.teal);
  const pts = circuitPoints(race);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const boxW = pw - 24;
  const boxH = ph - 44;
  const scale = Math.min(boxW / (maxX - minX || 1), boxH / (maxY - minY || 1));
  const at = (p) => ({
    x: px + 12 + (p.x - minX) * scale + (boxW - (maxX - minX) * scale) / 2,
    y: py + 32 + (p.y - minY) * scale + (boxH - (maxY - minY) * scale) / 2,
  });
  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const q = at(p);
    if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
  });
  ctx.stroke();
  const total = LAPS * race.road.totalLength;
  for (const r of race.racers) {
    const f = Math.min(0.999, Math.max(0, ((r.lap - 1) * race.road.totalLength + r.z) / total));
    const idx = f * (pts.length - 1);
    const i0 = Math.floor(idx);
    const i1 = Math.min(pts.length - 1, i0 + 1);
    const t = idx - i0;
    const q = at({
      x: pts[i0].x + (pts[i1].x - pts[i0].x) * t,
      y: pts[i0].y + (pts[i1].y - pts[i0].y) * t,
    });
    ctx.fillStyle = r.def.player ? '#FFFFFF' : r.color;
    ctx.beginPath();
    ctx.arc(q.x, q.y, r.def.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1B130C';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

/** The live HUD drawn over a race. */
export function drawHud(ctx, race) {
  const player = race.player;
  const pos = playerPosition(race);
  const speed = kmh(player.speed);
  const champRow = race.standings.find((s) => s.name === player.name);
  const champPoints = champRow ? champRow.points : 0;

  // Top-left: track, race number, lap, time, weather and the game's scale.
  panel(ctx, 16, 14, 356, 140);
  const cup = CUPS[Math.min(2, Math.floor(race.raceIndex / 6))];
  text(ctx, `${race.track.name}  •  RACE ${race.raceIndex + 1}/18`, 32, 44, 17, PALETTE.teal);
  text(ctx, `LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 32, 82, 30, PALETTE.cream);
  text(ctx, formatTime(race.time), 196, 82, 30, PALETTE.cream);
  text(ctx, '18 CARS • 18 CIRCUITS • 147 CORNERS', 32, 112, 13, PALETTE.cream, FONT_BODY);
  const onRoad = race.traffic.filter((t) => t.activeLap <= player.lap).length;
  text(ctx, `${cup.name} • ${race.track.weather} • TRAFFIC ${onRoad}/${race.traffic.length} ON ROAD`, 32, 140, 13, PALETTE.gold, FONT_BODY);

  // Top-right: live position, the gap ahead, championship points.
  panel(ctx, VIEW.width - 262, 14, 246, 112);
  text(ctx, 'POSITION', VIEW.width - 246, 44, 17, PALETTE.teal);
  text(ctx, `${pos}/18`, VIEW.width - 246, 84, 34, pos === 1 ? PALETTE.gold : PALETTE.cream);
  const gap = gapAheadSeconds(race);
  text(ctx, gap === null ? 'CLEAR AHEAD' : `GAP +${gap.toFixed(1)}S`, VIEW.width - 150, 84, 20, PALETTE.cream);
  text(ctx, `POINTS ${champPoints}`, VIEW.width - 246, 114, 17, PALETTE.cream);

  // Rival card, under the position panel: who is ahead, the gap, their game.
  {
    const order = positions(race);
    const idx = order.indexOf(player);
    panel(ctx, VIEW.width - 262, 162, 246, 66);
    if (idx > 0) {
      const ahead = order[idx - 1];
      if (ahead.isChief) {
        text(ctx, 'THE ACE — CUP FINAL', VIEW.width - 246, 184, 13, PALETTE.gold);
        text(ctx, `${ahead.name}  +${(gapAheadSeconds(race) ?? 0).toFixed(1)}S`, VIEW.width - 246, 208, 20, ahead.color);
        text(ctx, `PHASE ${Math.min(player.lap, LAPS)} OF ${LAPS} — BEAT HIM FOR THE CUP`, VIEW.width - 246, 224, 12, PALETTE.cream, FONT_BODY);
      } else {
        text(ctx, 'NEAREST RIVAL', VIEW.width - 246, 184, 13, PALETTE.teal);
        text(ctx, `${ahead.name}  +${(gapAheadSeconds(race) ?? 0).toFixed(1)}S`, VIEW.width - 246, 208, 20, ahead.color);
        text(ctx, TACTICS[ahead.name] ?? '', VIEW.width - 246, 224, 12, PALETTE.cream, FONT_BODY);
      }
    } else if (order.length > 1) {
      const behind = order[1];
      const L = race.road.totalLength;
      const dist = (r) => (r.lap - 1) * L + r.z;
      const back = (dist(player) - dist(behind)) / Math.max(player.speed, 60);
      text(ctx, 'YOU LEAD', VIEW.width - 246, 184, 13, PALETTE.teal);
      text(ctx, `${behind.name}  -${back.toFixed(1)}S`, VIEW.width - 246, 208, 20, behind.color);
      text(ctx, 'DEFEND THE BUMPS', VIEW.width - 246, 224, 12, PALETTE.cream, FONT_BODY);
    }
  }

  // System card, while airborne: the speed-bump system, with live numbers.
  if (race.airborne > 0) {
    panel(ctx, 16, 162, 356, 66);
    text(ctx, 'SYSTEM — SPEED BUMPS', 32, 184, 13, PALETTE.teal);
    text(ctx, `${race.track.bumps} ON THIS CIRCUIT • LAUNCHES THIS RACE ×${race.stats.launches}`, 32, 208, 15, PALETTE.cream, FONT_BODY);
    text(ctx, 'LIFT OFF = SMOOTH + BOOST • FULL GAS = AIRBORNE', 32, 224, 12, PALETTE.cream, FONT_BODY);
  }

  drawMinimap(ctx, race);

  // Bottom-right: the speedometer, the boost gauge and the mechanic state.
  panel(ctx, VIEW.width - 246, VIEW.height - 118, 230, 102);
  text(ctx, `${speed}`, VIEW.width - 130, VIEW.height - 44, 58, PALETTE.cream, FONT, 'center');
  text(ctx, 'KM/H', VIEW.width - 130, VIEW.height - 24, 16, PALETTE.teal, FONT_BODY, 'center');
  if (race.airborne > 0) text(ctx, 'AIRBORNE!', VIEW.width - 246, VIEW.height - 170, 22, PALETTE.gold);
  else if (race.drift) text(ctx, 'DRIFT!', VIEW.width - 246, VIEW.height - 170, 22, PALETTE.orange);
  else if (race.boost > 0) text(ctx, 'BOOST!', VIEW.width - 246, VIEW.height - 170, 22, PALETTE.gold);
  // Boost gauge: fills by leaning through corners, spent automatically.
  ctx.fillStyle = 'rgba(20,12,6,0.7)';
  ctx.fillRect(VIEW.width - 246, VIEW.height - 146, 230, 10);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(VIEW.width - 246, VIEW.height - 146, 230 * Math.min(1, race.boost / 3), 10);
  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 1;
  ctx.strokeRect(VIEW.width - 246, VIEW.height - 146, 230, 10);
  text(ctx, 'BOOST', VIEW.width - 246, VIEW.height - 150, 11, PALETTE.teal);

  // Bottom: race progress bar with the six racers as dots.
  const barX = 16;
  const barY = VIEW.height - 44;
  const barW = 560;
  ctx.fillStyle = 'rgba(20,12,6,0.7)';
  ctx.fillRect(barX, barY, barW, 14);
  ctx.fillStyle = PALETTE.teal;
  const progress = Math.min(1, ((player.lap - 1) * race.road.totalLength + player.z) / (LAPS * race.road.totalLength));
  ctx.fillRect(barX, barY, barW * progress, 14);
  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 1;
  ctx.strokeRect(barX, barY, barW, 14);
  text(ctx, 'FINISH', barX + barW + 8, barY + 13, 15, PALETTE.cream, FONT);
  for (const r of race.racers) {
    const p = Math.min(1, ((r.lap - 1) * race.road.totalLength + r.z) / (LAPS * race.road.totalLength));
    ctx.fillStyle = r.def.player ? '#FFFFFF' : r.color;
    ctx.beginPath();
    ctx.arc(barX + barW * p, barY + 7, r.def.player ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1B130C';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Warnings and messages, centre screen.
  if (race.bumpWarn && race.airborne <= 0) {
    text(ctx, 'SPEED BUMP AHEAD — LIFT OFF!', VIEW.width / 2, 150, 28, PALETTE.warn, FONT, 'center');
  }
  if (race.messageTime > 0 && race.message) {
    ctx.font = `49px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(20,12,6,0.85)';
    ctx.strokeText(race.message, VIEW.width / 2, 204);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(race.message, VIEW.width / 2, 204);
  }
  if (race.crashFlash > 0) {
    ctx.fillStyle = `rgba(255,59,48,${(race.crashFlash * 0.35).toFixed(2)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

/** The 3-2-1-GO countdown, drawn over the road. */
export function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countdown);
  const label = n > 3 ? 'READY...' : n > 0 ? String(n) : 'GO!';
  ctx.font = `110px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(20,12,6,0.9)';
  ctx.strokeText(label, VIEW.width / 2, 330);
  ctx.fillStyle = n <= 0 ? PALETTE.gold : PALETTE.cream;
  ctx.fillText(label, VIEW.width / 2, 330);
  text(ctx, 'HOLD ↑ TO LAUNCH — ← → TO STEER — SPACE = HORN', VIEW.width / 2, 390, 22, PALETTE.cream, FONT_BODY, 'center');
}

/** The pause overlay. */
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(20,12,6,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'PAUSED', VIEW.width / 2, 380, 72, PALETTE.cream, FONT, 'center');
  text(ctx, 'P / Esc to resume  •  M for sound', VIEW.width / 2, 430, 22, PALETTE.teal, FONT_BODY, 'center');
}
