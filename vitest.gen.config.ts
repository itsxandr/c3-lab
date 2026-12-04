import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

// Data generators (search-based). Run with `pnpm gen:data`; outputs are verified by the normal test suite.
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: { environment: "node", include: ["scripts/**/*.gen.ts"], testTimeout: 600000 },
});
