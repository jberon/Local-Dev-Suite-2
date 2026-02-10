import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@shared": path.resolve(import.meta.dirname, "shared"),
    },
  },
  test: {
    include: ["server/services/__tests__/**/*.test.ts", "server/services/agent-queue/__tests__/**/*.test.ts", "server/__tests__/**/*.test.ts", "server/repositories/__tests__/**/*.test.ts", "server/routes/__tests__/**/*.test.ts"],
    environment: "node",
  },
});
