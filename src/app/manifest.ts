import type { MetadataRoute } from "next";

/**
 * Installed to the home screen, like M4SP, so one build covers Android and
 * iPhone. Capacitor wraps the same app for the stores once the pilot proves it.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TeamIsland",
    short_name: "TeamIsland",
    description: "Be the last voted off the Island",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#120f0b",
    theme_color: "#120f0b",
    categories: ["games", "sports", "social"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
