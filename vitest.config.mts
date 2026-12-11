import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    // scripts/: the release pipeline's logic (scripts/release-lib.mjs)
    include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.mjs"],
    setupFiles: ["./vitest.setup.ts"],
    // Lets a test collect the garbage (gc()): src/utils/motion.test.ts
    execArgv: ["--expose-gc"],
    // Every test starts from real timers and untouched mocks
    restoreMocks: true,
    unstubGlobals: true,
    // Lets the stylesheets' tests read them as text (`?raw`)
    css: { include: [/src\/(styles|themes|forms|calendar)\.css/] },
  },
});
