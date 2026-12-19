"use client";

/**
 * What somebody sees when a player sends them a camera link: what it's for, a yes, the
 * camera, and thanks. They have never heard of TeamIsland and may not be good with phones,
 * so it is one thing at a time, and the phone never asks for anything we haven't just
 * explained.
 *
 * The same screen runs the real link and the practice one. What happens to the photo is
 * the caller's business, through `onSend`.
 */
import { useRef, useState } from "react";
import { CameraView, smallCopy, takePicture, useCamera, type PhotoStamp } from "@/components/challenge/surfaces/camera";
import type { LinkView } from "@/lib/firebase/far-server";
import { CopyLink } from "./CopyLink";
import { whereAmI, type PlaceAnswer } from "./place";

type Where = Extract<PlaceAnswer, { ok: true }>["place"];

/** What became of it. */
export type SendAnswer = { ok: true; kept: boolean; receipt?: string } | { ok: false; message: string };

const big = "mt-5 w-full rounded-full bg-fire py-4 text-lg font-semibold text-night disabled:opacity-50";
const quiet = "mt-3 w-full rounded-full border border-edge py-3 text-txt";
const card = "rounded-2xl border border-edge bg-night-2 p-5";

/** "Saturday 11:00 am", wherever this phone is. */
const here = (iso: string) =>
  new Date(iso).toLocaleString("en-AU", { weekday: "long", hour: "numeric", minute: "2-digit", hour12: true });
const day = (iso: string) => new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });

export interface ContactCameraProps {
  link: LinkView;
  /** Nothing leaves the phone, and the screen says so. */
  practice?: boolean;
  /** The way back to a photo they sent earlier from this phone. */
  before?: string;
  onSend: (photo: string, place: Where) => Promise<SendAnswer>;
}

export function ContactCamera(props: ContactCameraProps) {
  const top = useRef<HTMLDivElement>(null);
  return (
    <div ref={top} className="scroll-mt-4">
      <Steps {...props} toTop={() => top.current?.scrollIntoView()} />
    </div>
  );
}

