"use client";

/**
 * Take your selfie. Straight after taking a spot, or later from the lounge or the tribes.
 *
 * Only for somebody who agreed to photos. Anybody else who lands here is sent on, and
 * the camera is never opened. It can always be skipped: a phone that won't open its
 * camera must not keep somebody out of the season.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Player } from "@/modules/game-core";
import { SELFIE_SIZE, asksForSelfie } from "@/modules/gamification";
import { useUser } from "@/lib/firebase/auth";
import { watchMyPlayer } from "@/lib/firebase/seasons";
import { saveSelfie } from "@/app/season/[id]/selfie/actions";
import { SwapCamera, takeSquare, useCamera } from "@/components/challenge/surfaces/camera";

const NEXT = { join: "guide", lounge: "departure-lounge", tribes: "tribes" };

export function SelfieScreen({ seasonId, from }: { seasonId: string; from: keyof typeof NEXT }) {
  const router = useRouter();
  const { user, loading, configured } = useUser();
  const [me, setMe] = useState<Player | null | undefined>(undefined);
  const { videoRef, live, error, facing, start, stop, flip } = useCamera("user");
  const [shot, setShot] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return watchMyPlayer(seasonId, user.uid, setMe, () => setMe(null));
  }, [seasonId, user]);

  const next = `/season/${seasonId}/${NEXT[from]}`;

  if (!configured) return <Frame title="No database behind this build" />;
  if (loading || (user && me === undefined)) return <Frame title="One moment" />;
  if (!user || !me) {
    return (
      <Frame title="You&rsquo;re not in this one">
        <Link href="/seasons" className="text-gold underline">
          My seasons
        </Link>
      </Frame>
    );
  }
  if (!asksForSelfie(me)) {
    return (
      <Frame title="No photo needed">
        <p className="text-txt">You haven&rsquo;t agreed to photos, so your initial stands in for you.</p>
        <Link href={next} className="mt-6 block rounded-full bg-fire py-4 text-center font-semibold text-night">
          Keep going
        </Link>
      </Frame>
    );
  }

  function shoot() {
    const picture = takeSquare(videoRef.current, SELFIE_SIZE);
    if (!picture) return;
    setProblem(null);
    setShot(picture);
    stop();
  }

  async function keep() {
    if (!user || !shot || saving) return;
    setSaving(true);
    setProblem(null);
    try {
      const answer = await saveSelfie(await user.getIdToken(), seasonId, shot);
      if (answer.ok) {
        // This page is kept when they leave it, so it starts afresh if they come back for another.
        setShot(null);
        router.push(next);
      } else setProblem(answer.message ?? "That did not save. Try again.");
    } catch {
      setProblem("No signal. That did not save; try again.");
    }
    setSaving(false);
  }

  return (
    <Frame title="Take your selfie">
      <p className="text-txt">
        This is the face everybody sees beside your name, with your tribe&rsquo;s bandana on it. Only people in this season
        see it.
      </p>

      <div className="relative mt-5 aspect-square overflow-hidden rounded-2xl border border-edge bg-night-2">
        {/* Like a mirror while you line it up. The picture itself comes out the right way round. */}
        <video
          ref={videoRef}
          playsInline
          muted
          className={`size-full object-cover ${facing === "user" ? "-scale-x-100" : ""} ${live && !shot ? "" : "hidden"}`}
        />
        {shot ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shot} alt="Your selfie" className="size-full object-cover" />
        ) : live ? (
          <>
            <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-[62%] w-[46%] -translate-y-[6%] rounded-[50%] border-4 border-dashed border-gold/80" />
            </div>
            <SwapCamera onSwap={() => void flip()} />
          </>
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
            {error ? (
              <p role="alert" className="text-txt">
                {error}
              </p>
            ) : (
              <p className="text-lg text-sand">Your phone will ask to use the camera. Tap Allow.</p>
            )}
          </div>
        )}
      </div>
      {live && !shot ? <p className="mt-2 text-center text-sm text-mute">Fit your face in the oval.</p> : null}

      {shot ? (
        <>
          <button
            type="button"
            disabled={saving}
            onClick={() => void keep()}
            className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night disabled:opacity-60"
          >
            {saving ? "Saving…" : "Use this one"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              setShot(null);
              void start();
            }}
            className="mt-3 w-full rounded-full border border-edge py-3 text-txt disabled:opacity-60"
          >
            Take it again
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={live ? shoot : () => void start()}
          className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night"
        >
          {live ? "Take the photo" : error ? "Try the camera again" : "Open my camera"}
        </button>
      )}
      {problem ? (
        <p role="alert" className="mt-3 text-center text-sm text-fire">
          {problem}
        </p>
      ) : null}
      {shot ? null : (
        <p className="mt-5 text-center">
          <Link href={next} className="text-sm text-mute underline hover:text-sand">
            {me.selfieAt ? "Keep the one I have" : "Not now"}
          </Link>
        </p>
      )}
    </Frame>
  );
}

function Frame({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-8">
      <h1 className="text-4xl text-sand">{title}</h1>
      <div className="mt-3">{children}</div>
    </div>
  );
}
