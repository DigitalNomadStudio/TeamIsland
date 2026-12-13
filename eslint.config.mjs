import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // A second build beside it, such as the copy run against the emulators.
    ".next-*/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Deploy cache and the worktrees other sessions build in: not our code.
    ".firebase/**",
    ".claude/worktrees/**",
  ]),
]);

export default eslintConfig;
