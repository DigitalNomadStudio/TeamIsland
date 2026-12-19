import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface FarFrame extends Frame {
  /** The far-away friend has the link. */
  sent?: boolean;
  /** They're in front of something, doing the pose. */
  posed?: boolean;
  /** Back with you, and the kilometres banked. */
  km?: string;
  finger?: boolean;
  press?: boolean;
}

const SEND = "Send them your camera link.";

export const FAR_FRAMES: FarFrame[] = [
  { ms: 3_000, say: "Think of somebody you know who's a long way away." },
  { ms: 1_200, say: SEND, finger: true },
  { ms: 700, say: SEND, finger: true, press: true },
  { ms: 3_000, say: "They open it on their phone. Nothing to install.", sent: true },
  { ms: 3_400, say: "They take a photo of themselves at a landmark, doing the pose.", sent: true, posed: true },
  { ms: 3_000, say: "It comes back to you, and the kilometres go to your tribe.", sent: true, posed: true, km: "9,633 km" },
  { ms: 0, say: "Most kilometres wins. You've all got one day.", sent: true, posed: true, km: "9,633 km" },
];

export function FarShow({ frame }: { frame: FarFrame }) {
  return (
    <>
      <div className="flex items-end justify-between gap-2">
        <div className="text-center">
          <span className="text-5xl">🧍</span>
          <p className="mt-1 text-xs text-mute">You</p>
        </div>
        <div className="relative mb-8 h-1 flex-1 rounded-full bg-edge">
          <div
            className="h-full rounded-full bg-gold transition-[width] duration-1000 motion-reduce:transition-none"
            style={{ width: frame.sent ? "100%" : "0%" }}
          />
          <p className={`absolute inset-x-0 -top-8 text-center font-display text-xl text-gold transition-opacity ${frame.km ? "" : "opacity-0"}`}>
            {frame.km ?? "0 km"}
          </p>
        </div>
        <div className="w-24 text-center">
          <div className={`overflow-hidden rounded-xl border bg-night-2 py-2 transition-colors ${frame.posed ? "border-gold" : "border-transparent"}`}>
            <span className={`text-4xl transition-opacity ${frame.posed ? "" : "opacity-0"}`}>🗼</span>
            <span className="text-4xl">{frame.posed ? "🙋" : "🧍"}</span>
          </div>
          <p className="mt-1 text-xs text-mute">Your cousin</p>
        </div>
      </div>
      <div className="relative mt-4 pb-6">
        <div
          className={`rounded-full bg-fire py-3 text-center font-semibold text-night transition ${frame.press ? "scale-95" : ""} ${frame.sent ? "opacity-30" : ""}`}
        >
          Send it
        </div>
        <Finger left={70} top={35} press={frame.press} shown={frame.finger === true} />
      </div>
    </>
  );
}
