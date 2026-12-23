/**
 * The picture that says who a challenge is between, before anybody reads a word. Two
 * colours with a V for tribe against tribe, one colour with a single lit torch for one
 * played inside your tribe, and a ring of torches once everybody is on their own.
 */
export type WhoAgainst = "tribes" | "inside" | "everybody";

export function whoAgainst(kind: string, perTribe: boolean): WhoAgainst {
  if (!perTribe) return "everybody";
  return kind === "immunity" ? "tribes" : "inside";
}

const WORDS: Record<WhoAgainst, string> = {
  tribes: "Tribe against tribe",
  inside: "Inside your tribe",
  everybody: "Everybody for themselves",
};

function Torch({ x, lit = true }: { x: number; lit?: boolean }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="-2" y="22" width="4" height="16" rx="1.5" fill="#6b4720" />
      <path d="M0 6c5 6 7 9 7 13a7 7 0 0 1-14 0c0-4 2-7 7-13z" fill={lit ? "#ffb52e" : "#5a6472"} />
      {lit ? <path d="M0 13c2 3 3 4 3 6a3 3 0 0 1-6 0c0-2 1-3 3-6z" fill="#fff1c4" /> : null}
    </g>
  );
}

export function KindBadge({ who, className = "" }: { who: WhoAgainst; className?: string }) {
  return (
    <svg viewBox="0 0 64 44" role="img" aria-label={WORDS[who]} className={`h-11 w-16 shrink-0 ${className}`}>
      {who === "tribes" ? (
        <>
          <path d="M8 0h28L24 44H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8z" fill="#d8432f" />
          <path d="M40 0h16a8 8 0 0 1 8 8v28a8 8 0 0 1-8 8H28z" fill="#2f7fc4" />
          <text x="32" y="33" textAnchor="middle" fontSize="30" fontWeight="800" fill="#fff" stroke="#101820" strokeWidth="4" paintOrder="stroke">
            V
          </text>
        </>
      ) : (
        <>
          <rect width="64" height="44" rx="8" fill={who === "inside" ? "#1f6f5c" : "#2a3340"} />
          {who === "inside" ? [10, 21, 43, 54].map((x) => <Torch key={x} x={x} lit={false} />) : null}
          {who === "inside" ? <Torch x={32} /> : [14, 32, 50].map((x) => <Torch key={x} x={x} />)}
        </>
      )}
    </svg>
  );
}
