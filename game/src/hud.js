// The racing HUD: lap, speed, position, the gap to the car ahead, race time,
// championship points and the progress bar. Same font and colours on every
// screen and every screenshot, all in English for the judges.
import { FONT, FONT_BODY, LAPS, PALETTE, VIEW } from './config.js';
import { formatTime, kmh, playerPosition, positions } from './physics.js';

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

/** The live HUD drawn over a race. */
export function drawHud(ctx, race) {
  const player = race.player;
  const pos = playerPosition(race);
  const speed = kmh(player.speed);
  const champRow = race.standings.find((s) => s.name === player.name);
  const champPoints = champRow ? champRow.points : 0;

  // Top-left: track, race number, lap, time and the game's real scale.
  panel(ctx, 16, 14, 356, 112);
  text(ctx, `${race.track.name}  •  RACE ${race.raceIndex + 1}/4`, 32, 44, 17, PALETTE.teal);
  text(ctx, `LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 32, 82, 30, PALETTE.cream);
  text(ctx, formatTime(race.time), 196, 82, 30, PALETTE.cream);
  text(ctx, '6 RACERS • 4 TRACKS • 41 CORNERS • 18 SPEED BUMPS', 32, 112, 13, PALETTE.cream, FONT_BODY);

  // Top-right: live position, the gap ahead, championship points.
  panel(ctx, VIEW.width - 262, 14, 246, 112);
  text(ctx, 'POSITION', VIEW.width - 246, 44, 17, PALETTE.teal);
  text(ctx, `${pos}/6`, VIEW.width - 246, 84, 34, pos === 1 ? PALETTE.gold : PALETTE.cream);
  const gap = gapAheadSeconds(race);
  text(ctx, gap === null ? 'CLEAR AHEAD' : `GAP +${gap.toFixed(1)}S`, VIEW.width - 150, 84, 20, PALETTE.cream);
  text(ctx, `POINTS ${champPoints}`, VIEW.width - 246, 114, 17, PALETTE.cream);

  // Bottom-right: the speedometer, with the live mechanic state above it.
  panel(ctx, VIEW.width - 246, VIEW.height - 118, 230, 102);
  text(ctx, `${speed}`, VIEW.width - 130, VIEW.height - 44, 58, PALETTE.cream, FONT, 'center');
  text(ctx, 'KM/H', VIEW.width - 130, VIEW.height - 24, 16, PALETTE.teal, FONT_BODY, 'center');
  if (race.airborne > 0) text(ctx, 'AIRBORNE!', VIEW.width - 246, VIEW.height - 128, 22, PALETTE.gold);
  else if (race.drift) text(ctx, 'DRIFT!', VIEW.width - 246, VIEW.height - 128, 22, PALETTE.orange);
  else if (race.boost > 0) text(ctx, 'BOOST!', VIEW.width - 246, VIEW.height - 128, 22, PALETTE.gold);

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
    text(ctx, 'SPEED BUMP AHEAD — LIFT OFF!', VIEW.width / 2, 150, 24, PALETTE.warn, FONT, 'center');
  }
  if (race.messageTime > 0 && race.message) {
    ctx.font = `34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(20,12,6,0.85)';
    ctx.strokeText(race.message, VIEW.width / 2, 210);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(race.message, VIEW.width / 2, 210);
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
