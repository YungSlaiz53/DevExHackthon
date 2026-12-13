import { assertWalletMatchesPlatformNetwork } from "./cardano.js";
import { getLiveMarketSnapshot } from "./marketData.js";
import {
  type CardanoNetworkId,
  getStore,
  type InvestmentAccount,
  type InvestmentAsset,
  type InvestmentHolding,
  type InvestmentTransaction,
  newId,
  type PortfolioSnapshot,
  pushNotification,
  saveStore,
  type WithdrawalRequest,
} from "./store.js";

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function roundQty(val: number): number {
  return Math.round(val * 1_000_000) / 1_000_000;
}

export function hasLiveBrokerageCredentials(): boolean {
  return Boolean(
    process.env.BROKERAGE_API_URL?.trim() &&
      process.env.BROKERAGE_API_KEY?.trim() &&
      process.env.BROKERAGE_API_SECRET?.trim(),
  );
}

function executionModeForNetwork(
  network: CardanoNetworkId,
  liveBrokerage: boolean,
): InvestmentTransaction["executionMode"] {
  if (liveBrokerage) return "LiveBrokerage";
  if (network === "mainnet") return "CardanoMainnet";
  if (network === "devnet") return "CardanoDevnet";
  return "CardanoPreprod";
}

function getCurrentAdaUsdPrice(): number {
  const snap = getLiveMarketSnapshot();
  if (snap.adaUsdPrice > 0) return snap.adaUsdPrice;
  const store = getStore();
  const adaAsset = store.investmentAssets.find((a) => a.ticker === "ADA-ECO");
  return adaAsset && adaAsset.priceUsd > 0 ? adaAsset.priceUsd : 0.45;
}

async function submitLiveBrokerageOrderIfConfigured(input: {
  ticker: string;
  side: "buy" | "sell";
  qty: number;
}): Promise<{ externalOrderId: string } | null> {
  if (!hasLiveBrokerageCredentials()) return null;
  const baseUrl = process.env.BROKERAGE_API_URL!.trim().replace(/\/+$/, "");
  const apiKey = process.env.BROKERAGE_API_KEY!.trim();
  const apiSecret = process.env.BROKERAGE_API_SECRET!.trim();

  const endpoint = baseUrl.endsWith("/orders")
    ? baseUrl
    : `${baseUrl}/v2/orders`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "APCA-API-KEY-ID": apiKey,
      "APCA-API-SECRET-KEY": apiSecret,
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      symbol: input.ticker,
      qty: String(input.qty),
      side: input.side,
      type: "market",
      time_in_force: "day",
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      `Connected brokerage API rejected ${input.side.toUpperCase()} order (${res.status})${detail ? `: ${detail.slice(0, 180)}` : ""}`,
    );
  }
  const data = (await res.json()) as { id?: string };
  return { externalOrderId: data.id || newId("ext") };
}

export function ensureInvestmentAccount(userId: string): InvestmentAccount {
  const store = getStore();
  let account = store.investmentAccounts[userId];
  if (!account) {
    account = {
      userId,
      mode: hasLiveBrokerageCredentials() ? "brokerage" : "wallet",
      settledCashUsd: 0,
      unsettledCashUsd: 0,
      reservedCashUsd: 0,
      realizedProfitLossUsd: 0,
      totalDepositedUsd: 0,
      settledBalanceAda: 0,
      totalDepositedAda: 0,
      connectedWalletAddress: null,
      connectedWalletNetwork: null,
      updatedAt: new Date().toISOString(),
    };
    store.investmentAccounts[userId] = account;
    saveStore(store);
  }
  return account;
}

