/**
 * Reading a season's setup into what Finn needs to know. Kept out of
 * `onboarding.ts` so that file stays loadable by the recording script.
 */
import { resolveFormat, type SeasonSetup } from "@/modules/game-core";
import type { GuideSeason } from "./types";

/** What Finn needs to know about a season, read from its setup. */
export function guideSeasonFrom(setup: SeasonSetup): GuideSeason {
  const format = resolveFormat(setup);
  return {
    unit: format.unit,
    quickFires: format.quickFires,
    junior: setup.junior ?? false,
    exileReturns: setup.exileReturns,
    finalistCount: setup.finalistCount,
  };
}
