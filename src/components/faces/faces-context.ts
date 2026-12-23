"use client";

import { createContext } from "react";

export interface SeasonFaces {
  /** Selfies that may be shown, by player. Anybody missing is shown as their initial. */
  images: Record<string, string>;
  /** Each player's bandana colour, once they are in a tribe. */
  colours: Record<string, string>;
}

export const NO_FACES: SeasonFaces = { images: {}, colours: {} };

export const FacesContext = createContext<SeasonFaces>(NO_FACES);
export const SetFacesContext = createContext<(change: Partial<SeasonFaces>) => void>(() => undefined);
