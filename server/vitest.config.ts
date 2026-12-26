import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Some tests start Node processes, which is slow on a busy computer.
    testTimeout: 20_000,
    globalSetup: "./tests/global-setup.ts",
    setupFiles: "./tests/require-test-schema.ts",
  },
});
