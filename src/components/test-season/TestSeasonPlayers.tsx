"use client";

/** The player choices only a test season has: how many, how many the computer plays, and who you are in it. */
import { MAX_NAME_LENGTH } from "@/modules/game-core";
import { TEST_SEASON_SIZE, testSeasonSize } from "@/modules/test-season";

const inputClass = "w-full rounded-md border border-edge bg-night px-3 py-2 text-sand outline-none focus:border-gold";
const labelClass = "mb-1 block text-xs font-semibold uppercase tracking-wide text-mute";

const upTo = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Who the link is for, in words. */
function whoElse(others: number): string {
  if (others === 0) return "It's just you and the computer.";
  return others === 1 ? "That's you, and a link for one more person." : `That's you, and a link for ${others} more people.`;
}

export function TestSeasonPlayers({
  players,
  computers,
  onChange,
  name,
  onName,
  photos,
  onPhotos,
}: {
  players: number;
  computers: number;
  onChange: (size: { players: number; computers: number }) => void;
  name: string;
  onName: (name: string) => void;
  photos: boolean;
  onPhotos: (yes: boolean) => void;
}) {
  return (
    <div className="mb-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className={labelClass}>How many players</span>
          <select className={inputClass} value={players} onChange={(e) => onChange(testSeasonSize(Number(e.target.value), computers))}>
            {upTo(TEST_SEASON_SIZE.fewest, TEST_SEASON_SIZE.most).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          <span className={labelClass}>Played by the computer</span>
          <select className={inputClass} value={computers} onChange={(e) => onChange(testSeasonSize(players, Number(e.target.value)))}>
            {upTo(0, players - 1).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="mt-2 text-sand" role="status">
        {whoElse(players - computers - 1)}
      </p>
      <label className="mt-4 block sm:max-w-xs">
        <span className={labelClass}>Your name in the game</span>
        <input className={inputClass} value={name} maxLength={MAX_NAME_LENGTH} onChange={(e) => onName(e.target.value)} />
      </label>
      <label className="mt-4 flex max-w-md cursor-pointer items-start gap-3">
        <input type="checkbox" checked={photos} onChange={(e) => onPhotos(e.target.checked)} className="mt-1 h-4 w-4 accent-[#ff7417]" />
        <span className="text-sm text-mute">
          My photos can be used inside this game. Everybody who joins has to tick this too, or there are no photo challenges.
        </span>
      </label>
    </div>
  );
}
