import type { LinkView } from "@/lib/firebase/far-server";

/** A link nobody sent. Only a day of the week and a time are ever shown, so any Saturday does. */
export const PRACTICE_LINK: LinkView = {
  senderName: "Sam",
  closesAt: "2027-02-06T09:00:00.000Z",
  photoGoneBy: "2027-04-14T09:00:00.000Z",
  junior: false,
};
