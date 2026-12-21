"use client";

import { useEffect, useRef, useState } from "react";
import type { SeasonPlan } from "@/modules/game-core";
import { SeasonBreakdown } from "./SeasonBreakdown";

/** How far you have to push the panel right before it closes. */
const DISMISS_PX = 90;

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3.2" />
    </svg>
  );
}

/**
 * On a phone the breakdown cannot sit beside the form, and at the bottom of the
 * page nobody sees it while they are choosing. So it lives behind a floating
 * button and slides in from the right. Push it back to the right to dismiss.
 */
export function SeasonDrawer({
  plan,
  priceCents,
  paymentLine,
  datesProvisional,
  name,
  sponsor,
  onCalendar,
}: {
  plan: SeasonPlan;
  priceCents: number;
  paymentLine: string;
  datesProvisional: boolean;
  name: string;
  sponsor: string;
  onCalendar: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [dragX, setDragX] = useState(0);
  const startX = useRef<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  // Escape closes it, and the page behind must not scroll while it is open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    panel.current?.focus();
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    setDragX(0);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (startX.current === null) return;
    const dx = e.touches[0].clientX - startX.current;
    setDragX(dx > 0 ? dx : 0); // only rightwards, the direction it leaves in
  };

  const onTouchEnd = () => {
    startX.current = null;
    if (dragX > DISMISS_PX) close();
    else setDragX(0);
  };

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Show the season"
        aria-expanded={open}
        className={`fixed bottom-24 right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-fire text-night shadow-lg shadow-black/50 transition ${
          open ? "pointer-events-none scale-75 opacity-0" : "opacity-100"
        }`}
      >
        <EyeIcon />
      </button>

      <div
        onClick={close}
        aria-hidden
        className={`fixed inset-0 z-30 bg-black/65 transition-opacity ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={name.trim() || "The season"}
        tabIndex={-1}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{
          transform: open ? `translateX(${dragX}px)` : "translateX(100%)",
          transitionDuration: dragX > 0 ? "0ms" : undefined,
        }}
        className="fixed inset-y-0 right-0 z-40 w-[90%] max-w-sm overflow-y-auto overscroll-contain bg-night p-3 pb-10 shadow-2xl shadow-black outline-none transition-transform duration-300 ease-out"
      >
        <div className="mb-2 flex items-center justify-between gap-3">
          <span className="pl-1 text-xs uppercase tracking-wide text-mute">
            Push right to close
          </span>
          <button
            type="button"
            onClick={close}
            aria-label="Close the season panel"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-edge text-mute"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <SeasonBreakdown
          plan={plan}
          priceCents={priceCents}
          paymentLine={paymentLine}
          datesProvisional={datesProvisional}
          name={name}
          sponsor={sponsor}
          onCalendar={onCalendar}
        />
      </div>
    </div>
  );
}
