"use client";

/**
 * Buried Treasure in a season: one map for the whole tribe, everybody on their own phone, with
 * the tribe's own chat underneath it.
 *
 * The phone never knows where a bag is until it comes up, except the nearest one from a hole
 * this player dug. The server decides whose dig it is and says no in plain words.
 *
 * Everybody counts from the gold square. It is the last hole dug, and it stays where it is
 * while somebody has a square picked, so a mate digging doesn't move it out from under them.
 * Tapping a message turns gold the hole that message was counting from.
 */
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { User } from "firebase/auth";
import { ISLAND_TIME_ZONE } from "@/modules/game-core";
import { digHere, tellTribe } from "@/app/season/[id]/challenges/treasure-actions";
import { watchLines } from "@/lib/firebase/chats";
import type { LineDoc } from "@/lib/firebase/chat-docs";
import type { TreasureView } from "@/lib/firebase/treasure-server";
import { Compass } from "./Compass";
import { TreasureGrid } from "./TreasureGrid";

const EVERY_MS = 3_000;
const NO_SIGNAL = "No signal. Try again in a moment.";

const clock = (iso: string) =>
  new Date(iso).toLocaleString("en-AU", { weekday: "long", hour: "numeric", minute: "2-digit", hour12: true, timeZone: ISLAND_TIME_ZONE });

