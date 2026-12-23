import Link from "next/link";

/**
 * The way into the whole tribe's chat, as a picture: the tribe around its fire, talking,
 * in its own bandanas. On the tribes screen and at the top of the chats.
 */
export function TribeChatButton({
  href,
  colour,
  tribe,
  line,
  unread = false,
}: {
  href: string;
  colour: string;
  tribe?: string;
  /** What is worth saying about it right now. */
  line?: string;
  unread?: boolean;
}) {
  return (
    <Link
      href={href}
      className="group block overflow-hidden rounded-3xl border-2 bg-night-2 transition hover:border-gold focus-visible:border-gold"
      style={{ borderColor: colour }}
    >
      <TribeRoundTheFire colour={colour} />
      <span className="flex items-center gap-3 bg-fire px-5 py-4 text-night transition group-hover:bg-gold">
        <span className="min-w-0 flex-1">
          <span className="block font-display text-2xl leading-tight">Chat to your tribe</span>
          <span className="block text-sm font-semibold">{line ?? (tribe ? `Everybody in ${tribe}` : "Everybody in it")}</span>
        </span>
        {unread ? (
          <span className="shrink-0 rounded-full bg-night px-3 py-1 text-xs font-semibold text-gold">New</span>
        ) : (
          <span aria-hidden className="text-2xl">
            &rarr;
          </span>
        )}
      </span>
    </Link>
  );
}

/** Where each of them sits: across, how tall, and which way the bandana tail blows. */
const PEOPLE = [
  { x: 62, y: 122, s: 1 },
  { x: 112, y: 112, s: 0.86 },
  { x: 250, y: 112, s: 0.86 },
  { x: 300, y: 122, s: 1 },
];

function TribeRoundTheFire({ colour }: { colour: string }) {
  return (
    <svg viewBox="0 0 360 170" aria-hidden className="block w-full">
      <defs>
        <radialGradient id="camp-glow" cx="50%" cy="78%" r="60%">
          <stop offset="0" stopColor="#ff8a2a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ff8a2a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="170" fill="#13202b" />
      <circle cx="306" cy="30" r="13" fill="#f3e3bd" />
      {[[28, 24], [84, 14], [138, 30], [214, 12], [256, 34], [342, 58], [52, 52]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" fill="#f3e3bd" opacity="0.8" />
      ))}
      <rect y="92" width="360" height="24" fill="#1d4252" />
      <path d="M0 112 Q90 100 180 108 T360 110 V170 H0Z" fill="#5a4328" />
      <rect width="360" height="170" fill="url(#camp-glow)" />

      {/* A palm leaning in from the left. */}
      <path d="M8 170 Q20 110 10 62" stroke="#2c2015" strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d="M10 62 Q34 42 58 58 Q34 54 10 62 Q30 66 40 88 Q22 74 10 62 Q0 44 -14 44 Q0 52 10 62" fill="#24482f" />

      {/* What they are saying. */}
      <Bubble x={74} y={50} flip={false} fill="#f3e3bd" />
      <Bubble x={218} y={44} flip fill={colour} />

      {PEOPLE.map((p) => (
        <g key={p.x} transform={`translate(${p.x} ${p.y}) scale(${p.s})`}>
          <path d="M-19 36 Q-19 6 0 6 Q19 6 19 36Z" fill="#2c2015" />
          <circle cy="-6" r="13" fill="#c98f5e" />
          <path d="M-13.5 -8 Q0 -14 13.5 -8 L13 -14 Q8 -21 0 -21 Q-8 -21 -13 -14Z" fill={colour} />
          <path d={p.x < 180 ? "M-13 -11 l-10 -4 l3 8z" : "M13 -11 l10 -4 l-3 8z"} fill={colour} />
        </g>
      ))}

      {/* The fire. */}
      <path d="M154 156 L206 144 M154 144 L206 156" stroke="#2c2015" strokeWidth="8" strokeLinecap="round" />
      <path d="M180 88 Q206 118 198 138 Q192 150 180 150 Q168 150 162 138 Q156 122 172 110 Q176 102 180 88Z" fill="#ff7417" />
      <path d="M181 112 Q194 130 189 141 Q186 148 180 148 Q173 148 171 140 Q170 130 181 112Z" fill="#ffc24a" />
    </svg>
  );
}

function Bubble({ x, y, flip, fill }: { x: number; y: number; flip: boolean; fill: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="68" height="30" rx="15" fill={fill} />
      <path d={flip ? "M48 26 L58 42 L36 29Z" : "M20 26 L10 42 L32 29Z"} fill={fill} />
      {[20, 34, 48].map((cx) => (
        <circle key={cx} cx={cx} cy="15" r="4" fill="#120f0b" />
      ))}
    </g>
  );
}
