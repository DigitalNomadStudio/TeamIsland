"use client";

import { useState } from "react";
import {
  CAPTION_MAX_CHARS,
  CAPTION_SCENES,
  captionProblem,
  leastRanked,
  type Answer,
  type CaptionScene,
} from "@/modules/challenge-engine";

interface Piece {
  look: string;
  /** Per cent across and down, and how big. */
  x: number;
  y: number;
  size: number;
  turn?: number;
  flip?: boolean;
}

/** Little scenes put together from pictures every phone already has. */
const SCENES: Record<CaptionScene, { sky: string; land: string; pieces: Piece[] }> = {
  "crab-torch": {
    sky: "from-[#0d1b33] to-[#2b3a5c]",
    land: "bg-[#8a6f47]",
    pieces: [
      { look: "🌕", x: 82, y: 20, size: 2.5 },
      { look: "🌴", x: 12, y: 52, size: 5 },
      { look: "🔥", x: 53, y: 36, size: 2.5 },
      { look: "🦀", x: 50, y: 66, size: 5 },
    ],
  },
  "lone-chair": {
    sky: "from-[#f3a65a] to-[#3b7ea1]",
    land: "bg-[#1d5f82]",
    pieces: [
      { look: "🏝️", x: 50, y: 52, size: 6 },
      { look: "🪑", x: 44, y: 48, size: 2.2 },
      { look: "🦈", x: 18, y: 82, size: 3.2 },
      { look: "☀️", x: 84, y: 18, size: 2.5 },
    ],
  },
  "bird-chips": {
    sky: "from-[#7fb7d6] to-[#cfe3ea]",
    land: "bg-[#c9a968]",
    pieces: [
      { look: "🍟", x: 50, y: 78, size: 3.2 },
      { look: "🕊️", x: 50, y: 50, size: 4.5 },
      { look: "🕊️", x: 14, y: 74, size: 2.2, flip: true },
      { look: "🕊️", x: 28, y: 84, size: 2.2, flip: true },
      { look: "🕊️", x: 74, y: 84, size: 2.2 },
      { look: "🕊️", x: 88, y: 74, size: 2.2 },
    ],
  },
  "snail-race": {
    sky: "from-[#6fa3c7] to-[#b9d8c2]",
    land: "bg-[#4e7a34]",
    pieces: [
      { look: "🏁", x: 14, y: 52, size: 4 },
      { look: "🐌", x: 40, y: 76, size: 4 },
      { look: "🐌", x: 74, y: 76, size: 4 },
      { look: "💤", x: 84, y: 48, size: 2.2 },
    ],
  },
  "goat-raft": {
    sky: "from-[#f6c27a] to-[#6ba3b8]",
    land: "bg-[#205f78]",
    pieces: [
      { look: "🏝️", x: 84, y: 48, size: 3 },
      { look: "🐐", x: 36, y: 56, size: 4.5 },
      { look: "🪵", x: 36, y: 78, size: 4.5 },
      { look: "☁️", x: 24, y: 18, size: 2.6 },
    ],
  },
  "fish-umbrella": {
    sky: "from-[#3c4656] to-[#68788c]",
    land: "bg-[#2f3b48]",
    pieces: [
      { look: "🌧️", x: 24, y: 18, size: 3 },
      { look: "🌧️", x: 78, y: 16, size: 3 },
      { look: "☂️", x: 50, y: 42, size: 5 },
      { look: "🐟", x: 50, y: 74, size: 4 },
    ],
  },
};

export function ScenePicture({ scene }: { scene: CaptionScene }) {
  const { sky, land, pieces } = SCENES[scene];
  return (
    <div
      role="img"
      aria-label={CAPTION_SCENES[scene]}
      className={`relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-edge bg-gradient-to-b ${sky}`}
    >
      <div className={`absolute inset-x-0 bottom-0 h-1/3 ${land}`} />
      {pieces.map((p, i) => (
        <span
          key={i}
          aria-hidden
          className="absolute leading-none"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            fontSize: `${p.size}rem`,
            transform: `translate(-50%, -50%) rotate(${p.turn ?? 0}deg) scaleX(${p.flip ? -1 : 1})`,
          }}
        >
          {p.look}
        </span>
      ))}
    </div>
  );
}

/** Best Caption, the first sitting. */
export function BestCaption({
  scene,
  twistId,
  otherNames,
  onDone,
}: {
  scene: CaptionScene;
  twistId?: string;
  otherNames: string[];
  onDone: (answer: Answer) => void;
}) {
  const [text, setText] = useState("");
  const problem = captionProblem(text, twistId, otherNames);

  return (
    <div>
      <ScenePicture scene={scene} />
      <label className="mt-4 block text-sm text-mute">
        Your caption
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.replace(/\n/g, " "))}
          maxLength={CAPTION_MAX_CHARS}
          rows={2}
          className="mt-1 w-full rounded-xl border border-edge bg-night-2 p-3 text-lg text-txt"
        />
      </label>
      <p className={`mt-2 min-h-5 text-sm ${text && problem ? "text-fire" : "text-mute"}`}>
        {(text && problem) || "It goes up with no name on it."}
      </p>
      <button
        type="button"
        disabled={problem !== null}
        // The server gives it an id that says nothing about whose it is.
        onClick={() => onDone({ kind: "caption", id: "", text: text.trim() })}
        className="mt-4 w-full rounded-full bg-fire py-4 font-semibold text-night disabled:opacity-40"
      >
        Send it in
      </button>
      <p className="mt-3 text-center text-sm text-mute">
        When captions shut, come back and rank the others. A caption with no ranking goes below everybody who did both.
      </p>
    </div>
  );
}

/** The second sitting: tap them in the order you like them. */
export function RankCaptions({
  scene,
  captions,
  sending,
  refused,
  onDone,
}: {
  scene: CaptionScene;
  captions: { id: string; text: string }[];
  sending?: boolean;
  refused?: string | null;
  onDone: (ranking: string[]) => void;
}) {
  const [ranking, setRanking] = useState<string[]>([]);
  const least = leastRanked(captions.length);

  function tap(id: string) {
    setRanking(ranking.includes(id) ? ranking.filter((x) => x !== id) : [...ranking, id]);
  }

  return (
    <div>
      <ScenePicture scene={scene} />
      <p className="mt-4 text-txt">Tap them in order, best first. Tap one again to take it back.</p>
      <p className="mt-1 text-sm text-mute">
        {captions.length > least ? `At least ${least}. ` : ""}The higher you put one, the more it is worth.
      </p>
      <ul className="mt-4 space-y-2">
        {captions.map((c) => {
          const place = ranking.indexOf(c.id);
          return (
            <li key={c.id}>
              <button
                type="button"
                aria-pressed={place >= 0}
                onClick={() => tap(c.id)}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left ${
                  place >= 0 ? "border-gold bg-gold/10" : "border-edge bg-night-2"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm tabular-nums ${
                    place >= 0 ? "border-gold bg-gold font-semibold text-night" : "border-edge text-mute"
                  }`}
                >
                  {place >= 0 ? place + 1 : ""}
                </span>
                <span className="min-w-0 break-words text-txt">{c.text}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        disabled={ranking.length < least || sending}
        onClick={() => onDone(ranking)}
        className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night disabled:opacity-40"
      >
        {sending ? "Sending it in…" : ranking.length < least ? `${least - ranking.length} more to pick` : "Send in my order"}
      </button>
      {refused ? <p className="mt-3 text-center text-sm text-fire">{refused}</p> : null}
    </div>
  );
}
