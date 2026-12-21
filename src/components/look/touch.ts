/**
 * One swipe, one card, however gentle.
 *
 * Left alone the browser rests on whichever card is nearest when the finger
 * lifts, so an ordinary swipe that gets less than halfway slides back and feels
 * like nothing happened. So once a finger is clearly on its way, the card it is
 * leaving stops being somewhere to rest, and the only place left is the next
 * one. The browser still does all the moving, which is what keeps it smooth.
 */

/** Further than a finger wobbles, and less than anybody means as a swipe. */
const MEANT_IT = 24;

export function oneCardASwipe(): () => void {
  let from: { y: number; stop: HTMLElement; top: number; bottom: number } | null = null;
  let leaving: HTMLElement | null = null;

  const restore = () => {
    leaving?.style.removeProperty("scroll-snap-align");
    leaving = null;
  };

  const onStart = (e: TouchEvent) => {
    restore();
    from = null;
    // Two fingers is a pinch.
    if (e.touches.length !== 1) return;
    const y = window.scrollY;
    const end = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    for (const stop of document.querySelectorAll<HTMLElement>(".look-stop")) {
      const box = stop.getBoundingClientRect();
      const top = Math.min(box.top + y, end);
      if (!from || Math.abs(top - y) < Math.abs(from.top - y)) from = { y, stop, top, bottom: box.bottom + y };
    }
  };

  const onScroll = () => {
    if (!from) return;
    const gone = window.scrollY - from.y;
    // A card too tall for the screen is read to its edge before it is left.
    const reading =
      gone > 0 ? from.bottom > window.scrollY + window.innerHeight + 2 && from.bottom - from.top > window.innerHeight + 2 : window.scrollY > from.top;
    if (Math.abs(gone) < MEANT_IT || reading) return restore();
    if (leaving) return;
    leaving = from.stop;
    leaving.style.scrollSnapAlign = "none";
  };

  const onEnd = (e: TouchEvent) => {
    if (e.touches.length === 0) from = null;
  };

  const quiet: AddEventListenerOptions = { passive: true };
  window.addEventListener("touchstart", onStart, quiet);
  window.addEventListener("scroll", onScroll, quiet);
  window.addEventListener("touchend", onEnd, quiet);
  window.addEventListener("touchcancel", onEnd, quiet);
  return () => {
    restore();
    window.removeEventListener("touchstart", onStart);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("touchend", onEnd);
    window.removeEventListener("touchcancel", onEnd);
  };
}
