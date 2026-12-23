/**
 * Camp at night: the hut, the fire, your tribe's flag, and a torch for everybody in it.
 * A torch that has gone out stays out. Only a picture, because the names are further down.
 */
const STARS = [
  [140, 30, 1.4], [205, 62, 1], [262, 24, 1.6], [318, 70, 1], [372, 36, 1.2], [446, 58, 1.5], [508, 22, 1],
  [566, 66, 1.3], [628, 34, 1.6], [676, 74, 1], [60, 58, 1.2], [744, 40, 1.4],
] as const;

/** Enough for a tribe, and few enough to fit a phone. */
const MOST_TORCHES = 12;

export function CampScene({ colour, lit, out }: { colour: string; lit: number; out: number }) {
  const total = Math.min(MOST_TORCHES, lit + out);
  const burning = Math.min(lit, total);
  const gap = Math.min(46, 480 / Math.max(1, total));
  return (
    <svg viewBox="0 0 800 260" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="camp-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d1626" />
          <stop offset=".6" stopColor="#33233a" />
          <stop offset="1" stopColor="#7a3a22" />
        </linearGradient>
        <radialGradient id="camp-glow">
          <stop offset="0" stopColor="#ffb52e" stopOpacity=".6" />
          <stop offset="1" stopColor="#ff7417" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="800" height="260" fill="url(#camp-sky)" />
      {STARS.map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} fill="#f6ecd6" opacity=".8" />
      ))}
      <circle cx="652" cy="44" r="17" fill="#f1e2bf" />
      <rect y="168" width="800" height="30" fill="#15384a" />
      <path d="M520 186h80M536 192h48" stroke="#f1e2bf" strokeWidth="2" opacity=".35" />
      <path d="M0 196C180 176 330 190 480 184S700 178 800 192V260H0Z" fill="#1c140c" />
      {/* The hut, and the tribe's flag over it. */}
      <g transform="translate(272 4)">
        <path d="M262 194V150h72v44z" fill="#2c1f12" />
        <path d="M246 154l52-40 52 40z" fill="#4a3419" />
        <path d="M288 194v-26h20v26z" fill="#120d08" />
        <path d="M298 116V78" stroke="#8a6335" strokeWidth="4" strokeLinecap="round" />
        <path d="M300 79h46l-12 11 12 11h-46z" fill={colour} />
      </g>
      {/* The fire. */}
      <circle cx="424" cy="184" r="86" fill="url(#camp-glow)" />
      <g className="camp-fire">
        <path d="M424 134c16 18 24 30 24 42a24 24 0 0 1-48 0c0-12 8-24 24-42z" fill="#ff7417" />
        <path d="M424 154c9 10 13 17 13 25a13 13 0 0 1-26 0c0-8 4-15 13-25z" fill="#ffe08a" />
      </g>
      <path d="M396 202l56-10M396 192l56 10" stroke="#6b4720" strokeWidth="8" strokeLinecap="round" />
      {Array.from({ length: total }, (_, n) => {
        const x = Math.round(400 + (n - (total - 1) / 2) * gap);
        const on = n < burning;
        return (
          <g key={n} transform={`translate(${x} 0)`}>
            {on ? <circle cy="218" r="20" fill="url(#camp-glow)" /> : null}
            <rect x="-2" y="224" width="4" height="36" fill={on ? "#8a6335" : "#4a3a26"} />
            {on ? (
              <path d="M0 206c5 6 7 10 7 14a7 7 0 0 1-14 0c0-4 2-8 7-14z" fill="#ffb52e" />
            ) : (
              <circle cy="222" r="4" fill="#4a443c" />
            )}
          </g>
        );
      })}
    </svg>
  );
}
