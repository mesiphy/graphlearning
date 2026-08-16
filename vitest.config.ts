import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: ["tests/contract/**/*.live.test.ts"],
    testTimeout: 10_000,
  },
});
