import type { IslandSymbol } from "@/modules/challenge-engine";

const LOOK: Record<IslandSymbol, { bg: string; shape: string }> = {
  torch: { bg: "bg-fire", shape: "rounded-full" },
  shell: { bg: "bg-gold", shape: "rounded-[40%_40%_50%_50%]" },
  leaf: { bg: "bg-leaf", shape: "rounded-[50%_10%_50%_10%]" },
  stone: { bg: "bg-mute", shape: "rounded-md" },
  rope: { bg: "bg-sand-2", shape: "rounded-[30%]" },
  drum: { bg: "bg-edge", shape: "rounded-b-2xl rounded-t-md" },
};

/** The tile a symbol sits on. The same in the challenge and in its "Show me". */
export function symbolTile(lit: boolean): string {
  return `flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border bg-night-2 transition ${
    lit ? "scale-105 border-gold shadow-[0_0_24px_var(--color-gold)]" : "border-edge"
  }`;
}

/**
 * The symbols are named on the tiles rather than left as six colours, because a memory
 * game that can only be played by somebody who sees colour the usual way is a memory
 * game half the island cannot play.
 */
export function SymbolFace({ symbol, lit }: { symbol: IslandSymbol; lit: boolean }) {
  return (
    <>
      <span className={`h-9 w-9 ${LOOK[symbol].bg} ${LOOK[symbol].shape} ${lit ? "brightness-150" : ""}`} />
      <span className="text-[0.65rem] tracking-wider text-mute uppercase">{symbol}</span>
    </>
  );
}
