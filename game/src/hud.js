// The racing HUD: lap, speed, position, race time, championship points and
// the progress bar. Same font and colours on every screen and every screenshot.
import { FONT, FONT_BODY, LAPS, PALETTE, VIEW } from './config.js';
import { formatTime, kmh, playerPosition } from './physics.js';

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

/** The live HUD drawn over a race: lap, speed, position, time, points, progress. */
export function drawHud(ctx, race) {
  const player = race.player;
  const pos = playerPosition(race);
  const speed = kmh(player.speed);
  const champRow = race.standings.find((s) => s.name === player.name);
  const champPoints = champRow ? champRow.points : 0;

  // Top-left: track, race number, lap and time.
  panel(ctx, 16, 14, 330, 92);
  text(ctx, `${race.track.name}  •  BALAPAN ${race.raceIndex + 1}/4`, 32, 44, 17, PALETTE.teal);
  text(ctx, `LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 32, 80, 30, PALETTE.cream);
  text(ctx, formatTime(race.time), 200, 80, 30, PALETTE.cream);

  // Top-right: live position, big, plus championship points.
  panel(ctx, VIEW.width - 246, 14, 230, 92);
  text(ctx, 'POSISI', VIEW.width - 230, 44, 17, PALETTE.teal);
  text(ctx, `${pos}/6`, VIEW.width - 230, 82, 34, pos === 1 ? PALETTE.gold : PALETTE.cream);
  text(ctx, `POIN ${champPoints}`, VIEW.width - 120, 80, 20, PALETTE.cream);

  // Bottom-right: speedometer.
  panel(ctx, VIEW.width - 246, VIEW.height - 118, 230, 102);
  text(ctx, `${speed}`, VIEW.width - 130, VIEW.height - 44, 58, PALETTE.cream, FONT, 'center');
  text(ctx, 'km/jam', VIEW.width - 130, VIEW.height - 24, 16, PALETTE.teal, FONT_BODY, 'center');
  if (race.drift) text(ctx, 'DRIFT!', VIEW.width - 246, VIEW.height - 128, 22, PALETTE.orange);
  if (race.boost > 0) text(ctx, 'BOOST +', VIEW.width - 246, VIEW.height - 128, 22, PALETTE.gold);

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
  text(ctx, 'FINIS', barX + barW + 8, barY + 13, 15, PALETTE.cream, FONT);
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
    text(ctx, 'POLISI TIDUR DI DEPAN - LEPAS GAS!', VIEW.width / 2, 150, 24, PALETTE.warn, FONT, 'center');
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

/** The 3-2-1-GAS countdown, drawn over the road. */
export function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countdown);
  const label = n > 3 ? 'SIAP...' : n > 0 ? String(n) : 'GASSS!';
  ctx.font = `110px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(20,12,6,0.9)';
  ctx.strokeText(label, VIEW.width / 2, 330);
  ctx.fillStyle = n <= 0 ? PALETTE.gold : PALETTE.cream;
  ctx.fillText(label, VIEW.width / 2, 330);
  text(ctx, 'TAHAN ↑ UNTUK GAS — ← → UNTUK BELOK', VIEW.width / 2, 390, 22, PALETTE.cream, FONT_BODY, 'center');
}

/** The pause overlay. */
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(20,12,6,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'JEDA', VIEW.width / 2, 380, 72, PALETTE.cream, FONT, 'center');
  text(ctx, 'P / Esc untuk lanjut  •  M untuk suara', VIEW.width / 2, 430, 22, PALETTE.teal, FONT_BODY, 'center');
}
