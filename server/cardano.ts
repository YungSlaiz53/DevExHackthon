import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { CardanoNetworkId } from "./store.js";

type BlueprintValidator = {
  title: string;
  hash: string;
  compiledCode: string;
  parameters?: Array<{ title?: string }>;
};

type BlueprintFile = {
  preamble: {
    title: string;
    version: string;
    plutusVersion: string;
    compiler: { name: string; version: string };
  };
  validators: BlueprintValidator[];
};

const BLUEPRINT_PATH = path.resolve(process.cwd(), "blueprint", "plutus.json");
const SETTINGS_DEPLOYMENT_PATH = path.resolve(
  process.cwd(),
  "off-chain",
  "settings.json",
);

export type CardanoInfraStatus = {
  network: CardanoNetworkId;
  networkOperational: boolean;
  networkReadOnly: boolean;
  networkNotice: string;
  demeterPorts: {
    service: string;
    portId: string;
    configured: boolean;
    sourceEnv: string;
  }[];
  mainnetStatus: {
    endpointsConfigured: boolean;
    validatorsDeployed: boolean;
    readOnly: boolean;
    notice: string;
  };
  yaciDevnet: {
    configured: boolean;
    indexerUrlSet: boolean;
  };
  blueprintReady: boolean;
  settingsDeployed: boolean;
  contractsLibrary: {
    aikenPackage: string;
    meshjsPackage: string;
    meshjsVersion: string;
  };
  validators: {
    title: string;
    hash: string;
    compiledBytes: number;
  }[];
  escrowAddressPreview: string | null;
  registryAddressPreview: string | null;
};

let cachedPreviewAddresses: {
  escrowAddressPreview: string | null;
  registryAddressPreview: string | null;
} | null = null;

export function parseCardanoNetwork(raw: unknown): CardanoNetworkId {
  if (raw === "mainnet") return "mainnet";
  if (raw === "devnet") return "devnet";
  return "preprod";
}

function hasEmbeddedDemeterHostKey(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.startsWith("dmtr_");
  } catch {
    return false;
  }
}

export function assertWalletMatchesPlatformNetwork(
  walletAddress: string,
  platformNetwork: CardanoNetworkId,
  walletNetworkId?: number | null,
): string {
  const clean = walletAddress.trim();
  if (!/^addr(_test)?1[0-9a-z]+$/.test(clean)) {
    throw new Error(
      "Connect a valid Cardano CIP-30 wallet (Lace, Eternl, Nami, Vespr, Typhon, Yoroi, Flint, etc.) before continuing.",
    );
  }
  if (platformNetwork === "mainnet") {
    if (!clean.startsWith("addr1") || clean.startsWith("addr_test1")) {
      throw new Error(
        "Platform network is set to Cardano Mainnet. Switch your connected wallet to Mainnet (addr1...).",
      );
    }
    if (
      typeof walletNetworkId === "number" &&
      Number.isFinite(walletNetworkId) &&
      walletNetworkId !== 1
    ) {
      throw new Error(
        "Connected wallet reports Testnet networkId (0), but Admin has activated Cardano Mainnet (1).",
      );
    }
  } else {
    if (!clean.startsWith("addr_test1")) {
      throw new Error(
        `Platform network is set to ${platformNetwork.toUpperCase()}. Switch your connected wallet to Preprod/Testnet (addr_test1...).`,
      );
    }
    if (
      typeof walletNetworkId === "number" &&
      Number.isFinite(walletNetworkId) &&
      walletNetworkId !== 0
    ) {
      throw new Error(
        `Connected wallet reports Mainnet networkId (1), but Admin has activated Cardano ${platformNetwork.toUpperCase()} (0).`,
      );
    }
  }
  return clean;
}

function getDemeterSharedKey(): string {
  return process.env.DEMETER_API_KEY?.trim() || "";
}

function getMainnetBlockfrostAuth(): { url: string; projectId: string } {
  const url = process.env.MAINNET_BLOCKFROST_API_URL?.trim() || "";
  const projectId = process.env.MAINNET_BLOCKFROST_PROJECT_ID?.trim() || "";
  return { url, projectId };
}

function getMainnetSubmitUrl(): string {
  return process.env.MAINNET_SUBMIT_API_URL?.trim() || "";
}

function getBlockfrostAuth(): {
  url: string;
  projectId: string;
  dmtrKey: string;
} {
  const url = process.env.BLOCKFROST_API_URL?.trim() || "";
  const projectId = process.env.BLOCKFROST_PROJECT_ID?.trim() || "";
  const dmtrKey = projectId || getDemeterSharedKey();
  return { url, projectId, dmtrKey };
}

