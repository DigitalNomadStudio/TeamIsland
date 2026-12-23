"use client";

/**
 * The map and the cards on /progress. Tapping a pin opens that part's card and
 * brings it into view; tapping a card opens or closes it.
 */
import { useState, type ReactNode } from "react";
import type { BuildPart } from "@/lib/build-progress";
import { ICONS, SPOTS, WHEN } from "./spots";

/** A progress ring, starting at twelve o'clock. */
export function Ring({ r, width, pct }: { r: number; width: number; pct: number }) {
  return (
    <>
      <circle r={r} fill="none" stroke="#3a2f20" strokeWidth={width} />
      {pct > 0 && (
        <circle
          r={r}
          fill="none"
          stroke="url(#pg-ring)"
          strokeWidth={width}
          strokeLinecap={pct < 100 ? "round" : "butt"}
          pathLength={100}
          strokeDasharray={`${pct} 100`}
          transform="rotate(-90)"
        />
      )}
    </>
  );
}

function Icon({ id, colour }: { id: string; colour: string }) {
  return (
    <path
      d={ICONS[id]}
      transform="translate(-13,-13) scale(1.083)"
      fill="none"
      stroke={colour}
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

const iconColour = (p: BuildPart) => (p.pct === 100 ? "#2a1d0e" : p.pct > 0 ? "#f1e2bf" : "#8a7a60");

export function ProgressBoard({ parts, children }: { parts: BuildPart[]; children: ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);

  const jumpTo = (id: string) => {
    setOpen(id);
    // After the card has opened, so the middle of it is the middle of the screen.
    requestAnimationFrame(() => {
      const card = document.getElementById(`part-${id}`);
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      card?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
      card?.querySelector("button")?.focus({ preventScroll: true });
    });
  };

  return (
    <>
      <div className="mt-6 overflow-hidden rounded-2xl border border-edge">
        <svg
          viewBox="0 0 1000 780"
          role="group"
          aria-label="A map of the island. Each part of the game is a landmark with a ring showing how much of it is built."
          className="block h-auto w-full"
        >
          {children}
          {parts.map((p) => {
            const spot = SPOTS[p.id];
            if (!spot) return null;
            return (
              <g
                key={p.id}
                transform={`translate(${spot[0]},${spot[1]})`}
                role="button"
                tabIndex={0}
                aria-label={`${p.name}, ${p.pct} percent built. Show its card.`}
                onClick={() => jumpTo(p.id)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  jumpTo(p.id);
                }}
                className="group cursor-pointer outline-none"
                opacity={p.mvp ? 1 : 0.7}
              >
                <circle r={38} fill="rgba(15,11,7,.55)" className="group-hover:stroke-gold group-focus-visible:stroke-white" strokeWidth={3} />
                <circle r={26} fill={p.pct === 100 ? "#ffc142" : "#1c1710"} />
                <Ring r={30} width={6} pct={p.pct} />
                <Icon id={p.id} colour={iconColour(p)} />
                <rect x={-24} y={34} width={48} height={20} rx={10} fill={!p.mvp || p.pct === 0 ? "#6b5a40" : p.pct === 100 ? "#ffc142" : "#ff7417"} />
                <text y={49} textAnchor="middle" fontSize={13} fontWeight={800} fill={!p.mvp || p.pct === 0 ? "#f6ecd6" : "#120f0b"}>
                  {p.mvp ? `${p.pct}%` : "later"}
                </text>
                <g className="hidden sm:block" textAnchor="middle" stroke="rgba(15,11,7,.9)" strokeWidth={4} strokeLinejoin="round" paintOrder="stroke">
                  <text y={73} fontSize={15} fontWeight={600} fill="#f1e2bf">{p.name}</text>
                  {WHEN[p.id] && (
                    <text y={-46} fontSize={12} fontWeight={700} letterSpacing="1.2" fill="#ffc142">{WHEN[p.id].toUpperCase()}</text>
                  )}
                </g>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="mt-3 text-sm text-mute">Tap a landmark to jump to its card. The dotted trail is the season, from setup to the finale.</p>

      <h2 className="mt-10 text-3xl text-gold">Every part of the game</h2>
      <ul className="mt-4 grid grid-flow-row-dense gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {parts.map((p) => {
          const isOpen = open === p.id;
          const next = p.pieces.find((x) => !x.done);
          return (
            <li
              key={p.id}
              id={`part-${p.id}`}
              className={`flex flex-col rounded-2xl border bg-night-2 ${isOpen ? "col-span-full border-gold" : "border-edge hover:border-gold"}`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : p.id)}
                className="flex w-full grow cursor-pointer flex-col gap-3 rounded-2xl p-4 text-left"
              >
                <span className="flex items-center gap-3">
                  <svg viewBox="-36 -36 72 72" aria-hidden="true" className="size-15 shrink-0">
                    <circle r={25} fill={p.pct === 100 ? "#ffc142" : "#120f0b"} />
                    <Ring r={30} width={6} pct={p.pct} />
                    <Icon id={p.id} colour={iconColour(p)} />
                  </svg>
                  <span>
                    <span className="block font-bold text-sand">{p.name}</span>
                    <span className="block text-sm text-mute">
                      <b className="text-gold">{p.pct}%</b> · {p.done} of {p.total} pieces
                    </span>
                  </span>
                </span>
                <span className="text-sm leading-snug text-sand-2">{p.about}</span>
                <span className="mt-auto text-sm text-mute">
                  {!p.mvp ? (
                    "After the first season"
                  ) : next ? (
                    <>Next: <b className="text-fire">{next.name}</b></>
                  ) : (
                    <b className="text-gold">Every piece built</b>
                  )}
                </span>
              </button>
              {isOpen && (
                <ul className="grid gap-2 px-4 pb-4 sm:grid-cols-2 lg:grid-cols-3">
                  {p.pieces.map((x) => (
                    <li key={x.name} className={`flex items-center gap-3 rounded-lg border bg-night px-3 py-2 text-sm ${x.done ? "border-gold/40 text-txt" : "border-edge text-mute"}`}>
                      <span
                        aria-hidden="true"
                        className={`grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold ${x.done ? "bg-gold text-ink" : "border-2 border-dashed border-mute/50"}`}
                      >
                        {x.done ? "✓" : ""}
                      </span>
                      <span>
                        {x.name}
                        <span className="sr-only">{x.done ? ", built" : ", not built yet"}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
