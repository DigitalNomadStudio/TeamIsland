import type { Frame } from "./ShowMe";

interface FarFrame extends Frame {
  /** The phone is round the other side of the world. */
  there?: boolean;
  /** There's a picture on it. */
  taken?: boolean;
  km?: string;
}

/** Les's way of putting it, 19 December 2026: it's like posting your phone to a friend. */
export const FAR_FRAMES: FarFrame[] = [
  { ms: 3_600, say: "It's like sending your phone to a friend on the other side of the world." },
  { ms: 2_400, say: "Off it goes.", there: true },
  { ms: 2_600, say: "They take a photo. Anything at all.", there: true, taken: true },
  { ms: 3_000, say: "It comes back with the kilometres.", taken: true, km: "16,993 km" },
  { ms: 0, say: "Most kilometres wins.", taken: true, km: "16,993 km" },
];

/** The middle of the globe, which the phone goes round. */
const X = 140;
const Y = 128;
const ROUND = 92;
/** How far round each of you is, from the top. */
const TURN = 52;

const at = (degrees: number) => {
  const r = (degrees * Math.PI) / 180;
  return `${(X + ROUND * Math.sin(r)).toFixed(1)} ${(Y - ROUND * Math.cos(r)).toFixed(1)}`;
};

export function FarShow({ frame }: { frame: FarFrame }) {
  return (
    <svg viewBox="0 0 280 200" className="block w-full">
      <path d={`M ${at(-TURN)} A ${ROUND} ${ROUND} 0 0 1 ${at(TURN)}`} fill="none" strokeWidth="2.5" strokeDasharray="2 8" strokeLinecap="round" className="stroke-gold" />
      <text x={X} y={Y + 36} textAnchor="middle" fontSize="104">
        🌏
      </text>
      <text x="24" y="138" textAnchor="middle" fontSize="44">
        🧍
      </text>
      <text x="256" y="138" textAnchor="middle" fontSize="44">
        🧍
      </text>
      <text x="24" y="160" textAnchor="middle" fontSize="13" className="fill-mute">
        You
      </text>
      <text x="256" y="160" textAnchor="middle" fontSize="13" className="fill-mute">
        Friend
      </text>
      <g
        className="transition-transform duration-[1400ms] ease-in-out motion-reduce:transition-none"
        style={{ transformBox: "view-box", transformOrigin: `${X}px ${Y}px`, transform: `rotate(${frame.there ? TURN : -TURN}deg)` }}
      >
        <rect x={X - 13} y={Y - ROUND - 22} width="26" height="44" rx="5" strokeWidth="2.5" className="fill-night stroke-sand" />
        <text x={X} y={Y - ROUND + 7} textAnchor="middle" fontSize="18">
          {frame.taken ? "🌅" : "📷"}
        </text>
      </g>
      {frame.km ? (
        <text x={X} y={Y + 8} textAnchor="middle" fontSize="27" strokeWidth="7" strokeLinejoin="round" paintOrder="stroke" className="fill-gold stroke-night font-display">
          {frame.km}
        </text>
      ) : null}
    </svg>
  );
}
