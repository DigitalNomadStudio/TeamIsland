"use client";

/**
 * Exile Island: where a torch that has gone out keeps playing.
 *
 * Everybody in the season can look in and see the ladder and the two tribes.
 * The duel, the twist and the message are only ever sent to a phone that is on
 * Exile Island, so this screen hides nothing: it shows what it was given.
 */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ISLAND_TIME_ZONE } from "@/modules/game-core";
import { MAX_EXILE_MESSAGE_LENGTH } from "@/modules/messaging";
import { useUser } from "@/lib/firebase/auth";
import type { ExileDuelView, ExileLadderLine, ExileTwistView, ExileView } from "@/lib/firebase/exile-view";
import { chooseExileTwist, loadExile, sendExileMessage } from "@/app/season/[id]/exile/actions";
import { ChatShell } from "@/components/chat/parts";
import { Bandana } from "@/components/tribes/parts";
import { Face } from "@/components/faces/Face";

type Ask = (send: (token: string) => Promise<{ ok: boolean; message?: string }>) => Promise<{ ok: boolean; message?: string }>;

const CARD = "rounded-2xl border border-edge bg-night-2 p-5";

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-AU", {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: ISLAND_TIME_ZONE,
  });
}

function points(n: number): string {
  return `${n} ${n === 1 ? "point" : "points"}`;
}

