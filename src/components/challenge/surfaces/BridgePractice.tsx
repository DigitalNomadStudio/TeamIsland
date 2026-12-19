"use client";

import { useState } from "react";
import { allJoined, crossingsOf, type BridgeBoard } from "@/modules/challenge-engine";
import { Finger } from "../show/Finger";
import { BridgeTable } from "./BridgeTable";

const ISLANDS = [
  { column: 0, row: 0, wants: 1 },
  { column: 2, row: 0, wants: 3 },
  { column: 4, row: 0, wants: 2 },
];
const BOARD: BridgeBoard = { columns: 5, rows: 1, islands: ISLANDS, crossings: crossingsOf(ISLANDS) };

/** What to say, and which gap to point at, going by what has been built so far. */
function coach([first, second]: number[]): { says: string; point?: number } {
  if (first === 0) return { says: second === 0 ? "Tap here to build a bridge." : "Now this side.", point: 0 };
  if (second === 0) return { says: "See the numbers count down? Now here.", point: 1 };
  if (second === 1) return { says: "Tap it again for a second bridge.", point: 1 };
  return { says: "All ticks. That's the whole game!" };
}

/** Three taps that show what the numbers mean, so there's nothing to read. No clock on it. */
export function BridgePractice({ onDone }: { onDone: () => void }) {
  const [bridges, setBridges] = useState<number[]>(() => BOARD.crossings.map(() => 0));
  const { says, point } = coach(bridges);

  function build(next: number[]) {
    setBridges(next);
    if (allJoined(BOARD, next)) onDone();
  }

  return (
    <div className="relative">
      <BridgeTable board={BOARD} bridges={bridges} says={says} onBuild={build} />
      <div aria-hidden className="look-nudge pointer-events-none absolute inset-x-0 top-0" style={{ aspectRatio: "5 / 1" }}>
        <Finger left={point === 1 ? 70 : 30} top={58} shown={point !== undefined} />
      </div>
    </div>
  );
}
