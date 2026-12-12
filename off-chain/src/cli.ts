import { getBundledValidators, hasBundledBlueprint } from "./contract.js";
import {
  createInvestIQContractsFromEnv,
  createWalletFromEnv,
  DEPLOYMENT_FILE,
  type InvestIQEnv,
  loadDeployment,
  loadEnv,
  resolveNetwork,
  saveDeployment,
  topupOnDevnet,
  waitForTx,
  waitUntil,
} from "./node.js";
import { launchSettings } from "./settings.js";

async function printStatus(): Promise<void> {
  if (!hasBundledBlueprint()) {
    console.log("No blueprint bundled. Run `just build-on-chain` first.");
    return;
  }

  const {
    researchRegistryMint,
    researchRegistrySpend,
    marketplaceEscrowSpend,
  } = getBundledValidators();
  console.log("Bundled InvestIQ on-chain blueprint:");
  console.log(`  research_registry (mint):   ${researchRegistryMint.length} hex chars`);
  console.log(`  research_registry (spend):  ${researchRegistrySpend.length} hex chars`);
  console.log(`  marketplace_escrow (spend): ${marketplaceEscrowSpend.length} hex chars`);
  console.log("");

  const env = loadEnv();
  if (!env.ok) {
    console.log("To submit transactions, set the following:");
    for (const key of env.missing) console.log(`  - ${key}`);
    return;
  }

  const deployment = loadDeployment();
  if (deployment === null) {
    console.log("Environment ready. Launch Settings first: npx tsx src/cli.ts settings-init");
    return;
  }

  const { settings } = await createInvestIQContractsFromEnv({
    env: env.env,
    deployment,
  });
  try {
    const state = await settings.read();
    console.log(`Settings: pause_protocol = ${state.paused}`);
  } catch (err) {
    console.log(err instanceof Error ? err.message : String(err));
  }
}

function requireEnv(): InvestIQEnv {
  if (!hasBundledBlueprint()) {
    throw new Error("No blueprint bundled. Build on-chain first.");
  }
  const env = loadEnv();
  if (!env.ok) {
    throw new Error(`Missing required configuration: ${env.missing.join(", ")}`);
  }
  return env.env;
}

async function settingsInit(applyDelay: number): Promise<void> {
  const env = requireEnv();
  const { wallet, provider } = await createWalletFromEnv(env);
  const address = await wallet.getChangeAddress();
  if (await topupOnDevnet(provider, address, "10000")) {
    console.log(`Funded ${address.slice(0, 20)}... from the devnet faucet.`);
  }

  const { built, deployment } = await launchSettings({
    provider,
    wallet,
    network: await resolveNetwork(env, provider),
    applyDelay,
  });
  await built.sign();
  await built.submit();
  await waitForTx(provider, built.txHash, address);
  saveDeployment(deployment);
  console.log(`Settings launched (tx: ${built.txHash}), saved to ${DEPLOYMENT_FILE}`);
}

async function setPaused(paused: boolean): Promise<void> {
  const env = requireEnv();
  const deployment = loadDeployment();
  if (!deployment) throw new Error(`${DEPLOYMENT_FILE} missing; run settings-init first.`);

  const { settings, provider, wallet } = await createInvestIQContractsFromEnv({
    env,
    deployment,
  });
  const address = await wallet.getChangeAddress();
  const state = await settings.read();
  if (state.paused === paused && state.pending === null) {
    console.log(`Already pause_protocol = ${paused}`);
    return;
  }

  const proposal = await settings.proposePaused(paused);
  await proposal.built.sign();
  await proposal.built.submit();
  await waitForTx(provider, proposal.built.txHash, address);
  await waitUntil(provider, proposal.applyAfter);

  const apply = await settings.apply();
  await apply.sign();
  await apply.submit();
  await waitForTx(provider, apply.txHash, address);
  console.log(`Applied pause_protocol = ${paused} (tx: ${apply.txHash})`);
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  switch (command) {
    case undefined:
    case "status":
      await printStatus();
      break;
    case "settings-init": {
      const delay = Number(args[0] ?? "0");
      if (!Number.isSafeInteger(delay) || delay < 0) {
        throw new Error("usage: settings-init [applyDelayMs]");
      }
      await settingsInit(delay);
      break;
    }
    case "pause":
      await setPaused(true);
      break;
    case "unpause":
      await setPaused(false);
      break;
    default:
      throw new Error(`Unknown command "${command}". Use: status | settings-init | pause | unpause`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