function Steps({ link, practice = false, before, onSend, toTop }: ContactCameraProps & { toTop: () => void }) {
  const { videoRef, live, error, facing, start, stop, flip } = useCamera("user");
  const [place, setPlace] = useState<Where | null>(null);
  const [shot, setShot] = useState<{ image: string; small: string } | null>(null);
  const [stamp, setStamp] = useState<PhotoStamp>({ date: "", time: "", playerName: "" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState<{ kept: boolean; receipt?: string } | null>(null);

  async function agree() {
    setBusy(true);
    setProblem(null);
    const answer = await whereAmI();
    setBusy(false);
    if (!answer.ok) return setProblem(answer.message);
    setPlace(answer.place);
    toTop();
  }

  function stampNow(): PhotoStamp {
    const now = new Date();
    return {
      date: now.toLocaleDateString("en-CA"),
      time: now.toTimeString().slice(0, 5),
      playerName: `For ${link.senderName}`,
    };
  }

  function open() {
    setStamp(stampNow());
    void start();
  }

  function shoot() {
    const canvas = takePicture(videoRef.current, { label: "Faraway Friends", stamp: stampNow(), note: link.pose });
    const small = canvas && smallCopy(canvas);
    if (!canvas || !small) return;
    setShot({ image: canvas.toDataURL("image/jpeg", 0.85), small });
    stop();
    toTop();
  }

  function again() {
    setShot(null);
    setProblem(null);
    open();
  }

  async function send() {
    if (!shot || !place || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const answer = await onSend(shot.small, place);
      if (answer.ok) {
        setSent(answer);
        setShot(null);
        toTop();
      } else setProblem(answer.message);
    } catch {
      setProblem("No signal. Your photo is still here, so try sending it again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  const trouble = problem ? (
    <p role="alert" className="mt-4 rounded-xl border border-fire p-4 text-txt">
      {problem}
    </p>
  ) : null;

  if (sent) return <Thanks link={link} practice={practice} {...sent} />;

  if (shot) {
    return (
      <div>
        <h1 className="text-4xl text-sand">Happy with it?</h1>
        <p className="mt-2 text-txt">Check your face is in it, the landmark is behind you, and you did this: {link.pose}.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={shot.image} alt="The photo you just took" className="mt-4 w-full rounded-2xl border border-edge" />
        {trouble}
        <button type="button" onClick={() => void send()} disabled={busy} className={big}>
          {busy ? "Sending it…" : `Send it to ${link.senderName}`}
        </button>
        <button type="button" onClick={again} disabled={busy} className={quiet}>
          Take it again
        </button>
      </div>
    );
  }

  if (place) {
    return (
      <div>
        {/* Gone once the camera is open, so the button fits on a small phone. */}
        {live ? null : <h1 className="mb-4 text-4xl text-sand">Now the camera</h1>}
        <Pose pose={link.pose} />
        <div className="mt-4">
          <CameraView videoRef={videoRef} live={live} stamp={stamp} note={link.pose} mirrored={facing === "user"}>
            {error ? (
              <p role="alert" className="text-txt">
                {error}
              </p>
            ) : (
              <p className="text-lg text-txt">Your phone will ask to use the camera. Tap Allow.</p>
            )}
          </CameraView>
        </div>
        <button type="button" onClick={live ? shoot : open} className={big}>
          {live ? "Take photo" : error ? "Try the camera again" : "Open the camera"}
        </button>
        {live ? (
          <button type="button" onClick={() => void flip()} className={quiet}>
            {facing === "user" ? "Use the camera on the back" : "Use the camera on the front"}
          </button>
        ) : null}
        {error && !practice ? <OtherBrowser /> : null}
      </div>
    );
  }

  return (
    <div>
      <p className="text-xs tracking-[0.18em] text-mute uppercase">{practice ? "Practice link" : "A photo for a friend"}</p>
      <h1 className="mt-1 text-4xl text-sand">{link.senderName} needs a photo of you</h1>
      <p className="mt-3 text-lg leading-snug text-txt">
        {link.senderName} is playing a game called TeamIsland, and this challenge is Faraway Friends. The further away you are, the more it&apos;s worth. It
        takes about a minute, and there&apos;s nothing to install or sign up for.
      </p>

      <div className={`mt-5 ${card}`}>
        <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">The photo</p>
        <p className="mt-2 text-txt">You, standing in front of a landmark: a sign, a statue, a famous view, anything that shows where you are.</p>
        <p className="mt-2 text-txt">
          Do this while it&apos;s taken: <strong className="text-sand">{link.pose}</strong>
        </p>
        <p className="mt-2 text-sm text-mute">Stand somewhere public and safe, and never on a road. Try not to get strangers in it.</p>
      </div>

      <p className="mt-4 text-txt">
        Not near anything yet? Open this link again when you are. It works until{" "}
        <strong className="text-sand">{here(link.closesAt)}</strong>, your time.
      </p>

      <div className={`mt-5 ${card}`}>
        <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">Before you say yes</p>
        {practice ? (
          <p className="mt-2 text-txt">This is only practice. Your photo and where you are stay on this phone, and nobody sees either.</p>
        ) : (
          <ul className="mt-2 list-disc space-y-2 pl-5 text-txt">
            {link.junior ? <li>An adult who runs the game looks at your photo before any player does.</li> : null}
            <li>Everybody in {link.senderName}&apos;s game can see your photo. Nobody else can.</li>
            <li>
              We ask your phone where you are once, to work out how far away that is. The players see the distance. We
              don&apos;t keep where you are, and nobody is told.
            </li>
            <li>
              The photo is deleted by {day(link.photoGoneBy)}. You can delete it yourself any time before then, with a link we
              give you at the end.
            </li>
            <li>One person can help one player. Your browser remembers a random number until this closes, so we can tell.</li>
          </ul>
        )}
      </div>

      {before ? (
        <p className="mt-4 text-sm text-mute">
          You&apos;ve sent one already. You can send another, or{" "}
          <a href={`/c/photo/${before}`} className="text-gold underline">
            delete the one you sent
          </a>
          .
        </p>
      ) : null}

      <p className="mt-5 text-center text-txt">Next, your phone will ask to share where you are. Tap Allow.</p>
      {trouble}
      <button type="button" onClick={() => void agree()} disabled={busy} className={big}>
        {busy ? "Finding out where you are…" : problem ? "Try again" : link.junior ? "I'm a grown-up in the family. Yes" : "I'm 18 or over. Yes, I'll do it"}
      </button>
      {problem && !practice ? <OtherBrowser /> : null}
      <p className="mt-3 text-center text-sm text-mute">Rather not? Just close this page. Nobody is told.</p>
    </div>
  );
}

function Pose({ pose }: { pose: string }) {
  return (
    <div className="rounded-xl border border-gold/40 bg-gold/10 p-3">
      <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">Do this in the photo</p>
      <p className="mt-1 text-lg font-semibold text-txt">{pose}</p>
    </div>
  );
}

/** A chat app opens links in a window of its own, and some of those never get the camera. */
function OtherBrowser() {
  return (
    <div className="mt-4 rounded-2xl border border-edge bg-night-2 p-4 text-center">
      <p className="text-sm text-txt">Still stuck? Copy the link, then open the browser you use for websites and paste it in there.</p>
      <CopyLink text={window.location.href} />
    </div>
  );
}

function Thanks({ link, practice, kept, receipt }: { link: LinkView; practice: boolean; kept: boolean; receipt?: string }) {
  return (
    <div role="status">
      <div className="rounded-2xl border border-leaf/50 bg-leaf/10 p-6 text-center">
        <h1 className="text-5xl text-sand">{kept ? "Thank you!" : "Thanks anyway"}</h1>
        <p className="mt-3 text-lg text-txt">
          {practice
            ? "That's what it looks like to the person you send it to. The photo hasn't left this phone."
            : kept
              ? `Your photo is in, and it counts for ${link.senderName}.`
              : `${link.senderName} already had a photo from further away, so yours wasn't needed and we haven't kept it.`}
        </p>
      </div>
      {receipt && !practice ? (
        <div className={`mt-5 ${card}`}>
          <p className="text-txt">Changed your mind? This link deletes your photo. Nobody is told why, and {link.senderName} doesn&apos;t lose anything.</p>
          <a href={`/c/photo/${receipt}`} className="mt-3 block text-gold underline">
            Delete my photo
          </a>
          <CopyLink text={`${window.location.origin}/c/photo/${receipt}`} label="Copy that link to keep" />
        </div>
      ) : null}
      {practice ? null : <p className="mt-5 text-center text-mute">That&apos;s everything. You can close this page.</p>}
    </div>
  );
}
