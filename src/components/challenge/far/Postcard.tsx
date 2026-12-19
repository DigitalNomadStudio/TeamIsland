import type { FarAway } from "./demoFar";

/** A pretend photo: somebody's friend in front of something, with the place written on it. */
export function Postcard({ place, who }: { place: FarAway; who: string }) {
  return (
    <div
      role="img"
      aria-label={`A pretend photo for ${who}, taken in ${place.name}`}
      className="relative flex aspect-[4/3] w-full flex-col items-center justify-end overflow-hidden rounded-2xl border border-edge bg-[linear-gradient(#274a63,#c98b4e_70%,#5a4630_70%)]"
    >
      <span aria-hidden className="absolute bottom-[26%] left-[58%] text-8xl">
        {place.landmark}
      </span>
      <span aria-hidden className="absolute bottom-[10%] left-[22%] text-8xl">
        🙋
      </span>
      <span className="relative w-full bg-night/80 px-3 py-2 text-sm text-txt">
        <span className="text-gold">PRETEND PHOTO</span> · {place.name}
      </span>
    </div>
  );
}
