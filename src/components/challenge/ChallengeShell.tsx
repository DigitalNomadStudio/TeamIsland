import type { ReactNode } from "react";
import { KindBadge, type WhoAgainst } from "./KindBadge";
import { ISLAND_TIME_ZONE } from "@/modules/game-core";

/**
 * The frame every challenge screen sits in: the host's line at the top, the
 * twist in bold where nobody can miss it, and the deadline.
 *
 * The deadline is formatted from the instance's own ISO string and never
 * compared against now, because `cacheComponents` is on and a clock read in a
 * component body breaks the build. What the player is allowed to do comes from
 * the instance's status, not from working out whether the deadline has passed.
 */
export function ChallengeShell({
  name,
  twist,
  twistName = "The twist",
  deadlineAt,
  step,
  who,
  children,
}: {
  name: string;
  twist?: string;
  twistName?: string;
  /** Left out once it has closed. */
  deadlineAt?: string;
  /** "Week 3 · Immunity" and the like. */
  step: string;
  /** The picture of who it is between. */
  who?: WhoAgainst;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-md px-4 pb-16">
      <div className="flex items-center gap-3 pt-6">
        {who ? <KindBadge who={who} /> : null}
        <p className="text-xs tracking-[0.18em] text-mute uppercase">{step}</p>
      </div>
      <h1 className="mt-1 text-4xl text-sand">{name}</h1>

      {twist ? (
        <div className="mt-4 rounded-xl border border-gold/40 bg-gold/10 p-3">
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">{twistName}</p>
          <p className="mt-1 font-semibold text-txt">{twist}</p>
        </div>
      ) : null}

      {deadlineAt ? <p className="mt-3 text-sm text-mute">Closes {formatDeadline(deadlineAt)}</p> : null}

      <div className="mt-6">{children}</div>
    </div>
  );
}

/**
 * "Sunday 8:00 pm" from an ISO string. No clock read, just formatting.
 *
 * Both the locale and the timezone are pinned. The locale alone is not enough:
 * the server renders this in Singapore and the phone does not, and the two
 * strings have to match or React cannot hydrate the page.
 */
export function formatDeadline(iso: string): string {
  return new Date(iso).toLocaleString("en-AU", {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: ISLAND_TIME_ZONE,
  });
}
