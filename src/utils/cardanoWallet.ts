import type { CardanoNetworkId, WalletConnection } from "../types";

export interface Cip30WalletApi {
  getNetworkId: () => Promise<number>;
  getUsedAddresses: () => Promise<string[]>;
  getUnusedAddresses?: () => Promise<string[]>;
  getChangeAddress: () => Promise<string>;
  getBalance: () => Promise<string>;
  signTx?: (tx: string, partialSign?: boolean) => Promise<string>;
  submitTx?: (tx: string) => Promise<string>;
}

export interface Cip30Provider {
  name?: string;
  icon?: string;
  apiVersion?: string;
  enable: () => Promise<Cip30WalletApi>;
}

declare global {
  interface Window {
    cardano?: Record<string, Cip30Provider | undefined>;
  }
}

export interface SupportedWalletMeta {
  key: string;
  label: string;
  description: string;
  url: string;
}

export const SUPPORTED_CARDANO_WALLETS: SupportedWalletMeta[] = [
  {
    key: "lace",
    label: "Lace",
    description: "IOG light wallet for Cardano Preprod & Mainnet",
    url: "https://www.lace.io/",
  },
  {
    key: "eternl",
    label: "Eternl",
    description: "Feature-rich multi-account CIP-30 wallet",
    url: "https://eternl.io/",
  },
  {
    key: "nami",
    label: "Nami",
    description: "Simple browser wallet for Cardano dApps",
    url: "https://www.namiwallet.io/",
  },
  {
    key: "vespr",
    label: "Vespr",
    description: "Fast mobile & browser Cardano wallet",
    url: "https://vespr.xyz/",
  },
  {
    key: "flint",
    label: "Flint",
    description: "Lightweight Web3 Cardano extension wallet",
    url: "https://flint-wallet.com/",
  },
  {
    key: "typhoncip30",
    label: "Typhon",
    description: "Full-featured Cardano wallet with multi-network support",
    url: "https://typhonwallet.io/",
  },
  {
    key: "typhon",
    label: "Typhon (Legacy)",
    description: "Legacy CIP-30 namespace for Typhon",
    url: "https://typhonwallet.io/",
  },
  {
    key: "yoroi",
    label: "Yoroi",
    description: "EMURGO lightweight Cardano browser wallet",
    url: "https://yoroi-wallet.com/",
  },
  {
    key: "begin",
    label: "Begin Wallet",
    description: "Modern Cardano & Web3 browser extension",
    url: "https://begin.is/",
  },
  {
    key: "gerowallet",
    label: "GeroWallet",
    description: "Cardano DeFi & asset management wallet",
    url: "https://gerowallet.io/",
  },
  {
    key: "nufi",
    label: "NuFi",
    description: "Multi-chain & hardware-ready Cardano wallet",
    url: "https://nu.fi/",
  },
  {
    key: "tokeo",
    label: "Tokeo",
    description: "Cross-platform smart Cardano wallet",
    url: "https://tokeo.io/",
  },
  {
    key: "exodus",
    label: "Exodus",
    description: "Multi-asset Web3 browser wallet",
    url: "https://www.exodus.com/",
  },
  {
    key: "cardwallet",
    label: "CardWallet",
    description: "Non-custodial Cardano extension wallet",
    url: "https://cardwallet.fi/",
  },
  {
    key: "ccvault",
    label: "CCVault",
    description: "Classic Eternl / CCVault CIP-30 namespace",
    url: "https://eternl.io/",
  },
];

export interface DetectedCip30Wallet {
  key: string;
  label: string;
  icon?: string;
  apiVersion?: string;
  description?: string;
}

