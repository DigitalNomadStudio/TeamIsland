import type { SeasonPlan } from "@/modules/game-core";
import { CalendarButton } from "./SeasonCalendar";

function money(cents: number) {
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="rounded-md border border-edge bg-night px-3 py-2">
      <div className="font-display text-2xl text-gold">{value}</div>
      <div className="text-[11px] uppercase tracking-wide text-mute">{label}</div>
    </div>
  );
}

/** Smallest flame in week one, full size at the finale: the season building. */
const FLAME_MIN = { h: 15, w: 10 };
const FLAME_MAX = { h: 30, w: 19 };

function Torch({ progress }: { progress: number }) {
  const t = Math.min(1, Math.max(0, progress));
  const height = FLAME_MIN.h + (FLAME_MAX.h - FLAME_MIN.h) * t;
  const width = FLAME_MIN.w + (FLAME_MAX.w - FLAME_MIN.w) * t;
  return (
    <div className="relative h-[60px] w-8 shrink-0" aria-hidden>
      <div className="absolute bottom-0 left-1/2 h-[26px] w-[3px] -translate-x-1/2 rounded-sm bg-gradient-to-r from-[#6b4720] via-[#b07a3c] to-[#6b4720]" />
      <div className="absolute bottom-[24px] left-1/2 h-[5px] w-[10px] -translate-x-1/2 rounded-[2px] bg-[#4a3015]" />
      <div
        className="flame flame-lit absolute bottom-[28px] left-1/2 -translate-x-1/2"
        style={{ height, width }}
      />
    </div>
  );
}

export function SeasonBreakdown({
  plan,
  priceCents,
  paymentLine,
  datesProvisional = false,
  name = "",
  sponsor = "",
  onCalendar,
}: {
  plan: SeasonPlan;
  priceCents: number;
  paymentLine: string;
  datesProvisional?: boolean;
  name?: string;
  sponsor?: string;
  onCalendar: () => void;
}) {
  const unit = plan.unit === "week" ? "weeks" : "nights";

  return (
    <div className="rounded-lg border border-edge bg-night-2 p-5">
      {name.trim() ? (
        <>
          <p className="text-[11px] uppercase tracking-wide text-mute">The season</p>
          <h2 className="mt-0.5 text-2xl text-gold">{name}</h2>
        </>
      ) : (
        <h2 className="text-2xl text-gold">The season</h2>
      )}

      {sponsor.trim() && (
        <p className="mt-1 border-l-2 border-fire pl-2 text-sm text-sand">
          Sponsored by <span className="font-semibold">{sponsor}</span>
        </p>
      )}

      <p className="mt-2 text-sm text-mute">
        Everything below updates as you change the setup. Nothing is saved until you launch.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Stat value={`${plan.totals.periods} ${unit}`} label="Length" />
        <Stat value={plan.totals.challenges} label="Challenges" />
        <Stat value={plan.totals.councils} label="Council nights" />
        <Stat value={plan.totals.eliminations} label="Torches out" />
      </div>

      <CalendarButton onClick={onCalendar} className="mt-3 w-full" />

      <div className="mt-3 rounded-md border border-edge bg-night px-3 py-2 text-sm">
        <div className="font-display text-3xl text-fire">{money(priceCents)}</div>
        <div className="text-mute">{paymentLine}</div>
      </div>

      {datesProvisional && (
        <p className="mt-3 text-sm text-mute">
          Pick a start day and the council nights fall into place.
        </p>
      )}

      {plan.warnings.length > 0 && (
        <ul className="mt-4 space-y-2">
          {plan.warnings.map((w) => (
            <li
              key={w}
              className="border-l-4 border-fire bg-night py-2 pl-3 pr-2 text-sm text-sand-2"
            >
              {w}
            </li>
          ))}
        </ul>
      )}

      <ol className="mt-5 space-y-1">
        {plan.periods.map((period) => {
          const progress = (period.index - 1) / Math.max(1, plan.totals.periods - 1);
          return (
            <li key={period.index} className="flex gap-3 border-b border-edge/70 py-2 last:border-0">
              <Torch progress={progress} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-sand">{period.label}</span>
                  <span className="shrink-0 text-xs text-mute">
                    {period.playersRemaining} left
                    {period.council && period.council.eliminations > 0
                      ? ` · ${period.council.eliminations} out`
                      : ""}
                  </span>
                </div>
                {period.notes.length > 0 && (
                  <p className="text-[13px] leading-snug text-mute">{period.notes.join(" · ")}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
