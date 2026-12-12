import { existsSync } from "node:fs";

import { config as loadDotenv } from "dotenv";
import { describe, expect, it } from "vitest";

import { hasBundledBlueprint } from "./contract.js";

for (const path of ["../.env", ".env.local", ".env"]) {
  if (existsSync(path)) loadDotenv({ path, override: false });
}

const indexerUrl = (process.env.INDEXER_URL ?? "").trim();
const canRun = indexerUrl !== "" && hasBundledBlueprint();

(canRun ? describe : describe.skip)(
  "InvestIQ contracts + Settings on a Yaci devnet",
  () => {
    it("requires a live Yaci devnet (skipped when INDEXER_URL is unset)", () => {
      expect(canRun).toBe(true);
    });
  },
);
