import {
  applyParamsToScript,
  builtinByteString,
  BuiltTx,
  deserializeDatum,
  IFetcher,
  ISubmitter,
  mConStr0,
  mConStr1,
  mint,
  NetworkInput,
  output,
  outputReference,
  referenceInput,
  resolveScriptHash,
  spend,
  stringToHex,
  TxBuilder,
  TxWallet,
  UTxO,
  type Data,
} from "@meshsdk/core";
import {
  addressToData,
  authorizationParts,
  credentialToData,
  option,
  type Credential,
  type ScriptAuthorizer,
} from "@contracts-library/meshjs";

import { bundledBlueprint } from "./blueprint.generated.js";

export const LANGUAGE_VERSION = "V3" as const;
export const RESEARCH_CERT_TOKEN_NAME = "INVESTIQ_CERT";

export type Blueprint = {
  validators: { title: string; compiledCode: string; [key: string]: unknown }[];
  [key: string]: unknown;
};

export type InvestIQValidators = {
  researchRegistryMint: string;
  researchRegistrySpend: string;
  marketplaceEscrowSpend: string;
};

export type SeedUtxo = {
  txHash: string;
  outputIndex: number;
};

export type SettingsRef = {
  policyId: string;
  tokenName: string;
  address: string;
};

export type InvestIQProvider = IFetcher & ISubmitter;

export type ResearchRegistryScripts = {
  scriptCbor: string;
  policyId: string;
  registryAddress: string;
  tokenNameHex: string;
  unit: string;
};

export type MarketplaceEscrowScripts = {
  scriptCbor: string;
  scriptHash: string;
  escrowAddress: string;
};

export type CommitmentInput = {
  reportId: string;
  sha256Hex: string;
  ticker: string;
  author: Credential;
  anchoredAtPosix: number;
  authorizer?: ScriptAuthorizer;
};

export type EscrowInput = {
  listingId: string;
  reportSha256Hex: string;
  buyer: Credential;
  provider: Credential;
  buyerAddress: string;
  providerAddress: string;
  priceLovelace: bigint;
  expiryPosix: number;
};

export function findValidator(blueprint: Blueprint, suffix: string): string {
  const validator = blueprint.validators.find(
    (v) => v.title === suffix || v.title.endsWith(`.${suffix}`),
  );
  if (!validator) {
    const known = blueprint.validators.map((v) => v.title).join(", ");
    throw new Error(
      `Validator "${suffix}" not found in blueprint. Available: ${known}`,
    );
  }
  return validator.compiledCode;
}

export function getInvestIQValidators(blueprint: Blueprint): InvestIQValidators {
  return {
    researchRegistryMint: findValidator(blueprint, "research_registry.mint"),
    researchRegistrySpend: findValidator(blueprint, "research_registry.spend"),
    marketplaceEscrowSpend: findValidator(blueprint, "marketplace_escrow.spend"),
  };
}

export { bundledBlueprint };

export function hasBundledBlueprint(): boolean {
  return bundledBlueprint !== null;
}

export function getBundledValidators(): InvestIQValidators {
  if (bundledBlueprint === null) {
    throw new Error(
      "No blueprint was bundled into this build. Run `just build-on-chain` first.",
    );
  }
  return getInvestIQValidators(bundledBlueprint);
}

export function assertValidSha256Hex(sha256Hex: string): string {
  const normalized = sha256Hex.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalized)) {
    throw new Error(
      `Invalid SHA-256 digest "${sha256Hex}": expected exactly 64 hex characters (32 bytes).`,
    );
  }
  return normalized;
}

export async function findSettingsUtxo(
  fetcher: IFetcher,
  settings: SettingsRef,
): Promise<UTxO | undefined> {
  const utxos = await fetcher.fetchAddressUTxOs(
    settings.address,
    settings.policyId + settings.tokenName,
  );
  return utxos.find((u) => u.output.plutusData !== undefined);
}

export type ContractInput = {
  provider: InvestIQProvider;
  network: NetworkInput;
  wallet: TxWallet;
  settings: SettingsRef;
};

/**
 * Off-chain MeshJS bindings for `on-chain/validators/research_registry.ak`.
 */
export class ResearchRegistryContract {
  private readonly provider: InvestIQProvider;
  private readonly wallet: TxWallet;
  private readonly settings: SettingsRef;
  private readonly builder: TxBuilder;
  private readonly registryCompiledCode: string;

  constructor(input: ContractInput) {
    this.provider = input.provider;
    this.wallet = input.wallet;
    this.settings = input.settings;
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
    this.registryCompiledCode = getBundledValidators().researchRegistryMint;
  }

  private registryCbor(tokenNameHex: string, seedUtxo: SeedUtxo): string {
    return applyParamsToScript(
      this.registryCompiledCode,
      [
        builtinByteString(tokenNameHex),
        outputReference(seedUtxo.txHash, seedUtxo.outputIndex),
        builtinByteString(this.settings.policyId),
        builtinByteString(this.settings.tokenName),
      ],
      "JSON",
    );
  }

