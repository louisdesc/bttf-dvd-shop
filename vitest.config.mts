import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Resolve the "@/" import alias declared in tsconfig.json.
    tsconfigPaths: true,
  },
  test: {
    setupFiles: ["./vitest.setup.ts"],
  },
});
