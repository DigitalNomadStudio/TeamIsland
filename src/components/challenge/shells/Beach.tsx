import type { Find } from "@/modules/challenge-engine";
import { Shell } from "./Shell";

/** Where you can dig, in per cent of the picture, nearer ones bigger. */
export const SPOTS: { x: number; y: number; size: number }[] = [
  ...[[14, 44], [33, 42], [52, 45], [70, 42], [88, 45]].map(([x, y]) => ({ x, y, size: 11 })),
  ...[[23, 53], [43, 55], [63, 53], [82, 55]].map(([x, y]) => ({ x, y, size: 13 })),
  ...[[12, 64], [32, 65], [53, 65], [73, 64], [90, 66]].map(([x, y]) => ({ x, y, size: 14.5 })),
  ...[[21, 76], [43, 77], [64, 75], [84, 78]].map(([x, y]) => ({ x, y, size: 16.5 })),
  ...[[12, 88], [35, 90], [58, 89], [80, 91]].map(([x, y]) => ({ x, y, size: 18 })),
];

/** The front page's island at dusk, from down on the sand. */
function Shore() {
  return (
    <svg viewBox="0 0 360 480" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <linearGradient id="shore-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b1630" />
          <stop offset=".5" stopColor="#b8461c" />
          <stop offset="1" stopColor="#ffb347" />
        </linearGradient>
        <linearGradient id="shore-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9773a" />
          <stop offset="1" stopColor="#27303f" />
        </linearGradient>
        <linearGradient id="shore-sand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a5f3a" />
          <stop offset=".3" stopColor="#b5824e" />
          <stop offset="1" stopColor="#5d3c22" />
        </linearGradient>
        <radialGradient id="shore-glow">
          <stop offset="0" stopColor="#ffd36b" stopOpacity=".75" />
          <stop offset="1" stopColor="#ff7417" stopOpacity="0" />
        </radialGradient>
        <g id="shore-palm" fill="#120d08">
          <path d="M0 0 C 10 -80 30 -160 60 -230" stroke="#120d08" strokeWidth="13" fill="none" strokeLinecap="round" />
          <g transform="translate(60 -230)">
            <path d="M0 0 C-60 -30 -120 -10 -160 30 C-100 0 -50 5 0 0Z" />
            <path d="M0 0 C60 -40 130 -20 170 20 C110 -5 50 0 0 0Z" />
            <path d="M0 0 C-20 -60 -80 -90 -120 -90 C-70 -60 -30 -40 0 0Z" />
            <path d="M0 0 C30 -60 90 -80 130 -70 C80 -50 40 -30 0 0Z" />
            <path d="M0 0 C-10 40 -50 90 -90 110 C-50 70 -25 35 0 0Z" />
            <path d="M0 0 C20 40 70 70 110 80 C60 40 30 20 0 0Z" />
          </g>
        </g>
        <g id="shore-torch">
          <ellipse cx="0" cy="66" rx="46" ry="14" fill="url(#shore-glow)" opacity=".7" />
          <circle r="38" cy="-12" fill="url(#shore-glow)" />
          <path d="M-2.5 -4 H2.5 V68 H-2.5Z M-7 -6 H7 L5 5 H-5Z" fill="#0d0905" />
          <g className="flame-lit" style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
            <path d="M0 -36 C8 -22 10 -12 0 -4 C-10 -12 -8 -22 0 -36Z" fill="#ff7417" />
            <path d="M0 -26 C5 -18 6 -11 0 -5 C-6 -11 -5 -18 0 -26Z" fill="#fff1b0" />
          </g>
        </g>
      </defs>
      <rect width="360" height="130" fill="url(#shore-sky)" />
      <circle cx="226" cy="112" r="60" fill="url(#shore-glow)" />
      <circle cx="226" cy="108" r="24" fill="#ffd36b" />
      <rect y="116" width="360" height="70" fill="url(#shore-sea)" />
      <path d="M0 118 C20 92 62 88 92 102 C112 96 134 104 146 118Z" fill="#241a14" />
      <use href="#shore-palm" transform="translate(54 98) scale(.14)" />
      <use href="#shore-palm" transform="translate(84 102) scale(.11) scale(-1 1)" />
      <g className="sea-glint" stroke="#ffe0a0" strokeLinecap="round" strokeWidth="2">
        <path d="M206 124 H246 M214 132 H240 M198 141 H254 M220 150 H238 M208 159 H246" opacity=".75" />
        <path d="M20 138 H48 M92 148 H122 M300 134 H326 M286 156 H310 M40 162 H60" opacity=".25" />
      </g>
      <path d="M0 176 C60 162 120 182 180 172 C240 162 300 180 360 168 V480 H0Z" fill="#4c3421" />
      <path className="sea-wash" d="M0 174 C60 160 120 180 180 170 C240 160 300 178 360 166" fill="none" stroke="#ffe9c4" strokeWidth="4" opacity=".75" strokeLinecap="round" />
      <path d="M0 184 C60 170 120 190 180 180 C240 170 300 188 360 176 V480 H0Z" fill="url(#shore-sand)" />
      <g fill="#3d2614" opacity=".22">
        <path d="M0 252 Q90 238 180 250 T360 246 V250 Q270 252 180 255 T0 258Z" />
        <path d="M0 322 Q90 334 180 320 T360 328 V333 Q270 328 180 326 T0 330Z" />
        <path d="M0 404 Q90 390 180 402 T360 396 V402 Q270 404 180 408 T0 411Z" />
      </g>
      <use href="#shore-palm" transform="translate(-16 238) scale(.72)" />
      <use href="#shore-palm" transform="translate(380 226) scale(.6) scale(-1 1)" />
      <use href="#shore-torch" transform="translate(20 206)" />
      <use href="#shore-torch" transform="translate(338 206)" />
    </svg>
  );
}

