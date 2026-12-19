/** The finger that does the tapping in a "Show me". Placed by its fingertip, in per cent. */
export function Finger({ left, top, press, shown }: { left: number; top: number; press?: boolean; shown: boolean }) {
  return (
    <span
      className="pointer-events-none absolute z-10 -translate-x-1/2 text-5xl drop-shadow-lg transition-all duration-300"
      style={{ left: `${left}%`, top: `${top - (press ? 5 : 0)}%`, opacity: shown ? 1 : 0 }}
    >
      👆
    </span>
  );
}
