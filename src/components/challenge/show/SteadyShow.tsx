import type { Frame } from "./ShowMe";

interface SteadyFrame extends Frame {
  /** Where the marker rolls to by the end of this moment, out from the middle. */
  x: number;
  y: number;
  /** Which way the phone is tipped, in degrees. Minus is left side down. */
  tip?: number;
  ring: number;
  out?: boolean;
}

const BACK = "Tip the phone the other way and it rolls back.";
const CLOSER = "The ring closes in, so keep bringing it back.";

export const STEADY_FRAMES: SteadyFrame[] = [
  { ms: 2_400, say: "Hold your phone flat, screen up, like a tray.", x: 0, y: 0, ring: 33 },
  { ms: 2_600, say: "The marker wanders off by itself.", x: 24, y: -4, ring: 33 },
  { ms: 2_600, say: BACK, x: 0, y: 0, tip: -22, ring: 32 },
  { ms: 1_800, say: CLOSER, x: -19, y: 3, ring: 26 },
  { ms: 1_800, say: CLOSER, x: 0, y: 0, tip: 22, ring: 20 },
  { ms: 1_800, say: "Out of the ring, and that go is over.", x: 28, y: 6, ring: 16, out: true },
  { ms: 800, say: "Out of the ring, and that go is over.", x: 28, y: 6, ring: 16, out: true },
  { ms: 0, say: "You get three goes. Your best one counts.", x: 0, y: 0, ring: 33 },
];

export function SteadyShow({ frame }: { frame: SteadyFrame }) {
  const glide = { transition: `all ${Math.max(300, frame.ms * 0.8)}ms ease-in-out` };
  return (
    <div className="py-2" style={{ perspective: "500px" }}>
      <div
        className="mx-auto w-44 rounded-3xl border-4 border-edge bg-night p-3"
        style={{ ...glide, transform: `rotateX(28deg) rotateY(${frame.tip ?? 0}deg)` }}
      >
        <svg viewBox="0 0 100 100" className="w-full">
          <circle cx="50" cy="50" r="48" fill="var(--color-night-2)" stroke="var(--color-edge)" />
          <circle
            cx="50"
            cy="50"
            style={{ ...glide, r: `${frame.ring}px` }}
            fill="rgb(255 181 46 / 0.12)"
            stroke={frame.out ? "var(--color-fire)" : "var(--color-gold)"}
            strokeWidth="1.5"
          />
          <circle
            cx="50"
            cy="50"
            r="5"
            fill={frame.out ? "var(--color-fire)" : "var(--color-sand)"}
            style={{ ...glide, transform: `translate(${frame.x}px, ${frame.y}px)` }}
          />
        </svg>
      </div>
    </div>
  );
}
