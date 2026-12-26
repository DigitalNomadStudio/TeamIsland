/** Where a note has got to. Everything starts open. */
export type FeedbackStatus = "open" | "discuss" | "done";

export type FeedbackKind = "change" | "idea" | "broken";

/** What the phone sends. The server fills in the rest. */
export interface FeedbackDraft {
  text: string;
  kind: FeedbackKind;
  /** The address they were on, with no domain: /season/abc/council. */
  path: string;
  /** What the test season's bar said at the time, such as "Week 2: tribal council". */
  moment?: string;
  /** Screen size, so a layout problem can be looked at on the same one. */
  screen?: string;
}

export interface FeedbackNote extends FeedbackDraft {
  id: string;
  authorId: string;
  authorName: string;
  /** The page in plain words. */
  page: string;
  seasonId?: string;
  /** The challenge on the screen, when there was one. */
  challenge?: { id: string; name: string };
  status: FeedbackStatus;
  /** What was done about it, or the question back. */
  answer?: string;
  createdAt: string;
  updatedAt: string;
}
