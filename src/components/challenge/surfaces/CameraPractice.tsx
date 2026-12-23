"use client";

import { useState } from "react";
import { CameraView, takePicture, useCamera, type PhotoStamp } from "./camera";

/**
 * A go with the camera before any clock starts. Les's call, 17 December 2026: the first
 * time a phone asks about the camera shouldn't be with ten minutes ticking away. The
 * practice picture is never sent or kept. Behind a button of its own since 23 December:
 * coming up by itself after Start, it was taken for the challenge.
 */
export function CameraPractice({ stamp, onReady }: { stamp: PhotoStamp; onReady: () => void }) {
  const { videoRef, live, error, facing, start, stop, flip } = useCamera();
  const [shot, setShot] = useState<string | null>(null);

  function shoot() {
    const canvas = takePicture(videoRef.current, { label: "Practice", stamp });
    if (!canvas) return;
    setShot(canvas.toDataURL("image/jpeg", 0.8));
    stop();
  }

  if (shot) {
    return (
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={shot} alt="Your practice photo, with the stamp on it" className="w-full rounded-2xl border border-edge" />
        <div role="status" className="mt-4 rounded-2xl border border-leaf/50 bg-leaf/10 p-5 text-center">
          <p className="font-display text-3xl text-sand">Your camera works</p>
          <p className="mt-2 text-txt">See the stamp at the bottom? It goes on every photo by itself. This one was only practice, so it&apos;s gone.</p>
        </div>
        <button type="button" onClick={onReady} className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night">
          Done
        </button>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-2xl text-gold">Test your camera</h2>
      <p className="mt-1 mb-4 text-txt">
        This is only a test. Nothing you take here is sent or kept, and no clock is running.
      </p>
      <CameraView videoRef={videoRef} live={live} stamp={stamp} note="Practice" mirrored={facing === "user"} onSwap={() => void flip()}>
        {error ? (
          <p role="alert" className="text-txt">
            {error}
          </p>
        ) : (
          <>
            <p className="text-mute">Your phone may ask something like this:</p>
            <div aria-hidden className="w-full max-w-60 rounded-2xl bg-sand p-4 text-night">
              <p className="text-sm font-semibold">TeamIsland would like to use your camera</p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <span className="rounded-full border border-night/30 py-1.5 opacity-50">Don&apos;t allow</span>
                <span className="rounded-full bg-night py-1.5 font-semibold text-gold">Allow</span>
              </div>
            </div>
            <p className="text-lg font-semibold text-sand">Tap Allow.</p>
          </>
        )}
      </CameraView>
      <button
        type="button"
        onClick={live ? shoot : () => void start()}
        className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night"
      >
        {live ? "Take a practice photo" : error ? "Try the camera again" : "Open my camera"}
      </button>
      {live ? null : (
        <button type="button" onClick={onReady} className="mt-3 w-full rounded-full border border-edge py-3 text-txt">
          Back
        </button>
      )}
    </div>
  );
}
