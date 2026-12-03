// The painter: sky and skyline, the pseudo-3D road, roadside paintings,
// traffic, rival bajajs, the hero bajaj and two-stroke smoke. Everything is
// drawn from the race state, so every screenshot is a real frame of the game.
import { PALETTE, ROAD_HALF, SEG_LEN, VIEW } from './config.js';
import { kmh } from './physics.js';
import { projectRacer, visibleSegments } from './road.js';

/** Deterministic 0..1 hash from an integer — texture that never flickers. */
function hash01(n) {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

/** A soft ground shadow: three nested ellipses, darkest in the middle. */
function groundShadow(ctx, cx, baseY, w, strength = 1) {
  ctx.save();
  ctx.fillStyle = `rgba(10,8,6,${0.16 * strength})`;
  ctx.beginPath();
  ctx.ellipse(cx, baseY, w * 0.58, w * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(10,8,6,${0.16 * strength})`;
  ctx.beginPath();
  ctx.ellipse(cx, baseY, w * 0.44, w * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(10,8,6,${0.18 * strength})`;
  ctx.beginPath();
  ctx.ellipse(cx, baseY, w * 0.3, w * 0.04, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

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
  // Cloud shadows drifting slowly across the ground: the light in the world
  // moves even when the player does not.
  ctx.fillStyle = 'rgba(20,26,16,0.10)';
  for (let i = 0; i < 3; i += 1) {
    const cx = ((i * 470 + race.time * 14 + race.skyOffset * 0.35) % (VIEW.width + 500)) - 250;
    const cy = horizonY + 60 + i * 110;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 260 - i * 40, 26 + i * 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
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
  // Wheel-polished tracks: two darker bands where tyres actually run.
  for (const side of [-0.36, 0.36]) {
    polygon(
      ctx,
      p1.x + (side - 0.13) * p1.w, p1.y, p1.x + (side + 0.13) * p1.w, p1.y,
      p2.x + (side + 0.13) * p2.w, p2.y, p2.x + (side - 0.13) * p2.w, p2.y,
      'rgba(0,0,0,0.09)',
    );
  }
  // Wet sheen on rain circuits: the whole surface holds the sky.
  if (track.weather === 'RAIN') {
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, 'rgba(190,215,235,0.07)');
  }
  // Asphalt grain on near segments: deterministic speckles and patches, so
  // the surface reads as material instead of a flat fill.
  const segH = p1.y - p2.y;
  if (segH > 3.5) {
    for (let k = 0; k < 4; k += 1) {
      const r1 = hash01(seg.index * 7 + k * 131);
      const r2 = hash01(seg.index * 13 + k * 57);
      const t = r2;
      const wAt = p2.w + (p1.w - p2.w) * t;
      const sx = (p2.x + (p1.x - p2.x) * t) + (r1 - 0.5) * 1.7 * wAt;
      const sy = p2.y + segH * t;
      const sw = Math.max(1, wAt * 0.05 * (0.5 + r1));
      ctx.fillStyle = k % 2 === 0 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(sx, sy, sw, Math.max(1, segH * 0.16));
    }
  }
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
  groundShadow(ctx, proj.x, proj.y + h * 0.04, w, 0.8);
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
  groundShadow(ctx, proj.x, proj.y + w * 0.03, w, 0.7);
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

/**
 * A fire engine from behind, drawn in code: the livery colour, a roof
 * ladder, a light bar, a roller-shutter door, hose reels, and the yellow
 * chevron panel every real engine wears on its rear. Bold flat shapes that
 * stay an engine at any distance — hero, rivals and roster alike.
 */
export function drawTruckRear(ctx, cx, baseY, w, color, flash = -1) {
  const h = w * 0.8;
  const x = cx - w / 2;
  const y = baseY - h;
  // Light bar on the roof: red and blue halves on a dark bar. When a flash
  // phase is passed, the halves strobe in turn with a halo — a working
  // emergency light, not a painted stripe.
  ctx.fillStyle = '#22242A';
  ctx.fillRect(cx - w * 0.26, y - h * 0.06, w * 0.52, h * 0.06);
  if (flash >= 0) {
    const redOn = flash % 1 < 0.5;
    ctx.fillStyle = redOn ? 'rgba(255,59,48,0.35)' : 'rgba(46,134,255,0.35)';
    ctx.fillRect((redOn ? cx - w * 0.3 : cx) - w * 0.02, y - h * 0.1, w * 0.34, h * 0.14);
    ctx.fillStyle = redOn ? '#FF6B61' : '#FF3B30';
    ctx.fillRect(cx - w * 0.26, y - h * 0.06, w * 0.24, h * 0.06);
    ctx.fillStyle = redOn ? '#2E86FF' : '#7DB4FF';
    ctx.fillRect(cx + w * 0.02, y - h * 0.06, w * 0.24, h * 0.06);
  } else {
    ctx.fillStyle = '#FF3B30';
    ctx.fillRect(cx - w * 0.26, y - h * 0.06, w * 0.24, h * 0.06);
    ctx.fillStyle = '#2E86FF';
    ctx.fillRect(cx + w * 0.02, y - h * 0.06, w * 0.24, h * 0.06);
  }
  // Roof ladder: two silver rails with rungs, lying flat across the top.
  ctx.fillStyle = '#C9CDD4';
  ctx.fillRect(x + w * 0.1, y - h * 0.015, w * 0.8, h * 0.03);
  ctx.fillRect(x + w * 0.1, y + h * 0.05, w * 0.8, h * 0.03);
  for (let i = 0; i < 5; i += 1) ctx.fillRect(x + w * (0.16 + i * 0.15), y - h * 0.015, w * 0.035, h * 0.095);
  // Body in the livery colour.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y + h * 0.08, w, h * 0.85, w * 0.05);
  ctx.fill();
  // Shading: lit from above, dark at the sills, with a bright crown line —
  // the flat colour becomes a shaped body.
  const shade = ctx.createLinearGradient(0, y + h * 0.08, 0, y + h * 0.93);
  shade.addColorStop(0, 'rgba(255,255,255,0.20)');
  shade.addColorStop(0.35, 'rgba(255,255,255,0.02)');
  shade.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.roundRect(x, y + h * 0.08, w, h * 0.85, w * 0.05);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  ctx.fillRect(x + w * 0.015, y + h * 0.1, w * 0.045, h * 0.8);
  ctx.fillRect(x + w * 0.94, y + h * 0.1, w * 0.045, h * 0.8);
  // Roller-shutter door in the middle, with its slats.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(cx - w * 0.21, y + h * 0.2, w * 0.42, h * 0.4);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i < 4; i += 1) ctx.fillRect(cx - w * 0.21, y + h * (0.26 + i * 0.09), w * 0.42, h * 0.02);
  // Hose reels: two dark drums either side of the shutter.
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#26221E';
    ctx.beginPath();
    ctx.arc(cx + s * w * 0.33, y + h * 0.4, w * 0.085, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#C9CDD4';
    ctx.beginPath();
    ctx.arc(cx + s * w * 0.33, y + h * 0.4, w * 0.03, 0, Math.PI * 2);
    ctx.fill();
  }
  // Chevron panel across the lower rear: yellow with livery teeth.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y + h * 0.66, w, h * 0.27);
  ctx.clip();
  ctx.fillStyle = '#F7D038';
  ctx.fillRect(x, y + h * 0.66, w, h * 0.27);
  ctx.fillStyle = color;
  const step = w * 0.16;
  for (let i = -1; i < 8; i += 1) {
    ctx.beginPath();
    const bx = x + i * step;
    ctx.moveTo(bx, y + h * 0.93);
    ctx.lineTo(bx + step * 0.5, y + h * 0.66);
    ctx.lineTo(bx + step, y + h * 0.93);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Rear step bumper and corner marker lights.
  ctx.fillStyle = '#26221E';
  ctx.fillRect(x + w * 0.04, baseY - h * 0.045, w * 0.92, h * 0.045);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + w * 0.04, baseY - h * 0.045, w * 0.92, h * 0.012);
  ctx.fillStyle = '#FF9F1A';
  ctx.fillRect(x + w * 0.03, y + h * 0.6, w * 0.035, h * 0.05);
  ctx.fillRect(x + w * 0.935, y + h * 0.6, w * 0.035, h * 0.05);
  // Wheels.
  ctx.fillStyle = '#14100C';
  ctx.beginPath();
  ctx.arc(x + w * 0.18, baseY - h * 0.03, h * 0.075, 0, Math.PI * 2);
  ctx.arc(x + w * 0.82, baseY - h * 0.03, h * 0.075, 0, Math.PI * 2);
  ctx.fill();
}

/** A rival engine: the shared truck drawing in the racer's livery. */
function drawRival(ctx, sprites, tintedCache, proj, racer) {
  if (proj.behind || proj.scale <= 0) return;
  const w = Math.min(proj.scale * 7000 * (VIEW.width / 2) * 0.02, 430);
  if (w < 6) return;
  groundShadow(ctx, proj.x, proj.y + 6, w, 0.9);
  drawTruckRear(ctx, proj.x, proj.y + 4, w, racer.color, (performance.now() / 280 + racer.name.length) % 1);
  // Distance haze: far engines fade toward the sky's warmth, which is what
  // puts air between the player and the pack.
  if (w < 130) {
    ctx.fillStyle = `rgba(219,198,168,${((1 - w / 130) * 0.38).toFixed(2)})`;
    ctx.fillRect(proj.x - w / 2, proj.y + 4 - w * 0.86, w, w * 0.88);
  }
  // Name tag above the rival.
  if (w > 34) {
    const topY = proj.y + 4 - w * 0.86;
    ctx.font = `bold ${Math.max(11, Math.round(w * 0.11))}px ${'system-ui, sans-serif'}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,12,6,0.8)';
    const tw = ctx.measureText(racer.name).width + 12;
    ctx.fillRect(proj.x - tw / 2, topY - 24, tw, 19);
    ctx.fillStyle = racer.color;
    ctx.fillText(racer.name, proj.x, topY - 10);
  }
}

/** The hero bajaj, big at the bottom of the frame, leaning into the bends. */
function drawPlayer(ctx, race, sprites, braking = false) {
  const player = race.player;
  const baseW = 350;
  const w = baseW * (1 + kmh(player.speed) / 900);
  const h = w * 0.86;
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
  // The shadow stays on the road: as the engine lifts, it shrinks and fades,
  // which is what sells the height.
  groundShadow(ctx, cx + shakeX, VIEW.height - 24, w * (1 - airLift / 320), Math.max(0.25, 1 - airLift / 110));
  // Siren spill: while the siren sounds, red and blue light wash the road
  // around the engine, alternating with the light bar.
  if (race.horn > 0) {
    const phase = (race.time * 6) % 1 < 0.5;
    for (const [dx, col] of [[-w * 0.34, phase ? '255,59,48' : '46,134,255'], [w * 0.34, phase ? '46,134,255' : '255,59,48']]) {
      const glow = ctx.createRadialGradient(cx + dx, cy - h * 0.2, 6, cx + dx, cy - h * 0.2, w * 0.52);
      glow.addColorStop(0, `rgba(${col},0.30)`);
      glow.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(cx + dx - w * 0.55, cy - h * 0.75, w * 1.1, h * 0.85);
    }
  }
  // Boost heat: a warm halo behind the engine while the boost burns.
  if (race.boost > 0) {
    const glow = ctx.createRadialGradient(cx, cy - h * 0.3, 10, cx, cy - h * 0.3, w * 0.72);
    glow.addColorStop(0, 'rgba(255,150,40,0.28)');
    glow.addColorStop(1, 'rgba(255,150,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - w * 0.75, cy - h * 1.05, w * 1.5, h * 1.1);
  }
  ctx.save();
  ctx.translate(cx + shakeX, cy);
  ctx.rotate(tilt);
  ctx.translate(wheelLift * 0.4, -Math.abs(wheelLift) * 0.35);
  if (squash > 0) ctx.scale(1 + squash * 0.05, 1 - squash * 0.07);
  drawTruckRear(ctx, 0, 0, w, player.color, (race.time * 3.4) % 1);
  ctx.restore();
  // Brake lights: two red pools low on the rear while the engine slows.
  if (braking) {
    ctx.fillStyle = 'rgba(255,40,30,0.5)';
    ctx.beginPath();
    ctx.ellipse(cx - w * 0.3, cy - h * 0.1, w * 0.075, h * 0.035, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + w * 0.3, cy - h * 0.1, w * 0.075, h * 0.035, 0, 0, Math.PI * 2);
    ctx.fill();
  }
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
  let prevSpeed = 0;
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
      if (t.activeLap > player.lap) continue;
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
    const braking = player.speed < prevSpeed - 2 && player.speed > 40;
    prevSpeed = player.speed;
    drawPlayer(ctx, race, sprites, braking);
    drawSpeedLines(ctx, race);
    drawWeather(ctx, race);
    // Cinematic grade: a soft vignette seats the frame's corners.
    const vig = ctx.createRadialGradient(VIEW.width / 2, VIEW.height * 0.46, VIEW.height * 0.42, VIEW.width / 2, VIEW.height * 0.52, VIEW.height * 0.98);
    vig.addColorStop(0, 'rgba(16,8,2,0)');
    vig.addColorStop(1, 'rgba(16,8,2,0.26)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  return { drawRace, ctx };
}

/** Weather, drawn over the world: rain streaks, fog at the horizon, dust haze. */
function drawWeather(ctx, race) {
  const weather = race.track.weather;
  if (weather === 'RAIN') {
    ctx.strokeStyle = 'rgba(200,220,240,0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 46; i += 1) {
      const x = ((i * 173 + race.time * 620) % (VIEW.width + 80)) - 40;
      const y = (i * 97 + race.time * 880) % VIEW.height;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 26);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(90,110,140,0.10)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  } else if (weather === 'FOG') {
    const grad = ctx.createLinearGradient(0, VIEW.height * 0.18, 0, VIEW.height * 0.62);
    grad.addColorStop(0, 'rgba(225,232,238,0.55)');
    grad.addColorStop(1, 'rgba(225,232,238,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, VIEW.height * 0.18, VIEW.width, VIEW.height * 0.44);
  } else if (weather === 'DUST') {
    ctx.fillStyle = 'rgba(216,150,60,0.10)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}
