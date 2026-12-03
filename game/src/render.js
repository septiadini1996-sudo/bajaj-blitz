// The painter: sky and skyline, the pseudo-3D road, roadside paintings,
// traffic, rival bajajs, the hero bajaj and two-stroke smoke. Everything is
// drawn from the race state, so every screenshot is a real frame of the game.
import { PALETTE, ROAD_HALF, SEG_LEN, VIEW } from './config.js';
import { kmh } from './physics.js';
import { projectRacer, visibleSegments } from './road.js';

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

/** Draw the sky, the hazy Jakarta skyline and the ground the road sits on. */
function drawBackdrop(ctx, race, sprites, horizonY) {
  const track = race.track;
  const grad = ctx.createLinearGradient(0, 0, 0, horizonY + 60);
  grad.addColorStop(0, track.sky[0]);
  grad.addColorStop(0.62, track.sky[1]);
  grad.addColorStop(1, track.sky[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, horizonY + 60);
  // The skyline painting, scrolling slowly with the road's bends (parallax),
  // stretched from the top of the frame down to the horizon so no flat band
  // of bare gradient ever shows above it.
  if (sprites.sky) {
    const offset = ((race.skyOffset * 0.6) % VIEW.width + VIEW.width) % VIEW.width;
    ctx.globalAlpha = 0.95;
    ctx.drawImage(sprites.sky, offset, 0, VIEW.width, 320, 0, 0, VIEW.width, horizonY + 60);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = track.ground;
  ctx.fillRect(0, horizonY, VIEW.width, VIEW.height - horizonY);
}

/** One road segment: asphalt, shoulders, rumble strips, lane dashes, bumps. */
function drawRoadSegment(ctx, race, seg, track) {
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;
  const grass = seg.shade ? track.ground : track.groundAlt;
  const road = seg.shade ? track.road : track.roadAlt;
  // Grass on both sides of the road, down to the bottom of the frame.
  polygon(ctx, 0, p2.y, VIEW.width, p2.y, VIEW.width, p1.y, 0, p1.y, grass);
  // Shoulders and asphalt. The inner shoulder band is a racing kerb:
  // red and white, alternating segment by segment.
  polygon(ctx, p1.x - p1.w * 1.22, p1.y, p1.x + p1.w * 1.22, p1.y, p2.x + p2.w * 1.22, p2.y, p2.x - p2.w * 1.22, p2.y, '#8A7A5A');
  polygon(ctx, p1.x - p1.w * 1.14, p1.y, p1.x + p1.w * 1.14, p1.y, p2.x + p2.w * 1.14, p2.y, p2.x - p2.w * 1.14, p2.y, seg.shade ? '#D8402E' : '#F2EFE6');
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, road);
  // Puddle: a still sheet of sky lying on the asphalt.
  if (seg.puddle) {
    polygon(
      ctx,
      p1.x - p1.w * 0.55, p1.y, p1.x + p1.w * 0.5, p1.y,
      p2.x + p2.w * 0.5, p2.y, p2.x - p2.w * 0.55, p2.y,
      'rgba(168, 200, 216, 0.55)',
    );
  }
  // Centre dashes.
  if (seg.shade) {
    const w1 = Math.max(1, p1.w * 0.02);
    const w2 = Math.max(1, p2.w * 0.02);
    polygon(ctx, p1.x - w1, p1.y, p1.x + w1, p1.y, p2.x + w2, p2.y, p2.x - w2, p2.y, PALETTE.line);
  }
  // Speed bump: a yellow-striped hump across the asphalt.
  if (seg.bump) {
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, '#E8B90C');
    for (let s = -3; s <= 3; s += 1) {
      const w1 = p1.w * 0.09;
      const w2 = p2.w * 0.09;
      polygon(
        ctx,
        p1.x + s * p1.w * 0.24 - w1, p1.y, p1.x + s * p1.w * 0.24 + w1, p1.y,
        p2.x + s * p2.w * 0.24 + w2, p2.y, p2.x + s * p2.w * 0.24 - w2, p2.y,
        '#1B130C',
      );
    }
  }
  // Start/finish line: a chequered band on segment 0.
  if (seg.index === 0) {
    const cols = 14;
    for (let c = 0; c < cols; c += 1) {
      const x1 = p1.x - p1.w + (2 * p1.w * c) / cols;
      const x2 = p1.x - p1.w + (2 * p1.w * (c + 1)) / cols;
      const xx1 = p2.x - p2.w + (2 * p2.w * c) / cols;
      const xx2 = p2.x - p2.w + (2 * p2.w * (c + 1)) / cols;
      polygon(ctx, x1, p1.y, x2, p1.y, xx2, p2.y, xx1, p2.y, c % 2 === 0 ? '#F2EFE6' : '#1B130C');
    }
  }
}

