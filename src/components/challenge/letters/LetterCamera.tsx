"use client";

import { useEffect, useRef, useState } from "react";
import { whereAmI } from "@/components/camera-link/place";
import { CameraView, takePicture, useCamera, type PhotoStamp } from "../surfaces/camera";
import { BoxTheLetter } from "./BoxTheLetter";
import { signPicture, signWith } from "./signs";

const NEAR = "Checking you're near the street";

/**
 * One letter: the camera, then the square. It won't open without the phone's location, because
 * turning that off would be the way to cheat. The location is found and then let go of here,
 * since nothing on the Try it page is sent anywhere. A season will send it with the photo.
 */
export function LetterCamera({
  letter,
  stamp,
  onDone,
  onBack,
}: {
  letter: string;
  stamp: PhotoStamp;
  onDone: (found: { tile: string; photo: string }) => void;
  onBack: () => void;
}) {
  const { videoRef, live, error, facing, start, stop, flip } = useCamera("environment", { sharp: true });
  const [shot, setShot] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);
  const [noPlace, setNoPlace] = useState<string | null>(null);

  // The whole of the camera in view, with the button under it.
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
  }, []);

  async function open() {
    if (finding) return;
    setFinding(true);
    setNoPlace(null);
    const where = await whereAmI({ close: true });
    setFinding(false);
    if (!where.ok) return setNoPlace(where.message);
    await start();
  }

  function shoot() {
    const canvas = takePicture(videoRef.current, { label: "Letter Hunt", stamp, note: NEAR });
    if (!canvas) return;
    setShot(canvas.toDataURL("image/jpeg", 0.9));
    stop();
  }

  if (shot) {
    return (
      <BoxTheLetter
        src={shot}
        letter={letter}
        onDone={(tile) => onDone({ tile, photo: shot })}
        onRetake={() => setShot(null)}
      />
    );
  }

  return (
    <div ref={top}>
      <p className="mb-3 text-center text-lg font-semibold text-sand">Find a street sign with {/^[AEFHILMNORS]$/.test(letter) ? "an" : "a"} {letter} on it</p>
      <CameraView videoRef={videoRef} live={live} stamp={stamp} note={NEAR} mirrored={facing === "user"} onSwap={() => void flip()}>
        <p className="text-txt">Street signs only. The camera checks how close you are to the street on the sign, so you have to be there. No cheating.</p>
        <p role="status" className="text-mute">{noPlace ?? error ?? (finding ? "Finding where you are…" : "Your phone will ask to use your location and the camera. Say yes to both.")}</p>
      </CameraView>
      <button type="button" onClick={live ? shoot : () => void open()} disabled={finding} className="mt-4 w-full rounded-full bg-fire py-4 font-semibold text-night">
        {live ? "Take it" : finding ? "One moment…" : noPlace || error ? "Try again" : "Open the camera"}
      </button>
      {live ? null : (
        <button
          type="button"
          onClick={() => setShot(signPicture(signWith(letter, letter.charCodeAt(0))))}
          className="mt-3 w-full rounded-full border border-edge py-3 text-txt"
        >
          No sign handy? Use a pretend one
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          stop();
          onBack();
        }}
        className="mt-3 w-full py-2 text-sm text-mute"
      >
        Back to the phrase
      </button>
    </div>
  );
}
