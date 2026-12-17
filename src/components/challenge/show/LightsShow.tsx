import { ISLAND_SYMBOLS, type IslandSymbol } from "@/modules/challenge-engine";
import { SymbolFace, symbolTile } from "../surfaces/SymbolFace";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface LightsFrame extends Frame {
  lit?: IslandSymbol;
  /** The tile the finger is over, and whether it is pressing. */
  finger?: IslandSymbol;
  press?: boolean;
  /** How many they have got right so far. */
  right?: number;
}

const ROUND: IslandSymbol[] = ["shell", "rope", "leaf"];
const WATCH = "Watch. Three light up, one at a time.";
const COPY = "Now you tap the same three, in the same order.";

export const LIGHTS_FRAMES: LightsFrame[] = [
  { ms: 1_500, say: WATCH },
  ...ROUND.flatMap((lit): LightsFrame[] => [
    { ms: 750, say: WATCH, lit },
    { ms: 300, say: WATCH },
  ]),
  { ms: 1_600, say: COPY, right: 0 },
  ...ROUND.flatMap((s, i): LightsFrame[] => [
    { ms: 750, say: COPY, finger: s, right: i },
    { ms: 500, say: COPY, finger: s, press: true, right: i + 1 },
  ]),
  { ms: 2_200, say: "Got it! Every round adds one more.", right: 3 },
  { ms: 2_400, say: "One wrong tap and that go is over.", right: 3 },
  { ms: 0, say: "You get three goes. Your best one counts.", right: 3 },
];

export function LightsShow({ frame }: { frame: LightsFrame }) {
  const at = ISLAND_SYMBOLS.indexOf(frame.finger ?? ROUND[frame.right === undefined ? 0 : Math.min(frame.right, 2)]);
  return (
    <>
      <div className="relative grid grid-cols-3 gap-2">
        {ISLAND_SYMBOLS.map((symbol) => {
          const pressed = frame.press === true && frame.finger === symbol;
          const lit = frame.lit === symbol || pressed;
          return (
            <div key={symbol} className={`${symbolTile(lit)} ${pressed ? "!scale-95" : ""}`}>
              <SymbolFace symbol={symbol} lit={lit} />
            </div>
          );
        })}
        <Finger
          left={((at % 3) + 0.5) * (100 / 3)}
          top={Math.floor(at / 3) * 50 + 25}
          press={frame.press}
          shown={frame.finger !== undefined}
        />
      </div>
      <div className="mt-4 flex justify-center gap-2">
        {ROUND.map((s, i) => (
          <span
            key={s}
            className={`size-3 rounded-full border ${
              frame.right === undefined ? "border-transparent" : i < frame.right ? "border-leaf bg-leaf" : "border-mute"
            }`}
          />
        ))}
      </div>
    </>
  );
}