  getScripts(
    seedUtxo: SeedUtxo,
    tokenName = RESEARCH_CERT_TOKEN_NAME,
  ): ResearchRegistryScripts {
    const tokenNameHex = stringToHex(tokenName);
    const scriptCbor = this.registryCbor(tokenNameHex, seedUtxo);
    const policyId = resolveScriptHash(scriptCbor, LANGUAGE_VERSION);
    return {
      scriptCbor,
      policyId,
      registryAddress: this.builder.scriptAddress({
        code: scriptCbor,
        version: LANGUAGE_VERSION,
      }),
      tokenNameHex,
      unit: policyId + tokenNameHex,
    };
  }

  buildCommitmentDatum(input: CommitmentInput, revoked = false): Data {
    const sha256Hex = assertValidSha256Hex(input.sha256Hex);
    return mConStr0([
      stringToHex(input.reportId),
      sha256Hex,
      stringToHex(input.ticker),
      credentialToData(input.author),
      input.anchoredAtPosix,
      revoked ? mConStr1([]) : mConStr0([]),
    ]);
  }

  async anchorReport(input: CommitmentInput): Promise<BuiltTx> {
    const settingsUtxo = await findSettingsUtxo(this.provider, this.settings);
    if (settingsUtxo === undefined) {
      throw new Error(
        `Settings UTxO not found at ${this.settings.address}. Launch Settings first.`,
      );
    }

    const { utxos } = await this.builder.readPayer(this.wallet);
    const seed = utxos[0];
    if (seed === undefined) throw new Error("No UTxOs found in wallet");

    const { scriptCbor, registryAddress, tokenNameHex, unit } =
      this.getScripts(seed);
    const datum = this.buildCommitmentDatum(input, false);

    return this.builder.build(
      [
        spend.pubKey({ utxo: seed, label: "seed" }),
        mint.plutus({
          script: { code: scriptCbor, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr0([]) },
          assets: { [tokenNameHex]: 1n },
        }),
        output({
          address: registryAddress,
          value: { lovelace: 2_000_000n, [unit]: 1n },
          datum: { type: "inline", data: datum },
          label: "commitment",
        }),
        referenceInput({ utxo: settingsUtxo, label: "settings" }),
        ...authorizationParts(input.author, input.authorizer),
      ],
      { payer: this.wallet },
    );
  }

  async revokeCommitment(
    commitmentUtxo: UTxO,
    seedUtxo: SeedUtxo,
    author: Credential,
    authorizer?: ScriptAuthorizer,
  ): Promise<BuiltTx> {
    const settingsUtxo = await findSettingsUtxo(this.provider, this.settings);
    if (settingsUtxo === undefined) {
      throw new Error(
        `Settings UTxO not found at ${this.settings.address}. Launch Settings first.`,
      );
    }
    const { scriptCbor, registryAddress, unit } = this.getScripts(seedUtxo);
    const current = deserializeDatum(commitmentUtxo.output.plutusData!) as {
      fields: Data[];
    };
    const nextDatum = mConStr0([
      current.fields[0]!,
      current.fields[1]!,
      current.fields[2]!,
      current.fields[3]!,
      current.fields[4]!,
      mConStr1([]),
    ]);

    return this.builder.build(
      [
        spend.plutus({
          utxo: commitmentUtxo,
          script: { code: scriptCbor, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr0([]) },
          label: "commitment",
        }),
        output({
          address: registryAddress,
          value: { lovelace: 2_000_000n, [unit]: 1n },
          datum: { type: "inline", data: nextDatum },
          label: "revokedCommitment",
        }),
        referenceInput({ utxo: settingsUtxo, label: "settings" }),
        ...authorizationParts(author, authorizer),
      ],
      { payer: this.wallet },
    );
  }
}

/**
 * Off-chain MeshJS bindings for `on-chain/validators/marketplace_escrow.ak`.
 */
export class MarketplaceEscrowContract {
  private readonly provider: InvestIQProvider;
  private readonly wallet: TxWallet;
  private readonly settings: SettingsRef;
  private readonly builder: TxBuilder;
  private readonly escrowCompiledCode: string;

  constructor(input: ContractInput) {
    this.provider = input.provider;
    this.wallet = input.wallet;
    this.settings = input.settings;
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
    this.escrowCompiledCode = getBundledValidators().marketplaceEscrowSpend;
  }

  getScripts(): MarketplaceEscrowScripts {
    const scriptCbor = applyParamsToScript(
      this.escrowCompiledCode,
      [
        builtinByteString(this.settings.policyId),
        builtinByteString(this.settings.tokenName),
      ],
      "JSON",
    );
    const scriptHash = resolveScriptHash(scriptCbor, LANGUAGE_VERSION);
    return {
      scriptCbor,
      scriptHash,
      escrowAddress: this.builder.scriptAddress({
        code: scriptCbor,
        version: LANGUAGE_VERSION,
      }),
    };
  }

