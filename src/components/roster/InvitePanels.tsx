"use client";

/**
 * How whoever runs the season fills it: the people they want first, by name, then
 * the group link, then whoever is on standby. One panel each, in that order,
 * because that is the order it happens in.
 *
 * The rules are game core's door.ts. Every button asks the server, and the live
 * watchers on the roster bring the answer back to every phone that has it open.
 */
import { useState } from "react";
import Link from "next/link";
import {
  INVITE_TIMES,
  MAX_OFFSIDERS,
  doorState,
  inviteLink,
  inviteMessage,
  spotsGone,
  standbyLine,
  timeLeft,
  type HandPicked,
  type Invite,
  type InviteTime,
  type SeasonRole,
  type Standby,
  formatDollars,
  playerShareCents,
} from "@/modules/game-core";
import type { DoorMove } from "@/app/season/[id]/roster/actions";
import { setInviteRole } from "@/lib/firebase/seasons";
import { FillBar } from "./FillBar";

/** Ask the server. True when it went through; the roster shows the reason when not. */
export type Move = (move: DoorMove) => Promise<boolean>;

const LINK_ROLES: { id: SeasonRole; name: string; blurb: string }[] = [
  { id: "player", name: "Player", blurb: "Plays the season. What almost everybody gets." },
  {
    id: "offsider",
    name: "Offsider",
    blurb: "Helps you with the people: who is in, who is out, who does what. Two, no more.",
  },
];

const small =
  "rounded-md border border-edge px-3 py-1 text-xs text-mute transition hover:border-gold hover:text-sand disabled:cursor-not-allowed disabled:opacity-40";
const medium =
  "rounded-md border border-edge px-4 py-2 text-sm text-sand transition hover:border-gold disabled:cursor-not-allowed disabled:opacity-40";
const strong =
  "rounded-md bg-fire px-4 py-2 font-semibold text-night transition hover:bg-gold disabled:cursor-not-allowed disabled:opacity-50";
const panel = "mt-6 rounded-md border border-edge bg-night-2 p-4";

