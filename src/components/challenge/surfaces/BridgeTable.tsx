"use client";

import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { bridgeMove, islandsCutOff, type BridgeBoard } from "@/modules/challenge-engine";
import { BridgeMap } from "./BridgeMap";

/** Further than this from where it started, in pixels, and a finger on an island is dragging. */
const DRAG = 18;

/**
 * The islands, with the tapping. Practice and the real board both use it. When a tap can't
 * build anything, what stopped it lights up and one short line says why.
 */
export function BridgeTable({
  board,
  bridges,
  hinted,
  says,
  onBuild,
}: {
  board: BridgeBoard;
  bridges: number[];
  hinted?: number;
  /** What to say under it when nothing has gone wrong. */
  says: string;
  onBuild: (next: number[]) => void;
}) {
  /** The crossing somebody tapped that can't have a bridge. Cleared by the next thing that changes. */
  const [refused, setRefused] = useState<{ at: number; bridges: number[] } | null>(null);
  const press = useRef<{ island: number; x: number; y: number } | null>(null);

  const stopped = refused && refused.bridges === bridges ? bridgeMove(board, refused.at, bridges) : null;
  const inWay = stopped && "crossings" in stopped ? stopped.crossings : undefined;
  const full = stopped && "islands" in stopped ? stopped.islands : undefined;
  const cutOff = islandsCutOff(board, bridges).length > 0;
  const trouble = inWay
    ? "Bridges can't cross."
    : full
      ? "That island has all its bridges. Tap a bridge to take it away."
      : cutOff
        ? "Those islands are cut off. They all have to join up."
        : null;

  function choose(at: number) {
    const move = bridgeMove(board, at, bridges);
    if ("count" in move) onBuild(bridges.map((n, i) => (i === at ? move.count : n)));
    else setRefused({ at, bridges });
  }

  /** Which crossing a tap on the water meant. Where two meet, it goes by which way the tap leans. */
  function water(e: MouseEvent<HTMLElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * board.columns;
    const y = ((e.clientY - box.top) / box.height) * board.rows;
    const column = Math.floor(x);
    const row = Math.floor(y);
    const here = board.crossings.flatMap((c, i) => {
      const [a, b] = [board.islands[c.a], board.islands[c.b]];
      const over = c.across ? a.row === row && column > a.column && column < b.column : a.column === column && row > a.row && row < b.row;
      return over ? [i] : [];
    });
    if (here.length === 0) return;
    const leansAcross = Math.abs(x - column - 0.5) > Math.abs(y - row - 0.5);
    const at =
      here.find((i) => bridges[i] > 0) ??
      (here.length > 1 ? here.find((i) => board.crossings[i].across === leansAcross) : undefined) ??
      here[0];
    choose(at);
  }

  function down(island: number, e: PointerEvent<HTMLElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = { island, x: e.clientX, y: e.clientY };
  }

  /** Dragging from an island towards another builds between them too. */
  function up(e: PointerEvent<HTMLElement>) {
    const from = press.current;
    press.current = null;
    if (!from) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG) return;
    const across = Math.abs(dx) > Math.abs(dy);
    const onward = (across ? dx : dy) > 0;
    const at = board.crossings.findIndex((c) => c.across === across && (onward ? c.a : c.b) === from.island);
    if (at !== -1) choose(at);
  }

  return (
    <div>
      <BridgeMap board={board} bridges={bridges} hinted={hinted} inWay={inWay} full={full} tap={{ water, crossing: choose, down, up }} />
      <p aria-live="polite" className={`mt-3 flex min-h-12 items-center justify-center text-center ${trouble ? "font-semibold text-fire" : "text-txt"}`}>
        {trouble ?? says}
      </p>
    </div>
  );
}