export function settleMatureProceedsForUser(userId: string): boolean {
  const store = getStore();
  const account = ensureInvestmentAccount(userId);
  const now = Date.now();
  const adaUsd = getCurrentAdaUsdPrice();
  let changed = false;

  for (const tx of store.investmentTransactions) {
    if (
      tx.userId === userId &&
      tx.kind === "Sell" &&
      tx.status === "PendingSettlement" &&
      tx.settlesAt &&
      new Date(tx.settlesAt).getTime() <= now
    ) {
      const amount = Math.min(account.unsettledCashUsd, tx.netAmountUsd);
      account.unsettledCashUsd = round2(Math.max(0, account.unsettledCashUsd - amount));
      account.settledCashUsd = round2(account.settledCashUsd + amount);
      account.settledBalanceAda = roundQty(account.settledCashUsd / adaUsd);
      tx.status = "Settled";
      changed = true;
    }
  }

  if (changed) {
    account.updatedAt = new Date().toISOString();
    saveStore(store);
  }
  return changed;
}

export function recordPortfolioSnapshot(userId: string, note: string): PortfolioSnapshot {
  const store = getStore();
  const account = ensureInvestmentAccount(userId);
  const assetMap = new Map(store.investmentAssets.map((a) => [a.ticker, a]));
  const userHoldings = store.holdings.filter((h) => h.userId === userId);

  let holdingsValueUsd = 0;
  let totalCostBasisUsd = 0;
  for (const h of userHoldings) {
    const asset = assetMap.get(h.ticker);
    const currentPrice = asset?.priceUsd ?? h.averagePurchasePriceUsd;
    holdingsValueUsd += h.quantity * currentPrice;
    totalCostBasisUsd += h.totalCostUsd;
  }

  holdingsValueUsd = round2(holdingsValueUsd);
  totalCostBasisUsd = round2(totalCostBasisUsd);
  const cashBalanceUsd = round2(account.settledCashUsd + account.unsettledCashUsd);
  const totalPortfolioValueUsd = round2(holdingsValueUsd + cashBalanceUsd);

  const snapshot: PortfolioSnapshot = {
    id: newId("snap"),
    userId,
    timestamp: new Date().toISOString(),
    totalPortfolioValueUsd,
    holdingsValueUsd,
    cashBalanceUsd,
    totalCostBasisUsd,
    note,
  };
  store.portfolioSnapshots.push(snapshot);
  if (store.portfolioSnapshots.length > 500) {
    store.portfolioSnapshots = store.portfolioSnapshots.slice(-500);
  }
  return snapshot;
}

export interface EnrichedHolding extends InvestmentHolding {
  currentPriceUsd: number;
  dailyChangePct: number;
  currentHoldingValueUsd: number;
  unrealizedProfitLossUsd: number;
  roiPct: number;
  market: string;
  dataAsOfDate: string;
}

export interface PortfolioOverviewPayload {
  activePlatformNetwork: CardanoNetworkId;
  adaUsdPrice: number;
  marketData: {
    source: string;
    asOf: string;
    isLive: boolean;
    liveTickerCount: number;
    totalTickerCount: number;
  };
  brokerageStatus: {
    mode: "wallet" | "live";
    label: string;
    notice: string;
    supportsFractional: boolean;
    settlementWindowLabel: string;
  };
  account: InvestmentAccount;
  summary: {
    totalInvestmentValueUsd: number;
    totalHoldingsValueUsd: number;
    totalCostBasisUsd: number;
    availableCashUsd: number;
    availableAda: number;
    unsettledCashUsd: number;
    reservedCashUsd: number;
    unrealizedProfitLossUsd: number;
    realizedProfitLossUsd: number;
    overallRoiPct: number;
  };
  holdings: EnrichedHolding[];
  allocation: {
    category: string;
    valueUsd: number;
    sharePct: number;
  }[];
  snapshots: PortfolioSnapshot[];
  transactions: InvestmentTransaction[];
  withdrawals: WithdrawalRequest[];
}

