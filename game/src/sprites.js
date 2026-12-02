// Painted art: the hero bajaj, the Jakarta skyline and the props strip are
// paintings, loaded as images and cut out in code. The magenta (#FF00FF)
// background is removed by flood fill from the image edges, so magenta inside
// the bajaj's windows stays painted and the windows never turn into holes.
// Rivals reuse the same hero painting, re-tinted per racer in code.
import { VIEW } from './config.js';

// Crop boxes in the props strip (fractions of the strip), measured from the
// painting itself: warung, palm, angkot, finish gantry.
const PROP_CROPS = {
  warung: { x: 0.012, y: 0.24, w: 0.35, h: 0.74 },
  palm: { x: 0.345, y: 0.01, w: 0.27, h: 0.965 },
  angkot: { x: 0.58, y: 0.36, w: 0.2, h: 0.57 },
  gapura: { x: 0.785, y: 0.18, w: 0.2, h: 0.745 },
};

function isMagenta(r, g, b) {
  return r > 200 && g < 115 && b > 175;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`cannot load ${src}`));
    img.src = src;
  });
}

/**
 * Flood-fill the magenta background away from the edges of `img`, returning a
 * canvas with real transparency. Only magenta connected to an edge is removed.
 */
export function keyOutMagenta(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  const w = canvas.width;
  const h = canvas.height;
  const seen = new Uint8Array(w * h);
  const stack = [];
  const at = (x, y) => (y * w + x) * 4;
  // Seed from every edge pixel that is magenta.
  for (let x = 0; x < w; x += 1) {
    for (const y of [0, h - 1]) {
      const i = at(x, y);
      if (isMagenta(px[i], px[i + 1], px[i + 2]) && !seen[y * w + x]) {
        seen[y * w + x] = 1;
        stack.push(y * w + x);
      }
    }
  }
  for (let y = 0; y < h; y += 1) {
    for (const x of [0, w - 1]) {
      const i = at(x, y);
      if (isMagenta(px[i], px[i + 1], px[i + 2]) && !seen[y * w + x]) {
        seen[y * w + x] = 1;
        stack.push(y * w + x);
      }
    }
  }
  while (stack.length > 0) {
    const p = stack.pop();
    const i = p * 4;
    px[i + 3] = 0;
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0 && !seen[p - 1] && isMagenta(px[i - 4], px[i - 3], px[i - 2])) { seen[p - 1] = 1; stack.push(p - 1); }
    if (x < w - 1 && !seen[p + 1] && isMagenta(px[i + 4], px[i + 5], px[i + 6])) { seen[p + 1] = 1; stack.push(p + 1); }
    if (y > 0 && !seen[p - w] && isMagenta(px[i - w * 4], px[i - w * 4 + 1], px[i - w * 4 + 2])) { seen[p - w] = 1; stack.push(p - w); }
    if (y < h - 1 && !seen[p + w] && isMagenta(px[i + w * 4], px[i + w * 4 + 1], px[i + w * 4 + 2])) { seen[p + w] = 1; stack.push(p + w); }
  }
  // Defringe: pinkish pixels touching a cleared pixel go transparent too.
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = at(x, y);
      if (px[i + 3] === 0) continue;
      const r = px[i];
      const g = px[i + 1];
      const b = px[i + 2];
      if (r > 170 && b > 140 && r > g + 45 && b > g + 30) {
        const neighboursClear =
          (x > 0 && px[i - 4 + 3] === 0) || (x < w - 1 && px[i + 4 + 3] === 0) ||
          (y > 0 && px[i - w * 4 + 3] === 0) || (y < h - 1 && px[i + w * 4 + 3] === 0);
        if (neighboursClear) px[i + 3] = 0;
      }
    }
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}

/** Crop one prop out of the keyed strip and trim its transparent border. */
function cropProp(stripCanvas, rect) {
  const sx = Math.floor(rect.x * stripCanvas.width);
  const sy = Math.floor(rect.y * stripCanvas.height);
  const sw = Math.floor(rect.w * stripCanvas.width);
  const sh = Math.floor(rect.h * stripCanvas.height);
  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(stripCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
  return trimCanvas(canvas);
}

function trimCanvas(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let minX = canvas.width;
  let minY = canvas.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      if (data[(y * canvas.width + x) * 4 + 3] > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return canvas;
  const pad = 3;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(canvas.width - 1, maxX + pad);
  maxY = Math.min(canvas.height - 1, maxY + pad);
  const out = document.createElement('canvas');
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext('2d').drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/** Re-tint the hero painting for a rival: hue-rotate the whole cut-out. */
function tintCanvas(source, hueDegrees) {
  if (!hueDegrees) return source;
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext('2d');
  ctx.filter = `hue-rotate(${hueDegrees}deg) saturate(1.1)`;
  ctx.drawImage(source, 0, 0);
  return canvas;
}

export async function loadSprites() {
  const [heroImg, skyImg, stripImg] = await Promise.all([
    loadImage('assets/bajaj-hero.png'),
    loadImage('assets/jakarta-skyline.jpg'),
    loadImage('assets/props-strip.png'),
  ]);
  const hero = trimCanvas(keyOutMagenta(heroImg));
  const strip = keyOutMagenta(stripImg);
  const props = {};
  for (const [name, rect] of Object.entries(PROP_CROPS)) {
    props[name] = cropProp(strip, rect);
  }
  // The skyline is a calm, hazy backdrop painting: dim it so the vivid bajaj
  // is always the brightest thing in the frame. It is built 2560 wide as a
  // mirror tile (the painting, then itself flipped), so it can scroll with
  // the road's bends without a visible seam.
  const sky = document.createElement('canvas');
  sky.width = VIEW.width * 2;
  sky.height = 320;
  const sctx = sky.getContext('2d');
  sctx.filter = 'brightness(0.92) saturate(0.85)';
  sctx.drawImage(skyImg, 0, 0, VIEW.width, 320);
  sctx.save();
  sctx.translate(VIEW.width * 2, 0);
  sctx.scale(-1, 1);
  sctx.drawImage(skyImg, 0, 0, VIEW.width, 320);
  sctx.restore();
  return {
    hero,
    sky,
    props,
    tinted: (hue) => tintCanvas(hero, hue),
  };
}
