"use client";

/**
 * The look around. The island sits behind, and scrolling walks the trail: each
 * stop's dot lights up, its panel comes in, and the one before it goes. Scroll
 * back and they come back.
 *
 * Decision (17 December 2026): scrolling, not tapping. Les's call. Nobody has to
 * work out that a dot is a button, and it is the same on a phone and a computer.
 * No Finn here either: he explains the game to people who have joined one.
 *
 * Decision (22 December 2026): the cards ride on the page itself. They used to
 * hang on the screen and swap once enough had gone by underneath, so a swipe
 * moved nothing, then everything. Now a card follows the finger, the page comes
 * to rest on one card at a time, and one swipe is one card however hard it is.
 * The island is stuck to the screen behind and slides along in step.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { TOUR_STOPS, type TourStop } from "@/modules/guide";
import type { Host } from "@/modules/host";
import { HostAvatar } from "@/components/setup/HostAvatar";
import { HostIntroButton } from "@/components/setup/HostIntroButton";
import type { IslandLayout } from "./islandShape";
import { oneCardASwipe } from "./touch";
import { oneCardAPush } from "./wheel";

/** A drawing of the island and where its stops are. The picture comes from the server. */
export interface Backdrop {
  layout: Pick<IslandLayout, "width" | "height" | "spots">;
  scene: React.ReactNode;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function IslandLook({
  hero,
  island,
  hosts,
  samples,
}: {
  /** Covers the island to begin with, and lifts off it as the page scrolls. */
  hero: React.ReactNode;
  island: Backdrop;
  hosts: Host[];
  samples: string[];
}) {
  // -1 is the whole island, before the first stop.
  const [at, setAt] = useState(-1);
  const steps = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const dark = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const all = [...(steps.current?.querySelectorAll<HTMLElement>("[data-step]") ?? [])];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    const draw = () => {
      frame = 0;
      const tall = window.innerHeight;
      // Measure everything first, then move things, so the browser lays out once.
      const boxes = all.map((step) => step.getBoundingClientRect());
      // How far along the trail: 2.5 is halfway between the third stop and the fourth.
      const along = boxes.slice(1).reduce((sum, box) => sum + clamp(1 - box.top / tall), -1);
      const nearest = Math.round(along);

      if (map.current) map.current.style.transform = islandAt(island.layout, still.matches ? nearest : along);
      if (dark.current) dark.current.style.opacity = String(clamp(-along));
      all.forEach((step, i) => {
        const card = step.firstElementChild as HTMLElement | null;
        const off = Math.max(0, boxes[i].top, tall - boxes[i].bottom) / tall;
        if (card) card.style.opacity = String(1 - clamp((off - 0.2) / 0.6));
      });
      setAt(nearest);
    };
    const soon = () => {
      frame ||= requestAnimationFrame(draw);
    };

    draw();
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
    };
  }, [island.layout]);

  useEffect(() => {
    const undo = [oneCardAPush(), oneCardASwipe()];
    return () => undo.forEach((stop) => stop());
  }, []);

  /**
   * Torchlight: on a computer the edge of the panel glows where the mouse is
   * near it. Straight onto the element, because a mouse moves far too often to
   * draw the page again each time.
   */
  const carryTorch = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const card = e.currentTarget.querySelector<HTMLElement>("[data-here] .look-card");
    if (!card) return;
    const { left, top } = card.getBoundingClientRect();
    card.style.setProperty("--torch-x", `${e.clientX - left}px`);
    card.style.setProperty("--torch-y", `${e.clientY - top}px`);
  };

  const toTop = () => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
  };

  return (
    <div className="look-trail relative" onPointerMove={carryTorch}>
      <div className="look-sea sticky top-0 h-lvh overflow-hidden">
        <Island {...island} at={at} ref={map} />
        <div aria-hidden="true" className="look-shade pointer-events-none absolute inset-0" />
        {/* Darker for the first look, whose words sit straight on the island. */}
        <div
          ref={dark}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-linear-to-t from-night from-5% via-night/65 via-45% to-transparent to-75% md:bg-linear-to-l md:from-5% md:via-night/75 md:via-45% md:to-75%"
        />

        <nav className="absolute top-0 left-0 z-10 px-4 py-3 lg:px-8">
          <Link href="/" className="font-display text-xl text-sand hover:text-gold">
            TeamIsland
          </Link>
        </nav>
      </div>

      <div ref={steps} className="pointer-events-none relative -mt-[100lvh]">
        <div className="pointer-events-auto">{hero}</div>

        <div data-step={-1} className="look-stop flex min-h-svh flex-col justify-end px-5 pb-[12svh] md:justify-center md:pr-[6%] md:pb-0">
          <div className="md:ml-auto md:w-[min(44%,34rem)]">
            <h2 className="text-6xl text-sand drop-shadow-[0_3px_0_rgba(0,0,0,0.6)] sm:text-7xl">How a season runs</h2>
            <p className="mt-4 max-w-[34ch] text-lg leading-snug text-txt">Ten stops, from setting it up to the finale.</p>
          </div>
        </div>

        {TOUR_STOPS.map((stop, i) => (
          <section
            key={stop.id}
            data-step={i}
            data-here={i === at || undefined}
            aria-labelledby={`stop-${stop.id}`}
            // The last one is as tall as the island behind it, so they leave together.
            className={`look-stop look-under flex flex-col px-4 pb-3 md:justify-center md:px-0 md:py-6 ${
              i === TOUR_STOPS.length - 1 ? "min-h-lvh" : "min-h-svh"
            }`}
          >
            <div className="pointer-events-auto md:ml-[34%] md:w-[min(56%,34rem)]">
              <StopPanel stop={stop} number={i + 1} here={i === at} hosts={hosts} samples={samples} />
            </div>
          </section>
        ))}
      </div>

      {/* Stays put past the end of the trail, which is where it is wanted most. */}
      {at >= 0 && (
        <button
          type="button"
          onClick={toTop}
          className="press fixed top-3 right-4 z-20 flex items-center gap-1.5 rounded-full border border-sand/50 bg-night/45 px-4 py-2 text-sm font-semibold text-sand shadow-lg shadow-black/30 backdrop-blur-md backdrop-saturate-150 hover:border-gold hover:text-gold lg:right-8"
        >
          <span aria-hidden="true">↑</span> Top
        </button>
      )}
    </div>
  );
}

