// The title menu and the results screen: skyline, hero bajaj, the four
// circuits, the championship table and the controls. The menu also returns
// its clickable button rectangles for the main loop.
import { FONT, FONT_BODY, LAPS, MEDALS, PALETTE, POINTS, VIEW } from './config.js';
import { TRACKS } from './tracks.js';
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

/**
 * Draw the menu. Returns the clickable areas: championship start, each track
 * (single race) and the sound toggle.
 */
export function drawMenu(ctx, sprites, standings, selectedTrack, champStarted) {
  const buttons = [];
  // Backdrop: the calm skyline painting, full bleed, darkened at the bottom.
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#F7C873');
  grad.addColorStop(0.55, '#E8A85C');
  grad.addColorStop(1, '#7C5A3A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (sprites.sky) {
    // One stretched copy, top to bottom: no seam where two copies would meet.
    ctx.drawImage(sprites.sky, 0, 0, VIEW.width, 320, 0, 0, VIEW.width, 660);
  }
  const shade = ctx.createLinearGradient(0, 380, 0, VIEW.height);
  shade.addColorStop(0, 'rgba(20,12,6,0)');
  shade.addColorStop(1, 'rgba(20,12,6,0.88)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 380, VIEW.width, VIEW.height - 380);

  // Hero bajaj, big on the right; title on the left.
  const hero = sprites.hero;
  const hw = 620;
  const hh = (hw * hero.height) / hero.width;
  ctx.drawImage(hero, VIEW.width - hw - 10, 250 - hh * 0.32, hw, hh);
  text(ctx, 'BAJAJ', 48, 150, 96, PALETTE.cream);
  text(ctx, 'BLITZ', 48, 240, 96, PALETTE.orange);
  text(ctx, 'BALAP BAJAJ JAKARTA  •  4 SIRKUIT  •  6 PEMBALAP  •  3 LAP', 50, 282, 21, PALETTE.cream, FONT_BODY);
  text(ctx, 'Kejuaraan 4 balapan. Poin 25-18-15-12-10-8. Bajaj miring,', 50, 312, 19, PALETTE.cream, FONT_BODY);
  text(ctx, 'asap 2-tak, klakson, dan polisi tidur di tiap sirkuit.', 50, 336, 19, PALETTE.cream, FONT_BODY);

  // The four circuits, each a button (keys 1-4 or click).
  let y = 380;
  TRACKS.forEach((track, i) => {
    const selected = i === selectedTrack;
    panel(ctx, 48, y, 700, 78, selected ? PALETTE.gold : PALETTE.panelEdge);
    text(ctx, `${i + 1}. ${track.name}`, 66, y + 32, 26, selected ? PALETTE.gold : PALETTE.cream);
    text(ctx, `${track.metres} m  •  ${track.corners} tikungan  •  ${track.traffic} kendaraan  •  ${track.bumps} polisi tidur`, 730, y + 32, 16, PALETTE.cream, FONT_BODY, 'right');
    text(ctx, `${track.place} — ${track.blurb}`, 66, y + 60, 16, PALETTE.teal, FONT_BODY);
    buttons.push({ id: `track-${i}`, x: 48, y, w: 700, h: 78, track: i });
    y += 88;
  });

  // Championship table, top-right.
  panel(ctx, 780, 380, 452, 262);
  text(ctx, 'KLASEMEN KEJUARAAN', 800, 412, 21, PALETTE.teal);
  if (!champStarted) {
    text(ctx, 'Belum ada balapan.', 800, 452, 19, PALETTE.cream, FONT_BODY);
    text(ctx, 'Mulai kejuaraan untuk', 800, 480, 19, PALETTE.cream, FONT_BODY);
    text(ctx, 'mengisi tabel ini.', 800, 508, 19, PALETTE.cream, FONT_BODY);
  } else {
    standings.forEach((row, i) => {
      const yy = 452 + i * 30;
      const medal = i < 3 ? ['1', '2', '3'][i] : `${i + 1}`;
      text(ctx, medal, 800, yy, 20, i === 0 ? PALETTE.gold : PALETTE.cream);
      text(ctx, row.name, 836, yy, 20, row.name === 'DINI' ? PALETTE.orange : PALETTE.cream);
      text(ctx, `${row.points} poin`, 1130, yy, 20, PALETTE.cream, FONT, 'right');
    });
  }

  // Start buttons.
  panel(ctx, 780, 660, 452, 62, PALETTE.gold);
  text(ctx, champStarted ? 'BALAPAN BERIKUTNYA  (ENTER)' : 'MULAI KEJUARAAN  (ENTER)', 1006, 700, 20, PALETTE.cream, FONT, 'center');
  buttons.push({ id: 'start', x: 780, y: 660, w: 452, h: 62 });
  text(ctx, 'Kontrol: ↑ gas  •  ↓ rem  •  ← → belok  •  Spasi klakson  •  P jeda  •  M suara  •  1-4 pilih sirkuit', 48, 762, 17, PALETTE.cream, FONT_BODY);
  return buttons;
}

/** The results screen after a race: finishing table, points, medals. */
export function drawResults(ctx, sprites, race) {
  const results = race.results;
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
  const title = playerPlace === 1 ? 'JUARA! MEDALI EMAS!' : playerPlace <= 3 ? `FINIS ${playerPlace} — MEDALI ${MEDALS[playerPlace - 1]}!` : `FINIS ${playerPlace} DARI 6`;
  text(ctx, title, VIEW.width / 2, 96, 44, playerPlace === 1 ? PALETTE.gold : PALETTE.cream, FONT, 'center');
  text(ctx, `${race.track.name}  •  ${LAPS} lap  •  waktu DINI ${formatTime(results.playerTime)}`, VIEW.width / 2, 132, 20, PALETTE.teal, FONT_BODY, 'center');

  // Finishing table.
  panel(ctx, 150, 160, 980, 330);
  text(ctx, 'POS', 180, 196, 18, PALETTE.teal);
  text(ctx, 'PEMBALAP', 280, 196, 18, PALETTE.teal);
  text(ctx, 'WAKTU', 700, 196, 18, PALETTE.teal);
  text(ctx, 'POIN', 900, 196, 18, PALETTE.teal);
  text(ctx, 'MEDALI', 1010, 196, 18, PALETTE.teal);
  results.order.forEach((r, i) => {
    const y = 236 + i * 40;
    const medal = i === 0 ? 'EMAS' : i === 1 ? 'PERAK' : i === 2 ? 'PERUNGGU' : '-';
    const isPlayer = r.def.player;
    if (isPlayer) {
      ctx.fillStyle = 'rgba(255,122,26,0.22)';
      ctx.fillRect(158, y - 28, 964, 38);
    }
    text(ctx, `${i + 1}`, 180, y, 24, i === 0 ? PALETTE.gold : PALETTE.cream);
    text(ctx, r.name, 280, y, 24, isPlayer ? PALETTE.orange : PALETTE.cream);
    text(ctx, formatTime(r.finishTime), 700, y, 24, PALETTE.cream);
    text(ctx, `+${r.earned}`, 900, y, 24, PALETTE.gold);
    text(ctx, medal, 1010, y, 20, i < 3 ? PALETTE.gold : PALETTE.cream);
  });

  // Championship table.
  panel(ctx, 150, 510, 980, 204);
  text(ctx, 'KLASEMEN KEJUARAAN SETELAH BALAPAN INI', 180, 546, 20, PALETTE.teal);
  race.standings.forEach((row, i) => {
    const y = 586 + i * 22;
    text(ctx, `${i + 1}. ${row.name}`, 180, y, 19, row.name === 'DINI' ? PALETTE.orange : PALETTE.cream, FONT_BODY);
    text(ctx, `${row.points} poin`, 1080, y, 19, PALETTE.cream, FONT_BODY, 'right');
  });
  const lastRace = race.raceIndex >= 3;
  text(
    ctx,
    lastRace ? 'KEJUARAAN SELESAI — TEKAN ENTER UNTUK MENU' : 'TEKAN ENTER UNTUK BALAPAN BERIKUTNYA',
    VIEW.width / 2, 748, 22, PALETTE.gold, FONT, 'center',
  );
  return [
    { id: 'next', x: 150, y: 700, w: 980, h: 70 },
  ];
}
