/**
 * Notifications — what lands on a player's phone, and when.
 * Owns: Notice. See README.md for the module interface.
 */
import type { HostDutyId } from "@/modules/host";
import type { PlayerStatus, SeasonPlan } from "@/modules/game-core";

export type NoticeKind = "challenge-drop" | "deadline-warning" | "council-open" | "revote-open" | "reading-soon" | "more-digs";

/** One notification, to one or more players. Sent once: `key` is how. */
export interface Notice {
  /** Unique within the season. The sender records it so it never goes twice. */
  key: string;
  kind: NoticeKind;
  /** The host moment this belongs to, when there is one. */
  duty?: HostDutyId;
  title: string;
  body: string;
  /** Where tapping it takes the player. A path inside the app. */
  url: string;
  toIds: string[];
  /** When it became due. */
  at: string;
}

/** A council as the notifications need to see it. Never a ballot. */
export interface CouncilMoment {
  id: string;
  period: number;
  round: number;
  /** When voting opened for this round. */
  openedAt: string;
  /** When voting closes for this round, and the reading starts. */
  closesAt: string;
  /** Who may vote this round. On a revote, the tied are left off. */
  voterIds: string[];
}

export interface NoticeInput {
  seasonId: string;
  seasonName: string;
  hostId: string;
  plan: Pick<SeasonPlan, "periods">;
  players: { id: string; status: PlayerStatus }[];
  councils: CouncilMoment[];
  /**
   * Who has an entry in, per challenge key (`p3-c0`). Left off when entries are
   * not saved anywhere readable: the deadline warning tells a player their proof
   * is not in, so with no way to know, it is not sent at all.
   */
  submitted?: Record<string, string[]>;
  /** Digs landing in Buried Treasure, and who has one to use. The first round is the drop. */
  digs?: { instanceId: string; round: number; at: string; toIds: string[] }[];
  nowMs: number;
}