/** A street banner strung across the road on two poles, drawn in code.
 * Only mid-distance segments draw one: a near banner's cloth would fill the
 * frame and hide the road (measured in the first v2 capture). */
function drawBanner(ctx, seg) {
  const p1 = seg.p1.screen;
  if (p1.w < 26 || p1.w > 150) return;
  const topY = p1.y - p1.w * 1.5;
  const leftX = p1.x - p1.w * 1.18;
  const rightX = p1.x + p1.w * 1.18;
  ctx.strokeStyle = '#4A3220';
  ctx.lineWidth = Math.max(1.5, p1.w * 0.03);
  ctx.beginPath();
  ctx.moveTo(leftX, p1.y);
  ctx.lineTo(leftX, topY);
  ctx.moveTo(rightX, p1.y);
  ctx.lineTo(rightX, topY);
  ctx.stroke();
  const clothH = Math.min(p1.w * 0.3, 44);
  ctx.fillStyle = '#B33A1F';
  ctx.fillRect(leftX, topY, rightX - leftX, clothH);
  ctx.fillStyle = '#FFF3D6';
  ctx.font = `bold ${Math.max(9, Math.round(clothH * 0.62))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(seg.banner, p1.x, topY + clothH * 0.74);
}

/** A roadside painting (warung, palm, angkot, gapura) at its segment. */
function drawRoadSprite(ctx, sprites, seg, sprite, animTime) {
  const img = sprites.props[sprite.kind];
  if (!img) return;
  const scale = seg.p1.screen.scale;
  // World-sized like the vehicles (the old formula scaled by the painting's
  // pixel width and made every prop invisible beyond a few metres). Too far
  // away to read, a prop is a speck: skip it.
  const destW = Math.min(scale * 2100 * (VIEW.width / 2) * 0.02 * sprite.scale * (sprite.kind === 'gapura' ? 3.2 : 1), 700);
  if (destW < 14) return;
  const destH = (destW * img.height) / img.width;
  const destX = seg.p1.screen.x + scale * sprite.offset * ROAD_HALF * (VIEW.width / 2) - destW / 2;
  const destY = seg.p1.screen.y - destH;
  if (destW < 2 || destY > VIEW.height || destX > VIEW.width || destX + destW < 0) return;
  ctx.save();
  if (sprite.kind === 'palm') {
    ctx.translate(destX + destW / 2, destY + destH);
    ctx.rotate(Math.sin(animTime * 0.9 + sprite.wobble) * 0.02 * Math.min(1, destW / 300));
    ctx.translate(-(destX + destW / 2), -(destY + destH));
  }
  ctx.drawImage(img, destX, destY, destW, destH);
  ctx.restore();
}

/** A traffic vehicle on the road. Angkot and bus are drawn in code — bold
 * flat shapes that stay readable at road distance, like the gerobak. (The
 * painted prop, shrunk to road size, read as a dark smudge.) */
function drawTraffic(ctx, sprites, proj, vehicle) {
  if (proj.behind || proj.scale <= 0) return;
  const baseW = proj.scale * 4600 * (VIEW.width / 2) * 0.02;
  if (vehicle.kind === 'gerobak') {
    drawGerobak(ctx, proj, Math.min(baseW, 420));
    return;
  }
  const w = Math.min(baseW * (vehicle.kind === 'bus' ? 1.5 : 1), 520);
  const h = w * (vehicle.kind === 'bus' ? 0.62 : 0.58);
  const x = proj.x - w / 2;
  const y = proj.y - h;
  const body = vehicle.kind === 'bus' ? '#3A6EA5' : '#2E8C7A';
  // Body and roof.
  ctx.fillStyle = body;
  ctx.fillRect(x, y + h * 0.16, w, h * 0.84);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(x, y + h * 0.16, w, h * 0.14);
  // Window band.
  ctx.fillStyle = '#BFE3EA';
  ctx.fillRect(x + w * 0.06, y + h * 0.34, w * 0.88, h * 0.24);
  ctx.fillStyle = body;
  for (let i = 1; i < 4; i += 1) ctx.fillRect(x + w * (0.06 + i * 0.22), y + h * 0.34, w * 0.045, h * 0.24);
  // Stripe and wheels.
  ctx.fillStyle = '#FF7A1A';
  ctx.fillRect(x, y + h * 0.66, w, h * 0.09);
  ctx.fillStyle = '#1B130C';
  ctx.beginPath();
  ctx.arc(x + w * 0.24, proj.y - h * 0.05, h * 0.13, 0, Math.PI * 2);
  ctx.arc(x + w * 0.76, proj.y - h * 0.05, h * 0.13, 0, Math.PI * 2);
  ctx.fill();
}

/** A wooden gerobak (street cart): the one small obstacle drawn in code. */
function drawGerobak(ctx, proj, w) {
  const h = w * 0.62;
  const x = proj.x - w / 2;
  const y = proj.y - h;
  ctx.fillStyle = '#7A5230';
  ctx.fillRect(x, y + h * 0.35, w, h * 0.4);
  ctx.fillStyle = '#A8763E';
  ctx.fillRect(x + w * 0.08, y, w * 0.84, h * 0.4);
  ctx.fillStyle = '#E8D9A8';
  ctx.fillRect(x + w * 0.15, y + h * 0.08, w * 0.7, h * 0.24);
  ctx.fillStyle = '#2B2B2B';
  ctx.beginPath();
  ctx.arc(x + w * 0.25, proj.y - h * 0.08, h * 0.16, 0, Math.PI * 2);
  ctx.arc(x + w * 0.75, proj.y - h * 0.08, h * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5A3A20';
  ctx.lineWidth = Math.max(1, h * 0.05);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.1, y + h * 0.55);
  ctx.lineTo(x - w * 0.12, proj.y);
  ctx.moveTo(x + w * 0.9, y + h * 0.55);
  ctx.lineTo(x + w * 1.12, proj.y);
  ctx.stroke();
}

/** A rival bajaj, drawn in code in the racer's own colour: a bold flat
 * three-wheeler that stays a bajaj at any road distance. (The hero painting,
 * re-tinted and shrunk, read as a mangled toy — measured across four
 * captures. The painting is the hero's alone now.) */
function drawRival(ctx, sprites, tintedCache, proj, racer) {
  if (proj.behind || proj.scale <= 0) return;
  const w = Math.min(proj.scale * 7000 * (VIEW.width / 2) * 0.02, 430);
  if (w < 6) return;
  const h = w * 0.78;
  const x = proj.x - w / 2;
  const y = proj.y - h;
  const color = racer.color;
  // Rear body: rounded box in the racer's colour, darker sill below.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x + w * 0.08, y + h * 0.38, w * 0.84, h * 0.5, w * 0.08);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x + w * 0.08, y + h * 0.74, w * 0.84, h * 0.14);
  // Canopy: a dark dome over the cabin.
  ctx.fillStyle = '#20303A';
  ctx.beginPath();
  ctx.arc(proj.x, y + h * 0.42, w * 0.34, Math.PI, 0);
  ctx.fill();
  // Windshield: a pale trapezoid under the dome's front.
  ctx.fillStyle = '#CFEAF2';
  ctx.beginPath();
  ctx.moveTo(proj.x - w * 0.2, y + h * 0.42);
  ctx.lineTo(proj.x + w * 0.2, y + h * 0.42);
  ctx.lineTo(proj.x + w * 0.13, y + h * 0.62);
  ctx.lineTo(proj.x - w * 0.13, y + h * 0.62);
  ctx.closePath();
  ctx.fill();
  // Cream stripe and the two rear wheels (the third is the hidden front).
  ctx.fillStyle = '#FFF3D6';
  ctx.fillRect(x + w * 0.08, y + h * 0.6, w * 0.84, h * 0.07);
  ctx.fillStyle = '#14100C';
  ctx.beginPath();
  ctx.arc(x + w * 0.26, proj.y - h * 0.04, h * 0.11, 0, Math.PI * 2);
  ctx.arc(x + w * 0.74, proj.y - h * 0.04, h * 0.11, 0, Math.PI * 2);
  ctx.fill();
  // Name tag above the rival.
  if (w > 34) {
    ctx.font = `bold ${Math.max(11, Math.round(w * 0.11))}px ${'system-ui, sans-serif'}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,12,6,0.8)';
    const tw = ctx.measureText(racer.name).width + 12;
    ctx.fillRect(proj.x - tw / 2, y - 24, tw, 19);
    ctx.fillStyle = color;
    ctx.fillText(racer.name, proj.x, y - 10);
  }
}

