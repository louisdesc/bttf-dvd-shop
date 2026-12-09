import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Resolve the "@/" import alias declared in tsconfig.json.
    tsconfigPaths: true,
  },
  test: {
    // Playwright specs live in e2e/ and must not be picked up by Vitest.
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./vitest.setup.ts"],
  },
});
