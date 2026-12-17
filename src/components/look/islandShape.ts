/**
 * The shape of the island, worked out rather than drawn by hand: a coast from a
 * handful of points, roughened so it reads as a coast, with trees scattered
 * clear of the trail and the landmarks.
 *
 * One island, whatever it is seen on. A phone sees less of it at a time and moves
 * round it. A long thin one was drawn for phones and dropped on 17 December 2026:
 * Les's call, it did not look like an island.
 *
 * Everything is seeded and no filters are used, so it is the same picture every
 * time and a phone can scroll it without working hard.
 */
import type { TourStopId } from "@/modules/guide";

export type Point = [number, number];

export interface IslandLayout {
  width: number;
  height: number;
  coast: Point[];
  /** Exile Island, and the specks around it. x, y, and the two radii. */
  exile: [number, number, number, number];
  islets: [number, number, number, number][];
  hill: [number, number, number, number];
  lagoon: [number, number, number, number];
  boats: [number, number, number][];
  jetty: [Point, Point];
  trees: number;
  spots: Record<TourStopId, Point>;
}

export const TRAIL_ORDER: TourStopId[] = [
  "setup",
  "invites",
  "host",
  "tribes",
  "challenges",
  "chats",
  "bunker",
  "council",
  "exile",
  "finale",
];

export const ISLAND: IslandLayout = {
  width: 1000,
  height: 640,
  coast: [
    [58, 400], [78, 318], [132, 236], [206, 168], [292, 104], [392, 70], [498, 84], [592, 104], [690, 122], [752, 190],
    [764, 280], [752, 356], [800, 416], [872, 468], [884, 552], [810, 600], [700, 590], [604, 596], [500, 604], [392, 590],
    [292, 560], [196, 540], [108, 500],
  ],
  exile: [890, 240, 72, 54],
  islets: [[930, 88, 34, 16], [44, 150, 30, 16], [60, 580, 36, 16], [960, 400, 24, 12], [150, 70, 22, 11]],
  hill: [380, 160, 96, 60],
  lagoon: [548, 300, 50, 26],
  boats: [[952, 520, 2.6], [130, 130, 0.5], [820, 70, 2.9], [30, 270, 1.4]],
  jetty: [[84, 440], [34, 462]],
  trees: 380,
  spots: {
    setup: [134, 408],
    invites: [232, 262],
    host: [380, 158],
    tribes: [318, 448],
    challenges: [462, 480],
    chats: [470, 316],
    bunker: [626, 190],
    council: [650, 418],
    exile: [890, 232],
    finale: [800, 496],
  },
};

/** A small seeded generator, so the same island comes out every time. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function spline(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const at = (i: 0 | 1) =>
    0.5 *
    (2 * p1[i] +
      (p2[i] - p0[i]) * t +
      (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t * t +
      (3 * p1[i] - p0[i] - 3 * p2[i] + p3[i]) * t * t * t);
  return [at(0), at(1)];
}

/** A closed curve through the points, sampled finely. */
function closedCurve(points: Point[], steps = 14): Point[] {
  const n = points.length;
  return points.flatMap((p, i) =>
    Array.from({ length: steps }, (_, k) =>
      spline(points[(i - 1 + n) % n], p, points[(i + 1) % n], points[(i + 2) % n], k / steps),
    ),
  );
}

/** Push a smooth edge in and out by a few units, the way a real coast wanders. */
function roughen(points: Point[], amount: number, phase: number): Point[] {
  const n = points.length;
  return points.map(([x, y], i) => {
    const [ax, ay] = points[(i - 1 + n) % n];
    const [bx, by] = points[(i + 1) % n];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const a = (i / n) * Math.PI * 2;
    const push =
      amount *
      (0.5 * Math.sin(a * 23 + phase) + 0.32 * Math.sin(a * 41 + phase * 2.1) + 0.22 * Math.sin(a * 67 + phase * 3.7));
    return [x + (-(by - ay) / len) * push, y + ((bx - ax) / len) * push];
  });
}

/** An ellipse that has had a hard life. */
export function blob([cx, cy, rx, ry]: [number, number, number, number], phase = 1): Point[] {
  return Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    const k = 1 + 0.08 * Math.sin(a * 3 + phase) + 0.05 * Math.sin(a * 7 + phase * 2);
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
  });
}

export function coastline(layout: IslandLayout): Point[] {
  return roughen(closedCurve(layout.coast), 8, 1.7);
}

export function toPath(points: Point[], close = true): string {
  return `M${points.map(([x, y]) => `${r1(x)} ${r1(y)}`).join("L")}${close ? "Z" : ""}`;
}

/** The trail, as points, wandering from one stop to the next. */
export function trail(layout: IslandLayout): Point[] {
  const stops = TRAIL_ORDER.map((id) => layout.spots[id]);
  const steps = 24;
  return stops.slice(0, -1).flatMap((a, i) => {
    const b = stops[i + 1];
    return Array.from({ length: steps + (i === stops.length - 2 ? 1 : 0) }, (_, k) =>
      spline(stops[i - 1] ?? a, a, b, stops[i + 2] ?? b, k / steps),
    );
  });
}

export function inside([x, y]: Point, shape: Point[]): boolean {
  let hit = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [xi, yi] = shape[i];
    const [xj, yj] = shape[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

export interface Tree {
  x: number;
  y: number;
  r: number;
  light: boolean;
}

/** Trees on the land, bunched into clumps, clear of everything worth seeing. */
export function scatterTrees(layout: IslandLayout, coast: Point[], path: Point[]): Tree[] {
  const rand = seeded(42);
  const far = (x: number, y: number, [px, py]: Point, gap: number) => (px - x) ** 2 + (py - y) ** 2 > gap * gap;
  const inRing = (x: number, y: number, [cx, cy, rx, ry]: [number, number, number, number], k: number) =>
    ((x - cx) / (rx * k)) ** 2 + ((y - cy) / (ry * k)) ** 2 < 1;
  const trees: Tree[] = [];
  for (let n = 0; n < 6000 && trees.length < layout.trees; n++) {
    const x = rand() * layout.width;
    const y = rand() * layout.height;
    // Thicker in some places than others, so it reads as bush and not as dots.
    const clump = Math.sin(x / 31) + Math.sin(y / 37 + 1) + Math.sin((x + y) / 53);
    if (clump < rand() * 2 - 1) continue;
    const r = 4.5 + rand() * 4.5;
    if (!inside([x, y], coast)) continue;
    // A bit of beach between the bush and the water.
    if (![[14, 0], [-14, 0], [0, 14], [0, -14]].every(([dx, dy]) => inside([x + dx, y + dy], coast))) continue;
    if (inRing(x, y, layout.lagoon, 1.35) || inRing(x, y, layout.hill, 0.9)) continue;
    if (!path.every((p) => far(x, y, p, 15))) continue;
    if (!Object.values(layout.spots).every((p) => far(x, y, p, 44))) continue;
    trees.push({ x, y, r, light: rand() < 0.45 });
  }
  return trees.sort((a, b) => a.y - b.y);
}

/** Many circles as one path, so a few hundred trees cost a phone three shapes. */
export function circles(list: { x: number; y: number; r: number }[]): string {
  return list
    .map(({ x, y, r }) => `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0`)
    .join("");
}
