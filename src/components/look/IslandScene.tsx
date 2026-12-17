/**
 * The island from above. Only a picture, with no sea of its own, so it can be
 * moved about over the page's. Drawn on the server, because nothing in it changes.
 */
import {
  blob,
  circles,
  coastline,
  scatterTrees,
  toPath,
  trail,
  type IslandLayout,
  type Point,
} from "./islandShape";

function Land({ shape, reef, land }: { shape: string; reef: number; land: string }) {
  return (
    <>
      {/* Shallows, lighter the closer they get to the sand. */}
      {[
        [2, 0.16],
        [1.35, 0.2],
        [0.75, 0.3],
      ].map(([k, opacity]) => (
        <path key={k} d={shape} fill="none" stroke="#4fd6cf" strokeWidth={reef * k} strokeLinejoin="round" opacity={opacity} />
      ))}
      <path d={shape} transform="translate(0 7)" fill="#4a3a20" stroke="#4a3a20" strokeWidth="9" strokeLinejoin="round" opacity="0.75" />
      <path d={shape} fill="#f3e3b8" stroke="#f3e3b8" strokeWidth="10" strokeLinejoin="round" />
      <path d={shape} fill={land} stroke="#c9c07a" strokeWidth="1.5" />
    </>
  );
}

function Boat({ x, y, angle }: { x: number; y: number; angle: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${Math.round(angle * 57.3)})`}>
      <path d="M-6 0L-46 -10M-6 0L-46 10M-6 0L-26 0" stroke="#e8fbff" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
      <path d="M9 0C5 -5 -6 -5 -8 -4L-8 4C-6 5 5 5 9 0Z" fill="#fff" />
    </g>
  );
}

function Hut({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-7 0L0 3.5L7 0L7 -6L0 -3L-7 -6Z" fill="#a87c49" />
      <path d="M-9 -6L0 -12L9 -6L0 -1.5Z" fill="#f1e2bf" />
    </g>
  );
}

function Flag({ x, y, colour }: { x: number; y: number; colour: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 0V-26" stroke="#2a1d0e" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M0 -26L17 -21L0 -15Z" fill={colour} />
    </g>
  );
}

function Torch({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cy="-15" r="13" fill="#ffb347" opacity="0.28" />
      <path d="M0 0V-12" stroke="#2a1d0e" strokeWidth="3" strokeLinecap="round" />
      <path className="flame-lit" style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }} d="M0 -10C-6 -14 -5 -20 0 -27C5 -20 6 -14 0 -10Z" fill="#ffc142" />
    </g>
  );
}

const around = ([x, y]: Point, spots: Point[]): Point[] => spots.map(([dx, dy]) => [x + dx, y + dy]);

export function IslandScene({ layout }: { layout: IslandLayout }) {
  const id = (name: string) => `look-${layout.id}-${name}`;
  const coast = coastline(layout);
  const path = trail(layout);
  const coastPath = toPath(coast);
  const trailPath = toPath(path, false);
  const trees = scatterTrees(layout, coast, path);
  const [hx, hy, hrx, hry] = layout.hill;
  const [lx, ly, lrx, lry] = layout.lagoon;
  const { spots } = layout;

  return (
    <svg viewBox={`0 0 ${layout.width} ${layout.height}`} className="block h-auto w-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={id("land")} x1="0" y1="0" x2="0.5" y2="1">
          <stop offset="0" stopColor="#86b34f" />
          <stop offset="0.5" stopColor="#5f9a3e" />
          <stop offset="1" stopColor="#3f7a33" />
        </linearGradient>
        <radialGradient id={id("hill")} cx="45%" cy="35%">
          <stop offset="0" stopColor="#d6bf86" />
          <stop offset="0.55" stopColor="#9a9450" />
          <stop offset="1" stopColor="#6a8c3f" />
        </radialGradient>
        <linearGradient id={id("warm")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffb347" stopOpacity="0.26" />
          <stop offset="0.7" stopColor="#ffb347" stopOpacity="0" />
          <stop offset="1" stopColor="#120f0b" stopOpacity="0.28" />
        </linearGradient>
        <clipPath id={id("clip")}>
          <path d={coastPath} />
        </clipPath>
      </defs>

      {layout.islets.map((islet, i) => (
        <Land key={i} shape={toPath(blob(islet, i + 1))} reef={18} land={`url(#${id("land")})`} />
      ))}
      <Land shape={toPath(blob(layout.exile, 2.4))} reef={30} land="#7d8f4a" />
      <Land shape={coastPath} reef={42} land={`url(#${id("land")})`} />

      <path d={`M${layout.jetty[0].join(" ")}L${layout.jetty[1].join(" ")}`} stroke="#7a5a34" strokeWidth="8" strokeLinecap="round" />

      {/* Light and shade across the ground, kept to the land. */}
      <g clipPath={`url(#${id("clip")})`}>
        {layout.coast
          .filter((_, i) => i % 2 === 0)
          .map(([x, y], i) => (
            <path
              key={i}
              d={toPath(blob([x * 0.72 + layout.width * 0.14, y, 70 + (i % 3) * 18, 44 + (i % 4) * 9], i))}
              fill={i % 2 ? "#2f6328" : "#9cc25f"}
              opacity="0.16"
            />
          ))}
        <rect width={layout.width} height={layout.height} fill={`url(#${id("warm")})`} />
      </g>

      <path d={toPath(blob([hx, hy + 6, hrx * 1.12, hry * 1.14], 3))} fill="#3c6a2a" opacity="0.45" />
      <path d={toPath(blob([hx, hy, hrx, hry], 3))} fill={`url(#${id("hill")})`} />
      {[0.78, 0.56, 0.34].map((k) => (
        <path key={k} d={toPath(blob([hx, hy - (1 - k) * 8, hrx * k, hry * k], 3))} fill="none" stroke="#fff8e6" strokeWidth="1.2" opacity="0.3" />
      ))}

      <path d={toPath(blob([lx, ly, lrx * 1.14, lry * 1.2], 5))} fill="#e9d8a6" />
      <path d={toPath(blob([lx, ly, lrx, lry], 5))} fill="#2aa9b8" />
      <path d={toPath(blob([lx, ly + 2, lrx * 0.55, lry * 0.5], 5))} fill="#1b7f99" />

      <path d={circles(trees.map((t) => ({ ...t, x: t.x + 2, y: t.y + 3 })))} fill="#14280f" opacity="0.35" />
      <path d={circles(trees.filter((t) => !t.light))} fill="#376728" />
      <path d={circles(trees.filter((t) => t.light))} fill="#4c8233" />
      <path d={circles(trees.map((t) => ({ x: t.x - t.r * 0.3, y: t.y - t.r * 0.3, r: t.r * 0.45 })))} fill="#8dbb57" opacity="0.65" />

      <path d={trailPath} fill="none" stroke="#1e160a" strokeWidth="8" strokeLinecap="round" opacity="0.35" />
      <path d={trailPath} fill="none" stroke="#fff4d6" strokeWidth="4" strokeDasharray="1 10" strokeLinecap="round" />

      {around(spots.chats, [[-48, -22], [-34, 46], [44, -40]]).map(([x, y]) => (
        <Hut key={`${x}-${y}`} x={x} y={y} />
      ))}
      <Flag x={spots.tribes[0] - 46} y={spots.tribes[1] - 18} colour="#ff7417" />
      <Flag x={spots.tribes[0] - 36} y={spots.tribes[1] + 52} colour="#2aa9b8" />
      {around(spots.council, [[-46, -22], [-46, 34], [46, -30]]).map(([x, y]) => (
        <Torch key={`${x}-${y}`} x={x} y={y} />
      ))}
      <Torch x={spots.finale[0] - 46} y={spots.finale[1] - 26} />
      <Torch x={spots.finale[0] + 46} y={spots.finale[1] - 26} />

      {layout.boats.map(([x, y, angle]) => (
        <Boat key={`${x}-${y}`} x={x} y={y} angle={angle} />
      ))}
    </svg>
  );
}
