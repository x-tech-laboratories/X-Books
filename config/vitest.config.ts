// X-App's test preset, with X-Books' coverage floor, which only rises.

import { defineConfig, mergeConfig } from "vitest/config";
import { vitest_config } from "@x-tech-laboratories/x-app/config/vitest";

// Tests read local dates, so every run uses the same time zone.
process.env.TZ = "UTC";

export default mergeConfig(
  vitest_config(),
  defineConfig({
    test: {
      coverage: {
        thresholds: {
          autoUpdate: (new_threshold) => Math.floor(new_threshold),
          lines: 82,
          statements: 77,
          functions: 72,
          branches: 64,
        },
      },
    },
  }),
);