/** The hero bajaj, big at the bottom of the frame, leaning into the bends. */
function drawPlayer(ctx, race, sprites) {
  const player = race.player;
  const img = sprites.hero;
  const baseW = 350;
  const w = baseW * (1 + kmh(player.speed) / 900);
  const h = (w * img.height) / img.width;
  const cx = VIEW.width / 2 + player.x * 130;
  const airLift = race.airborne > 0 ? Math.sin((1 - race.airborne / race.airborneTime) * Math.PI) * 90 : 0;
  const bob = Math.sin(race.time * 7) * (kmh(player.speed) > 60 ? 2.5 : 0.8);
  // The lean is the physics roll, amplified: in a hard bend the inside wheel
  // visibly lifts off the asphalt.
  const roll = race.roll || 0;
  const tilt = roll * 0.18;
  const wheelLift = Math.max(0, Math.abs(roll) - 0.45) * 26 * Math.sign(roll || 1);
  const shakeX = race.shake > 0 ? (Math.random() - 0.5) * 14 * race.shake : 0;
  const cy = VIEW.height - 28 - airLift + bob;
  const squash = race.landSquash || 0;
  ctx.save();
  ctx.translate(cx + shakeX, cy);
  ctx.rotate(tilt);
  ctx.translate(wheelLift * 0.4, -Math.abs(wheelLift) * 0.35);
  if (squash > 0) ctx.scale(1 + squash * 0.05, 1 - squash * 0.07);
  ctx.drawImage(img, -w / 2, -h, w, h);
  ctx.restore();
  // Two-stroke smoke behind the exhaust; puddle spray reads blue-white.
  for (const p of race.particles) {
    const alpha = Math.max(0, (p.life / p.maxLife) * 0.5 * (p.alpha ?? 1));
    ctx.fillStyle = p.spray
      ? `rgba(175,205,225,${alpha.toFixed(2)})`
      : `rgba(200,200,200,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx - 150 + p.x, cy - h * 0.55 + p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Speed lines at the frame edges when the bajaj is flying. */
function drawSpeedLines(ctx, race) {
  const ratio = race.player.speed / 300;
  if (ratio < 0.62) return;
  const count = Math.floor((ratio - 0.6) * 40);
  ctx.strokeStyle = `rgba(255,243,214,${(0.25 + ratio * 0.3).toFixed(2)})`;
  ctx.lineWidth = 3;
  for (let i = 0; i < count; i += 1) {
    const y = (i * 997 + Math.floor(race.time * 60) * 37) % VIEW.height;
    const left = i % 2 === 0;
    const x = left ? 8 + (i % 5) * 14 : VIEW.width - 8 - (i % 5) * 14;
    const len = 40 + ratio * 90;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + len);
    ctx.stroke();
  }
}

export function createRenderer(canvas, sprites) {
  const ctx = canvas.getContext('2d');
  const tintedCache = new Map();
  const tinted = (hue) => {
    if (!tintedCache.has(hue)) tintedCache.set(hue, sprites.tinted(hue));
    return tintedCache.get(hue);
  };

  function drawRace(race) {
    const road = race.road;
    const player = race.player;
    const baseIndex = Math.floor(player.z / SEG_LEN) % road.segments.length;
    const basePercent = (player.z % SEG_LEN) / SEG_LEN;
    const { list } = visibleSegments(road, baseIndex, basePercent, player.x);
    const horizonY = list.length > 0 ? list[list.length - 1].p1.screen.y : 300;
    drawBackdrop(ctx, race, sprites, Math.max(180, Math.min(430, horizonY)));
    // Road, far to near; sprites ride on their own segment.
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const seg = list[i];
      drawRoadSegment(ctx, race, seg, race.track);
      for (const sprite of seg.sprites) drawRoadSprite(ctx, sprites, seg, sprite, race.time);
      if (seg.banner) drawBanner(ctx, seg);
    }
    // Traffic and rivals, far to near, clipped against the road behind them.
    // Anything closer than ~300 units is beside the player, not ahead: it is
    // never drawn, so a rival can never fill the whole frame.
    const ahead = [];
    for (const t of race.traffic) {
      const dz = (t.z - player.z + road.totalLength) % road.totalLength;
      if (dz > 250 && dz < SEG_LEN * 150) ahead.push({ dz, kind: 'traffic', obj: t });
    }
    for (const r of race.racers) {
      if (r.def.player || r.finished) continue;
      const dz = (r.z - player.z + road.totalLength) % road.totalLength;
      if (dz > 250 && dz < SEG_LEN * 150) ahead.push({ dz, kind: 'racer', obj: r });
    }
    ahead.sort((a, b) => b.dz - a.dz);
    for (const item of ahead) {
      // Traffic carries its lateral position in `offset`, racers in `x`:
      // passing `x` for traffic projected NaN and no traffic vehicle was
      // ever drawn, in any version (found in the v2 frame autopsy).
      const lateral = item.kind === 'traffic' ? item.obj.offset : item.obj.x;
      const proj = projectRacer(road, baseIndex, basePercent, player.x, item.obj.z, lateral);
      if (item.kind === 'traffic') drawTraffic(ctx, sprites, proj, item.obj);
      else drawRival(ctx, sprites, tinted, proj, item.obj);
    }
    drawPlayer(ctx, race, sprites);
    drawSpeedLines(ctx, race);
  }

  return { drawRace, ctx };
}
