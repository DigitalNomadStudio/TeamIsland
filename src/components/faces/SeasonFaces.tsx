"use client";

/**
 * Everybody's faces, fetched once for the whole season and shared by every screen in it.
 *
 * The provider wraps the screens and the loader sits inside it, apart, because the
 * season's id is only known once the page has started to stream.
 */
import { useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { tribeOf, type Player, type Tribe } from "@/modules/game-core";
import { facesVersion } from "@/modules/gamification";
import { useUser } from "@/lib/firebase/auth";
import { watchPlayers, watchSeasonTribes } from "@/lib/firebase/seasons";
import { loadFaces } from "@/app/season/[id]/selfie/actions";
import { FacesContext, NO_FACES, SetFacesContext, type SeasonFaces } from "./faces-context";

export function FacesProvider({ children }: { children: ReactNode }) {
  const [faces, setFaces] = useState<SeasonFaces>(NO_FACES);
  const change = useCallback((next: Partial<SeasonFaces>) => setFaces((was) => ({ ...was, ...next })), []);
  return (
    <SetFacesContext.Provider value={change}>
      <FacesContext.Provider value={faces}>{children}</FacesContext.Provider>
    </SetFacesContext.Provider>
  );
}

export function FacesLoader({ seasonId }: { seasonId: string }) {
  const { user } = useUser();
  const setFaces = useContext(SetFacesContext);
  const [version, setVersion] = useState("");

  useEffect(() => {
    if (!user) return;
    let players: Player[] = [];
    let tribes: Tribe[] = [];
    const recolour = () =>
      setFaces({
        colours: Object.fromEntries(
          players.flatMap((p) => {
            const colour = tribeOf(tribes, p.id)?.colour;
            return colour ? [[p.id, colour]] : [];
          }),
        ),
      });
    // Somebody who isn't in the season is refused both of these, and the screen says so.
    const ignore = () => undefined;
    const stopPlayers = watchPlayers(
      seasonId,
      (now) => {
        players = now;
        setVersion(facesVersion(now));
        recolour();
      },
      ignore,
    );
    const stopTribes = watchSeasonTribes(
      seasonId,
      (now) => {
        tribes = now;
        recolour();
      },
      ignore,
    );
    return () => {
      stopPlayers();
      stopTribes();
      setFaces(NO_FACES);
    };
  }, [seasonId, user, setFaces]);

  // Asked for again when somebody takes a selfie or changes their mind about photos.
  useEffect(() => {
    if (!user || !version) return;
    let stopped = false;
    void (async () => {
      const images = await loadFaces(await user.getIdToken(), seasonId).catch(() => null);
      if (!stopped && images) setFaces({ images });
    })();
    return () => {
      stopped = true;
    };
  }, [seasonId, user, version, setFaces]);

  return null;
}
