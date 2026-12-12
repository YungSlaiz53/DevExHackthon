import { describe, expect, it } from "vitest";

import {
  assertValidSha256Hex,
  getBundledValidators,
  hasBundledBlueprint,
  MarketplaceEscrowContract,
  ResearchRegistryContract,
  type SettingsRef,
} from "./contract.js";
import { settingsRefFor } from "./settings.js";

const bundled = hasBundledBlueprint();

const SEED_UTXO = {
  txHash: "0000000000000000000000000000000000000000000000000000000000000000",
  outputIndex: 0,
};

const VALID_SHA256 =
  "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08";

const TEST_ADDRESS =
  "addr_test1vqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqd9tg5t";

function settingsRef(outputIndex: number): SettingsRef {
  return settingsRefFor(
    {
      seedUtxo: { ...SEED_UTXO, outputIndex },
      authKeyHash: "00000000000000000000000000000000000000000000000000000000",
      applyDelay: 0,
    },
    0,
  );
}

function offlineRegistry(settings: SettingsRef): ResearchRegistryContract {
  return new ResearchRegistryContract({
    provider: undefined as never,
    wallet: undefined as never,
    network: "preprod",
    settings,
  });
}

function offlineEscrow(settings: SettingsRef): MarketplaceEscrowContract {
  return new MarketplaceEscrowContract({
    provider: undefined as never,
    wallet: undefined as never,
    network: "preprod",
    settings,
  });
}

describe("InvestIQ off-chain contracts", () => {
  it.runIf(bundled)(
    "bundles research_registry and marketplace_escrow validators from blueprint",
    () => {
      const {
        researchRegistryMint,
        researchRegistrySpend,
        marketplaceEscrowSpend,
      } = getBundledValidators();
      expect(researchRegistryMint.length).toBeGreaterThan(0);
      expect(researchRegistrySpend.length).toBeGreaterThan(0);
      expect(marketplaceEscrowSpend.length).toBeGreaterThan(0);
    },
  );

  it.runIf(bundled)(
    "derives research_registry policy id and preprod script address",
    () => {
      const scripts = offlineRegistry(settingsRef(0)).getScripts(SEED_UTXO);
      expect(scripts.policyId).toMatch(/^[0-9a-f]{56}$/);
      expect(scripts.registryAddress.startsWith("addr_test")).toBe(true);
      expect(scripts.unit).toBe(scripts.policyId + scripts.tokenNameHex);
    },
  );

  it.runIf(bundled)(
    "binds research_registry and marketplace_escrow addresses to Settings",
    () => {
      const regA = offlineRegistry(settingsRef(0)).getScripts(SEED_UTXO);
      const regB = offlineRegistry(settingsRef(1)).getScripts(SEED_UTXO);
      expect(regB.policyId).not.toBe(regA.policyId);
      expect(regB.registryAddress).not.toBe(regA.registryAddress);

      const escA = offlineEscrow(settingsRef(0)).getScripts();
      const escB = offlineEscrow(settingsRef(1)).getScripts();
      expect(escA.scriptHash).toMatch(/^[0-9a-f]{56}$/);
      expect(escA.escrowAddress.startsWith("addr_test")).toBe(true);
      expect(escB.escrowAddress).not.toBe(escA.escrowAddress);
    },
  );

  it("enforces exact 32-byte SHA-256 hex digest formatting", () => {
    expect(assertValidSha256Hex(VALID_SHA256.toUpperCase())).toBe(VALID_SHA256);
    expect(() => assertValidSha256Hex("deadbeef")).toThrow(/64 hex characters/);
  });

  it.runIf(bundled)(
    "validates escrow datum pricing and SHA-256 fingerprint",
    () => {
      const escrow = offlineEscrow(settingsRef(0));
      const datum = escrow.buildEscrowDatum({
        listingId: "listing-nvda-q4",
        reportSha256Hex: VALID_SHA256,
        buyer: {
          kind: "key",
          hash: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        },
        provider: {
          kind: "key",
          hash: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        },
        buyerAddress: TEST_ADDRESS,
        providerAddress: TEST_ADDRESS,
        priceLovelace: 25_000_000n,
        expiryPosix: 1_800_000_000_000,
      });
      expect(datum).toBeDefined();

      expect(() =>
        escrow.buildEscrowDatum({
          listingId: "listing-bad",
          reportSha256Hex: VALID_SHA256,
          buyer: {
            kind: "key",
            hash: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          },
          provider: {
            kind: "key",
            hash: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
          },
          buyerAddress: TEST_ADDRESS,
          providerAddress: TEST_ADDRESS,
          priceLovelace: 0n,
          expiryPosix: 1_800_000_000_000,
        }),
      ).toThrow(/greater than 0/);
    },
  );
});
