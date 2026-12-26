import { WAYS, wayOut, type EelPool } from "@/modules/challenge-engine";

/** Four that stand apart on the dark. The colour means nothing: it only keeps two eels from looking like one. */
const SKINS = ["#ffc142", "#7fc4c9", "#f08a5d", "#a9c46c"];
const NIGHT = "#120f0b";

export interface EelLook {
  /** Gone, and not drawn. */
  gone: ReadonlySet<number>;
  /** On their way out. In `gone` as well. */
  leaving?: ReadonlySet<number>;
  /** Tapped and stuck, and the one that is in its way. */
  stuck?: { eel: number; by: number; go: number } | null;
}

/**
 * The pool, drawn. The challenge and its "Show me" both use it. Everything points the way it
 * is going: the head is a blunt arrow with eyes on it, so there is nothing to be told.
 */
export function EelPoolView({ pool, gone, leaving, stuck, onTap }: EelLook & { pool: EelPool; onTap?: (eel: number) => void }) {
  const at = (c: number) => ({ x: (c % pool.wide) + 0.5, y: Math.floor(c / pool.wide) + 0.5 });

  return (
    <svg
      viewBox={`0 0 ${pool.wide} ${pool.tall}`}
      className="block w-full touch-manipulation rounded-2xl border border-edge bg-[#0f2a30] select-none"
      style={{ aspectRatio: `${pool.wide} / ${pool.tall}` }}
      role="group"
      aria-label="The rock pool"
    >
      {Array.from({ length: pool.wide * pool.tall }, (_, c) => (
        <circle key={c} cx={at(c).x} cy={at(c).y} r="0.05" fill="#2f5960" />
      ))}
      {pool.eels.map((eel, i) => {
        const off = leaving?.has(i) ?? false;
        if (gone.has(i) && !off) return null;
        const head = eel.cells[eel.cells.length - 1];
        const { x, y } = at(head);
        const way = WAYS[eel.way];
        const body = eel.cells.length - 1;
        const swim = wayOut(pool, head, eel.way).length + body + 2;
        const skin = SKINS[eel.colour];
        // The whole swim is one line, tail to well past the edge, and only an eel's length of it shows.
        const line = [...eel.cells.map(at), { x: x + way.x * swim, y: y + way.y * swim }];
        const path = `M${line.map((p) => `${p.x} ${p.y}`).join("L")}`;
        const nudged = stuck?.eel === i;
        const blocking = stuck?.by === i;
        const shift = { "--eel-x": `${way.x * swim}px`, "--eel-y": `${way.y * swim}px`, "--eel-swim": `${-swim}px`, "--eel-ms": `${260 + swim * 28}ms` };
        const nudge = { "--eel-x": `${way.x * 0.22}px`, "--eel-y": `${way.y * 0.22}px` };
        return (
          <g
            key={nudged || blocking ? `${i}:${stuck?.go}` : i}
            className={nudged ? "eel-stuck" : undefined}
            style={(nudged ? nudge : undefined) as React.CSSProperties}
          >
            {blocking ? (
              <path d={`M${eel.cells.map((c) => `${at(c).x} ${at(c).y}`).join("L")}`} fill="none" stroke="#fff" strokeWidth="0.82" strokeLinecap="round" strokeLinejoin="round" className="eel-blocks" />
            ) : null}
            <g style={(off ? shift : undefined) as React.CSSProperties}>
              <path
                d={path}
                fill="none"
                stroke={skin}
                strokeWidth="0.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={`${body} ${swim * 2 + body}`}
                className={off ? "eel-body" : undefined}
              />
              <g className={off ? "eel-head" : undefined}>
                <g transform={`translate(${x} ${y}) rotate(${eel.way * 90})`}>
                  <path d="M0 -0.47 Q0.2 -0.3 0.4 0.12 Q0.3 0.3 0 0.3 Q-0.3 0.3 -0.4 0.12 Q-0.2 -0.3 0 -0.47Z" fill={skin} />
                  <circle cx="-0.15" cy="-0.02" r="0.075" fill={NIGHT} />
                  <circle cx="0.15" cy="-0.02" r="0.075" fill={NIGHT} />
                </g>
              </g>
            </g>
            {onTap && !off ? (
              <path
                d={`M${eel.cells.map((c) => `${at(c).x} ${at(c).y}`).join("L")}`}
                fill="none"
                stroke="transparent"
                strokeWidth="0.96"
                strokeLinecap="round"
                strokeLinejoin="round"
                pointerEvents="stroke"
                className="cursor-pointer outline-none focus-visible:stroke-white/30"
                role="button"
                tabIndex={0}
                aria-label={`Eel facing ${["up", "right", "down", "left"][eel.way]}, row ${Math.floor(head / pool.wide) + 1}, column ${(head % pool.wide) + 1}`}
                onClick={() => onTap(i)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  onTap(i);
                }}
              />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
