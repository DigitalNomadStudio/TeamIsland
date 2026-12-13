import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A second copy of the app can run beside the usual one, for example against
  // the local emulators, without the two fighting over the same build folder.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
