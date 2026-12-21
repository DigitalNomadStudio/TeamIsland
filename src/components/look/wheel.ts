/**
 * One push of a mouse wheel or a trackpad, one card.
 *
 * Fingers on glass are left to the browser, which rests on each card by itself.
 * A wheel is not so lucky: one click of it is an eighth of a screen, so the
 * browser decides nobody meant it and slides back to where it was.
 */

/** Quiet for this long and whatever comes next is a new push. */
const PAUSE_MS = 150;
/** A card that never says it arrived is taken as there by now. */
const GIVE_UP_MS = 1200;

/**
 * Tells a new push from the tail of the last one. A trackpad keeps sending for a
 * second or more after the fingers lift, smaller each time; a wheel being turned
 * sends the same size again and again.
 */
export function pushes() {
  let last = { at: -Infinity, size: 0, way: 0 };
  return (delta: number, at: number, busy: boolean): boolean => {
    const size = Math.abs(delta);
    const way = Math.sign(delta);
    const fresh = at - last.at > PAUSE_MS || way !== last.way || (size >= 40 && size >= last.size);
    last = { at, size, way };
    return fresh && size > 0 && !busy;
  };
}

/** Takes over the wheel for as long as there are cards to walk. Returns the undo. */
export function oneCardAPush(): () => void {
  const isPush = pushes();
  let busyUntil = 0;

  const onWheel = (e: WheelEvent) => {
    // Pinching to zoom arrives as a wheel too, and sideways is not ours.
    if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

    const y = window.scrollY;
    const tall = document.documentElement.clientHeight;
    const end = document.documentElement.scrollHeight - tall;
    const stops = [...document.querySelectorAll(".look-stop")].map((stop) => {
      const box = stop.getBoundingClientRect();
      return { top: Math.round(box.top + y), bottom: box.bottom + y };
    });
    const here = stops.findLastIndex((stop) => stop.top <= y + 2);
    if (here < 0) return;

    const down = e.deltaY > 0;
    const busy = e.timeStamp < busyUntil;
    // A card too tall for the screen scrolls like any page until its edge shows.
    const more = down ? stops[here].bottom > y + tall + 2 : y > stops[here].top + 2;
    if (!busy && stops[here].bottom - stops[here].top > tall + 2 && more) return;

    const next = down ? stops[here + 1]?.top : more ? stops[here].top : stops[here - 1]?.top;
    if (!busy && (next === undefined || Math.abs(Math.min(next, end) - y) < 2)) return;

    e.preventDefault();
    if (!isPush(e.deltaY, e.timeStamp, busy) || next === undefined) return;
    busyUntil = e.timeStamp + GIVE_UP_MS;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: next, behavior: still ? "auto" : "smooth" });
  };
  const arrived = () => {
    busyUntil = 0;
  };

  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("scrollend", arrived);
  return () => {
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("scrollend", arrived);
  };
}
