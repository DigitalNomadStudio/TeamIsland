/**
 * The pictures in Crack the Pattern, drawn: pale like sand, so coconuts and sticks show
 * up on a dark screen. Everything has a dark edge and a shape of its own, so none of it
 * relies on seeing the colour.
 */
import type { PatternFrame, PatternThing, Picture } from "@/modules/challenge-engine";

const FAN = "M0 46 L-46 -2 Q-48 -21 -31 -25 Q-26 -42 -10 -38 Q0 -50 10 -38 Q26 -42 31 -25 Q48 -21 46 -2 Z";

function Fan() {
  return (
    <>
      <path d={FAN} fill="#f3a78d" stroke="#6d2c20" strokeWidth="6" strokeLinejoin="round" />
      <path d="M0 42 L-29 -14 M0 42 L-11 -26 M0 42 L11 -26 M0 42 L29 -14" stroke="#a84f43" strokeWidth="4" strokeLinecap="round" />
    </>
  );
}

function Coconut() {
  return (
    <>
      <circle r="45" fill="#74492a" stroke="#2f1a0c" strokeWidth="7" />
      <path d="M-30 10 Q-24 30 -6 34 M14 33 Q28 26 32 10" stroke="#a87847" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="-13" cy="-14" r="7" fill="#2f1a0c" />
      <circle cx="13" cy="-14" r="7" fill="#2f1a0c" />
      <circle cy="7" r="7" fill="#2f1a0c" />
    </>
  );
}

/** Drawn a hundred across, with nought in the middle. */
const DRAWN: Partial<Record<PatternThing, React.ReactNode>> = {
  coconut: <Coconut />,
  half: (
    <>
      <circle r="45" fill="#74492a" stroke="#2f1a0c" strokeWidth="7" />
      <circle r="33" fill="#fffefa" />
      <circle r="18" fill="#cfe3dc" />
    </>
  ),
  clam: <Fan />,
  open: (
    <>
      <g transform="translate(0 -16) scale(1 .68)">
        <Fan />
      </g>
      <path d="M-46 14 Q0 28 46 14 Q40 46 0 46 Q-40 46 -46 14 Z" fill="#fff3e2" stroke="#6d2c20" strokeWidth="6" strokeLinejoin="round" />
      <circle cy="12" r="14" fill="#fffefa" stroke="#6d2c20" strokeWidth="5" />
    </>
  ),
  stick: (
    <>
      <rect x="-48" y="-6" width="96" height="12" rx="6" fill="#9a6633" stroke="#3f240f" strokeWidth="3.5" />
      <path d="M-34 0 H-12 M12 0 H34" stroke="#5f3a18" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  club: (
    <>
      <rect x="-48" y="-7" width="80" height="14" rx="6" fill="#9a6633" stroke="#3f240f" strokeWidth="4" />
      <g transform="translate(24 0) scale(.5)">
        <Coconut />
      </g>
    </>
  ),
  starfish: (
    <>
      <path
        d="M0 -46 L13 -16 L46 -13 L21 9 L29 42 L0 24 L-29 42 L-21 9 L-46 -13 L-13 -16 Z"
        fill="#ff8a3a"
        stroke="#7a3208"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <path d="M0 -26 V0 M22 -6 L0 0 M13 22 L0 0 M-13 22 L0 0 M-22 -6 L0 0" stroke="#7a3208" strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
  leaf: (
    <>
      <path d="M-36 42 Q-48 -30 40 -44 Q46 34 -36 42 Z" fill="#6fa646" stroke="#24400f" strokeWidth="6" strokeLinejoin="round" />
      <path d="M-36 42 L22 -26 M-14 16 L-18 -8 M-14 16 L12 14 M4 -5 L2 -24 M4 -5 L24 -8" stroke="#24400f" strokeWidth="4" fill="none" strokeLinecap="round" />
    </>
  ),
};

/** The ones that only turn up in "which doesn't belong", where the phone's own picture does the job. */
const EMOJI: Partial<Record<PatternThing, string>> = {
  fish: "🐟",
  octopus: "🐙",
  dolphin: "🐬",
  whale: "🐳",
  shark: "🦈",
  parrot: "🦜",
  monkey: "🐒",
  lizard: "🦎",
  banana: "🍌",
  pineapple: "🍍",
  mango: "🥭",
  melon: "🍉",
  fire: "🔥",
  tent: "⛺",
  palm: "🌴",
  boat: "⛵",
};

function Frame({ frame }: { frame: PatternFrame }) {
  if (frame === "rope") {
    return (
      <>
        <circle cx="50" cy="50" r="43" fill="none" stroke="#5f3a18" strokeWidth="6" />
        <circle cx="50" cy="50" r="43" fill="none" stroke="#d9ae6c" strokeWidth="3" strokeDasharray="6 4" />
      </>
    );
  }
  const d = frame === "square" ? "M10 10 H90 V90 H10 Z" : "M50 7 L95 88 H5 Z";
  return (
    <>
      <path d={d} fill="none" stroke="#3f240f" strokeWidth="6" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#9a6633" strokeWidth="2.5" strokeLinejoin="round" />
    </>
  );
}

export function PatternPicture({ picture, className = "" }: { picture: Picture; className?: string }) {
  const { hole } = picture;
  return (
    <svg viewBox="0 0 100 100" className={`block w-full rounded-lg bg-sand ${className}`} aria-hidden>
      {picture.frame ? <Frame frame={picture.frame} /> : null}
      {picture.things.map((t, i) => (
        <g key={i} transform={`translate(${t.x} ${t.y}) rotate(${t.turn ?? 0}) scale(${t.size / 100})`}>
          {DRAWN[t.thing] ?? (
            <text textAnchor="middle" dominantBaseline="central" fontSize="90">
              {EMOJI[t.thing]}
            </text>
          )}
        </g>
      ))}
      {hole ? (
        <>
          <rect x={hole.x + 1} y={hole.y + 1} width={hole.size - 2} height={hole.size - 2} rx="3" fill="#120f0b" stroke="#ffc142" strokeWidth="1.5" />
          <text x={hole.x + hole.size / 2} y={hole.y + hole.size / 2} textAnchor="middle" dominantBaseline="central" fontSize="26" fontWeight="700" fill="#ffc142">
            ?
          </text>
        </>
      ) : null}
    </svg>
  );
}

/**
 * The pictures you choose from, in a box of their own with the instruction on top. Les's
 * call, 21 December 2026: with only a line between them, the two groups read as one
 * puzzle and it wasn't clear that the top one was the question.
 */
export function PatternChoices({ says, children }: { says: string; children: React.ReactNode }) {
  return (
    <div className="mt-4 rounded-2xl border-2 border-gold/60 bg-gold/10 px-3 pt-2 pb-3">
      <p className="text-center text-lg font-semibold text-gold">
        <span aria-hidden>👇</span> {says}
      </p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

/** The one to be filled in. */
export function PatternGap({ children }: { children?: React.ReactNode }) {
  return (
    <div className="flex aspect-square items-center justify-center rounded-lg border-2 border-dashed border-gold bg-night-2 text-4xl font-bold text-gold">
      {children ?? "?"}
    </div>
  );
}
