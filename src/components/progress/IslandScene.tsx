/**
 * The island from above, behind the pins on /progress. Drawn on the server, so a
 * phone is sent the finished picture. The scatter of trees and huts is seeded and
 * comes out the same every time.
 */
import { SPOTS, TRAIL } from "./spots";

type Point = [number, number];

const COAST: Point[] = [[92, 430], [104, 352], [168, 322], [232, 296], [300, 252], [380, 206], [452, 168], [522, 148], [604, 160], [684, 196], [748, 246], [812, 288], [872, 330], [912, 392], [928, 466], [912, 542], [872, 600], [796, 628], [720, 642], [626, 652], [578, 690], [548, 738], [484, 738], [452, 694], [384, 656], [262, 646], [172, 614], [112, 566], [80, 500]];
const PEAK: Point[] = [[404, 256], [452, 196], [522, 170], [602, 186], [646, 236], [606, 290], [522, 304], [440, 294]];
const LAKE: Point[] = [[332, 300], [372, 286], [414, 302], [418, 334], [384, 352], [342, 344]];
const ISLETS = [[175, 205, 74, 46], [55, 590, 48, 30], [950, 428, 44, 28], [850, 92, 34, 18], [962, 252, 26, 16], [70, 120, 30, 18], [64, 718, 40, 20], [712, 734, 30, 14], [380, 748, 24, 12], [960, 720, 22, 12], [285, 110, 20, 10]];
const BOATS = [[880, 690, -17], [130, 330, 149], [930, 170, 126], [300, 726, 11], [610, 92, 178], [24, 260, 80]];
const CAMPS: Point[] = [[330, 600], [712, 604], [210, 410], [846, 548], [560, 420]];

const n1 = (n: number) => Math.round(n * 10) / 10;

