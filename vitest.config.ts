import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@data": path.resolve(__dirname, "data"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    env: { SFT_DB_PATH: ":memory:", OFFLINE_MODE: "1" },
  },
});
