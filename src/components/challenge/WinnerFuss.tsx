"use client";

import { useEffect, useRef, useState } from "react";
import type { WonNews } from "@/modules/host";

const COLOURS = ["var(--color-gold)", "var(--color-fire)", "var(--color-leaf)", "var(--color-sand)"];

/** Scattered by a sum rather than by chance, so the server and the phone draw the same ones. */
const CONFETTI = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37 + 5) % 100,
  delay: ((i * 53) % 90) / 50,
  secs: 2.2 + ((i * 29) % 12) / 10,
  size: 6 + ((i * 7) % 6),
  colour: COLOURS[i % COLOURS.length],
}));

/** Long enough to find your own name at the top of the ladder first. */
const LOOK_FIRST_MS = 1_400;

/**
 * The fuss made of whoever came top. Les's call, 21 December 2026. It waits until it can
 * be seen before it goes off, because it sits below the ladder. With `bringUp` the page
 * moves down to it, unless they have started scrolling for themselves.
 */
export function WinnerFuss({ won, bringUp = false }: { won: WonNews; bringUp?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [going, setGoing] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const seen = new IntersectionObserver(
      (found) => {
        if (!found.some((f) => f.isIntersecting)) return;
        setGoing(true);
        seen.disconnect();
      },
      { threshold: 0.4 },
    );
    seen.observe(el);

    if (!bringUp) return () => seen.disconnect();
    const timer = window.setTimeout(() => {
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
    }, LOOK_FIRST_MS);
    const leaveIt = () => window.clearTimeout(timer);
    window.addEventListener("touchmove", leaveIt, { passive: true });
    window.addEventListener("wheel", leaveIt, { passive: true });
    return () => {
      seen.disconnect();
      leaveIt();
      window.removeEventListener("touchmove", leaveIt);
      window.removeEventListener("wheel", leaveIt);
    };
  }, [bringUp]);

  return (
    <div
      ref={box}
      role="status"
      className={`fuss relative mt-5 overflow-hidden rounded-3xl border-2 border-gold bg-night-2 px-5 py-8 text-center ${going ? "fuss-on" : ""}`}
    >
      <div aria-hidden className="fuss-rays" />
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {CONFETTI.map((c, i) => (
          <span
            key={i}
            className="fuss-bit"
            style={{
              left: `${c.left}%`,
              width: c.size,
              height: c.size * 1.6,
              background: c.colour,
              animationDelay: `${c.delay}s`,
              animationDuration: `${c.secs}s`,
            }}
          />
        ))}
      </div>
      <div className="relative">
        <div aria-hidden className="relative mx-auto h-[118px] w-12">
          <div className="absolute bottom-0 left-1/2 h-[56px] w-[6px] -translate-x-1/2 rounded-sm bg-gradient-to-r from-[#6b4720] via-[#b07a3c] to-[#6b4720]" />
          <div className="absolute bottom-[52px] left-1/2 h-[9px] w-[20px] -translate-x-1/2 rounded-[3px] bg-[#4a3015]" />
          <div className="flame flame-lit absolute bottom-[58px] left-1/2 h-[56px] w-[34px] -translate-x-1/2" />
        </div>
        <p className="fuss-pop mt-3 font-display text-5xl text-gold">{won.headline}</p>
        <p className="mt-3 text-xl leading-snug font-semibold text-balance text-sand">{won.body}</p>
        {won.safe ? (
          <p className="fuss-safe mx-auto mt-5 rounded-2xl bg-gold px-4 py-3 text-lg leading-snug font-semibold text-balance text-night">
            {won.safe}
          </p>
        ) : null}
      </div>
    </div>
  );
}
