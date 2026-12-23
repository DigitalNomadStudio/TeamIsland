"use client";

/**
 * A player's face: their selfie, or their initial when there isn't one, wearing their
 * tribe's bandana once they have a tribe. The name always sits beside it, so a screen
 * reader hears that and skips the picture.
 *
 * Outside a season, such as the council on one phone, nobody has a selfie and everybody
 * is an initial.
 */
import { useContext } from "react";
import { FacesContext } from "./faces-context";

const SIZES = {
  sm: "size-7 text-sm",
  md: "size-10 text-lg",
  lg: "size-24 text-5xl",
};

export function Face({
  id,
  name,
  size = "md",
  colour,
  dim = false,
}: {
  id: string;
  name: string;
  size?: keyof typeof SIZES;
  /** Only where a card is about one tribe. Otherwise it is the tribe the player is in now. */
  colour?: string;
  /** Their torch is out. */
  dim?: boolean;
}) {
  const faces = useContext(FacesContext);
  const image = faces.images[id];
  const bandana = colour ?? faces.colours[id];
  return (
    <span
      aria-hidden
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-edge bg-night font-display text-gold ${SIZES[size]} ${dim ? "opacity-50 grayscale-[60%]" : ""}`}
      style={bandana ? { borderColor: bandana } : undefined}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="size-full object-cover" />
      ) : (
        <span className={bandana ? "-translate-y-[12%]" : ""}>{name.slice(0, 1)}</span>
      )}
      {bandana ? (
        <svg viewBox="0 0 40 40" className="absolute inset-0 size-full">
          <path d="M-1 29q21 7 42 0v12h-42z" fill={bandana} stroke="#0006" strokeWidth="0.8" />
          <g fill="#fff9">
            <circle cx="11" cy="35.5" r="1" />
            <circle cx="20" cy="36.5" r="1" />
            <circle cx="29" cy="35.5" r="1" />
          </g>
        </svg>
      ) : null}
    </span>
  );
}
