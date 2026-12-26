import { redirect } from "next/navigation";

/** Test seasons are set up with every other season now. Kept for old links. */
export default function TestSeasonPage() {
  redirect("/setup");
}
