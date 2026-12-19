import type { Metadata } from "next";

/**
 * The pages people with no account land on. Kept out of search, and a tap through to
 * anywhere else doesn't carry the link with it. The title is all a chat app's preview
 * shows, so it names nobody.
 */
export const metadata: Metadata = {
  title: "A photo for a friend · TeamIsland",
  description: "Somebody you know would like a photo of you. It takes about a minute.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  manifest: null,
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-md px-4 pt-6 pb-16">{children}</main>;
}
