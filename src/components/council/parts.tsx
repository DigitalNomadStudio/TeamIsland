import type { ReactNode } from "react";
import type { TallyLine } from "@/modules/voting";

/**
 * The look of council, shared by the demo on one phone and the live council
 * on everybody's. Nothing in here knows a rule.
 */
export function Shell({ step, title, children }: { step: string; title: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 pb-16">
      <p className="pt-6 text-xs tracking-[0.18em] text-mute uppercase">{step}</p>
      <h1 className="mt-1 text-4xl text-sand">{title}</h1>
      <div className="mt-5">{children}</div>
    </div>
  );
}

/** Words from the screen, not the host. The host only says lines the host module holds. */
export function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-edge bg-night-2 p-5 text-lg leading-snug text-txt">{children}</p>;
}

export function HostLine({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-edge bg-night-2 p-5">
      <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">{name}</p>
      <p className="mt-2 text-lg leading-snug text-txt">{children}</p>
    </div>
  );
}

/** A player's initial in a circle. Placeholder until avatars land. */
export function Face({ name }: { name: string }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-edge bg-night font-display text-lg text-gold">
      {name.slice(0, 1)}
    </span>
  );
}

/** The vote just read, turning over. Give it a key per vote so it turns each time. */
export function VoteCard({ index, total, name }: { index: number; total: number; name: string }) {
  return (
    <div className="council-card">
      <p className="text-[0.7rem] tracking-[0.16em] text-mute uppercase">
        Vote {index} of {total}
      </p>
      <p className="mt-2 font-display text-5xl text-sand">{name}</p>
    </div>
  );
}

/** The count so far: a lit flame for every vote read against each name. */
export function FlameTally({ lines, nameOf }: { lines: TallyLine[]; nameOf: (id: string) => string }) {
  return (
    <ul className="mt-5 space-y-2" aria-label="The count so far">
      {lines
        .filter((l) => l.votes > 0)
        .map((l) => (
          <li key={l.candidateId} className="flex items-center gap-3">
            <span className="w-16 shrink-0 truncate text-sm font-semibold text-sand">{nameOf(l.candidateId)}</span>
            <span className="flex flex-wrap gap-1.5" aria-label={`${l.votes} votes`}>
              {Array.from({ length: l.votes }, (_, i) => (
                <span key={i} className="flame flame-lit inline-block h-[18px] w-[12px]" />
              ))}
            </span>
          </li>
        ))}
    </ul>
  );
}

/** The final count, one row a name: who goes in fire, who is tied in gold. */
export function CountList({
  tally,
  outIds,
  tiedIds,
  nameOf,
}: {
  tally: TallyLine[];
  outIds: string[];
  tiedIds: string[];
  nameOf: (id: string) => string;
}) {
  return (
    <ul className="mt-6 space-y-2">
      {tally.map((l) => {
        const goes = outIds.includes(l.candidateId);
        const tied = tiedIds.includes(l.candidateId);
        return (
          <li
            key={l.candidateId}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
              goes ? "border-fire bg-fire/10" : tied ? "border-gold bg-gold/10" : "border-edge bg-night-2"
            }`}
          >
            <span className="flex items-center gap-3">
              <Face name={nameOf(l.candidateId)} />
              <span className="font-semibold text-sand">{nameOf(l.candidateId)}</span>
            </span>
            <span className="text-sm text-mute">
              {l.votes} {l.votes === 1 ? "vote" : "votes"}
              {tied ? " · tied" : ""}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** The torch, flame out. */
export function OutTorch() {
  return (
    <div className="relative h-[90px] w-10">
      <div className="absolute bottom-0 left-1/2 h-[46px] w-[4px] -translate-x-1/2 rounded-sm bg-gradient-to-r from-[#6b4720] via-[#b07a3c] to-[#6b4720]" />
      <div className="absolute bottom-[44px] left-1/2 h-[7px] w-[14px] -translate-x-1/2 rounded-[2px] bg-[#4a3015]" />
      <div className="flame flame-out absolute bottom-[50px] left-1/2 h-[36px] w-[22px] -translate-x-1/2" />
    </div>
  );
}
