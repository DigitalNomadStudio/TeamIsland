/** Stand-ins for the photos other players would take, for trying the wall out alone. */
export type Thing = "shirt" | "hat" | "apple" | "sweet" | "mug" | "bottle" | "book" | "sign" | "pen" | "ball";

export const THING_WORDS: Record<Thing, string> = {
  shirt: "shirt",
  hat: "hat",
  apple: "apple",
  sweet: "wrapped lolly",
  mug: "mug",
  bottle: "drink bottle",
  book: "book",
  sign: "sign",
  pen: "pen",
  ball: "small ball",
};

export function HuntPicture({ thing, colour, name }: { thing: Thing; colour: { name: string; swatch: string }; name: string }) {
  const line = { stroke: "#120f0b", strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  const fill = { ...line, fill: colour.swatch };
  const pale = { ...line, fill: "#f6ecd6" };
  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label={`${name}'s photo: a ${colour.name} ${THING_WORDS[thing]}`}
      className="aspect-square w-full rounded-xl bg-[#b8a888]"
    >
      <rect y="88" width="120" height="32" fill="#8f7f61" />
      {thing === "shirt" ? (
        <path {...fill} d="M42 28 L22 40 L30 58 L38 54 V98 H82 V54 L90 58 L98 40 L78 28 Q60 42 42 28 Z" />
      ) : null}
      {thing === "hat" ? (
        <>
          <path {...fill} d="M34 72 V52 Q34 32 60 32 Q86 32 86 52 V72 Z" />
          <path {...fill} d="M16 72 H104 Q104 86 60 86 Q16 86 16 72 Z" />
        </>
      ) : null}
      {thing === "apple" ? (
        <>
          <path {...fill} d="M60 44 Q40 32 30 52 Q24 78 46 96 Q54 100 60 95 Q66 100 74 96 Q96 78 90 52 Q80 32 60 44 Z" />
          <path {...line} fill="none" d="M60 44 Q60 32 68 24" />
        </>
      ) : null}
      {thing === "sweet" ? (
        <>
          <path {...fill} d="M36 62 L14 46 V80 Z M84 62 L106 46 V80 Z" />
          <circle {...fill} cx="60" cy="62" r="26" />
        </>
      ) : null}
      {thing === "mug" ? (
        <>
          <path {...line} strokeWidth={8} fill="none" d="M80 50 Q104 50 100 68 Q96 80 80 80" />
          <path {...fill} d="M28 36 H82 V86 Q82 96 72 96 H38 Q28 96 28 86 Z" />
        </>
      ) : null}
      {thing === "bottle" ? (
        <>
          <rect {...pale} x="50" y="18" width="20" height="14" rx="3" />
          <path {...fill} d="M50 32 H70 Q82 42 82 54 V94 Q82 100 76 100 H44 Q38 100 38 94 V54 Q38 42 50 32 Z" />
        </>
      ) : null}
      {thing === "book" ? (
        <>
          <rect {...fill} x="30" y="24" width="60" height="76" rx="4" />
          <path {...line} fill="none" d="M44 44 H78 M44 56 H70" stroke="#f6ecd6" />
        </>
      ) : null}
      {thing === "sign" ? (
        <>
          <path {...line} fill="none" strokeWidth={6} d="M60 70 V102" />
          <rect {...fill} x="20" y="28" width="80" height="44" rx="5" />
          <path {...line} fill="none" d="M34 44 H86 M34 56 H70" stroke="#f6ecd6" />
        </>
      ) : null}
      {thing === "pen" ? (
        <path {...fill} d="M28 92 L34 74 L80 28 Q86 22 93 29 Q99 35 93 41 L46 87 Z" />
      ) : null}
      {thing === "ball" ? <circle {...fill} cx="60" cy="72" r="24" /> : null}
    </svg>
  );
}