/** Where the season is up to, and how long an invite lasts. */
export function SpotsPanel({
  door,
  taken,
  paid,
  now,
  busy,
  move,
}: {
  door: Invite;
  taken: number;
  paid: number;
  now: number;
  busy: boolean;
  move: Move;
}) {
  const gone = spotsGone(door, now);
  const held = Math.max(0, gone - taken);
  const left = Math.max(0, door.capacity - gone);
  return (
    <section className={panel}>
      <h2 className="text-2xl text-gold">Filling the season</h2>
      <p className="mt-2 text-mute">
        <strong className="text-gold">{taken}</strong> of {door.capacity} in
        {held > 0 && (
          <>
            {" · "}
            <strong className="text-gold">{held}</strong> being held
          </>
        )}
        {" · "}
        {left > 0 ? (
          <>
            <strong className="text-gold">{left}</strong> left
          </>
        ) : (
          "none left"
        )}
        {" · "}
        <strong className="text-gold">{paid}</strong> paid
      </p>
      <FillBar taken={taken} paid={paid} capacity={door.capacity} />
      <label className="mt-4 block max-w-xs">
        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-mute">
          How long an invite lasts
        </span>
        <select
          className="w-full rounded-md border border-edge bg-night px-3 py-2 text-sand outline-none focus:border-gold"
          value={door.inviteTime ?? "until-full"}
          disabled={busy}
          onChange={(e) => void move({ do: "invite-time", time: e.target.value as InviteTime })}
        >
          {INVITE_TIMES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <span className="mt-1 block text-[13px] text-mute">
          For invites from here on. Anything already sent keeps its time.
        </span>
      </label>
    </section>
  );
}

const PICKED_WORDS: Record<HandPicked["status"], string> = {
  waiting: "No answer yet",
  in: "In",
  declined: "Can't make it",
  lapsed: "Ran out",
  cancelled: "Cancelled",
};
/** Who needs something done about them first. */
const PICKED_ORDER: HandPicked["status"][] = ["waiting", "lapsed", "in", "declined", "cancelled"];

export function HandPickedPanel({
  door,
  picked,
  origin,
  now,
  busy,
  move,
}: {
  door: Invite;
  picked: HandPicked[];
  origin: string;
  now: number;
  busy: boolean;
  move: Move;
}) {
  const [names, setNames] = useState("");
  const [note, setNote] = useState<string | null>(null);

  const words = (h: HandPicked) =>
    inviteMessage({
      name: h.name,
      seasonName: door.seasonName,
      link: inviteLink(origin, h.code),
      time: door.inviteTime,
    });

  const copy = async (h: HandPicked) => {
    try {
      await navigator.clipboard.writeText(words(h));
    } catch {
      setNote("Your browser would not copy that. Try Send instead.");
      return;
    }
    setNote(`Copied. Paste it into a message to ${h.name}.`);
    await move({ do: "sent", code: h.code });
  };

  // Their own phone does the sending, so the message comes from somebody the
  // player knows and we never hold a number for anybody who has not said yes.
  const send = async (h: HandPicked) => {
    setNote(null);
    if (!navigator.share) return copy(h);
    try {
      await navigator.share({ text: words(h) });
    } catch {
      // Backed out of the share sheet, so nothing went.
      return;
    }
    await move({ do: "sent", code: h.code });
  };

  return (
    <section className={panel}>
      <h2 className="text-2xl text-gold">Hand-pick people</h2>
      <p className="mt-1 max-w-prose text-sm text-mute">
        Ask the people you want first. Each one gets an invite of their own with a spot held for
        them, and their time starts when you send it.
      </p>
      <label className="mt-4 block max-w-md">
        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-mute">
          Names, one on each line
        </span>
        <textarea
          rows={3}
          className="w-full rounded-md border border-edge bg-night px-3 py-2 text-sand outline-none focus:border-gold"
          placeholder={"Ash Donnelly\nBo Tran"}
          value={names}
          onChange={(e) => setNames(e.target.value)}
        />
      </label>
      <button
        type="button"
        disabled={busy || names.trim().length === 0}
        onClick={async () => {
          setNote(null);
          if (await move({ do: "hand-pick", names })) setNames("");
        }}
        className={`mt-2 ${strong}`}
      >
        Hold their spots
      </button>

      {picked.length > 0 && (
        <ul className="mt-4 divide-y divide-edge rounded-md border border-edge">
          {[...picked]
            .sort(
              (a, b) =>
                PICKED_ORDER.indexOf(a.status) - PICKED_ORDER.indexOf(b.status) || a.name.localeCompare(b.name),
            )
            .map((h) => (
              <li key={h.code} className="flex flex-wrap items-center gap-2 px-4 py-3">
                {/* On a phone the name gets the line to itself, or the buttons squash it out. */}
                <span className="min-w-0 basis-full truncate text-sand sm:flex-1 sm:basis-0">{h.name}</span>
                <span className={`text-sm ${h.status === "in" ? "text-leaf" : "text-sand-2"}`}>
                  {h.status === "waiting" && !h.sentAt ? (
                    "Not sent yet"
                  ) : (
                    <>
                      {PICKED_WORDS[h.status]}
                      {h.status === "waiting" && h.expiresAt && now > 0 && (
                        <span className="tabular-nums text-mute"> · {timeLeft(h.expiresAt, now)} left</span>
                      )}
                    </>
                  )}
                </span>
                {h.status === "waiting" && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void send(h)}
                      className={h.sentAt ? small : "rounded-md bg-fire px-3 py-1 text-xs font-semibold text-night transition hover:bg-gold disabled:opacity-40"}
                    >
                      {h.sentAt ? "Send again" : "Send"}
                    </button>
                    <button type="button" disabled={busy} onClick={() => void copy(h)} className={small}>
                      Copy
                    </button>
                  </>
                )}
                {((h.status === "waiting" && h.sentAt) || h.status === "lapsed") && (
                  <button type="button" disabled={busy} onClick={() => void move({ do: "more-time", code: h.code })} className={small}>
                    More time
                  </button>
                )}
                {h.status === "waiting" && (
                  <button type="button" disabled={busy} onClick={() => void move({ do: "cancel", code: h.code })} className={small}>
                    Cancel
                  </button>
                )}
              </li>
            ))}
        </ul>
      )}
      {note && (
        <p role="status" className="mt-2 text-sm text-sand">
          {note}
        </p>
      )}
    </section>
  );
}

