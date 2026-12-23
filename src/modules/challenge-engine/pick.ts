/**
 * Picking the challenge for every slot in a season.
 *
 * Pure, seeded and testable, and it runs over the whole season at once rather
 * than slot by slot, because avoiding repeats is a property of the season and
 * not of a slot.
 *
 * Same contract as `planSeason`: deterministic from the seed, so the setup
 * wizard can show the organiser the season it would draw, live, and it will
 * still be that season when they confirm.
 */
import type { ChallengeKind, PeriodUnit, SeasonPlan } from "@/modules/game-core";
import { CATALOGUE, CORE_PACK_ID } from "./catalogue";
import { JUNIOR_APPROVED } from "./junior";
import type { Challenge } from "./types";

/** No two challenges sharing a family inside this many periods. */
export const FAMILY_COOLDOWN = 3;

/** A quick-fire longer than this is not a quick-fire. */
export const QUICK_FIRE_MINUTES = 10;

/**
 * Periods a rematch has to wait. A rematch is a feature — the show does it on
 * purpose and the players who did badly the first time have a story — but the
 * same challenge two periods running is just a dry pool showing.
 */
export const REMATCH_GAP = 2;

const HOUR_MS = 3_600_000;

/** Anything at or over this is a long one, and a period gets at most one. */
const LONG_MINUTES = 20;

export interface PickArgs {
  plan: SeasonPlan;
  /** The organiser's ticks. */
  packIds: string[];
  /** The island's own pack, always in scope. */
  islandPackId?: string;
  playerCount: number;
  unit: PeriodUnit;
  /** False while any active player has withheld consent for their photo. */
  photoConsentComplete: boolean;
  pairsPossible: boolean;
  /** The game id, so two games differ and one game is stable. */
  seed: string;
  /** A junior season. Nothing written for adults only, and nothing for juniors until it is approved. */
  junior?: boolean;
  /** A test season moves on a button and not the clock, so a day-long challenge fits any slot. */
  anyLength?: boolean;
  catalogue?: Challenge[];
}

export interface PickedChallenge {
  periodIndex: number;
  /** Which challenge within the period, 0-based, as the plan ordered them. */
  slot: number;
  kind: ChallengeKind;
  opensAt: string;
  deadlineAt: string;
  awardsImmunity: boolean;
  /** Tribe against tribe, or played inside each tribe. Copied from the plan. */
  perTribe?: boolean;
  challengeId: string;
  /** A challenge already played this season, drawn again on purpose. */
  rematch: boolean;
}

export interface PickResult {
  picks: PickedChallenge[];
  /** Shown in amber beside the season breakdown. The organiser can confirm anyway. */
  warnings: string[];
  /** Slots nothing could fill. */
  unfilled: number;
  rematches: number;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return Math.abs(h);
}

/** How many are still in at the *start* of a period. */
function inPlayAt(plan: SeasonPlan, index: number, playerCount: number): number {
  const earlier = plan.periods.filter((p) => p.index < index);
  if (earlier.length === 0) return playerCount;
  return earlier[earlier.length - 1].playersRemaining;
}

/**
 * How many actually take part in one running of the challenge.
 *
 * Before the merge a challenge runs once per tribe, so a challenge wanting
 * eight players needs eight *on a side* and not eight in the game. The
 * proposal checks `players.min` against the number still in, which passes a
 * group challenge into a tribe half that size.
 */
function sideSizeAt(plan: SeasonPlan, index: number, inPlay: number): number {
  const preMerge = index < plan.mergeAtPeriod;
  return preMerge ? Math.floor(inPlay / 2) : inPlay;
}

interface FilterContext {
  kind: ChallengeKind;
  unit: PeriodUnit;
  inPlay: number;
  pairsPossible: boolean;
  photoConsentComplete: boolean;
  inScope: Set<string>;
  usedIds: Set<string>;
  /** Family id to the last period it was used in. */
  familyLastUsed: Map<string, number>;
  periodIndex: number;
  cooldown: number;
  /** Periods since this challenge was last played. `Infinity` forbids a rematch. */
  rematchGap: number;
  /** Which period each challenge was last played in. */
  idLastUsed: Map<string, number>;
  junior: boolean;
  /** Tribe against tribe. */
  perTribe: boolean;
  /** How long the slot is, for a challenge that has to be open a set time. */
  slotHours: number;
}

/**
 * The filter, in the proposal's order. Each step is a reason a challenge
 * cannot fill this slot, and none of them is a preference.
 */