export function scanInstalledCardanoWallets(): DetectedCip30Wallet[] {
  const cardanoObj = typeof window !== "undefined" ? window.cardano : undefined;
  if (!cardanoObj || typeof cardanoObj !== "object") return [];

  const detected: DetectedCip30Wallet[] = [];
  const seen = new Set<string>();

  for (const meta of SUPPORTED_CARDANO_WALLETS) {
    try {
      const provider = cardanoObj[meta.key];
      if (provider && typeof provider.enable === "function") {
        seen.add(meta.key);
        detected.push({
          key: meta.key,
          label: provider.name || meta.label,
          icon: provider.icon,
          apiVersion: provider.apiVersion,
          description: meta.description,
        });
      }
    } catch {
      // Ignore misbehaving extension getters
    }
  }

  try {
    for (const [key, provider] of Object.entries(cardanoObj)) {
      if (seen.has(key)) continue;
      try {
        if (provider && typeof provider.enable === "function") {
          seen.add(key);
          detected.push({
            key,
            label: provider.name || key,
            icon: provider.icon,
            apiVersion: provider.apiVersion,
            description: "Detected CIP-30 browser extension",
          });
        }
      } catch {
        // Ignore individual broken wallet entries
      }
    }
  } catch {
    // Ignore enumeration errors on window.cardano
  }

  return detected;
}

export function isWalletEmptyAccountError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const obj = err as { code?: unknown; message?: unknown; info?: unknown };
  const msg = String(obj.info ?? obj.message ?? "");
  return obj.code === 4001 && /at least one account/i.test(msg);
}

export function extractWalletErrorMessage(
  err: unknown,
  fallback = "Failed to connect CIP-30 wallet.",
): string {
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  if (typeof err === "string" && err.trim()) {
    return err.trim();
  }
  if (err && typeof err === "object") {
    const obj = err as { code?: unknown; info?: unknown; message?: unknown };
    const rawMsg =
      typeof obj.info === "string" && obj.info.trim()
        ? obj.info.trim()
        : typeof obj.message === "string" && obj.message.trim()
          ? obj.message.trim()
          : "";
    if (rawMsg) {
      return typeof obj.code === "number" ? `${rawMsg} (code ${obj.code})` : rawMsg;
    }
  }
  return fallback;
}

export function normalizeCip30Error(
  err: unknown,
  fallbackLabel: string,
  platformNetwork: CardanoNetworkId,
): Error {
  if (isWalletEmptyAccountError(err)) {
    return new Error(
      `${fallbackLabel} has no active account yet (code 4001). Open the ${fallbackLabel} extension to create or select an account, or bind a ${platformNetwork.toUpperCase()} Bech32 address manually below.`,
    );
  }
  if (err && typeof err === "object") {
    const obj = err as { code?: unknown; info?: unknown; message?: unknown };
    const rawMsg = String(obj.info ?? obj.message ?? "");
    if (obj.code === -3 || /user declined|rejected|cancel/i.test(rawMsg)) {
      return new Error(
        `Connection request was declined in ${fallbackLabel}. Approve the connection prompt in your wallet extension and retry.`,
      );
    }
  }
  const message = extractWalletErrorMessage(
    err,
    `Failed to connect ${fallbackLabel}.`,
  );
  return err instanceof Error && err.message === message
    ? err
    : new Error(message);
}

function hexToBytes(hex: string): Uint8Array | null {
  const clean = hex.trim().toLowerCase();
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-f]+$/.test(clean)) {
    return null;
  }
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function readCborUint(
  bytes: Uint8Array,
  offset: number,
): { value: bigint; nextOffset: number } | null {
  if (offset >= bytes.length) return null;
  const initial = bytes[offset];
  const major = initial >> 5;
  const additional = initial & 0x1f;
  if (major !== 0) return null;

  if (additional < 24) {
    return { value: BigInt(additional), nextOffset: offset + 1 };
  }
  if (additional === 24 && offset + 1 < bytes.length) {
    return { value: BigInt(bytes[offset + 1]), nextOffset: offset + 2 };
  }
  if (additional === 25 && offset + 2 < bytes.length) {
    const val = (BigInt(bytes[offset + 1]) << 8n) | BigInt(bytes[offset + 2]);
    return { value: val, nextOffset: offset + 3 };
  }
  if (additional === 26 && offset + 4 < bytes.length) {
    let val = 0n;
    for (let i = 1; i <= 4; i += 1) {
      val = (val << 8n) | BigInt(bytes[offset + i]);
    }
    return { value: val, nextOffset: offset + 5 };
  }
  if (additional === 27 && offset + 8 < bytes.length) {
    let val = 0n;
    for (let i = 1; i <= 8; i += 1) {
      val = (val << 8n) | BigInt(bytes[offset + i]);
    }
    return { value: val, nextOffset: offset + 9 };
  }
  return null;
}

