/**
 * How full the season is, at a glance.
 *
 * The lounge is a wait with nothing to look at. Somebody who takes the first
 * spot has no way of telling whether they are early or whether the whole
 * thing has stalled, and a number on its own does not answer that. The bar
 * does: green for the seats that are paid for, amber for the ones held but
 * not paid, dark for the ones still to go.
 */
export function FillBar({
  taken,
  paid,
  capacity,
}: {
  taken: number;
  paid: number;
  capacity: number;
}) {
  const total = Math.max(1, capacity);
  const pct = (n: number) => Math.min(100, Math.max(0, (n / total) * 100));
  const paidPct = pct(Math.min(paid, taken));
  const heldPct = Math.max(0, pct(taken) - paidPct);

  return (
    <div
      role="img"
      aria-label={`${taken} of ${capacity} spots taken, ${paid} paid for`}
      className="mt-3 flex h-3 w-full overflow-hidden rounded-full border border-edge bg-night"
    >
      <span
        className="h-full bg-leaf transition-[width] duration-700"
        style={{ width: `${paidPct}%` }}
      />
      <span
        className="h-full bg-gold transition-[width] duration-700"
        style={{ width: `${heldPct}%` }}
      />
    </div>
  );
}