function place(n: number): string {
  const tens = n % 100;
  const end = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${end}`;
}

export function ExileScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const [view, setView] = useState<ExileView | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const answer = await loadExile(await user.getIdToken(), seasonId);
      setView(answer);
      setProblem(answer.ok ? null : (answer.message ?? null));
    } catch {
      setProblem("No signal. Try again in a moment.");
    }
  }, [user, seasonId]);

  // Fetch on open. State is set from the server's answer, never synchronously here.
  useEffect(() => {
    let stopped = false;
    void (async () => {
      if (!stopped) await load();
    })();
    return () => {
      stopped = true;
    };
  }, [load]);

  if (!configured) return <ChatShell step="Exile Island" title="No database behind this build">{null}</ChatShell>;
  if (loading || (user && view === null && !problem)) {
    return <ChatShell step="Exile Island" title="One moment">{null}</ChatShell>;
  }
  if (!user || !view?.ok) {
    return (
      <ChatShell step="Exile Island" title={user ? "Not from here" : "Sign in first"}>
        <p className="text-mute">{problem ?? "Exile Island is for the people in this season."}</p>
        <p className="mt-4">
          <Link href="/seasons" className="text-gold underline">
            My seasons
          </Link>
        </p>
      </ChatShell>
    );
  }

  /** Send something, then read the island again so the screen is the server's. */
  const ask: Ask = async (send) => {
    try {
      const answer = await send(await user.getIdToken());
      if (answer.ok) await load();
      return answer;
    } catch {
      return { ok: false, message: "No signal. Nothing was sent; try again." };
    }
  };

  const ladder = view.ladder ?? [];
  const mine = ladder.find((l) => l.playerId === view.meId);
  const unit = view.unit ?? "week";
  const step = [view.seasonName, view.period].filter(Boolean).join(" · ");

  return (
    <ChatShell step={step || "Exile Island"} title="Exile Island">
      {problem ? <p className="mb-4 text-sm text-fire">{problem}</p> : null}

      {view.onExile ? (
        <MyPlace mine={mine} count={ladder.length} latestLabel={view.latestLabel} />
      ) : (
        <p className="text-mute">
          When a torch goes out, the game does not stop. Exile Island does the same challenges on a ladder of its own,
          and somebody out there wants your spot.
        </p>
      )}

      {view.champion ? (
        <Card title="Champion of Exile Island" loud>
          <p className="font-display text-3xl text-sand">{view.champion}</p>
          <p className="mt-1 text-sm text-mute">Top of the ladder when it closed.</p>
        </Card>
      ) : null}

      {view.duel ? <Duel seasonId={seasonId} duel={view.duel} unit={unit} /> : null}
      {view.twist ? (
        // Keyed, so a new week starts with nothing picked.
        <Twist key={view.twist.period} seasonId={seasonId} twist={view.twist} unit={unit} ask={ask} />
      ) : null}

      {view.onExile ? (
        <Card title="Your challenges">
          {(view.challenges ?? []).length === 0 ? (
            <p className="text-sm text-mute">Nothing open right now. The next one lands as a notification.</p>
          ) : (
            <ul className="space-y-2">
              {(view.challenges ?? []).map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/season/${seasonId}/challenges/${c.id}`}
                    className={`block rounded-xl border px-4 py-3 transition hover:border-gold ${
                      c.entered ? "border-edge" : "border-fire"
                    }`}
                  >
                    <span className="block text-lg text-sand">{c.name}</span>
                    <span className="block text-sm text-mute">
                      {c.entered ? "Your entry is in." : `Open until ${when(c.deadlineAt)}.`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      <Ladder rows={ladder} meId={view.meId} latestLabel={view.latestLabel} />
      <Tribes view={view} />
      {view.lastDuel ? <LastDuel duel={view.lastDuel} /> : null}
      {view.returned && view.returned.length > 0 ? (
        <Card title="Back in the game">
          <ul className="space-y-1 text-sand">
            {view.returned.map((r) => (
              <li key={`${r.label}-${r.name}`}>
                {r.name} <span className="text-sm text-mute">· {r.label}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {view.onExile ? <OneMessage seasonId={seasonId} unit={unit} canSend={view.canSendMessage === true} ask={ask} /> : null}

      <p className="mt-6 flex flex-wrap gap-5 text-sm">
        <Link href={`/season/${seasonId}/chats`} className="text-gold underline">
          The chats
        </Link>
        <Link href={`/season/${seasonId}/challenges`} className="text-gold underline">
          All challenges
        </Link>
      </p>
    </ChatShell>
  );
}

function Card({ title, loud, children }: { title: string; loud?: boolean; children: ReactNode }) {
  return (
    <section className={`mt-5 ${CARD} ${loud ? "border-gold" : ""}`}>
      <h2 className="text-xl text-gold">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function MyPlace({ mine, count, latestLabel }: { mine?: ExileLadderLine; count: number; latestLabel?: string }) {
  if (!mine || !latestLabel) {
    return (
      <div className={CARD}>
        <p className="text-2xl text-sand">You are still playing.</p>
        <p className="mt-2 text-mute">
          You do the same challenges as the main game, ranked against everybody else out here. Your first points land
          when the next challenge closes.
        </p>
      </div>
    );
  }
  return (
    <div className={`${CARD} flex items-center gap-5`}>
      <p className="font-display text-6xl text-gold">{place(mine.rank)}</p>
      <div>
        <p className="text-lg text-sand">
          of {count}, on {points(mine.total)}
        </p>
        <p className="text-sm text-mute">
          {points(mine.latest)} in {latestLabel}
          {mine.wins > 0 ? ` · ${mine.wins} ${mine.wins === 1 ? "win" : "wins"}` : ""}
        </p>
      </div>
    </div>
  );
}

function Duel({ seasonId, duel, unit }: { seasonId: string; duel: ExileDuelView; unit: string }) {
  const toDo = duel.state === "open" && duel.challengeId !== undefined && !duel.entered;
  return (
    <Card title={`The return duel · ${duel.label}`} loud={toDo}>
      <p className="text-2xl text-sand">One of you goes back in.</p>
      <p className="mt-2 text-sm text-mute">
        Everybody on Exile Island is in it. The duel counts double, then your last two {unit}s are added on, so
        turning up now matters more than how long you have been here. The main game does not know it is on.
      </p>
      {toDo ? (
        <>
          <p className="mt-3 text-sm text-sand">Closes {when(duel.deadlineAt)}.</p>
          <Link
            href={`/season/${seasonId}/challenges/${duel.challengeId}`}
            className="mt-3 block rounded-xl bg-fire px-4 py-3 text-center font-display text-xl text-night"
          >
            Fight the duel
          </Link>
        </>
      ) : (
        <p className="mt-3 text-sm text-sand">
          {duel.entered
            ? "Your go is in. Who is going back comes out after council."
            : duel.state === "coming"
              ? `Opens ${when(duel.opensAt)}.`
              : duel.state === "open"
                ? "It is on now. You landed here after it opened, so you are not in this one."
                : "It has closed. Who is going back comes out after council."}
        </p>
      )}
    </Card>
  );
}

function LastDuel({ duel }: { duel: NonNullable<ExileView["lastDuel"]> }) {
  return (
    <Card title={`How the duel went · ${duel.label}`}>
      <p className="text-sm text-mute">
        {duel.winner ? `${duel.winner} went back in.` : "Nobody went back in."} Duel points count double, plus average
        points over the last two.
      </p>
      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-mute">
            <th className="font-normal">Player</th>
            <th className="text-right font-normal">Duel</th>
            <th className="text-right font-normal">Lately</th>
            <th className="text-right font-normal">All up</th>
          </tr>
        </thead>
        <tbody>
          {duel.rows.map((r) => (
            <tr key={r.name} className={r.mine ? "text-gold" : "text-sand"}>
              <td className="py-1">{r.mine ? "You" : r.name}</td>
              <td className="text-right tabular-nums">{r.place === null ? "no go" : place(r.place)}</td>
              <td className="text-right tabular-nums">{r.form}</td>
              <td className="text-right tabular-nums">{r.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function Twist({ seasonId, twist, unit, ask }: { seasonId: string; twist: ExileTwistView; unit: string; ask: Ask }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function choose() {
    if (!picked || busy) return;
    setBusy(true);
    const answer = await ask((token) => chooseExileTwist(token, seasonId, twist.period, picked));
    setProblem(answer.ok ? null : (answer.message ?? "That did not go through."));
    setBusy(false);
  }

  if (twist.chosen) {
    return (
      <Card title={`The twist · ${twist.label}`}>
        <p className="text-2xl text-sand">{twist.chosen.name}</p>
        <p className="mt-1 text-sm text-mute">{twist.chosen.words}</p>
        <p className="mt-2 text-sm text-mute">
          {twist.mine ? "You chose it" : `${twist.chooser} chose it`} for {twist.tribe}. The main game does not hear it is
          coming.
        </p>
      </Card>
    );
  }
  if (!twist.mine) {
    return (
      <Card title={`The twist · ${twist.label}`}>
        <p className="text-sand">
          {twist.tribe} won the {unit}. {twist.chooser} is choosing what hits the main game.
        </p>
      </Card>
    );
  }
  return (
    <Card title={`The twist · ${twist.label}`} loud>
      <p className="text-2xl text-sand">What hits the main game?</p>
      <p className="mt-1 text-sm text-mute">
        {twist.tribe} won the {unit} and you topped it, so it is your call. You get one go, and they do not hear it is
        coming.
      </p>
      <ul className="mt-3 space-y-2">
        {twist.choices.map((c) => (
          <li key={c.effect}>
            <label
              className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${
                picked === c.effect ? "border-gold" : "border-edge"
              }`}
            >
              <input
                type="radio"
                name="twist"
                checked={picked === c.effect}
                onChange={() => setPicked(c.effect)}
                className="mt-1 size-5 shrink-0 accent-[var(--color-gold)]"
              />
              <span>
                <span className="block text-lg text-sand">{c.name}</span>
                <span className="block text-sm text-mute">{c.words}</span>
                <span className="block text-xs text-mute">Choose by {when(c.chooseBy)}.</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={!picked || busy}
        onClick={() => void choose()}
        className="mt-3 w-full rounded-xl bg-fire px-4 py-3 font-display text-xl text-night disabled:opacity-40"
      >
        {busy ? "Sending…" : "That one"}
      </button>
      {problem ? (
        <p role="alert" className="mt-3 text-sm text-fire">
          {problem}
        </p>
      ) : null}
    </Card>
  );
}

function Ladder({ rows, meId, latestLabel }: { rows: ExileLadderLine[]; meId?: string; latestLabel?: string }) {
  return (
    <Card title="The ladder">
      {rows.length === 0 ? (
        <p className="text-sm text-mute">Nobody is out here yet.</p>
      ) : (
        <>
          <p className="text-sm text-mute">
            Points for where you finish in every challenge, added up all season. Top of it at the end wins the Exile
            Island title.
          </p>
          <ol className="mt-3 space-y-1">
            {rows.map((r) => (
              <li
                key={r.playerId}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
                  r.playerId === meId ? "bg-gold/15 text-sand" : "text-txt"
                }`}
              >
                <span className="w-5 text-mute tabular-nums">{r.rank}</span>
                <Face id={r.playerId} name={r.name} size="sm" />
                <span className="min-w-0 flex-1 truncate">{r.playerId === meId ? "You" : r.name}</span>
                {latestLabel && r.latest > 0 ? <span className="text-xs text-leaf tabular-nums">+{r.latest}</span> : null}
                <span className="w-8 text-right text-sand tabular-nums">{r.total}</span>
              </li>
            ))}
          </ol>
          {latestLabel ? <p className="mt-2 text-xs text-mute">The plus is what came in from {latestLabel}.</p> : null}
        </>
      )}
    </Card>
  );
}

function Tribes({ view }: { view: ExileView }) {
  const tribes = view.tribes ?? [];
  if (tribes.length === 0) return null;
  return (
    <Card title="The two Exile tribes">
      <div className="grid grid-cols-2 gap-3">
        {tribes.map((t) => (
          <div key={t.id} className="rounded-xl border border-edge p-3" style={{ borderTopColor: t.colour, borderTopWidth: 5 }}>
            <p className="flex items-center gap-2 text-lg text-sand">
              <Bandana colour={t.colour} />
              {t.name}
            </p>
            <ul className="mt-2 space-y-1 text-sm">
              {t.members.map((m) => (
                <li key={m.id} className={`flex items-center gap-2 ${m.id === view.meId ? "text-gold" : "text-txt"}`}>
                  <Face id={m.id} name={m.name} size="sm" />
                  {m.id === view.meId ? "You" : m.name}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {(view.weeks ?? []).length > 0 ? (
        <ul className="mt-4 space-y-1 text-sm text-sand">
          {(view.weeks ?? []).map((w) => (
            <li key={w.period}>
              <span className="text-mute">{w.label}:</span>{" "}
              {w.winner ? `${w.winner} won it, ${w.score}` : "nobody had a go, so nobody won it"}
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

function OneMessage({ seasonId, unit, canSend, ask }: { seasonId: string; unit: string; canSend: boolean; ask: Ask }) {
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<{ ok: boolean; message?: string } | null>(null);

  async function send() {
    if (!words.trim() || busy) return;
    setBusy(true);
    const got = await ask((token) => sendExileMessage(token, seasonId, words));
    setAnswer(got);
    if (got.ok) setWords("");
    setBusy(false);
  }

  return (
    <Card title="One message to the main game">
      {answer?.ok ? (
        <p role="status" className="text-sand">
          {answer.message}
        </p>
      ) : !canSend ? (
        <p className="text-sm text-mute">
          Exile Island has sent its message for now. There is one a {unit} between all of you, first in.
        </p>
      ) : (
        <>
          <p className="text-sm text-mute">
            One a {unit}, between everybody out here. The host reads it to the whole season and never says who wrote it.
          </p>
          <label className="mt-3 block text-xs text-mute">
            What do they need to hear?
            <textarea
              value={words}
              onChange={(e) => setWords(e.target.value)}
              maxLength={MAX_EXILE_MESSAGE_LENGTH}
              rows={3}
              className="mt-1 w-full rounded-lg border border-edge bg-night p-3 text-base text-txt"
            />
          </label>
          <div className="mt-2 flex items-center gap-3">
            <span className="flex-1 text-xs text-mute tabular-nums">{MAX_EXILE_MESSAGE_LENGTH - words.length} left</span>
            <button
              type="button"
              disabled={!words.trim() || busy}
              onClick={() => void send()}
              className="rounded-xl bg-fire px-5 py-2 font-display text-xl text-night disabled:opacity-40"
            >
              {busy ? "Sending…" : "Send it"}
            </button>
          </div>
          {answer && !answer.ok ? (
            <p role="alert" className="mt-2 text-sm text-fire">
              {answer.message}
            </p>
          ) : null}
        </>
      )}
    </Card>
  );
}
