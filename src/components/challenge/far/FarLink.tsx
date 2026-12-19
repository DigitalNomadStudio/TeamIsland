"use client";

/**
 * A player's side of Faraway Friends: make the link, send it to one person, and watch for the
 * photo. Where they are is asked for once, on the tap that makes the link, and never again.
 *
 * Runs the real thing and the demo. What is behind each button is the caller's, in `far`.
 */
import { useEffect, useState, type ReactNode } from "react";
import { kmWords } from "@/modules/challenge-engine";
import { whereAmI } from "@/components/camera-link/place";
import { CopyLink } from "@/components/camera-link/CopyLink";
import type { MyFar } from "@/lib/firebase/far-server";
import { ShowMe } from "../show/ShowMe";
import { Buzz } from "./Buzz";
import { FarPhoto } from "./FarPhoto";

export type Made = { ok: true; token: string } | { ok: false; message: string };

export interface FarPlay {
  mine: MyFar;
  /** Where the kilometres start from. "town" is a junior season, where no phone is asked. */
  from: "here" | "town" | "pretend";
  /** The whole web address for a token. */
  urlFor: (token: string) => string;
  /** Once it is made, `mine` has the same token in it. */
  makeLink: (place?: unknown) => Promise<Made>;
  /** Look again for a photo. */
  refresh: () => Promise<void>;
  loadPhoto: () => Promise<string | null>;
  /** Left out when there is nobody else to take it down from. */
  takeDown?: () => Promise<string | null>;
  /** Being tried out with no tribe behind it. */
  alone?: boolean;
  /** Whose phone to buzz when it lands. Left out when nothing real is coming back. */
  buzz?: string;
  /** Drawn instead of a photo, when the demo has none to show. */
  picture?: ReactNode;
}

/** Often enough to feel live, seldom enough to leave the battery alone. */
const LOOK_AGAIN_MS = 20_000;

const big = "mt-5 w-full rounded-full bg-fire py-4 text-lg font-semibold text-night disabled:opacity-50";

/** It comes from the player's own phone, so it reads like them and not like us. */
export const linkMessage = (url: string) =>
  `Can you take a photo for me? It can be of anything. Tap this and it comes straight back to me: ${url} The further away you are, the better. It only works for a day.`;

/** The phone's own list of people to send to. False when it wouldn't open, or they backed out. */
async function openShare(url: string): Promise<boolean> {
  try {
    await navigator.share({ text: linkMessage(url) });
    return true;
  } catch {
    return false;
  }
}

export function FarLink({ far }: { far: FarPlay }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { token, km, photo, town } = far.mine;
  const { refresh } = far;
  const waiting = token !== undefined;

  // Looks again while they wait. State only ever changes when the answer comes back.
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, LOOK_AGAIN_MS);
    return () => clearInterval(timer);
  }, [waiting, refresh]);

  async function make() {
    setBusy(true);
    setProblem(null);
    try {
      const where = far.from === "here" ? await whereAmI() : undefined;
      if (where && !where.ok) return setProblem(where.message);
      const made = await far.makeLink(where?.place);
      if (!made.ok) return setProblem(made.message);
      // Straight on to who it's going to. A phone can refuse once it has stopped to ask about
      // location, and then the button on the next screen does the same thing.
      if (far.from !== "pretend" && typeof navigator.share === "function") void openShare(far.urlFor(made.token));
    } catch {
      setProblem("No signal. Try again in a moment.");
    } finally {
      setBusy(false);
      window.scrollTo(0, 0);
    }
  }

  const trouble = problem ? (
    <p role="alert" className="mt-4 rounded-xl border border-fire p-4 text-txt">
      {problem}
    </p>
  ) : null;

  if (token === undefined) {
    return (
      <div>
        <ShowMe id="A104" />
        <p className="mt-5 text-center text-txt">
          {far.from === "town"
            ? "Pick a grown-up in your family, and send it with a parent or guardian beside you."
            : "Pick somebody you know, 18 or over, as far away as you can."}
        </p>
        {trouble}
        <button type="button" onClick={() => void make()} disabled={busy} className={big}>
          {busy ? "One moment…" : problem ? "Try again" : "Send your phone"}
        </button>
        {far.from === "here" ? (
          <p className="mt-3 text-center text-sm text-mute">
            Your phone asks where you are, once. Nobody {far.alone ? "else" : "in the game"} sees it, and it&apos;s deleted when this closes.
          </p>
        ) : null}
      </div>
    );
  }

  const landed = km !== undefined;
  return (
    <div>
      {landed ? (
        <div role="status" className="rounded-2xl border border-leaf/50 bg-leaf/10 p-5 text-center">
          <p className="font-display text-3xl text-sand">It&apos;s landed!</p>
          <p className="mt-1 font-display text-5xl text-gold">{kmWords(km)}</p>
          {town ? <p className="mt-1 text-txt">📍 {town}</p> : null}
          <p className="mt-2 text-txt">
            {far.alone
              ? "That's it, nothing else to do. Only you can see this one. In a season, everybody sees it with the results."
              : "Banked for your tribe, and nothing else to do. Everybody sees it with the results."}
          </p>
        </div>
      ) : null}
      {landed ? (
        <div className="mt-4">
          {/* A new photo is a new distance, so this starts again when a longer one lands. */}
          {far.picture ?? (
            <FarPhoto key={km} state={photo} alt="The photo that came back for you" load={far.loadPhoto} onTakeDown={far.takeDown} />
          )}
        </div>
      ) : null}

      <Send url={far.urlFor(token)} again={landed} alone={far.alone === true} />

      {landed ? null : far.buzz ? (
        <Buzz uid={far.buzz} />
      ) : (
        <p role="status" className="mt-5 text-center text-mute">
          Waiting for the photo. You can close this.
        </p>
      )}
    </div>
  );
}

function Send({ url, again, alone }: { url: string; again: boolean; alone: boolean }) {
  const [open, setOpen] = useState(!again);
  const message = linkMessage(url);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-4 w-full rounded-full border border-edge py-3 text-txt">
        Know somebody further away?
      </button>
    );
  }
  // This only ever shows after a tap, so it never runs on the server.
  const canShare = typeof navigator.share === "function";
  return (
    <section className={again ? "mt-4" : ""}>
      <h2 className="text-2xl text-gold">{again ? "Try somebody further away" : "Your link is ready"}</h2>
      <p className="mt-1 text-txt">
        {again
          ? "Send the same link. The longer one counts."
          : alone
            ? "Send it to one person."
            : "Send it to one person. It's yours alone, so don't share it with the rest of your tribe or you will be disqualified."}
      </p>
      {canShare ? (
        <button type="button" onClick={() => void openShare(url)} className={big}>
          Send it
        </button>
      ) : null}
      <CopyLink text={message} label="Copy the message" />
    </section>
  );
}