  buildEscrowDatum(
    input: EscrowInput,
    delivered = false,
    deliveryProofHex: string | null = null,
  ): Data {
    if (input.priceLovelace <= 0n) {
      throw new Error("Escrow priceLovelace must be greater than 0");
    }
    const reportSha256 = assertValidSha256Hex(input.reportSha256Hex);
    const proof = deliveryProofHex ? assertValidSha256Hex(deliveryProofHex) : null;

    return mConStr0([
      stringToHex(input.listingId),
      reportSha256,
      credentialToData(input.buyer),
      credentialToData(input.provider),
      addressToData(input.buyerAddress),
      addressToData(input.providerAddress),
      Number(input.priceLovelace),
      input.expiryPosix,
      delivered ? mConStr1([]) : mConStr0([]),
      option(proof, (h) => h),
    ]);
  }

  async lockEscrow(input: EscrowInput): Promise<BuiltTx> {
    const { escrowAddress } = this.getScripts();
    const datum = this.buildEscrowDatum(input, false, null);

    return this.builder.build(
      [
        output({
          address: escrowAddress,
          value: { lovelace: input.priceLovelace },
          datum: { type: "inline", data: datum },
          label: "escrowLock",
        }),
      ],
      { payer: this.wallet },
    );
  }

  async markDelivered(
    escrowUtxo: UTxO,
    input: EscrowInput,
    proofSha256Hex: string,
    providerAuthorizer?: ScriptAuthorizer,
  ): Promise<BuiltTx> {
    const settingsUtxo = await findSettingsUtxo(this.provider, this.settings);
    if (settingsUtxo === undefined) {
      throw new Error(
        `Settings UTxO not found at ${this.settings.address}. Launch Settings first.`,
      );
    }

    const proof = assertValidSha256Hex(proofSha256Hex);
    const { scriptCbor, escrowAddress } = this.getScripts();
    const nextDatum = this.buildEscrowDatum(input, true, proof);
    const lockedLovelace = BigInt(
      escrowUtxo.output.amount.find((a) => a.unit === "lovelace")?.quantity ??
        input.priceLovelace,
    );

    return this.builder.build(
      [
        spend.plutus({
          utxo: escrowUtxo,
          script: { code: scriptCbor, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr0([proof]) },
          label: "escrowSpend",
        }),
        output({
          address: escrowAddress,
          value: { lovelace: lockedLovelace },
          datum: { type: "inline", data: nextDatum },
          label: "escrowDelivered",
        }),
        referenceInput({ utxo: settingsUtxo, label: "settings" }),
        ...authorizationParts(input.provider, providerAuthorizer),
      ],
      { payer: this.wallet },
    );
  }

  async approveAndRelease(
    escrowUtxo: UTxO,
    input: EscrowInput,
    buyerAuthorizer?: ScriptAuthorizer,
  ): Promise<BuiltTx> {
    const settingsUtxo = await findSettingsUtxo(this.provider, this.settings);
    if (settingsUtxo === undefined) {
      throw new Error(
        `Settings UTxO not found at ${this.settings.address}. Launch Settings first.`,
      );
    }

    const { scriptCbor } = this.getScripts();
    return this.builder.build(
      [
        spend.plutus({
          utxo: escrowUtxo,
          script: { code: scriptCbor, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr1([]) },
          label: "escrowRelease",
        }),
        output({
          address: input.providerAddress,
          value: { lovelace: input.priceLovelace },
          label: "providerPayout",
        }),
        referenceInput({ utxo: settingsUtxo, label: "settings" }),
        ...authorizationParts(input.buyer, buyerAuthorizer),
      ],
      { payer: this.wallet },
    );
  }

  async claimRefund(
    escrowUtxo: UTxO,
    input: EscrowInput,
    buyerAuthorizer?: ScriptAuthorizer,
  ): Promise<BuiltTx> {
    const settingsUtxo = await findSettingsUtxo(this.provider, this.settings);
    if (settingsUtxo === undefined) {
      throw new Error(
        `Settings UTxO not found at ${this.settings.address}. Launch Settings first.`,
      );
    }

    const { scriptCbor } = this.getScripts();
    return this.builder.build(
      [
        spend.plutus({
          utxo: escrowUtxo,
          script: { code: scriptCbor, version: LANGUAGE_VERSION },
          redeemer: { data: { alternative: 2, fields: [] } },
          label: "escrowRefund",
        }),
        output({
          address: input.buyerAddress,
          value: { lovelace: input.priceLovelace },
          label: "buyerRefund",
        }),
        referenceInput({ utxo: settingsUtxo, label: "settings" }),
        ...authorizationParts(input.buyer, buyerAuthorizer),
      ],
      { payer: this.wallet },
    );
  }
}