function eligible(c: Challenge, ctx: FilterContext): boolean {
  // 0. Put to one side. It stays in the catalogue, and no season is dealt it.
  if (c.setAside || c.trial) return false;
  if (c.audience === "juniors" && !(JUNIOR_APPROVED && ctx.junior)) return false;
  if (c.audience === "adults" && ctx.junior) return false;

  // 1. Pack. Core is always in scope, which is what stops a season running dry.
  if (!c.packIds.some((p) => p === CORE_PACK_ID || ctx.inScope.has(p))) return false;

  // 2. Slot.
  if (!c.kinds.includes(ctx.kind)) return false;
  if (ctx.kind === "quick-fire") {
    // The extra screw on a quick-fire: nothing the organiser has to sit and
    // score, and nothing long.
    //
    // The proposal also excludes media outright and caps it at six minutes.
    // Applied literally that makes A37 unpickable — it is auto-scored, ten
    // minutes, and quick-fire is the only slot the catalogue gives it — so the
    // cap is ten here and media is left to the consent filter below, which is
    // the step that exists for it.
    if (c.judging !== "auto") return false;
    if (c.minutes.typical > QUICK_FIRE_MINUTES) return false;
  }

  // 3. Format.
  if (c.inPersonOnly) return false;
  if (!c.units.includes(ctx.unit)) return false;

  if (c.scope === "tribe" && !ctx.perTribe) return false;
  if (c.openForHours !== undefined && c.openForHours > ctx.slotHours) return false;

  // 4. Roster. The count falls through a season, so the group challenges have
  // to land early and this is what makes them.
  if (c.players.min > ctx.inPlay) return false;
  if (c.players.max !== undefined && c.players.max < ctx.inPlay) return false;
  if (c.scope === "pairs" && (!ctx.pairsPossible || ctx.inPlay % 2 !== 0)) return false;

  // 5. Consent. Not a parallel no-media path: two different tasks cannot be
  // fairly ranked against each other, and trying is how you get a season
  // nobody trusts.
  if (!ctx.photoConsentComplete && c.media !== "none") return false;

  // 6. Not already used, unless a rematch is allowed and enough has passed.
  const lastPlayed = ctx.idLastUsed.get(c.id);
  if (lastPlayed !== undefined && c.oncePerSeason) return false;
  if (lastPlayed !== undefined && ctx.periodIndex - lastPlayed < ctx.rematchGap) return false;

  // 7. Family cooldown. This is what stops a season being four memory games
  // and a photo.
  const last = ctx.familyLastUsed.get(c.familyId);
  if (last !== undefined && ctx.periodIndex - last < ctx.cooldown) return false;

  return true;
}

interface ChoiceContext {
  inScope: Set<string>;
  familyLastUsed: Map<string, number>;
  usedFormats: Set<string>;
  periodHasLong: boolean;
  periodHasMedia: boolean;
  pastMerge: boolean;
  unit: PeriodUnit;
}

/** Spread. Higher is a better fit for this slot. */
function spread(c: Challenge, ctx: ChoiceContext): number {
  let score = 0;
  if (!ctx.familyLastUsed.has(c.familyId)) score += 40;
  if (!ctx.usedFormats.has(c.format)) score += 20;
  // Prefer the ticked packs over core, so an organiser who ticked Around Town
  // actually gets Around Town. Core is the safety net, not the default.
  if (c.packIds.some((p) => ctx.inScope.has(p))) score += 15;
  // Effort inside a period: never two long ones in a week, and never two media
  // challenges in one night.
  if (ctx.periodHasLong && c.minutes.typical >= LONG_MINUTES) score -= 30;
  if (ctx.periodHasMedia && c.media !== "none") score -= 30;
  // The season-aware ones are worthless in week one and the best in the game
  // by week six, so push them past the merge.
  if (c.seasonAware) score += ctx.pastMerge ? 25 : -35;
  return score;
}