/**
 * The island, moved so the stop we are at sits under the same point of the
 * screen every time. Percentages of its own size, so nothing has to be measured.
 * Between two stops it is between the two, easing off as it reaches each.
 */
function islandAt({ width, height, spots }: Backdrop["layout"], along: number) {
  const place = (i: number) => {
    const spot = i >= 0 ? spots[TOUR_STOPS[i].id] : [width / 2, height / 2];
    return [(-100 * spot[0]) / width, (-100 * spot[1]) / height];
  };
  const from = Math.floor(along);
  const part = along - from;
  const eased = part * part * (3 - 2 * part);
  const [x1, y1] = place(from);
  const [x2, y2] = place(Math.min(from + 1, TOUR_STOPS.length - 1));
  // The whole island at the start, close up from the first stop on.
  const near = from >= 0 ? 1 : eased;
  return `translate(${x1 + (x2 - x1) * eased}%, ${y1 + (y2 - y1) * eased}%) scale(calc(var(--look-far) + (1 - var(--look-far)) * ${near}))`;
}

function Island({ layout, scene, at, ref }: Backdrop & { at: number; ref: React.Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} aria-hidden="true" className="look-island absolute" style={{ transform: islandAt(layout, -1) }}>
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
      <div className="look-words p-5 sm:p-7">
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
          <ul className="mt-4 grid grid-cols-3 gap-2" aria-label="A few of the challenges">
            {samples.map((name) => (
              <li
                key={name}
                className="flex items-center justify-center rounded-xl border border-edge bg-night/60 px-1.5 py-2 text-center text-[13px] leading-tight text-balance text-sand-2"
              >
                {name}
              </li>
            ))}
          </ul>
        )}

        {stop.id === "council" && (
          <Link href="/council" className="press mt-4 inline-block rounded-full border border-gold px-4 py-2 font-semibold text-gold hover:bg-gold hover:text-night">
            Have a go at voting
          </Link>
        )}
      </div>
    </div>
  );
}
