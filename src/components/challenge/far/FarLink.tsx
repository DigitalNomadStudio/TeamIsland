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
import { FarPhoto } from "./FarPhoto";

export interface FarPlay {
  mine: MyFar;
  /** Where the kilometres start from. "town" is a junior season, where no phone is asked. */
  from: "here" | "town" | "pretend";
  /** The whole web address for a token. */
  urlFor: (token: string) => string;
  /** Resolves to a refusal, or null once `mine` has a token in it. */
  makeLink: (place?: unknown) => Promise<string | null>;
  /** Look again for a photo. */
  refresh: () => Promise<void>;
  loadPhoto: () => Promise<string | null>;
  takeDown: () => Promise<string | null>;
  /** Drawn instead of a photo, when the demo has none to show. */
  picture?: ReactNode;
}

/** Often enough to feel live, seldom enough to leave the battery alone. */
const LOOK_AGAIN_MS = 20_000;

const big = "mt-5 w-full rounded-full bg-fire py-4 text-lg font-semibold text-night disabled:opacity-50";
const card = "rounded-2xl border border-edge bg-night-2 p-5";
const label = "text-[0.7rem] tracking-[0.16em] text-gold uppercase";

/** It comes from the player's own phone, so it reads like them and not like us. */
export const linkMessage = (url: string) =>
  `Can you do me a favour? I'm in a game and I need a photo of you in front of a landmark, as far from me as I can get. It takes a minute and there's nothing to install: ${url} It only works for a day, so the sooner the better. Thank you!`;

export function FarLink({ far }: { far: FarPlay }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { token, km, photo } = far.mine;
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
      if (far.from === "here") {
        const where = await whereAmI();
        setProblem(where.ok ? await far.makeLink(where.place) : where.message);
      } else setProblem(await far.makeLink());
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
        <div className={card}>
          <p className={label}>Who to ask</p>
          <p className="mt-2 text-txt">
            {far.from === "town"
              ? "One grown-up in your family, as far away as you can think of. Have a parent or guardian with you when you send it."
              : "One person you know, 18 or over, as far away as you can think of. Near is fine too. Every kilometre counts."}
          </p>
          <p className="mt-2 text-txt">They have to be near something that shows where they are, and awake some time in the next day.</p>
        </div>
        <div className={`mt-4 ${card}`}>
          <p className={label}>Where it&apos;s measured from</p>
          <p className="mt-2 text-txt">
            {far.from === "here"
              ? "Where you are when you make the link. Your phone will ask, so tap Allow. We keep it to the nearest hundred metres or so, nobody in the game sees it, and it's deleted when the challenge closes."
              : far.from === "town"
                ? "Your team's town. Your own phone is never asked where you are."
                : "In a season, your phone asks where you are. Here you're pretending to be in Sydney, so it won't."}
          </p>
        </div>
        {trouble}
        <button type="button" onClick={() => void make()} disabled={busy} className={big}>
          {busy ? "Making your link…" : problem ? "Try again" : "Make my camera link"}
        </button>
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
          <p className="mt-2 text-txt">Banked for your tribe.</p>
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

      <Send url={far.urlFor(token)} again={landed} />

      {landed ? null : (
        <p role="status" className="mt-5 text-center text-mute">
          Waiting for the photo. You&apos;ll see it here the moment it lands, and you don&apos;t have to keep this open.
        </p>
      )}
    </div>
  );
}

function Send({ url, again }: { url: string; again: boolean }) {
  const [open, setOpen] = useState(!again);
  const message = linkMessage(url);

  async function share() {
    try {
      await navigator.share({ text: message });
    } catch {
      // Backed out of the share sheet. Nothing went, and the button is still there.
    }
  }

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
          ? "It's the same link. If another photo comes back, the longer one counts. You can't lose what you've banked."
          : "Send it to one person. It's yours alone, so don't share it with the rest of your tribe."}
      </p>
      <blockquote className="mt-3 rounded-2xl border border-edge bg-night-2 p-4 text-sm break-words text-txt">{message}</blockquote>
      {canShare ? (
        <button type="button" onClick={() => void share()} className={big}>
          Send it
        </button>
      ) : null}
      <CopyLink text={message} label="Copy the message" />
    </section>
  );
}