export function TribeTreasure({
  user,
  seasonId,
  instanceId,
  onClosed,
}: {
  user: User;
  seasonId: string;
  instanceId: string;
  /** It's over: load the results. */
  onClosed: () => Promise<void>;
}) {
  const [view, setView] = useState<TreasureView | null>(null);
  const [lines, setLines] = useState<LineDoc[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  /** The gold square, when it isn't just the last hole. */
  const [held, setHeld] = useState<number | null>(null);
  const [typing, setTyping] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const look = useCallback(async () => {
    const answer = await fetch(`/api/season/${seasonId}/challenge/${instanceId}/treasure`, {
      headers: { authorization: `Bearer ${await user.getIdToken()}` },
      cache: "no-store",
    });
    if (!answer.ok) return;
    const next = (await answer.json()) as TreasureView | null;
    if (next) setView(next);
    // Nothing to show means it has closed.
    else await onClosed();
  }, [user, seasonId, instanceId, onClosed]);

  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    const run = async () => {
      if (document.visibilityState === "visible") await look().catch(() => {});
      if (!stopped) timer = window.setTimeout(run, EVERY_MS);
    };
    void run();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [look]);

  const roomId = view?.roomId;
  useEffect(() => {
    if (!roomId) return;
    return watchLines(seasonId, roomId, setLines, () => setLines([]));
  }, [seasonId, roomId]);

  const chat = useRef<HTMLDivElement>(null);
  const lastLine = lines[lines.length - 1]?.id;
  useEffect(() => {
    chat.current?.scrollTo({ top: chat.current.scrollHeight });
  }, [lastLine]);

  // The map and the chat fill a phone between them, so start with the pair of them in view.
  const top = useRef<HTMLDivElement>(null);
  const ready = view !== null;
  useEffect(() => {
    if (ready) top.current?.scrollIntoView({ block: "start" });
  }, [ready]);

  if (!view) return <p className="text-mute">Unrolling the map…</p>;

  const newest = view.holes[view.holes.length - 1];
  // Whoever has just dug counts from their own hole until they've told somebody.
  const usual = view.toTell ?? newest?.square ?? null;
  const base = held ?? usual;
  const secret = view.secrets.find((s) => s.hole === base)?.bag;
  const telling = view.toTell !== undefined && base === view.toTell;
  const found = view.holes.filter((h) => h.bag).length;
  const canDig = view.turn === "dig" && !telling;
  // Somebody dug while this player had a square picked.
  const chosen = picked !== null && !view.holes.some((h) => h.square === picked) ? picked : null;

  const status = telling
    ? `${newest?.square === base && newest.bag ? "You got one! 💰" : "You dug here."} You can see the nearest bag, and nobody else can. Tell them the way from the gold square.`
    : view.turn === "somebody-else"
      ? "Somebody else has to dig next. Help them find it."
      : view.turn === "none"
        ? view.nextAt
          ? `No digs left for now. Your next one lands ${clock(view.nextAt)}.`
          : "You've used all your digs. You can still help."
        : base === null
          ? `${view.bags} bags are buried here. Find them before the other tribe does. Dig anywhere.`
          : "Your dig. Follow the last message, counting from the gold square.";

  function tap(square: number) {
    if (!canDig || busy || view!.holes.some((h) => h.square === square)) return;
    setNotice(null);
    if (square === chosen) {
      setPicked(null);
      setHeld(null);
    } else {
      setPicked(square);
      setHeld(base);
    }
  }

  async function dig() {
    if (chosen === null || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const answer = await digHere(await user.getIdToken(), seasonId, instanceId, chosen);
      if (!answer.ok) setNotice(answer.message);
      setPicked(null);
      setHeld(null);
      await look();
    } catch {
      setNotice(NO_SIGNAL);
    } finally {
      setBusy(false);
    }
  }

  async function say(e: FormEvent) {
    e.preventDefault();
    const body = typing.trim();
    if (!body || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const answer = await tellTribe(await user.getIdToken(), seasonId, instanceId, base, body);
      if (answer.ok) {
        setTyping("");
        setNotice(answer.held ?? null);
        await look();
      } else setNotice(answer.message);
    } catch {
      setNotice(NO_SIGNAL);
    } finally {
      setBusy(false);
    }
  }

  const map = { columns: view.columns, rows: view.rows, bags: view.holes.filter((h) => h.bag).map((h) => h.square) };
  const shown = lines.filter((l) => l.status === "sent" && !l.headline && !l.subject);

  return (
    <div ref={top} className="scroll-mt-2">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <p className="text-sm text-mute">
            Us <span key={`us${found}`} className="count-pop inline-block font-bold text-gold">💰 {found}</span>
            {view.theirs !== undefined ? (
              <>
                <span className="mx-2">Them</span>
                <span key={`them${view.theirs}`} className="count-pop inline-block font-bold text-gold">💰 {view.theirs}</span>
              </>
            ) : null}
            <span className="ml-2">of {view.bags}</span>
          </p>
          <p role="status" className="mt-1 text-sm font-semibold text-sand">{status}</p>
          {view.ready > 1 ? <p className="mt-1 text-sm text-mute">You have {view.ready} digs.</p> : null}
        </div>
        <Compass className="w-22 shrink-0" />
      </div>
      <div className="mt-1">
        <TreasureGrid map={map} dug={view.holes.map((h) => h.square)} base={base ?? undefined} picked={chosen ?? undefined} secret={secret} onTap={tap} />
      </div>
      {held !== null && held !== usual ? (
        <button
          type="button"
          onClick={() => {
            setHeld(null);
            setPicked(null);
          }}
          className="mt-2 min-h-11 w-full rounded-full border border-gold text-sm text-gold"
        >
          {newest && !newest.mine ? `${newest.by} has dug since. ` : ""}Go to the newest hole
        </button>
      ) : null}
      {/* The chat stays on the screen with the map, so nobody has to leave one to look at the other. */}
      <div className="sticky bottom-0 z-10 -mx-4 bg-night px-4 pt-1.5 pb-2">
        <div className="rounded-2xl border border-edge bg-night-2 px-3 py-1.5 text-sm">
          <p className="text-[0.65rem] tracking-[0.16em] text-gold uppercase">Your tribe&apos;s chat</p>
          <div ref={chat} aria-live="polite" className={`overflow-y-auto leading-5 ${telling ? "h-10" : "h-20"}`}>
            {shown.length === 0 ? <p className="text-mute">Nothing said yet.</p> : null}
            {shown.map((l) => {
              const from = l.hole?.instanceId === instanceId ? l.hole.square : null;
              const words = (
                <>
                  <span className="font-semibold text-sand">{l.authorId === user.uid ? "You" : l.authorName}:</span> {l.body}
                </>
              );
              return from === null ? (
                <p key={l.id} className="py-0.5 break-words text-txt">{words}</p>
              ) : (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    setHeld(from);
                    setPicked(null);
                  }}
                  aria-label={`${l.authorName}: ${l.body} Show the square this counts from.`}
                  className={`block w-full border-l-3 py-0.5 pl-2 text-left break-words text-txt ${from === base ? "border-gold bg-gold/10" : "border-edge"}`}
                >
                  {words}
                </button>
              );
            })}
          </div>
        </div>
        {notice ? <p role="alert" className="mt-1.5 text-sm text-fire">{notice}</p> : null}
        <form onSubmit={say} className="mt-1.5 flex gap-2">
          <input
            value={typing}
            onChange={(e) => setTyping(e.target.value)}
            maxLength={200}
            autoComplete="off"
            enterKeyHint="send"
            aria-label={telling ? "Tell your tribe where it is" : "Say something to your tribe"}
            placeholder={telling ? "Like: 2 north, 1 east" : "Say something to your tribe"}
            className={`min-w-0 flex-1 rounded-full border bg-night px-4 py-2.5 text-base text-txt placeholder:text-mute ${telling ? "border-gold" : "border-edge"}`}
          />
          <button
            type="submit"
            disabled={typing.trim() === "" || busy}
            className="rounded-full border border-edge px-5 font-semibold text-mute enabled:border-fire enabled:bg-fire enabled:text-night"
          >
            Send
          </button>
        </form>
        {canDig ? (
          <button
            type="button"
            disabled={chosen === null || busy}
            onClick={() => void dig()}
            className="mt-1.5 w-full rounded-full border border-gold py-3 font-semibold text-gold enabled:border-fire enabled:bg-fire enabled:text-night"
          >
            {chosen === null ? "Tap a square" : "Dig here"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