/**
 * Decodes CIP-30 `getBalance()` CBOR hex (either plain CBOR uint coin or
 * 2-element CBOR array `[coin, multiasset]`) into Lovelace `bigint`.
 */
export function decodeCborLovelace(hexOrDecimal?: string | null): bigint | null {
  if (!hexOrDecimal) return null;
  const trimmed = hexOrDecimal.trim();
  if (/^\d+$/.test(trimmed)) {
    return BigInt(trimmed);
  }
  const bytes = hexToBytes(trimmed);
  if (!bytes || bytes.length === 0) return null;

  const first = bytes[0];
  const major = first >> 5;
  const additional = first & 0x1f;

  // Plain CBOR unsigned integer
  if (major === 0) {
    return readCborUint(bytes, 0)?.value ?? null;
  }

  // CBOR array [coin, multiasset_map] (e.g. 0x82 ...)
  if (major === 4) {
    let headerLen = 1;
    if (additional === 24) headerLen = 2;
    else if (additional === 25) headerLen = 3;
    else if (additional === 26) headerLen = 5;
    else if (additional === 27) headerLen = 9;
    return readCborUint(bytes, headerLen)?.value ?? null;
  }

  return null;
}

export function lovelaceToAdaNumber(lovelace: bigint | null): number | null {
  if (lovelace === null) return null;
  const wholeAda = Number(lovelace / 1_000_000n);
  const fracAda = Number(lovelace % 1_000_000n) / 1_000_000;
  return wholeAda + fracAda;
}

export function formatLovelaceToAda(lovelace: bigint | null): string {
  if (lovelace === null) return "—";
  const ada = lovelaceToAdaNumber(lovelace) ?? 0;
  return `${ada.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  })} ADA`;
}

// Pure TypeScript Bech32 encoder (BIP-173) for CIP-30 raw address bytes -> addr1... / addr_test1...
const BECH32_CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const BECH32_GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];

function bech32Polymod(values: number[]): number {
  let chk = 1;
  for (const v of values) {
    const top = chk >> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i += 1) {
      if ((top >> i) & 1) chk ^= BECH32_GEN[i];
    }
  }
  return chk;
}

function bech32HrpExpand(hrp: string): number[] {
  const ret: number[] = [];
  for (let i = 0; i < hrp.length; i += 1) ret.push(hrp.charCodeAt(i) >> 5);
  ret.push(0);
  for (let i = 0; i < hrp.length; i += 1) ret.push(hrp.charCodeAt(i) & 31);
  return ret;
}

function bech32CreateChecksum(hrp: string, data: number[]): number[] {
  const values = [...bech32HrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0];
  const mod = bech32Polymod(values) ^ 1;
  const ret: number[] = [];
  for (let p = 0; p < 6; p += 1) ret.push((mod >> (5 * (5 - p))) & 31);
  return ret;
}

function convertBits(data: Uint8Array, fromBits: number, toBits: number): number[] {
  let acc = 0;
  let bits = 0;
  const ret: number[] = [];
  const maxv = (1 << toBits) - 1;
  for (const value of data) {
    acc = (acc << fromBits) | value;
    bits += fromBits;
    while (bits >= toBits) {
      bits -= toBits;
      ret.push((acc >> bits) & maxv);
    }
  }
  if (bits > 0) {
    ret.push((acc << (toBits - bits)) & maxv);
  }
  return ret;
}