function getOgmiosAuth(): { url: string; apiKey: string } {
  const url = process.env.OGMIOS_URL?.trim() || "";
  const apiKey = process.env.OGMIOS_API_KEY?.trim() || getDemeterSharedKey();
  return { url, apiKey };
}

function getKupoAuth(): { url: string; apiKey: string } {
  const url = process.env.KUPO_URL?.trim() || "";
  const apiKey = process.env.KUPO_API_KEY?.trim() || getDemeterSharedKey();
  return { url, apiKey };
}

function getSubmitApiAuth(): { url: string; apiKey: string } {
  const url =
    process.env.SUBMIT_API_URL?.trim() ||
    process.env.TX_SUBMIT_URL?.trim() ||
    "";
  const apiKey =
    process.env.SUBMIT_API_KEY?.trim() || getDemeterSharedKey();
  return { url, apiKey };
}

function buildDemeterHeaders(
  apiKey: string,
  extra: Record<string, string> = {},
): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  if (apiKey) {
    headers["dmtr-api-key"] = apiKey;
  }
  return headers;
}

async function derivePreviewAddresses(): Promise<{
  escrowAddressPreview: string | null;
  registryAddressPreview: string | null;
}> {
  if (cachedPreviewAddresses) return cachedPreviewAddresses;
  try {
    const offChainModulePath = path.resolve(
      process.cwd(),
      "off-chain",
      "dist",
      "index.js",
    );
    if (!existsSync(offChainModulePath)) {
      return { escrowAddressPreview: null, registryAddressPreview: null };
    }
    const offChain = (await import(offChainModulePath)) as {
      MarketplaceEscrowContract: new (input: unknown) => {
        getScripts: () => { escrowAddress: string };
      };
      ResearchRegistryContract: new (input: unknown) => {
        getScripts: (seed: { txHash: string; outputIndex: number }) => {
          registryAddress: string;
        };
      };
      settingsRefFor: (deployment: unknown, networkId: number) => unknown;
    };

    const seedUtxo = {
      txHash: "0000000000000000000000000000000000000000000000000000000000000000",
      outputIndex: 0,
    };
    const settingsRef = offChain.settingsRefFor(
      {
        seedUtxo,
        authKeyHash: "00000000000000000000000000000000000000000000000000000000",
        applyDelay: 0,
      },
      0,
    );

    const escrow = new offChain.MarketplaceEscrowContract({
      provider: undefined,
      wallet: undefined,
      network: "preprod",
      settings: settingsRef,
    });
    const registry = new offChain.ResearchRegistryContract({
      provider: undefined,
      wallet: undefined,
      network: "preprod",
      settings: settingsRef,
    });

    cachedPreviewAddresses = {
      escrowAddressPreview: escrow.getScripts().escrowAddress,
      registryAddressPreview: registry.getScripts(seedUtxo).registryAddress,
    };
    return cachedPreviewAddresses;
  } catch {
    return { escrowAddressPreview: null, registryAddressPreview: null };
  }
}

export function readBlueprint(): BlueprintFile | null {
  if (!existsSync(BLUEPRINT_PATH)) return null;
  try {
    return JSON.parse(readFileSync(BLUEPRINT_PATH, "utf-8")) as BlueprintFile;
  } catch {
    return null;
  }
}

