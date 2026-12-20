/** The shells and the bandanas in them, drawn. Numbers are rounded so the server and the phone agree. */
import type { BandanaColour } from "@/modules/challenge-engine";

const RIBS = 9;
const SPREAD = 78;
const round = (n: number) => Math.round(n * 10) / 10;

/** A point on the fan, from the hinge: 0 is one side and 1 is the other. */
function at(along: number, reach: number): [number, number] {
  const turn = ((along * 2 - 1) * SPREAD * Math.PI) / 180;
  return [round(60 + Math.sin(turn) * reach), round(96 - Math.cos(turn) * reach)];
}

const EDGE = Array.from({ length: RIBS + 1 }, (_, i) => at(i / RIBS, 78));
const FAN = `M52 96 L${EDGE[0].join(" ")} ${EDGE.slice(1)
  .map((p, i) => `Q${at((i + 0.5) / RIBS, 91).join(" ")} ${p.join(" ")}`)
  .join(" ")} L68 96 Z`;

/** Pink, cream, peach and mauve. No two on the beach look quite the same. */
const SHADES = [
  ["#fff3e2", "#f3a78d", "#a84f43"],
  ["#fffaf0", "#ecc98e", "#94683a"],
  ["#fff0dc", "#f7a76a", "#a3532a"],
  ["#fbf0f7", "#c9a0c9", "#6f4a78"],
];

export function Shell({ shade = 0, cracks = 0, className = "" }: { shade?: number; cracks?: number; className?: string }) {
  const [light, middle, dark] = SHADES[shade % SHADES.length];
  const id = `shell-${shade % SHADES.length}`;
  return (
    <svg viewBox="-24 0 168 112" className={className} aria-hidden>
      <defs>
        <radialGradient id={id} cx="42%" cy="22%" r="95%">
          <stop offset="0" stopColor={light} />
          <stop offset=".5" stopColor={middle} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
      </defs>
      <path d="M38 92 L34 105 Q60 112 86 105 L82 92 Z" fill={dark} />
      <path d={FAN} fill={`url(#${id})`} stroke={dark} strokeWidth="1.5" strokeLinejoin="round" />
      {EDGE.slice(1, -1).map(([x, y]) => (
        <g key={x}>
          <path d={`M60 97 L${x} ${y}`} stroke={dark} strokeWidth="2.2" opacity=".5" strokeLinecap="round" />
          <path d={`M61.5 96 L${round(x + 1.8)} ${y}`} stroke="#fff" strokeWidth="1.2" opacity=".45" strokeLinecap="round" />
        </g>
      ))}
      <path d="M24 62 Q60 22 96 62" fill="none" stroke="#fff" strokeWidth="2" opacity=".3" />
      <path d="M34 76 Q60 50 86 76" fill="none" stroke={dark} strokeWidth="1.5" opacity=".35" />
      {["M60 14 L54 34 L64 46 L57 62", "M57 62 L66 74 L60 96 M54 34 L38 44", "M64 46 L84 50 L92 42 M66 74 L80 82 M38 44 L30 60"]
        .slice(0, cracks)
        .map((d) => (
          <path key={d} d={d} fill="none" stroke="#1c120b" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        ))}
    </svg>
  );
}

export const BANDANAS: Record<BandanaColour, { name: string; tribe: string; light: string; main: string; dark: string }> = {
  red: { name: "red", tribe: "Ember", light: "#ff7b6b", main: "#e02f2c", dark: "#8f1418" },
  blue: { name: "blue", tribe: "Tide", light: "#7cc4ff", main: "#2b84dd", dark: "#154a8c" },
};

/** Folded and knotted, ready to wear. Red has dots and blue has waves, for anybody who can't tell them apart. */
export function BigBandana({ colour, className = "" }: { colour: BandanaColour; className?: string }) {
  const { light, main, dark, name } = BANDANAS[colour];
  const id = `bandana-${colour}`;
  return (
    <svg viewBox="0 0 180 130" className={className} role="img" aria-label={`A ${name} bandana`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset=".35" stopColor={main} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <pattern id={`${id}-print`} width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(12)">
          {colour === "red" ? (
            <>
              <circle cx="5" cy="5" r="2.6" fill="#fff" opacity=".85" />
              <circle cx="14" cy="14" r="1.6" fill="#fff" opacity=".7" />
            </>
          ) : (
            <path d="M0 6 Q4.5 1 9 6 T18 6 M0 15 Q4.5 10 9 15 T18 15" fill="none" stroke="#fff" strokeWidth="1.8" opacity=".8" />
          )}
        </pattern>
      </defs>
      <path d="M146 34 C164 22 174 30 177 18 C172 44 160 44 148 44Z" fill={dark} />
      <path d="M146 38 C160 46 162 62 174 66 C156 70 146 58 142 46Z" fill={main} />
      {[`url(#${id})`, `url(#${id}-print)`].map((fill) => (
        <path key={fill} d="M14 34 Q80 8 148 34 Q132 70 82 124 Q34 74 14 34Z" fill={fill} />
      ))}
      <path d="M14 34 Q80 8 148 34 Q146 46 140 50 Q80 28 22 50 Q16 44 14 34Z" fill={main} />
      <path d="M22 50 Q80 28 140 50" fill="none" stroke={dark} strokeWidth="2.5" opacity=".7" />
      <path d="M18 32 Q80 10 140 30" fill="none" stroke="#fff" strokeWidth="2" opacity=".4" />
      <ellipse cx="147" cy="39" rx="9" ry="10" fill={main} stroke={dark} strokeWidth="2" />
    </svg>
  );
}

/** Somebody in a tribe, wearing its bandana. */
export function Head({ name, colour }: { name: string; colour: BandanaColour }) {
  const { main, dark } = BANDANAS[colour];
  return (
    <svg viewBox="0 0 40 40" className="size-9 shrink-0" aria-hidden>
      <path d="M33 12 L40 7 L37 14 L40 19 L33 16Z" fill={dark} />
      <circle cx="20" cy="21" r="16" fill="#e6d09f" />
      <path d="M4.6 17 A16 16 0 0 1 35.4 17 Q20 11 4.6 17Z" fill={main} />
      <path d="M4.6 17 Q20 11 35.4 17" fill="none" stroke={dark} strokeWidth="1.5" />
      <text x="20" y="30" textAnchor="middle" fontSize="14" fontWeight="700" fill="#2a1d0e">
        {name[0]}
      </text>
    </svg>
  );
}