export function cip30HexAddressToBech32(hexOrBech32: string): string {
  const trimmed = hexOrBech32.trim();
  if (/^addr(_test)?1[0-9a-z]+$/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const bytes = hexToBytes(trimmed);
  if (!bytes || bytes.length < 2) {
    return trimmed;
  }
  // Lower 4 bits of Cardano Shelley header byte encode network ID (1 = mainnet, 0 = testnet)
  const netTag = bytes[0] & 0x0f;
  const hrp = netTag === 1 ? "addr" : "addr_test";
  const words = convertBits(bytes, 8, 5);
  const combined = [...words, ...bech32CreateChecksum(hrp, words)];
  return `${hrp}1${combined.map((d) => BECH32_CHARSET[d]).join("")}`;
}

export function walletMatchesPlatformNetwork(
  wallet: WalletConnection | null,
  platformNetwork: CardanoNetworkId,
): boolean {
  if (!wallet || !wallet.address) return false;
  if (platformNetwork === "mainnet") {
    return wallet.networkId === 1 && wallet.address.startsWith("addr1");
  }
  return wallet.networkId === 0 && wallet.address.startsWith("addr_test1");
}

export async function connectCip30Wallet(
  key: string,
  fallbackLabel: string,
  platformNetwork: CardanoNetworkId,
): Promise<WalletConnection> {
  const provider = typeof window !== "undefined" ? window.cardano?.[key] : undefined;
  if (!provider || typeof provider.enable !== "function") {
    throw new Error(`Cardano wallet extension "${fallbackLabel}" is not installed in this browser.`);
  }

  let api: Cip30WalletApi;
  try {
    api = await provider.enable();
  } catch (err) {
    throw normalizeCip30Error(err, fallbackLabel, platformNetwork);
  }

  let networkId: number;
  try {
    networkId = await api.getNetworkId();
  } catch (err) {
    throw normalizeCip30Error(err, fallbackLabel, platformNetwork);
  }

  if (platformNetwork === "mainnet" && networkId !== 1) {
    throw new Error(
      `Network mismatch: ${fallbackLabel} is currently on Testnet (networkId 0), but the platform is set to Cardano Mainnet. Switch ${fallbackLabel} to Mainnet and retry.`,
    );
  }
  if (platformNetwork !== "mainnet" && networkId !== 0) {
    throw new Error(
      `Network mismatch: ${fallbackLabel} is currently on Mainnet (networkId 1), but the platform is set to ${platformNetwork.toUpperCase()}. Switch ${fallbackLabel} to Preprod/Testnet and retry.`,
    );
  }

  let rawAddr = "";
  let lastAddressError: unknown = null;

  try {
    const used = await api.getUsedAddresses();
    if (Array.isArray(used) && used[0]) {
      rawAddr = used[0];
    }
  } catch (err) {
    lastAddressError = err;
  }

  if (!rawAddr && api.getUnusedAddresses) {
    try {
      const unused = await api.getUnusedAddresses();
      if (Array.isArray(unused) && unused[0]) {
        rawAddr = unused[0];
      }
    } catch (err) {
      lastAddressError = err;
    }
  }

  if (!rawAddr) {
    try {
      rawAddr = await api.getChangeAddress();
    } catch (err) {
      lastAddressError = err;
    }
  }

  if (!rawAddr) {
    if (lastAddressError) {
      throw normalizeCip30Error(lastAddressError, fallbackLabel, platformNetwork);
    }
    throw new Error(`${fallbackLabel} returned no usable Cardano address.`);
  }

  const bech32Address = cip30HexAddressToBech32(rawAddr);
  if (!/^addr(_test)?1[0-9a-z]+$/.test(bech32Address)) {
    throw new Error(`Unable to decode valid Cardano address from ${fallbackLabel}.`);
  }

  const balanceHex = await api.getBalance().catch(() => "");
  const lovelace = decodeCborLovelace(balanceHex);
  const adaBalance = lovelaceToAdaNumber(lovelace);

  return {
    providerKey: key,
    providerName: provider.name || fallbackLabel,
    icon: provider.icon,
    apiVersion: provider.apiVersion,
    networkId,
    address: bech32Address,
    lovelaceHex: balanceHex || undefined,
    adaBalance,
  };
}