export async function getCardanoStatus(
  requestedNetwork?: CardanoNetworkId,
): Promise<CardanoInfraStatus> {
  const blueprint = readBlueprint();
  const network = requestedNetwork ?? parseCardanoNetwork(process.env.CARDANO_NETWORK);
  const addresses =
    network === "mainnet"
      ? { escrowAddressPreview: null, registryAddressPreview: null }
      : await derivePreviewAddresses();

  const bf = getBlockfrostAuth();
  const og = getOgmiosAuth();
  const kp = getKupoAuth();
  const sub = getSubmitApiAuth();
  const indexerUrlSet = Boolean(process.env.INDEXER_URL?.trim());

  const blockfrostConfigured = Boolean(
    bf.url && (bf.dmtrKey || hasEmbeddedDemeterHostKey(bf.url)),
  );
  const ogmiosConfigured = Boolean(
    og.url && (og.apiKey || hasEmbeddedDemeterHostKey(og.url)),
  );
  const kupoConfigured = Boolean(
    kp.url && (kp.apiKey || hasEmbeddedDemeterHostKey(kp.url)),
  );
  const submitConfigured = Boolean(
    sub.url && (sub.apiKey || hasEmbeddedDemeterHostKey(sub.url)),
  );

  // Mainnet safety: never treat Preprod configuration as Mainnet-ready
  const mainBf = getMainnetBlockfrostAuth();
  const mainnetEndpointsConfigured = Boolean(mainBf.url && mainBf.projectId);
  const mainnetValidatorsDeployed = false;

  const validators = (blueprint?.validators ?? [])
    .filter((v) => !v.title.endsWith(".else"))
    .map((v) => ({
      title: v.title,
      hash: v.hash,
      compiledBytes: Math.floor((v.compiledCode?.length ?? 0) / 2),
    }));

  const networkNotice =
    network === "mainnet"
      ? mainnetEndpointsConfigured
        ? "Cardano Mainnet is active (Admin-selected). Connect a Mainnet CIP-30 wallet (addr1...) to fund purchases or withdraw settled funds."
        : "Cardano Mainnet is active for CIP-30 wallet connection, purchases, and withdrawals (addr1...). Optional MAINNET_BLOCKFROST_API_URL enables server-side UTxO queries."
      : network === "devnet"
        ? indexerUrlSet
          ? "Local Yaci DevKit devnet endpoint is configured via INDEXER_URL."
          : "Yaci DevKit is selected, but INDEXER_URL is not running in this environment. Start `just dev` locally with Docker to enable devnet submission."
        : blockfrostConfigured
          ? "Cardano Preprod (Demeter) endpoints are configured on the server. Preprod ADA are test tokens with no real monetary value."
          : "Cardano Preprod is selected (test-network ADA only). Connect any CIP-30 Preprod wallet (addr_test1...) to deposit, invest, or withdraw.";

  const networkOperational =
    network === "mainnet"
      ? true
      : network === "devnet"
        ? indexerUrlSet
        : blockfrostConfigured;

  return {
    network,
    networkOperational,
    networkReadOnly: false,
    networkNotice,
    demeterPorts: [
      {
        service: "Blockfrost",
        portId: "preprodblockfrost-lmkx44",
        configured: blockfrostConfigured,
        sourceEnv: "BLOCKFROST_API_URL + BLOCKFROST_PROJECT_ID",
      },
      {
        service: "Ogmios",
        portId: "preprodogmios-1qhlr4",
        configured: ogmiosConfigured,
        sourceEnv: "OGMIOS_URL + OGMIOS_API_KEY (or DEMETER_API_KEY)",
      },
      {
        service: "Kupo",
        portId: "preprodkupo-wnl1o2",
        configured: kupoConfigured,
        sourceEnv: "KUPO_URL + KUPO_API_KEY (or DEMETER_API_KEY)",
      },
      {
        service: "Submit API",
        portId: "preprodsubmitapi-xqw6e8",
        configured: submitConfigured,
        sourceEnv: "SUBMIT_API_URL + SUBMIT_API_KEY (or DEMETER_API_KEY)",
      },
    ],
    mainnetStatus: {
      endpointsConfigured: mainnetEndpointsConfigured,
      validatorsDeployed: mainnetValidatorsDeployed,
      readOnly: false,
      notice: mainnetEndpointsConfigured
        ? "Mainnet Blockfrost endpoint configured for live Mainnet queries alongside CIP-30 Mainnet wallets."
        : "CIP-30 Mainnet wallet connection, deposits, purchases, and withdrawals are active when Admin selects Mainnet. Configure MAINNET_BLOCKFROST_API_URL + MAINNET_BLOCKFROST_PROJECT_ID for server-side Mainnet UTxO queries.",
    },
    yaciDevnet: {
      configured: indexerUrlSet,
      indexerUrlSet,
    },
    blueprintReady: Boolean(blueprint),
    settingsDeployed: existsSync(SETTINGS_DEPLOYMENT_PATH),
    contractsLibrary: {
      aikenPackage: "input-output-hk/contracts-library-aiken@v0.1.0",
      meshjsPackage: "@contracts-library/meshjs",
      meshjsVersion: "0.2.0",
    },
    validators,
    escrowAddressPreview: addresses.escrowAddressPreview,
    registryAddressPreview: addresses.registryAddressPreview,
  };
}

