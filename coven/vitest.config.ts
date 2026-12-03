import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    globals: false,
    // Don't run the agreement property (it's the detector, not a CI gate)
    exclude: ["src/**/*.agreement.test.ts"],
  },
});