export function buildPortfolioOverview(userId: string): PortfolioOverviewPayload {
  settleMatureProceedsForUser(userId);
  const store = getStore();
  const account = ensureInvestmentAccount(userId);
  const assetMap = new Map(store.investmentAssets.map((a) => [a.ticker, a]));
  const rawHoldings = store.holdings.filter((h) => h.userId === userId && h.quantity > 0);
  const marketSnap = getLiveMarketSnapshot();
  const adaUsdPrice = getCurrentAdaUsdPrice();
  const activeNet = store.adminConfig.platformCardanoNetwork;

  let totalHoldingsValueUsd = 0;
  let totalCostBasisUsd = 0;

  const holdings: EnrichedHolding[] = rawHoldings.map((h) => {
    const asset = assetMap.get(h.ticker);
    const currentPriceUsd = asset?.priceUsd ?? h.averagePurchasePriceUsd;
    const currentHoldingValueUsd = round2(h.quantity * currentPriceUsd);
    const unrealizedProfitLossUsd = round2(currentHoldingValueUsd - h.totalCostUsd);
    const roiPct =
      h.totalCostUsd > 0
        ? round2(((currentHoldingValueUsd - h.totalCostUsd) / h.totalCostUsd) * 100)
        : 0;

    totalHoldingsValueUsd += currentHoldingValueUsd;
    totalCostBasisUsd += h.totalCostUsd;

    return {
      ...h,
      currentPriceUsd,
      dailyChangePct: asset?.changePct24h ?? 0,
      currentHoldingValueUsd,
      unrealizedProfitLossUsd,
      roiPct,
      market: asset?.market ?? "US",
      dataAsOfDate: asset?.dataAsOfDate ?? marketSnap.asOf.slice(0, 10),
    };
  });

  totalHoldingsValueUsd = round2(totalHoldingsValueUsd);
  totalCostBasisUsd = round2(totalCostBasisUsd);
  const unrealizedProfitLossUsd = round2(totalHoldingsValueUsd - totalCostBasisUsd);
  const overallRoiPct =
    totalCostBasisUsd > 0
      ? round2(((totalHoldingsValueUsd - totalCostBasisUsd) / totalCostBasisUsd) * 100)
      : 0;

  const totalInvestmentValueUsd = round2(
    totalHoldingsValueUsd + account.settledCashUsd + account.unsettledCashUsd,
  );

  const bucketTotals = new Map<string, number>();
  for (const h of holdings) {
    bucketTotals.set(
      h.assetType,
      round2((bucketTotals.get(h.assetType) ?? 0) + h.currentHoldingValueUsd),
    );
  }
  const cashTotal = round2(account.settledCashUsd + account.unsettledCashUsd);
  if (cashTotal > 0) {
    bucketTotals.set("Wallet Balance", cashTotal);
  }
  const allocation = Array.from(bucketTotals.entries()).map(([category, valueUsd]) => ({
    category,
    valueUsd,
    sharePct:
      totalInvestmentValueUsd > 0
        ? round2((valueUsd / totalInvestmentValueUsd) * 100)
        : 0,
  }));

  const snapshots = store.portfolioSnapshots.filter((s) => s.userId === userId);
  const transactions = store.investmentTransactions
    .filter((t) => t.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const withdrawals = store.withdrawals
    .filter((w) => w.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const isLiveBroker = hasLiveBrokerageCredentials();
  const netLabel = activeNet === "mainnet" ? "Cardano Mainnet" : activeNet === "devnet" ? "Yaci DevKit" : "Cardano Preprod";

  return {
    activePlatformNetwork: activeNet,
    adaUsdPrice,
    marketData: {
      source: marketSnap.source,
      asOf: marketSnap.asOf,
      isLive: marketSnap.isLive,
      liveTickerCount: marketSnap.liveTickerCount,
      totalTickerCount: marketSnap.totalTickerCount,
    },
    brokerageStatus: {
      mode: isLiveBroker ? "live" : "wallet",
      label: isLiveBroker
        ? `Connected Brokerage + ${netLabel} Wallet`
        : `${netLabel} Wallet Execution`,
      notice: isLiveBroker
        ? `Live market quotes synced every 10 seconds with connected brokerage routing and ${netLabel} CIP-30 wallet verification.`
        : `Live market quotes synced every 10 seconds. Purchases and withdrawals require a connected ${netLabel} CIP-30 wallet.`,
      supportsFractional: true,
      settlementWindowLabel: "T+1 settlement window on sales (settle to connected wallet anytime)",
    },
    account,
    summary: {
      totalInvestmentValueUsd,
      totalHoldingsValueUsd,
      totalCostBasisUsd,
      availableCashUsd: account.settledCashUsd,
      availableAda: account.settledBalanceAda,
      unsettledCashUsd: account.unsettledCashUsd,
      reservedCashUsd: account.reservedCashUsd,
      unrealizedProfitLossUsd,
      realizedProfitLossUsd: account.realizedProfitLossUsd,
      overallRoiPct,
    },
    holdings,
    allocation,
    snapshots,
    transactions,
    withdrawals,
  };
}

export function depositFromConnectedWallet(input: {
  userId: string;
  walletAddress: string;
  walletNetworkId?: number | null;
  amountAda: number;
  txHash?: string | null;
}): { account: InvestmentAccount; transaction: InvestmentTransaction } {
  const store = getStore();
  const activeNet = store.adminConfig.platformCardanoNetwork;
  const cleanAddress = assertWalletMatchesPlatformNetwork(
    input.walletAddress,
    activeNet,
    input.walletNetworkId,
  );

  const amountAda = roundQty(input.amountAda);
  if (!Number.isFinite(amountAda) || amountAda < 1 || amountAda > 1_000_000) {
    throw new Error("Deposit amount must be between 1 ADA and 1,000,000 ADA.");
  }

  const adaUsdPrice = getCurrentAdaUsdPrice();
  const amountUsd = round2(amountAda * adaUsdPrice);
  if (amountUsd < 0.5) {
    throw new Error("Deposit USD equivalent must be at least $0.50.");
  }

  const cleanTxHash =
    typeof input.txHash === "string" &&
    /^[0-9a-fA-F]{64}$/.test(input.txHash.trim())
      ? input.txHash.trim().toLowerCase()
      : null;

  const account = ensureInvestmentAccount(input.userId);
  const now = new Date().toISOString();

  account.settledBalanceAda = roundQty(account.settledBalanceAda + amountAda);
  account.settledCashUsd = round2(account.settledCashUsd + amountUsd);
  account.totalDepositedAda = roundQty(account.totalDepositedAda + amountAda);
  account.totalDepositedUsd = round2(account.totalDepositedUsd + amountUsd);
  account.connectedWalletAddress = cleanAddress;
  account.connectedWalletNetwork = activeNet;
  account.updatedAt = now;

  const execMode = executionModeForNetwork(activeNet, false);

  const tx: InvestmentTransaction = {
    id: newId("wdep"),
    userId: input.userId,
    kind: "WalletDeposit",
    ticker: "ADA",
    assetName: `Cardano (${activeNet.toUpperCase()})`,
    quantity: amountAda,
    unitPriceUsd: adaUsdPrice,
    grossAmountUsd: amountUsd,
    feeUsd: 0,
    netAmountUsd: amountUsd,
    paymentMethod: `${activeNet.toUpperCase()} Wallet (${cleanAddress.slice(0, 14)}...)`,
    executionMode: execMode,
    status: "Settled",
    settlesAt: now,
    referenceId: cleanTxHash || newId("ada"),
    notes: `Deposited ${amountAda} ADA ($${amountUsd.toFixed(2)} @ $${adaUsdPrice.toFixed(4)}/ADA) from ${activeNet.toUpperCase()} wallet ${cleanAddress.slice(0, 18)}...${cleanTxHash ? ` [tx ${cleanTxHash.slice(0, 12)}...]` : ""}`,
    createdAt: now,
  };

  store.investmentTransactions.unshift(tx);
  recordPortfolioSnapshot(
    input.userId,
    `${activeNet.toUpperCase()} wallet deposit +${amountAda} ADA ($${amountUsd.toFixed(2)})`,
  );
  pushNotification(store, {
    userId: input.userId,
    title: `${activeNet.toUpperCase()} wallet deposit credited`,
    message: `Deposited ${amountAda} ADA ($${amountUsd.toFixed(2)}) from your connected ${activeNet.toUpperCase()} wallet.`,
    category: "Investments",
  });
  saveStore(store);

  return { account, transaction: tx };
}

export async function executeBuyOrder(input: {
  userId: string;
  ticker: string;
  walletAddress: string;
  walletNetworkId?: number | null;
  quantity?: number;
  amountUsd?: number;
}): Promise<{
  transaction: InvestmentTransaction;
  holding: InvestmentHolding;
  account: InvestmentAccount;
  asset: InvestmentAsset;
}> {
  const store = getStore();
  const activeNet = store.adminConfig.platformCardanoNetwork;
  const cleanAddress = assertWalletMatchesPlatformNetwork(
    input.walletAddress,
    activeNet,
    input.walletNetworkId,
  );

  const cleanTicker = input.ticker.trim().toUpperCase();
  const asset = store.investmentAssets.find((a) => a.ticker === cleanTicker);
  if (!asset) {
    throw new Error(`Investment asset ${cleanTicker} was not found in the catalogue.`);
  }
  if (asset.tradableStatus !== "WalletTradeAvailable") {
    throw new Error(
      `${asset.name} (${asset.ticker}) is marked Research Only and cannot be purchased via order execution.`,
    );
  }

  let qty = 0;
  if (typeof input.quantity === "number" && Number.isFinite(input.quantity) && input.quantity > 0) {
    qty = roundQty(input.quantity);
  } else if (typeof input.amountUsd === "number" && Number.isFinite(input.amountUsd) && input.amountUsd > 0) {
    qty = roundQty(input.amountUsd / asset.priceUsd);
  }

  if (qty <= 0) {
    throw new Error("Specify a valid share quantity or USD investment amount greater than zero.");
  }
  if (!asset.supportsFractional && !Number.isInteger(qty)) {
    throw new Error(`${asset.ticker} only supports whole-unit quantities.`);
  }

  const grossCostUsd = round2(qty * asset.priceUsd);
  if (grossCostUsd < 1) {
    throw new Error("Minimum order value is $1.00 USD.");
  }

  const feeUsd = 0;
  const totalDebitUsd = round2(grossCostUsd + feeUsd);

  const account = ensureInvestmentAccount(input.userId);
  if (account.settledCashUsd < totalDebitUsd) {
    throw new Error(
      `Insufficient ${activeNet.toUpperCase()} wallet balance ($${account.settledCashUsd.toFixed(2)} available, $${totalDebitUsd.toFixed(2)} required). Deposit ADA from your connected ${activeNet.toUpperCase()} wallet first.`,
    );
  }

  const brokerResult = await submitLiveBrokerageOrderIfConfigured({
    ticker: asset.ticker,
    side: "buy",
    qty,
  });

  const adaUsd = getCurrentAdaUsdPrice();
  const now = new Date().toISOString();
  account.settledCashUsd = round2(account.settledCashUsd - totalDebitUsd);
  account.settledBalanceAda = roundQty(Math.max(0, account.settledCashUsd / adaUsd));
  account.connectedWalletAddress = cleanAddress;
  account.connectedWalletNetwork = activeNet;
  account.updatedAt = now;

  let holding = store.holdings.find(
    (h) => h.userId === input.userId && h.ticker === asset.ticker,
  );
  if (holding) {
    const nextQty = roundQty(holding.quantity + qty);
    const nextCost = round2(holding.totalCostUsd + grossCostUsd);
    holding.quantity = nextQty;
    holding.totalCostUsd = nextCost;
    holding.averagePurchasePriceUsd = round2(nextCost / nextQty);
    holding.updatedAt = now;
  } else {
    holding = {
      id: newId("hold"),
      userId: input.userId,
      ticker: asset.ticker,
      name: asset.name,
      assetType: asset.assetType,
      quantity: qty,
      totalCostUsd: grossCostUsd,
      averagePurchasePriceUsd: asset.priceUsd,
      updatedAt: now,
    };
    store.holdings.push(holding);
  }

  const executionMode = executionModeForNetwork(activeNet, Boolean(brokerResult));

  const tx: InvestmentTransaction = {
    id: newId("ord"),
    userId: input.userId,
    kind: "Buy",
    ticker: asset.ticker,
    assetName: asset.name,
    quantity: qty,
    unitPriceUsd: asset.priceUsd,
    grossAmountUsd: grossCostUsd,
    feeUsd,
    netAmountUsd: totalDebitUsd,
    paymentMethod: `${activeNet.toUpperCase()} Wallet (${cleanAddress.slice(0, 12)}...)`,
    executionMode,
    status: "Completed",
    settlesAt: now,
    referenceId: brokerResult?.externalOrderId || newId("ordref"),
    notes: `${brokerResult ? "Live brokerage" : `${activeNet.toUpperCase()} wallet`} purchase of ${qty} ${asset.ticker} @ $${asset.priceUsd.toFixed(2)}`,
    createdAt: now,
  };

  store.investmentTransactions.unshift(tx);
  recordPortfolioSnapshot(
    input.userId,
    `Bought ${qty} ${asset.ticker} @ $${asset.priceUsd.toFixed(2)} (${activeNet.toUpperCase()})`,
  );
  pushNotification(store, {
    userId: input.userId,
    title: `Order filled: ${asset.ticker}`,
    message: `Purchased ${qty} units of ${asset.name} (${asset.ticker}) for $${totalDebitUsd.toFixed(2)} using your connected ${activeNet.toUpperCase()} wallet.`,
    category: "Investments",
  });
  saveStore(store);

  return { transaction: tx, holding, account, asset };
}

export async function executeSellOrder(input: {
  userId: string;
  ticker: string;
  quantity: number;
}): Promise<{
  transaction: InvestmentTransaction;
  account: InvestmentAccount;
  remainingQuantity: number;
  realizedProfitLossUsd: number;
}> {
  const store = getStore();
  const activeNet = store.adminConfig.platformCardanoNetwork;
  const cleanTicker = input.ticker.trim().toUpperCase();
  const holding = store.holdings.find(
    (h) => h.userId === input.userId && h.ticker === cleanTicker,
  );
  if (!holding || holding.quantity <= 0) {
    throw new Error(`You do not own any ${cleanTicker} units to sell.`);
  }

  const qty = roundQty(input.quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    throw new Error("Sell quantity must be greater than zero.");
  }
  if (qty > holding.quantity + 1e-6) {
    throw new Error(
      `Cannot sell ${qty} units of ${cleanTicker}: only ${holding.quantity} units available.`,
    );
  }

  const sellQty = Math.min(qty, holding.quantity);
  const brokerResult = await submitLiveBrokerageOrderIfConfigured({
    ticker: cleanTicker,
    side: "sell",
    qty: sellQty,
  });

  const asset = store.investmentAssets.find((a) => a.ticker === cleanTicker);
  const unitPriceUsd = asset?.priceUsd ?? holding.averagePurchasePriceUsd;
  const grossProceedsUsd = round2(sellQty * unitPriceUsd);
  const feeUsd = 0;
  const netProceedsUsd = round2(grossProceedsUsd - feeUsd);

  const costBasisProportion =
    holding.quantity > 0 ? sellQty / holding.quantity : 1;
  const soldCostBasis = round2(holding.totalCostUsd * costBasisProportion);
  const realizedPnl = round2(netProceedsUsd - soldCostBasis);

  const nowDate = new Date();
  const now = nowDate.toISOString();
  const settlesAt = new Date(nowDate.getTime() + 24 * 60 * 60 * 1000).toISOString();

  const remainingQuantity = roundQty(holding.quantity - sellQty);
  if (remainingQuantity <= 0.000001) {
    store.holdings = store.holdings.filter((h) => h.id !== holding.id);
  } else {
    holding.quantity = remainingQuantity;
    holding.totalCostUsd = round2(Math.max(0, holding.totalCostUsd - soldCostBasis));
    holding.averagePurchasePriceUsd = round2(holding.totalCostUsd / remainingQuantity);
    holding.updatedAt = now;
  }

  const account = ensureInvestmentAccount(input.userId);
  account.unsettledCashUsd = round2(account.unsettledCashUsd + netProceedsUsd);
  account.realizedProfitLossUsd = round2(account.realizedProfitLossUsd + realizedPnl);
  account.updatedAt = now;

  const executionMode = executionModeForNetwork(activeNet, Boolean(brokerResult));

  const tx: InvestmentTransaction = {
    id: newId("sell"),
    userId: input.userId,
    kind: "Sell",
    ticker: cleanTicker,
    assetName: holding.name,
    quantity: sellQty,
    unitPriceUsd,
    grossAmountUsd: grossProceedsUsd,
    feeUsd,
    netAmountUsd: netProceedsUsd,
    paymentMethod: `Proceeds to Unsettled Balance (T+1 -> ${activeNet.toUpperCase()} Wallet)`,
    executionMode,
    status: "PendingSettlement",
    settlesAt,
    referenceId: brokerResult?.externalOrderId || newId("ordref"),
    notes: `Sold ${sellQty} ${cleanTicker} @ $${unitPriceUsd.toFixed(2)}. Proceeds settle to withdrawable ${activeNet.toUpperCase()} balance after T+1.`,
    createdAt: now,
  };

  store.investmentTransactions.unshift(tx);
  recordPortfolioSnapshot(
    input.userId,
    `Sold ${sellQty} ${cleanTicker} @ $${unitPriceUsd.toFixed(2)}`,
  );
  pushNotification(store, {
    userId: input.userId,
    title: `Sell executed: ${cleanTicker}`,
    message: `Sold ${sellQty} ${cleanTicker} for $${netProceedsUsd.toFixed(2)}. Proceeds enter unsettled balance until settlement completes.`,
    category: "Investments",
  });
  saveStore(store);

  return {
    transaction: tx,
    account,
    remainingQuantity: remainingQuantity <= 0.000001 ? 0 : remainingQuantity,
    realizedProfitLossUsd: realizedPnl,
  };
}

export function simulateSettlementForUser(userId: string): {
  settledAmountUsd: number;
  account: InvestmentAccount;
} {
  const store = getStore();
  const account = ensureInvestmentAccount(userId);
  const now = new Date().toISOString();
  const adaUsd = getCurrentAdaUsdPrice();
  let settledAmountUsd = 0;

  for (const tx of store.investmentTransactions) {
    if (
      tx.userId === userId &&
      tx.kind === "Sell" &&
      tx.status === "PendingSettlement"
    ) {
      tx.status = "Settled";
      tx.settlesAt = now;
      settledAmountUsd = round2(settledAmountUsd + tx.netAmountUsd);
    }
  }

  if (account.unsettledCashUsd > 0) {
    const moved = account.unsettledCashUsd;
    account.settledCashUsd = round2(account.settledCashUsd + moved);
    account.settledBalanceAda = roundQty(account.settledCashUsd / adaUsd);
    account.unsettledCashUsd = 0;
    account.updatedAt = now;
    settledAmountUsd = Math.max(settledAmountUsd, moved);
    saveStore(store);
  }

  return { settledAmountUsd, account };
}

export function requestWalletWithdrawal(input: {
  userId: string;
  walletAddress: string;
  walletNetworkId?: number | null;
  amountUsd: number;
  txHash?: string | null;
}): {
  withdrawal: WithdrawalRequest;
  account: InvestmentAccount;
  transaction: InvestmentTransaction;
} {
  settleMatureProceedsForUser(input.userId);
  const store = getStore();
  const activeNet = store.adminConfig.platformCardanoNetwork;
  const cleanAddress = assertWalletMatchesPlatformNetwork(
    input.walletAddress,
    activeNet,
    input.walletNetworkId,
  );

  const account = ensureInvestmentAccount(input.userId);
  const amount = round2(input.amountUsd);

  if (!Number.isFinite(amount) || amount < 1) {
    throw new Error("Minimum withdrawal amount is $1.00 USD.");
  }

  if (amount > account.settledCashUsd) {
    const detail =
      account.unsettledCashUsd > 0 || account.reservedCashUsd > 0
        ? ` ($${account.unsettledCashUsd.toFixed(2)} unsettled and $${account.reservedCashUsd.toFixed(2)} reserved funds cannot be withdrawn until settled).`
        : ".";
    throw new Error(
      `Withdrawal blocked: requested $${amount.toFixed(2)} exceeds available settled balance ($${account.settledCashUsd.toFixed(2)})${detail}`,
    );
  }

  const adaUsd = getCurrentAdaUsdPrice();
  const feeUsd = 0;
  const netPayoutUsd = round2(amount - feeUsd);
  const amountAda = roundQty(netPayoutUsd / adaUsd);
  const now = new Date().toISOString();

  const cleanTxHash =
    typeof input.txHash === "string" &&
    /^[0-9a-fA-F]{64}$/.test(input.txHash.trim())
      ? input.txHash.trim().toLowerCase()
      : null;

  account.settledCashUsd = round2(account.settledCashUsd - amount);
  account.settledBalanceAda = roundQty(Math.max(0, account.settledCashUsd / adaUsd));
  account.connectedWalletAddress = cleanAddress;
  account.connectedWalletNetwork = activeNet;
  account.updatedAt = now;

  const destinationLabel = `${activeNet.toUpperCase()} (${cleanAddress.slice(0, 14)}...${cleanAddress.slice(-6)})`;

  const withdrawal: WithdrawalRequest = {
    id: newId("wd"),
    userId: input.userId,
    amountUsd: amount,
    feeUsd,
    netPayoutUsd,
    amountAda,
    destinationType: "CardanoWallet",
    destinationNetwork: activeNet,
    destinationAddress: cleanAddress,
    destinationLabel,
    txHash: cleanTxHash,
    status: "Completed",
    estimatedSettlement: `Returned to connected ${activeNet.toUpperCase()} wallet`,
    createdAt: now,
    updatedAt: now,
  };

  const tx: InvestmentTransaction = {
    id: newId("wdtx"),
    userId: input.userId,
    kind: "Withdrawal",
    ticker: "ADA",
    assetName: `Cardano (${activeNet.toUpperCase()})`,
    quantity: amountAda,
    unitPriceUsd: adaUsd,
    grossAmountUsd: amount,
    feeUsd,
    netAmountUsd: netPayoutUsd,
    paymentMethod: `Cardano Wallet · ${destinationLabel}`,
    executionMode: executionModeForNetwork(activeNet, false),
    status: "Completed",
    settlesAt: now,
    referenceId: cleanTxHash || withdrawal.id,
    notes: `Withdrew ${amountAda} ADA ($${netPayoutUsd.toFixed(2)}) back to connected ${activeNet.toUpperCase()} wallet ${cleanAddress}`,
    createdAt: now,
  };

  store.withdrawals.unshift(withdrawal);
  store.investmentTransactions.unshift(tx);
  recordPortfolioSnapshot(
    input.userId,
    `Withdrawal -${amountAda} ADA (-$${amount.toFixed(2)}) to ${activeNet.toUpperCase()}`,
  );
  pushNotification(store, {
    userId: input.userId,
    title: `Withdrawal sent to ${activeNet.toUpperCase()} wallet`,
    message: `Withdrew ${amountAda} ADA ($${netPayoutUsd.toFixed(2)}) to ${cleanAddress.slice(0, 18)}...`,
    category: "Investments",
  });
  saveStore(store);

  return { withdrawal, account, transaction: tx };
}