function Mound() {
  return (
    <svg viewBox="0 0 60 40" className="w-full" aria-hidden>
      <ellipse cx="32" cy="27" rx="26" ry="10" fill="#2c1a0c" opacity=".45" />
      <path d="M4 26 C10 12 22 7 31 7 C42 7 51 14 56 26 C46 33 14 33 4 26Z" fill="#c7935a" />
      <path d="M10 23 C16 13 24 9 31 9 C36 9 41 11 45 15 C34 13 20 15 10 23Z" fill="#f0c88c" opacity=".85" />
      <path d="M18 25 q4 -3 8 0 M34 22 q4 -3 8 0 M28 29 q4 -2 8 0" stroke="#7e5430" strokeWidth="1.4" fill="none" strokeLinecap="round" opacity=".6" />
    </svg>
  );
}

function Hole({ yours }: { yours: boolean }) {
  return (
    <svg viewBox="0 0 60 40" className="w-full" aria-hidden>
      <path d="M3 24 C8 12 20 9 30 9 C42 9 53 13 57 24 C50 36 12 37 3 24Z" fill={yours ? "#cf9d63" : "#95683f"} />
      <ellipse cx="30" cy="23" rx="20" ry="8.5" fill="#1a0f07" />
      <path d="M11 21 Q30 12 49 21" fill="none" stroke="#000" strokeWidth="2" opacity=".5" />
    </svg>
  );
}

const GRAINS = [-44, -30, -18, -6, 8, 20, 32, 46];

/**
 * The beach, drawn. The hunt and its "Show me" both use it. Other people are digging it up at
 * the same time, so some of it is holes already.
 */
export function Beach({
  yours,
  others,
  digging,
  find,
  onDig,
}: {
  yours: number[];
  others: number[];
  /** Where the sand is flying. */
  digging?: number;
  /** What has just come up out of your last hole. */
  find?: Find;
  onDig?: (spot: number) => void;
}) {
  const last = yours[yours.length - 1];
  return (
    <div className="relative isolate aspect-3/4 w-full overflow-hidden rounded-2xl border border-edge">
      <Shore />
      {SPOTS.map(({ x, y, size }, spot) => {
        const mine = yours.includes(spot);
        const open = mine || others.includes(spot);
        const style = { left: `${x}%`, top: `${y}%`, width: `${size}%` };
        const inside = (
          <>
            {open ? <Hole yours={mine} /> : <Mound />}
            {digging === spot
              ? GRAINS.map((dx, i) => (
                  <span
                    key={dx}
                    className="sand-grain"
                    style={{ "--dx": `${dx}px`, "--dy": `${-46 - ((i * 23) % 44)}px`, animationDelay: `${(i % 4) * 70}ms` } as React.CSSProperties}
                  />
                ))
              : null}
          </>
        );
        const look = "absolute block -translate-x-1/2 -translate-y-1/2";
        return onDig && !open ? (
          <button
            key={spot}
            type="button"
            onClick={() => onDig(spot)}
            aria-label={`Dig here, spot ${spot + 1}`}
            className={`press touch-manipulation ${look} ${digging === spot ? "sand-shake" : ""}`}
            style={style}
          >
            {/* A thumb-sized target, however small it's drawn. */}
            <span className="absolute -inset-x-1.5 -inset-y-3" />
            {inside}
          </button>
        ) : (
          <span key={spot} className={look} style={style}>
            {inside}
          </span>
        );
      })}
      {find && last !== undefined && find.kind !== "nothing" ? (
        <span
          key={yours.length}
          className="pointer-events-none absolute z-10 w-24 -translate-x-1/2 -translate-y-full"
          style={{ left: `${Math.min(82, Math.max(18, SPOTS[last].x))}%`, top: `${SPOTS[last].y + 1}%` }}
        >
          <span className="find-up flex flex-col items-center">
            {find.kind === "junk" ? (
              <span className="text-5xl drop-shadow-lg" aria-hidden>
                {find.picture}
              </span>
            ) : (
              <>
                <Shell shade={yours.length} className="w-22 drop-shadow-xl" />
                <span className="relative -mt-2 rounded-md border border-ink bg-sand px-2 text-sm font-bold text-ink shadow-md">
                  {find.kind === "theirs" ? find.name : "YOU"}
                </span>
              </>
            )}
          </span>
        </span>
      ) : null}
    </div>
  );
}
