import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // The emulator tests share one database. Side by side they lock each other out,
    // and a refusal comes back as "busy" instead of "not allowed".
    fileParallelism: !process.env.FIRESTORE_EMULATOR_HOST,
  },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