export async function queryChainEndpoint(
  pathSuffix: string,
  network: CardanoNetworkId = parseCardanoNetwork(process.env.CARDANO_NETWORK),
): Promise<{ ok: true; source: string; data: unknown } | { ok: false; status: number; error: string }> {
  if (network === "mainnet") {
    const mainBf = getMainnetBlockfrostAuth();
    if (!mainBf.url || !mainBf.projectId) {
      return {
        ok: false,
        status: 503,
        error:
          "Server-side Mainnet chain queries require MAINNET_BLOCKFROST_API_URL and MAINNET_BLOCKFROST_PROJECT_ID. Preprod credentials are never reused on Mainnet.",
      };
    }
    const base = mainBf.url.endsWith("/") ? mainBf.url : `${mainBf.url}/`;
    const res = await fetch(`${base}${pathSuffix}`, {
      headers: { project_id: mainBf.projectId },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: `Mainnet Blockfrost returned HTTP ${res.status}`,
      };
    }
    return { ok: true, source: "cardano-mainnet", data: await res.json() };
  }

  const indexerUrl = process.env.INDEXER_URL?.trim();
  if (network === "devnet") {
    if (!indexerUrl) {
      return {
        ok: false,
        status: 503,
        error:
          "Yaci DevKit is selected, but INDEXER_URL is not configured. Start `just dev` locally to query the devnet.",
      };
    }
    const base = indexerUrl.endsWith("/") ? indexerUrl : `${indexerUrl}/`;
    const res = await fetch(`${base}${pathSuffix}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: `Yaci indexer returned HTTP ${res.status}`,
      };
    }
    return { ok: true, source: "yaci-devnet", data: await res.json() };
  }

  // network === "preprod"
  const bf = getBlockfrostAuth();
  if (bf.url && (bf.dmtrKey || hasEmbeddedDemeterHostKey(bf.url))) {
    const base = bf.url.endsWith("/") ? bf.url : `${bf.url}/`;
    const headers: Record<string, string> = {};
    if (bf.dmtrKey) {
      headers.project_id = bf.dmtrKey;
      headers["dmtr-api-key"] = bf.dmtrKey;
    }
    const res = await fetch(`${base}${pathSuffix}`, {
      headers,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: `Demeter Blockfrost returned HTTP ${res.status}`,
      };
    }
    return { ok: true, source: "demeter-preprod", data: await res.json() };
  }

  return {
    ok: false,
    status: 503,
    error:
      "Live Preprod queries require BLOCKFROST_API_URL + BLOCKFROST_PROJECT_ID (or DEMETER_API_KEY) configured on the server.",
  };
}

export async function queryKupoUtxos(
  address: string,
  network: CardanoNetworkId = parseCardanoNetwork(process.env.CARDANO_NETWORK),
): Promise<{ ok: true; source: string; data: unknown } | { ok: false; status: number; error: string }> {
  if (network !== "preprod") {
    return {
      ok: false,
      status: 503,
      error: `Kupo is configured for Preprod only; refusing to query ${network}.`,
    };
  }
  const kp = getKupoAuth();
  if (!kp.url) {
    return {
      ok: false,
      status: 503,
      error: "KUPO_URL is not configured on the server.",
    };
  }
  const base = kp.url.replace(/\/+$/, "");
  const endpoint = base.endsWith("/matches")
    ? `${base}/${encodeURIComponent(address)}?unspent`
    : `${base}/matches/${encodeURIComponent(address)}?unspent`;

  const res = await fetch(endpoint, {
    headers: buildDemeterHeaders(kp.apiKey),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: `Demeter Kupo returned HTTP ${res.status}`,
    };
  }
  return { ok: true, source: "demeter-kupo", data: await res.json() };
}

export async function queryOgmiosProtocolParams(
  network: CardanoNetworkId = parseCardanoNetwork(process.env.CARDANO_NETWORK),
): Promise<{ ok: true; source: string; data: unknown } | { ok: false; status: number; error: string }> {
  if (network !== "preprod") {
    return queryChainEndpoint("epochs/latest/parameters", network);
  }
  const og = getOgmiosAuth();
  if (!og.url) {
    return queryChainEndpoint("epochs/latest/parameters", network);
  }
  const httpUrl = og.url
    .replace(/^wss:\/\//i, "https://")
    .replace(/^ws:\/\//i, "http://");

  const res = await fetch(httpUrl, {
    method: "POST",
    headers: buildDemeterHeaders(og.apiKey, {
      "Content-Type": "application/json",
    }),
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "queryLedgerState/protocolParameters",
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: `Demeter Ogmios returned HTTP ${res.status}`,
    };
  }
  const body = (await res.json()) as { result?: unknown; error?: unknown };
  if (body.error) {
    return {
      ok: false,
      status: 502,
      error: `Ogmios error: ${JSON.stringify(body.error)}`,
    };
  }
  return { ok: true, source: "demeter-ogmios", data: body.result ?? body };
}

export async function submitCardanoTxCbor(
  cborHex: string,
  network: CardanoNetworkId = parseCardanoNetwork(process.env.CARDANO_NETWORK),
): Promise<{ ok: true; source: string; txHash: string } | { ok: false; status: number; error: string }> {
  if (network === "mainnet") {
    const mainSubmitUrl = getMainnetSubmitUrl();
    const mainBf = getMainnetBlockfrostAuth();
    const cborBytes = Buffer.from(cborHex, "hex");
    if (mainSubmitUrl) {
      const base = mainSubmitUrl.replace(/\/+$/, "");
      const endpoint = base.endsWith("/api/submit/tx") ? base : `${base}/api/submit/tx`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/cbor" },
        body: cborBytes,
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        return {
          ok: false,
          status: res.status,
          error: `Mainnet Submit API returned HTTP ${res.status}${detail ? `: ${detail}` : ""}`,
        };
      }
      const txHash = (await res.text()).replace(/["\s]/g, "");
      return { ok: true, source: "mainnet-submit-api", txHash };
    }
    if (mainBf.url && mainBf.projectId) {
      const base = mainBf.url.endsWith("/") ? mainBf.url : `${mainBf.url}/`;
      const res = await fetch(`${base}tx/submit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/cbor",
          project_id: mainBf.projectId,
        },
        body: cborBytes,
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        return {
          ok: false,
          status: res.status,
          error: `Mainnet Blockfrost submit returned HTTP ${res.status}${detail ? `: ${detail}` : ""}`,
        };
      }
      const txHash = (await res.text()).replace(/["\s]/g, "");
      return { ok: true, source: "mainnet-blockfrost", txHash };
    }
    return {
      ok: false,
      status: 503,
      error:
        "Server-side Mainnet tx relay requires MAINNET_SUBMIT_API_URL or MAINNET_BLOCKFROST_API_URL + MAINNET_BLOCKFROST_PROJECT_ID. Or submit directly from your CIP-30 Mainnet wallet.",
    };
  }

  if (network === "devnet") {
    const indexerUrl = process.env.INDEXER_URL?.trim();
    if (!indexerUrl) {
      return {
        ok: false,
        status: 503,
        error:
          "Yaci DevKit is selected, but INDEXER_URL is not running. Start `just dev` locally before submitting devnet transactions.",
      };
    }
    const base = indexerUrl.endsWith("/") ? indexerUrl : `${indexerUrl}/`;
    const res = await fetch(`${base}tx/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/cbor" },
      body: Buffer.from(cborHex, "hex"),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return {
        ok: false,
        status: res.status,
        error: `Yaci DevKit submit returned HTTP ${res.status}${detail ? `: ${detail}` : ""}`,
      };
    }
    const txHash = (await res.text()).replace(/["\s]/g, "");
    return { ok: true, source: "yaci-devnet", txHash };
  }

  // network === "preprod"
  const sub = getSubmitApiAuth();
  const cborBytes = Buffer.from(cborHex, "hex");

  if (sub.url) {
    const base = sub.url.replace(/\/+$/, "");
    const endpoint = base.endsWith("/api/submit/tx")
      ? base
      : `${base}/api/submit/tx`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: buildDemeterHeaders(sub.apiKey, {
        "Content-Type": "application/cbor",
      }),
      body: cborBytes,
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return {
        ok: false,
        status: res.status,
        error: `Demeter Submit API returned HTTP ${res.status}${detail ? `: ${detail}` : ""}`,
      };
    }
    const txHash = (await res.text()).replace(/["\s]/g, "");
    return { ok: true, source: "demeter-submit-api", txHash };
  }

  const bf = getBlockfrostAuth();
  if (bf.url && (bf.dmtrKey || hasEmbeddedDemeterHostKey(bf.url))) {
    const base = bf.url.endsWith("/") ? bf.url : `${bf.url}/`;
    const headers: Record<string, string> = {
      "Content-Type": "application/cbor",
    };
    if (bf.dmtrKey) {
      headers.project_id = bf.dmtrKey;
      headers["dmtr-api-key"] = bf.dmtrKey;
    }
    const res = await fetch(`${base}tx/submit`, {
      method: "POST",
      headers,
      body: cborBytes,
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return {
        ok: false,
        status: res.status,
        error: `Demeter Blockfrost submit returned HTTP ${res.status}${detail ? `: ${detail}` : ""}`,
      };
    }
    const txHash = (await res.text()).replace(/["\s]/g, "");
    return { ok: true, source: "demeter-blockfrost", txHash };
  }

  return {
    ok: false,
    status: 503,
    error:
      "Preprod transaction submission requires SUBMIT_API_URL (+ SUBMIT_API_KEY/DEMETER_API_KEY) or BLOCKFROST_API_URL configured on the server.",
  };
}