export function pickChallenges(args: PickArgs): PickResult {
  const catalogue = args.catalogue ?? CATALOGUE;
  const warnings: string[] = [];
  const picks: PickedChallenge[] = [];

  const inScope = new Set(args.packIds);
  if (args.islandPackId) inScope.add(args.islandPackId);

  const usedIds = new Set<string>();
  const usedFormats = new Set<string>();
  const familyLastUsed = new Map<string, number>();
  const idLastUsed = new Map<string, number>();
  let rematches = 0;
  let unfilled = 0;
  let slotsWanted = 0;

  for (const period of args.plan.periods) {
    const inPlay = inPlayAt(args.plan, period.index, args.playerCount);
    const sideSize = sideSizeAt(args.plan, period.index, inPlay);
    let periodHasLong = false;
    let periodHasMedia = false;

    period.challenges.forEach((planned, slot) => {
      slotsWanted += 1;

      const base: Omit<FilterContext, "cooldown" | "rematchGap"> = {
        kind: planned.kind,
        unit: args.unit,
        // A duel is between the players who are out, so it is sized on them.
        inPlay: planned.kind === "return-duel" ? Math.max(1, args.playerCount - inPlay) : sideSize,
        pairsPossible: args.pairsPossible,
        photoConsentComplete: args.photoConsentComplete,
        inScope,
        usedIds,
        familyLastUsed,
        idLastUsed,
        periodIndex: period.index,
        junior: args.junior ?? false,
        perTribe: planned.perTribe ?? false,
        slotHours: args.anyLength ? Infinity : (Date.parse(planned.deadlineAt) - Date.parse(planned.opensAt)) / HOUR_MS,
      };

      // When a pack runs dry: relax the family cooldown, then allow a rematch.
      // A rematch is a feature and not a fallback — the show does it on purpose,
      // and the players who did badly the first time have a story.
      const attempts: { cooldown: number; rematchGap: number }[] = [
        { cooldown: FAMILY_COOLDOWN, rematchGap: Infinity },
        { cooldown: 2, rematchGap: Infinity },
        { cooldown: 1, rematchGap: Infinity },
        { cooldown: 0, rematchGap: Infinity },
        { cooldown: 1, rematchGap: REMATCH_GAP },
        { cooldown: 0, rematchGap: REMATCH_GAP },
        // Last resort before a slot goes empty.
        { cooldown: 0, rematchGap: 1 },
      ];

      let chosen: Challenge | undefined;
      let viaRematch = false;

      for (const attempt of attempts) {
        const candidates = catalogue.filter((c) => eligible(c, { ...base, ...attempt }));
        if (candidates.length === 0) continue;

        const choice: ChoiceContext = {
          inScope,
          familyLastUsed,
          usedFormats,
          periodHasLong,
          periodHasMedia,
          pastMerge: period.index >= args.plan.mergeAtPeriod,
          unit: args.unit,
        };

        chosen = [...candidates].sort((a, b) => {
          const bySpread = spread(b, choice) - spread(a, choice);
          if (bySpread !== 0) return bySpread;
          // Seeded, so the draw is stable for one game and differs between two.
          const key = (c: Challenge) =>
            hash(`${args.seed}:${period.index}:${slot}:${c.id}`);
          return key(a) - key(b) || a.id.localeCompare(b.id);
        })[0];
        viaRematch = usedIds.has(chosen.id);
        break;
      }

      if (!chosen) {
        unfilled += 1;
        warnings.push(
          `Nothing in your packs fits the ${planned.kind === "return-duel" ? "return duel" : planned.kind} in ${period.label}.`,
        );
        return;
      }

      picks.push({
        periodIndex: period.index,
        slot,
        kind: planned.kind,
        opensAt: planned.opensAt,
        deadlineAt: chosen.openForHours
          ? new Date(Math.min(Date.parse(planned.opensAt) + chosen.openForHours * HOUR_MS, Date.parse(planned.deadlineAt))).toISOString()
          : planned.deadlineAt,
        awardsImmunity: planned.awardsImmunity,
        perTribe: planned.perTribe,
        challengeId: chosen.id,
        rematch: viaRematch,
      });

      if (viaRematch) rematches += 1;
      usedIds.add(chosen.id);
      idLastUsed.set(chosen.id, period.index);
      usedFormats.add(chosen.format);
      familyLastUsed.set(chosen.familyId, period.index);
      if (chosen.minutes.typical >= LONG_MINUTES) periodHasLong = true;
      if (chosen.media !== "none") periodHasMedia = true;
    });
  }

  // Warn at setup, not at run time. Discovering this in week six is the failure
  // mode worth engineering out.
  const distinct = usedIds.size;
  if (rematches > 0) {
    warnings.push(
      `Your packs cover ${distinct} of the ${slotsWanted} challenges this season needs. Tick another pack, or expect ${rematches === 1 ? "a rematch" : `${rematches} rematches`}.`,
    );
  }

  if (!args.photoConsentComplete) {
    const lost = catalogue.filter((c) => c.media !== "none").length;
    if (lost > 0) {
      warnings.push(
        `Not everybody has agreed to their photo being used, so the ${lost === 1 ? "one challenge" : `${lost} challenges`} that need a camera are out of this season.`,
      );
    }
  }

  return { picks, warnings, unfilled, rematches };
}
