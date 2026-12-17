"use client";

/**
 * The look around. The island sits behind, and scrolling walks the trail: each
 * stop's dot lights up, its panel comes in, and the one before it goes. Scroll
 * back and they come back.
 *
 * Decision (17 December 2026): scrolling, not tapping. Les's call. Nobody has to
 * work out that a dot is a button, and it is the same on a phone and a computer.
 *
 * The page really is as long as it looks. The sunset and eleven empty steps do
 * the scrolling, and the island is stuck to the screen behind them; whichever
 * one is across the middle of the screen says which stop is showing.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { TOUR_STOPS, type TourStop } from "@/modules/guide";
import type { Host } from "@/modules/host";
import { HostAvatar } from "@/components/setup/HostAvatar";
import { HostIntroButton } from "@/components/setup/HostIntroButton";
import type { IslandLayout } from "./islandShape";

/** A drawing of the island and where its stops are. The picture comes from the server. */
export interface Backdrop {
  layout: Pick<IslandLayout, "id" | "width" | "height" | "spots">;
  scene: React.ReactNode;
}

export function IslandLook({
  hero,
  tall,
  wide,
  hosts,
  samples,
}: {
  /** Covers the island to begin with, and lifts off it as the page scrolls. */
  hero: React.ReactNode;
  tall: Backdrop;
  wide: Backdrop;
  hosts: Host[];
  samples: string[];
}) {
  // -1 is the whole island, before the first stop.
  const [at, setAt] = useState(-1);
  const steps = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setAt(Number((e.target as HTMLElement).dataset.step));
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const step of steps.current?.children ?? []) seen.observe(step);
    return () => seen.disconnect();
  }, []);

  /** Somebody tabbing through lands on a button in a panel they cannot see yet. Take them to it. */
  const goTo = (i: number) => {
    if (i !== at) steps.current?.querySelector(`[data-step="${i}"]`)?.scrollIntoView({ block: "center" });
  };

  return (
    <div className="relative">
      <div className="look-sea sticky top-0 h-svh overflow-hidden">
        <Island {...tall} at={at} className="look-focus left-1/2 w-[135vw] md:hidden" />
        <Island {...wide} at={at} className="top-1/2 left-[27%] hidden w-[max(1150px,105vw)] md:block" />
        <div aria-hidden="true" className="look-shade pointer-events-none absolute inset-0" />
        {/* Darker for the first look, whose words sit straight on the island. */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-linear-to-t from-night from-5% via-night/65 via-45% to-transparent to-75% transition-opacity duration-500 md:bg-linear-to-l md:from-5% md:via-night/75 md:via-45% md:to-75% ${
            at === -1 ? "opacity-100" : "opacity-0"
          }`}
        />

        <nav className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-4 px-4 py-3 lg:px-8">
          <Link href="/" className="font-display text-xl text-sand hover:text-gold">
            TeamIsland
          </Link>
          <Link
            href="/guide"
            className="rounded-full border border-sand/40 bg-night/70 px-3 py-1.5 text-sm text-sand transition hover:border-gold hover:text-gold"
          >
            Hear Finn explain it
          </Link>
        </nav>

        <div className={`look-panel absolute inset-x-5 bottom-[12svh] md:inset-x-auto md:right-[6%] md:bottom-auto md:top-1/2 md:w-[min(44%,34rem)] ${at === -1 ? "is-here" : "is-gone"}`}>
          <h2 className="text-6xl text-sand drop-shadow-[0_3px_0_rgba(0,0,0,0.6)] sm:text-7xl">How a season runs</h2>
          <p className="mt-4 max-w-[34ch] text-lg leading-snug text-txt">Ten stops, from setting it up to the finale.</p>
        </div>

        {TOUR_STOPS.map((stop, i) => (
          <section
            key={stop.id}
            aria-labelledby={`stop-${stop.id}`}
            onFocusCapture={() => goTo(i)}
            className={`look-panel look-under absolute inset-x-4 md:inset-x-auto md:top-1/2 md:left-[34%] md:w-[min(56%,34rem)] ${
              i === at ? "is-here" : i < at ? "is-gone" : "is-coming"
            }`}
          >
            <StopPanel stop={stop} number={i + 1} here={i === at} hosts={hosts} samples={samples} />
          </section>
        ))}
      </div>

      <div ref={steps} className="pointer-events-none relative -mt-[100svh]">
        <div data-step={-1} className="pointer-events-auto">
          {hero}
        </div>
        {/* A moment with the whole island before the first stop. */}
        <div data-step={-1} aria-hidden="true" className="h-[40svh]" />
        {TOUR_STOPS.map((stop, i) => (
          <div key={stop.id} data-step={i} aria-hidden="true" className={i === TOUR_STOPS.length - 1 ? "h-[135svh]" : "h-[85svh]"} />
        ))}
      </div>
    </div>
  );
}

/**
 * The island, moved so the stop we are at sits under the same point of the
 * screen every time. Percentages of its own size, so nothing has to be measured.
 */
function Island({ layout, scene, at, className }: Backdrop & { at: number; className: string }) {
  const spot = at >= 0 ? layout.spots[TOUR_STOPS[at].id] : null;
  const transform = spot
    ? `translate(${(-100 * spot[0]) / layout.width}%, ${(-100 * spot[1]) / layout.height}%) scale(1)`
    : layout.id === "tall"
      ? "translate(-50%, -42%) scale(0.5)"
      : "translate(-50%, -50%) scale(0.62)";
  return (
    <div aria-hidden="true" className={`look-island absolute ${className}`} style={{ transform }}>
      {scene}
      {TOUR_STOPS.map((stop, i) => {
        const [x, y] = layout.spots[stop.id];
        return (
          <span
            key={stop.id}
            className={`look-dot ${i === at ? "is-here" : i < at ? "is-done" : ""}`}
            style={{ left: `${(100 * x) / layout.width}%`, top: `${(100 * y) / layout.height}%` }}
          />
        );
      })}
    </div>
  );
}

function StopPanel({
  stop,
  number,
  here,
  hosts,
  samples,
}: {
  stop: TourStop;
  number: number;
  here: boolean;
  hosts: Host[];
  samples: string[];
}) {
  return (
    <div className="look-card relative rounded-3xl">
      {/* Scrolls by itself only when a screen is too short to hold it. */}
      <div className="look-words overflow-y-auto rounded-3xl p-5 sm:p-7">
        <p className="text-xs font-semibold tracking-wide text-gold uppercase">
          {number} of {TOUR_STOPS.length} · {stop.when}
        </p>
        <h2 id={`stop-${stop.id}`} className="mt-1.5 text-4xl text-sand sm:text-5xl">
          {stop.name}
        </h2>
        <p className="mt-3 text-lg leading-snug font-semibold text-sand sm:text-xl">{stop.headline}</p>
        {stop.body.map((words) => (
          <p key={words} className="mt-2.5 leading-snug text-mute sm:text-lg sm:leading-snug">
            {words}
          </p>
        ))}

        {stop.id === "host" && (
          <ul className="mt-4 grid grid-cols-2 gap-2">
            {hosts.map((host) => (
              <li key={host.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-edge bg-night/60 p-3">
                <HostAvatar hostId={host.id} name={host.name} />
                <div>
                  <p className="mb-1 text-lg font-semibold text-sand">{host.name}</p>
                  {/* Keyed, so walking on takes the button away and the voice with it. */}
                  <HostIntroButton key={String(here)} name={host.name} src={host.introAudio} />
                </div>
              </li>
            ))}
          </ul>
        )}

        {stop.id === "challenges" && (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="A few of the challenges">
            {samples.map((name) => (
              <li key={name} className="rounded-full border border-edge bg-night/60 px-3 py-1 text-sm text-sand-2">
                {name}
              </li>
            ))}
          </ul>
        )}

        {stop.id === "council" && (
          <Link href="/council" className="mt-4 inline-block rounded-full border border-gold px-4 py-2 font-semibold text-gold transition hover:bg-gold hover:text-night">
            Have a go at voting
          </Link>
        )}
      </div>
    </div>
  );
}