export function GroupLinkPanel({
  door,
  waitingOn,
  origin,
  now,
  isOrganiser,
  iAmPlaying,
  helpersLeft,
  busy,
  move,
}: {
  door: Invite;
  /** Hand-picked people who have not answered. */
  waitingOn: number;
  origin: string;
  now: number;
  isOrganiser: boolean;
  iAmPlaying: boolean;
  helpersLeft: number;
  busy: boolean;
  move: Move;
}) {
  const [sure, setSure] = useState(false);
  const [picking, setPicking] = useState(false);
  const [when, setWhen] = useState("");

  const state = doorState(door, now);
  const link = origin ? inviteLink(origin, door.code) : "";
  const unopened = state === "not-open" || state === "opens-later";
  const showLink = state !== "not-open" && state !== "under-way" && state !== "closed";

  const openNow = async () => {
    // Opening it is what puts unanswered spots back in the pool, so say so first.
    if (unopened && waitingOn > 0 && !sure) return setSure(true);
    setSure(false);
    setPicking(false);
    await move({ do: "open" });
  };

  return (
    <section className={panel}>
      <h2 className="text-2xl text-gold">The group link</h2>
      <p className="mt-1 max-w-prose text-sm text-mute">
        One link for as many groups as you like. First in, best dressed across all of them.
        {door.paymentMode === "pay-as-you-play"
          ? ` Each player pays their own share, ${formatDollars(playerShareCents(door.capacity))}.`
          : " You have covered the season in one payment, so nobody is asked for money."}
      </p>

      <p className="mt-3 text-sand" aria-live="polite">
        {state === "not-open" && "Not open yet. Only the people you hand-pick can get in."}
        {state === "opens-later" && door.opensAt && (
          <>
            Opens in <strong className="tabular-nums text-gold">{timeLeft(door.opensAt, now)}</strong>. You can send
            it out now; it lets people in by itself.
          </>
        )}
        {state === "open" &&
          (door.expiresAt ? (
            <>
              Open. Closes in <strong className="tabular-nums text-gold">{timeLeft(door.expiresAt, now)}</strong>.
            </>
          ) : (
            "Open until the season is full."
          ))}
        {state === "expired" && "Time ran out. Anybody who taps it now can go on standby."}
        {state === "closed" && "Closed. Nobody new can join until you open it again, and standby is paused."}
        {state === "under-way" && "Shut for good. The first council has been held."}
      </p>

      {showLink && (
        <>
          {isOrganiser && (
            <div className="mt-4">
              <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-mute">
                The link gives access as
              </span>
              <div className="flex flex-wrap gap-2">
                {LINK_ROLES.map((r) => {
                  const blockedHelper = r.id === "offsider" && helpersLeft <= 0;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={blockedHelper}
                      onClick={() => setInviteRole(door.code, r.id)}
                      aria-pressed={door.role === r.id}
                      title={blockedHelper ? `You have ${MAX_OFFSIDERS} offsiders, which is the limit.` : undefined}
                      className={`max-w-xs rounded-md border p-3 text-left transition ${
                        door.role === r.id ? "border-gold bg-night" : "border-edge bg-night hover:border-mute"
                      } ${blockedHelper ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
                    >
                      <span className="font-semibold text-sand">{r.name}</span>
                      <p className="mt-1 text-[13px] leading-snug text-mute">{r.blurb}</p>
                    </button>
                  );
                })}
              </div>
              {door.role === "offsider" && (
                <p className="mt-2 text-sm text-sand-2">
                  Careful: anybody who opens this link now arrives as an offsider and can move
                  people in and out. Switch it back to Player once yours is in.
                </p>
              )}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {/* Mono, not the display font. This is the one string in the app
                somebody has to read off a screen and type into a phone, and
                Rubik Dirt knocks chunks out of its glyphs: 8 reads as B and 5
                reads as S, and all four are in the code alphabet. */}
            <span className="font-mono text-4xl font-bold tracking-[0.25em] text-sand">{door.code}</span>
            <CopyButton value={door.code} label="Copy code" />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-md border border-edge bg-night px-3 py-2 text-sm text-mute">
              {link || `${"…"}/join/${door.code}`}
            </code>
            {link && <CopyButton value={link} label="Copy link" />}
          </div>
        </>
      )}

      {sure && (
        <p role="alert" className="mt-4 max-w-prose text-sm text-sand">
          {waitingOn === 1 ? "One person has" : `${waitingOn} people have`} not answered yet. Once the link opens,{" "}
          {waitingOn === 1 ? "their spot goes" : "their spots go"} back in the pool for anybody to take.
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {unopened && (
          <button type="button" disabled={busy} onClick={() => void openNow()} className={strong}>
            {sure ? "Yes, open it now" : "Open it now"}
          </button>
        )}
        {unopened && !picking && (
          <button type="button" disabled={busy} onClick={() => setPicking(true)} className={medium}>
            {state === "opens-later" ? "Change when it opens" : "Open it later"}
          </button>
        )}
        {state === "closed" && (
          <button type="button" disabled={busy} onClick={() => void openNow()} className={strong}>
            Open it again
          </button>
        )}
        {(state === "expired" || (state === "open" && door.expiresAt && door.expiresAt !== door.joinBy)) && (
          <button type="button" disabled={busy} onClick={() => void move({ do: "more-time-on-link" })} className={medium}>
            Add more time
          </button>
        )}
        {(state === "open" || state === "expired") && (
          <button type="button" disabled={busy} onClick={() => void move({ do: "close" })} className={medium}>
            Close it
          </button>
        )}
        {isOrganiser && !iAmPlaying && state !== "under-way" && (
          <Link
            href={`/join/${door.code}`}
            className="rounded-md border border-edge px-4 py-2 text-sm text-mute transition hover:border-gold hover:text-sand"
          >
            Take a spot and play too
          </Link>
        )}
      </div>

      {picking && unopened && (
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-mute">Opens at</span>
            <input
              type="datetime-local"
              className="rounded-md border border-edge bg-night px-3 py-2 text-sand outline-none focus:border-gold"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
            />
          </label>
          <button
            type="button"
            disabled={busy || !when}
            onClick={async () => {
              // The box gives this phone's own time, so turn it into a moment here.
              if (await move({ do: "open", at: new Date(when).toISOString() })) setPicking(false);
            }}
            className={strong}
          >
            Set it
          </button>
          <button type="button" onClick={() => setPicking(false)} className={medium}>
            Cancel
          </button>
        </div>
      )}
    </section>
  );
}

/** Who missed out and still wants in. Enough of them is a reason to run a second season. */
export function StandbyPanel({ standby, now }: { standby: Standby[]; now: number }) {
  const line = standbyLine(standby);
  const offers = standby.filter((s) => s.status === "offered");
  if (line.length + offers.length === 0) return null;
  return (
    <section className={panel}>
      <h2 className="text-2xl text-gold">On standby</h2>
      <p className="mt-1 max-w-prose text-sm text-mute">
        {line.length > 0 ? (
          <>
            <strong className="text-gold">{line.length}</strong> {line.length === 1 ? "person wants" : "people want"} in.
            The next in line is offered any spot that comes up before the first council.
          </>
        ) : (
          "Everybody on standby has been offered a spot."
        )}
      </p>
      <ol className="mt-3 divide-y divide-edge rounded-md border border-edge">
        {offers.map((s) => (
          <li key={s.userId} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="min-w-0 basis-full truncate sm:flex-1 sm:basis-0 text-sand">{s.displayName}</span>
            <span className="text-sm text-gold">
              Offered a spot
              {s.offerExpiresAt && now > 0 && (
                <span className="tabular-nums text-mute"> · {timeLeft(s.offerExpiresAt, now)} left</span>
              )}
            </span>
          </li>
        ))}
        {line.map((s, i) => (
          <li key={s.userId} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="w-6 tabular-nums text-mute">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-sand">{s.displayName}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }}
      className="shrink-0 rounded-md bg-fire px-4 py-2 font-semibold text-night transition hover:bg-gold"
    >
      {copied ? "Copied" : label}
    </button>
  );
}
