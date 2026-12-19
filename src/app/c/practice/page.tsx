import { PRACTICE_LINK } from "@/components/camera-link/practice";
import { PracticeLink } from "@/components/camera-link/PracticeLink";

/** Send this to anybody to see how the real one goes on their phone. Nothing leaves it. */
export default function PracticePage() {
  return <PracticeLink link={PRACTICE_LINK} />;
}
