import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": here("./src"),
      // `server-only` throws outside a React Server environment; tests run route code directly.
      "server-only": here("./test/server-only-stub.ts"),
    },
  },
  test: { include: ["src/**/*.test.ts"] },
});