/** A smooth curve through the points. */
function smooth(pts: Point[], closed: boolean): string {
  const at = (i: number) =>
    closed ? pts[(i + pts.length) % pts.length] : pts[Math.max(0, Math.min(i, pts.length - 1))];
  let d = `M${n1(pts[0][0])} ${n1(pts[0][1])}`;
  for (let i = 0; i < (closed ? pts.length : pts.length - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const a = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const b = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${n1(a[0])} ${n1(a[1])} ${n1(b[0])} ${n1(b[1])} ${n1(p2[0])} ${n1(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

function shrink(pts: Point[], k: number): Point[] {
  const cx = pts.reduce((n, p) => n + p[0], 0) / pts.length;
  const cy = pts.reduce((n, p) => n + p[1], 0) / pts.length;
  return pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
}

const islet = (cx: number, cy: number, rx: number, ry: number) =>
  smooth(
    Array.from({ length: 14 }, (_, i): Point => {
      const a = (i / 14) * Math.PI * 2;
      return [cx + Math.cos(a) * rx * (0.9 + 0.2 * Math.sin(i * 2.3)), cy + Math.sin(a) * ry * (0.9 + 0.2 * Math.cos(i * 1.7))];
    }),
    true,
  );

function onLand(x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) {
    const [xi, yi] = COAST[i];
    const [xj, yj] = COAST[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const clearOfPins = (x: number, y: number, gap: number) =>
  Object.values(SPOTS).every(([sx, sy]) => (sx - x) ** 2 + (sy - y + 20) ** 2 > gap * gap);

/** Nothing grows in the lagoon. */
const inLagoon = (x: number, y: number) => ((x - 375) / 62) ** 2 + ((y - 322) / 50) ** 2 < 1;

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a * 48271) % 2147483647;
    return a / 2147483647;
  };
}

function scatter() {
  const rand = seeded(42);
  const trees: { x: number; y: number; r: number; dark: boolean }[] = [];
  for (let n = 0; n < 900 && trees.length < 90; n++) {
    const x = n1(100 + rand() * 820);
    const y = n1(160 + rand() * 570);
    const r = n1(4 + rand() * 4);
    const dark = rand() < 0.5;
    if (onLand(x, y) && !inLagoon(x, y) && clearOfPins(x, y, 58)) trees.push({ x, y, r, dark });
  }
  const huts: Point[] = [];
  for (const [cx, cy] of CAMPS) {
    for (let k = 0; k < 6; k++) {
      const x = n1(cx + (rand() - 0.5) * 44);
      const y = n1(cy + (rand() - 0.5) * 26);
      if (onLand(x, y) && clearOfPins(x, y, 46)) huts.push([x, y]);
    }
  }
  return { trees, huts };
}

const WHOLE = { filterUnits: "userSpaceOnUse", x: -200, y: -200, width: 1400, height: 1180 } as const;

function Relief({ id, freq, height }: { id: string; freq: string; height: number }) {
  return (
    <filter id={id} {...WHOLE}>
      <feTurbulence type="fractalNoise" baseFrequency={freq} numOctaves={5} seed={3} result="t" />
      <feDiffuseLighting in="t" surfaceScale={height} lightingColor="#fff8e8" result="l">
        <feDistantLight azimuth={225} elevation={50} />
      </feDiffuseLighting>
      <feComposite in="l" in2="SourceGraphic" operator="in" result="lc" />
      <feBlend in="SourceGraphic" in2="lc" mode="multiply" />
    </filter>
  );
}

function Land({ d, reef, beach, depth }: { d: string; reef: number; beach: number; depth: number }) {
  return (
    <g>
      <path d={d} fill="none" stroke="#2fc3c7" strokeWidth={reef * 2.2} opacity={0.35} filter="url(#pg-blur-l)" />
      <path d={d} fill="none" stroke="#7ff0dc" strokeWidth={reef} opacity={0.55} filter="url(#pg-blur-s)" />
      <g filter="url(#pg-coast)">
        <path d={d} transform={`translate(0,${depth})`} fill="#5c4a2c" />
        <path d={d} fill="#f3e3b8" stroke="#f3e3b8" strokeWidth={beach} />
        <path d={d} fill="url(#pg-land)" filter="url(#pg-relief)" />
      </g>
    </g>
  );
}

export function IslandScene() {
  const { trees, huts } = scatter();
  const trail = smooth(TRAIL.map((id) => SPOTS[id]), false);
  return (
    <g aria-hidden="true">
      <defs>
        <radialGradient id="pg-sea" cx="50%" cy="54%" r="70%">
          <stop offset="0" stopColor="#1fb0bf" />
          <stop offset=".42" stopColor="#0f7d98" />
          <stop offset=".75" stopColor="#0a4d6e" />
          <stop offset="1" stopColor="#06263c" />
        </radialGradient>
        <radialGradient id="pg-edge" cx="50%" cy="52%" r="72%">
          <stop offset=".7" stopColor="#120f0b" stopOpacity={0} />
          <stop offset="1" stopColor="#120f0b" stopOpacity={0.85} />
        </radialGradient>
        <linearGradient id="pg-warm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffb347" stopOpacity={0.28} />
          <stop offset=".6" stopColor="#ffb347" stopOpacity={0} />
        </linearGradient>
        <linearGradient id="pg-land" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#86b34f" />
          <stop offset=".5" stopColor="#5f9a3e" />
          <stop offset="1" stopColor="#3f7a33" />
        </linearGradient>
        <radialGradient id="pg-peak" cx="50%" cy="40%">
          <stop offset="0" stopColor="#c9b27a" />
          <stop offset=".45" stopColor="#8f8a4c" />
          <stop offset="1" stopColor="#567c38" />
        </radialGradient>
        <filter id="pg-coast" {...WHOLE}>
          <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves={3} seed={7} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={24} xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <Relief id="pg-relief" freq="0.022" height={3.2} />
        <Relief id="pg-relief-hi" freq="0.03" height={7} />
        <filter id="pg-blur-s" {...WHOLE}><feGaussianBlur stdDeviation={6} /></filter>
        <filter id="pg-blur-l" {...WHOLE}><feGaussianBlur stdDeviation={22} /></filter>
      </defs>

      <rect width={1000} height={780} fill="url(#pg-sea)" />
      {ISLETS.map(([x, y, rx, ry]) => (
        <Land key={`${x}-${y}`} d={islet(x, y, rx, ry)} reef={26} beach={8} depth={4} />
      ))}
      <path d="M118 556 84 578" stroke="#7a5a34" strokeWidth={7} strokeLinecap="round" />
      <Land d={smooth(COAST, true)} reef={60} beach={16} depth={10} />

      <g filter="url(#pg-coast)">
        <path d={smooth(PEAK, true)} fill="url(#pg-peak)" filter="url(#pg-relief-hi)" />
        {[0.74, 0.5, 0.28].map((k) => (
          <path key={k} d={smooth(shrink(PEAK, k), true)} fill="none" stroke="rgba(255,248,230,.28)" strokeWidth={1.4} />
        ))}
        <path d={smooth(LAKE, true)} fill="#2aa9b8" stroke="#e9d8a6" strokeWidth={6} />
        <path d={smooth(shrink(LAKE, 0.55), true)} fill="#1b7f99" />
      </g>

      {trees.map((t) => (
        <g key={`${t.x}-${t.y}`}>
          <circle cx={n1(t.x + 1.5)} cy={n1(t.y + 2)} r={t.r} fill="rgba(20,40,15,.35)" />
          <circle cx={t.x} cy={t.y} r={t.r} fill={t.dark ? "#3d6e2c" : "#4c8233"} />
          <circle cx={n1(t.x - t.r * 0.3)} cy={n1(t.y - t.r * 0.3)} r={n1(t.r * 0.45)} fill="#7fb04e" opacity={0.7} />
        </g>
      ))}
      {huts.map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x},${y})`}>
          <path d="M-6 0 0 3 6 0V-6L0-3-6-6Z" fill="#b98e5a" />
          <path d="M-7-6 0-10 7-6 0-2.5Z" fill="#f1e2bf" />
        </g>
      ))}
      {BOATS.map(([x, y, turn]) => (
        <g key={`${x}-${y}`} transform={`translate(${x},${y}) rotate(${turn})`}>
          <path d="M-6 0-58-14M-6 0-58 14" fill="none" stroke="#e8fbff" strokeWidth={2.2} opacity={0.45} strokeLinecap="round" />
          <path d="M8 0C4-5-6-5-8-4V4C-6 5 4 5 8 0Z" fill="#fff" />
        </g>
      ))}
      <rect width={1000} height={780} fill="url(#pg-warm)" />
      <rect width={1000} height={780} fill="url(#pg-edge)" />

      <path d={trail} fill="none" stroke="rgba(30,22,10,.45)" strokeWidth={7} strokeLinecap="round" />
      <path d={trail} fill="none" stroke="#fff4d6" strokeWidth={3.2} strokeDasharray="2 9" strokeLinecap="round" />
    </g>
  );
}
