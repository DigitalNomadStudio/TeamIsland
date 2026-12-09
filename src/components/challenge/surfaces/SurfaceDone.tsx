import type { ReactNode } from "react";

/**
 * The beat between the challenge ending and the ladder appearing.
 *
 * Worth its own component because the surface knows something the result
 * screen does not — which question you missed, how long you held on, what you
 * locked in — and losing that behind an instant jump to the standings is
 * losing the part the player actually wants to see.
 */
export function SurfaceDone({
  heading,
  tone = "fire",
  children,
  onSubmit,
}: {
  heading: string;
  tone?: "fire" | "gold" | "leaf";
  children: ReactNode;
  onSubmit: () => void;
}) {
  const border =
    tone === "leaf" ? "border-leaf/50 bg-leaf/10" : tone === "gold" ? "border-gold/50 bg-gold/10" : "border-fire/50 bg-fire/10";

  return (
    <div>
      <div className={`rounded-2xl border p-5 text-center ${border}`}>
        <p className="font-display text-3xl text-sand">{heading}</p>
        <div className="mt-2 text-txt">{children}</div>
      </div>
      <button
        type="button"
        onClick={onSubmit}
        className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night"
      >
        Send it in
      </button>
    </div>
  );
}
