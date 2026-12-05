/**
 * Draws the TeamIsland torch mark as PNGs, with no image library.
 * Placeholder art until the real island artwork lands: run `npm run icons`
 * after changing it.
 */
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";

const NIGHT = [18, 15, 11];
const POLE = [176, 122, 60];
const FIRE = [255, 116, 23];
const GOLD = [255, 193, 66];
const HOT = [255, 243, 176];

function crc32(buf) {
  let c = ~0;
  for (const byte of buf) {
    c ^= byte;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // no filter
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

/** Supersampled so the curves do not look like a staircase. */
function drawIcon(size, { circleBackground }) {
  const ss = 3;
  const w = size * ss;
  const out = Buffer.alloc(size * size * 4);
  const acc = new Float64Array(size * size * 4);

  const cx = w / 2;
  const flameTop = w * 0.12;
  const flameBottom = w * 0.6;
  const flameH = flameBottom - flameTop;
  const flameR = w * 0.2;
  const poleW = w * 0.075;
  const poleTop = w * 0.56;
  const poleBottom = w * 0.9;
  const collarH = w * 0.045;
  const bgR = w * 0.5;

  /**
   * Teardrop: sharp at the tip, widest about two thirds down, closed at the base.
   * sin(pi * u^1.6) gets there with one line.
   */
  const halfWidth = (u) => (u <= 0 || u >= 1 ? 0 : flameR * Math.sin(Math.PI * Math.pow(u, 1.6)));
  /** A slight lean, so it reads as fire rather than a balloon. */
  const lean = (u) => Math.sin(u * Math.PI) * w * 0.012;

  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      let colour = null;
      let alpha = 0;

      const inBg = circleBackground ? (x - cx) ** 2 + (y - w / 2) ** 2 <= bgR ** 2 : true;
      if (inBg) {
        colour = NIGHT;
        alpha = 1;
      }

      if (inBg && y >= poleTop && y <= poleBottom && Math.abs(x - cx) <= poleW / 2) {
        colour = mix(POLE, [90, 60, 28], (x - (cx - poleW / 2)) / poleW);
        alpha = 1;
      }
      if (inBg && y >= poleTop - collarH && y <= poleTop && Math.abs(x - cx) <= poleW * 1.7) {
        colour = [74, 48, 21];
        alpha = 1;
      }

      const u = (y - flameTop) / flameH;
      if (u > 0 && u < 1) {
        const hw = halfWidth(u);
        const dx = x - (cx + lean(u));
        if (hw > 0 && Math.abs(dx) <= hw) {
          const rel = Math.abs(dx) / hw; // 0 at the spine, 1 at the edge
          const vf = 1 - Math.min(1, Math.abs(u - 0.68) / 0.68);
          const heat = Math.max(0, Math.min(1, (1 - rel) * 0.72 + vf * 0.28));
          colour = heat > 0.68 ? mix(GOLD, HOT, (heat - 0.68) / 0.32) : mix(FIRE, GOLD, heat / 0.68);
          alpha = 1;
        }
      }

      if (!alpha) continue;
      const px = Math.floor(x / ss);
      const py = Math.floor(y / ss);
      const i = (py * size + px) * 4;
      acc[i] += colour[0];
      acc[i + 1] += colour[1];
      acc[i + 2] += colour[2];
      acc[i + 3] += 255;
    }
  }

  const samples = ss * ss;
  for (let i = 0; i < size * size * 4; i += 4) {
    const a = acc[i + 3] / samples;
    const cover = a / 255 || 1;
    out[i] = Math.round(acc[i] / samples / cover);
    out[i + 1] = Math.round(acc[i + 1] / samples / cover);
    out[i + 2] = Math.round(acc[i + 2] / samples / cover);
    out[i + 3] = Math.round(a);
  }
  return png(size, size, out);
}

mkdirSync("public/icons", { recursive: true });
const targets = [
  ["public/icons/icon-192.png", 192, { circleBackground: false }],
  ["public/icons/icon-512.png", 512, { circleBackground: false }],
  ["public/icons/maskable-512.png", 512, { circleBackground: false }],
  ["public/icons/apple-touch-icon.png", 180, { circleBackground: false }],
  ["public/icons/favicon-48.png", 48, { circleBackground: true }],
];
for (const [path, size, opts] of targets) {
  writeFileSync(path, drawIcon(size, opts));
  console.log("wrote", path, size + "px");
}
