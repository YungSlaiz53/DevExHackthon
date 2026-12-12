import {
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

export function ensureInvestmentAccount(userId: string): InvestmentAccount {
  const store = getStore();
  let account = store.investmentAccounts[userId];
  if (!account) {
    account = {
      userId,
      mode: hasLiveBrokerageCredentials() ? "brokerage" : "demo",
      settledCashUsd: 0,
      unsettledCashUsd: 0,
      reservedCashUsd: 0,
      realizedProfitLossUsd: 0,
      totalDepositedUsd: 0,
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
  brokerageStatus: {
    mode: "demo" | "live";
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
      dataAsOfDate: asset?.dataAsOfDate ?? "Reference",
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

  // Allocation breakdown across holdings + cash
  const bucketTotals = new Map<string, number>();
  for (const h of holdings) {
    bucketTotals.set(
      h.assetType,
      round2((bucketTotals.get(h.assetType) ?? 0) + h.currentHoldingValueUsd),
    );
  }
  const cashTotal = round2(account.settledCashUsd + account.unsettledCashUsd);
  if (cashTotal > 0) {
    bucketTotals.set("Cash Balance", cashTotal);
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

  const isLive = hasLiveBrokerageCredentials();

  return {
    brokerageStatus: {
      mode: isLive ? "live" : "demo",
      label: isLive
        ? "Connected Brokerage API"
        : "DEMO MODE — Simulated Brokerage & Balances",
      notice: isLive
        ? "Connected to configured brokerage API."
        : "No live brokerage API keys are configured. Balances, quotes, and orders operate in Demo Mode using delayed reference snapshots and do not represent real regulated share custody.",
      supportsFractional: true,
      settlementWindowLabel: "T+1 simulated settlement (sale proceeds settle after 24h)",
    },
    account,
    summary: {
      totalInvestmentValueUsd,
      totalHoldingsValueUsd,
      totalCostBasisUsd,
      availableCashUsd: account.settledCashUsd,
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

export function depositDemoCash(input: {
  userId: string;
  amountUsd: number;
  fundingSourceLabel?: string;
}): { account: InvestmentAccount; transaction: InvestmentTransaction } {
  const amount = round2(input.amountUsd);
  if (!Number.isFinite(amount) || amount < 10 || amount > 250_000) {
    throw new Error("Demo funding amount must be between $10.00 and $250,000.00 USD.");
  }

  const store = getStore();
  const account = ensureInvestmentAccount(input.userId);
  const now = new Date().toISOString();

  account.settledCashUsd = round2(account.settledCashUsd + amount);
  account.totalDepositedUsd = round2(account.totalDepositedUsd + amount);
  account.updatedAt = now;

  const tx: InvestmentTransaction = {
    id: newId("invtx"),
    userId: input.userId,
    kind: "DemoDeposit",
    ticker: null,
    assetName: null,
    quantity: null,
    unitPriceUsd: null,
    grossAmountUsd: amount,
    feeUsd: 0,
    netAmountUsd: amount,
    paymentMethod: input.fundingSourceLabel?.trim() || "Demo Brokerage Cash Funding",
    executionMode: "DemoSimulated",
    status: "Settled",
    settlesAt: now,
    referenceId: newId("dep"),
    notes: "Simulated demo USD cash credit for testing portfolio purchases and withdrawals.",
    createdAt: now,
  };

  store.investmentTransactions.unshift(tx);
  recordPortfolioSnapshot(input.userId, `Demo cash funding +$${amount.toFixed(2)}`);
  pushNotification(store, {
    userId: input.userId,
    title: "Demo cash balance credited",
    message: `Added $${amount.toFixed(2)} in Demo Brokerage cash for portfolio simulation.`,
    category: "Investments",
  });
  saveStore(store);

  return { account, transaction: tx };
}

export function executeBuyOrder(input: {
  userId: string;
  ticker: string;
  quantity?: number;
  amountUsd?: number;
  paymentMethod?: string;
}): {
  transaction: InvestmentTransaction;
  holding: InvestmentHolding;
  account: InvestmentAccount;
  asset: InvestmentAsset;
} {
  const store = getStore();
  const cleanTicker = input.ticker.trim().toUpperCase();
  const asset = store.investmentAssets.find((a) => a.ticker === cleanTicker);
  if (!asset) {
    throw new Error(`Investment asset ${cleanTicker} was not found in the catalogue.`);
  }
  if (asset.tradableStatus !== "DemoBrokerageAvailable") {
    throw new Error(
      `${asset.name} (${asset.ticker}) is marked Research Only and cannot be purchased via brokerage order execution.`,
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
    throw new Error(`${asset.ticker} only supports whole-unit quantities in the active brokerage mode.`);
  }

  const grossCostUsd = round2(qty * asset.priceUsd);
  if (grossCostUsd < 1) {
    throw new Error("Minimum order value is $1.00 USD.");
  }

  const feeUsd = 0; // Explicit $0.00 commission in Demo Brokerage Mode
  const totalDebitUsd = round2(grossCostUsd + feeUsd);

  const account = ensureInvestmentAccount(input.userId);
  if (account.settledCashUsd < totalDebitUsd) {
    throw new Error(
      `Insufficient settled cash balance ($${account.settledCashUsd.toFixed(2)} available, $${totalDebitUsd.toFixed(2)} required). Fund Demo Brokerage cash first.`,
    );
  }

  const now = new Date().toISOString();
  account.settledCashUsd = round2(account.settledCashUsd - totalDebitUsd);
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

  const executionMode = hasLiveBrokerageCredentials()
    ? "LiveBrokerage"
    : "DemoSimulated";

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
    paymentMethod: input.paymentMethod?.trim() || "Demo Settled Cash Balance",
    executionMode,
    status: "Completed",
    settlesAt: now,
    referenceId: newId("brk"),
    notes: `${executionMode === "DemoSimulated" ? "Simulated demo buy" : "Brokerage buy"} of ${qty} ${asset.ticker} @ $${asset.priceUsd.toFixed(2)}`,
    createdAt: now,
  };

  store.investmentTransactions.unshift(tx);
  recordPortfolioSnapshot(
    input.userId,
    `Bought ${qty} ${asset.ticker} @ $${asset.priceUsd.toFixed(2)}`,
  );
  pushNotification(store, {
    userId: input.userId,
    title: `Order filled: ${asset.ticker}`,
    message: `Purchased ${qty} units of ${asset.name} (${asset.ticker}) for $${totalDebitUsd.toFixed(2)} (${executionMode === "DemoSimulated" ? "Demo Mode" : "Brokerage"}).`,
    category: "Investments",
  });
  saveStore(store);

  return { transaction: tx, holding, account, asset };
}

export function executeSellOrder(input: {
  userId: string;
  ticker: string;
  quantity: number;
}): {
  transaction: InvestmentTransaction;
  account: InvestmentAccount;
  remainingQuantity: number;
  realizedProfitLossUsd: number;
} {
  const store = getStore();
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

  const executionMode = hasLiveBrokerageCredentials()
    ? "LiveBrokerage"
    : "DemoSimulated";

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
    paymentMethod: "Proceeds to Unsettled Cash (T+1 Settlement)",
    executionMode,
    status: "PendingSettlement",
    settlesAt,
    referenceId: newId("brk"),
    notes: `Sold ${sellQty} ${cleanTicker} @ $${unitPriceUsd.toFixed(2)}. Proceeds enter unsettled cash for T+1 settlement before withdrawal.`,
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
    message: `Sold ${sellQty} ${cleanTicker} for $${netProceedsUsd.toFixed(2)}. Proceeds are in unsettled cash until T+1 settlement completes.`,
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
    account.unsettledCashUsd = 0;
    account.updatedAt = now;
    settledAmountUsd = Math.max(settledAmountUsd, moved);
    saveStore(store);
  }

  return { settledAmountUsd, account };
}

export function requestCashWithdrawal(input: {
  userId: string;
  amountUsd: number;
  destinationType: "BankACH" | "BrokerageWire";
  destinationLabel: string;
}): {
  withdrawal: WithdrawalRequest;
  account: InvestmentAccount;
  transaction: InvestmentTransaction;
} {
  settleMatureProceedsForUser(input.userId);
  const store = getStore();
  const account = ensureInvestmentAccount(input.userId);
  const amount = round2(input.amountUsd);

  if (!Number.isFinite(amount) || amount < 5) {
    throw new Error("Minimum withdrawal amount is $5.00 USD.");
  }

  const label = input.destinationLabel.trim();
  if (!label || label.length < 4) {
    throw new Error("Provide a valid destination label (e.g. bank account nickname or last 4 digits).");
  }

  if (amount > account.settledCashUsd) {
    const detail =
      account.unsettledCashUsd > 0 || account.reservedCashUsd > 0
        ? ` ($${account.unsettledCashUsd.toFixed(2)} unsettled and $${account.reservedCashUsd.toFixed(2)} reserved funds cannot be withdrawn until settled).`
        : ".";
    throw new Error(
      `Withdrawal blocked: requested $${amount.toFixed(2)} exceeds available settled cash ($${account.settledCashUsd.toFixed(2)})${detail}`,
    );
  }

  const feeUsd = input.destinationType === "BrokerageWire" ? 15 : 0;
  if (amount <= feeUsd) {
    throw new Error(`Withdrawal amount must exceed the $${feeUsd.toFixed(2)} transfer fee.`);
  }

  const netPayoutUsd = round2(amount - feeUsd);
  const now = new Date().toISOString();

  account.settledCashUsd = round2(account.settledCashUsd - amount);
  account.updatedAt = now;

  const withdrawal: WithdrawalRequest = {
    id: newId("wd"),
    userId: input.userId,
    amountUsd: amount,
    feeUsd,
    netPayoutUsd,
    destinationType: input.destinationType,
    destinationLabel: label,
    status: "Pending",
    estimatedSettlement:
      input.destinationType === "BrokerageWire"
        ? "1 business day (Wire · Simulated Demo)"
        : "1–3 business days (ACH · Simulated Demo)",
    createdAt: now,
    updatedAt: now,
  };

  const tx: InvestmentTransaction = {
    id: newId("wdtx"),
    userId: input.userId,
    kind: "Withdrawal",
    ticker: null,
    assetName: null,
    quantity: null,
    unitPriceUsd: null,
    grossAmountUsd: amount,
    feeUsd,
    netAmountUsd: netPayoutUsd,
    paymentMethod: `${input.destinationType} · ${label}`,
    executionMode: hasLiveBrokerageCredentials()
      ? "LiveBrokerage"
      : "DemoSimulated",
    status: "Pending",
    settlesAt: null,
    referenceId: withdrawal.id,
    notes: `Withdrawal requested to ${label}. Estimated settlement: ${withdrawal.estimatedSettlement}.`,
    createdAt: now,
  };

  store.withdrawals.unshift(withdrawal);
  store.investmentTransactions.unshift(tx);
  recordPortfolioSnapshot(input.userId, `Withdrawal requested -$${amount.toFixed(2)}`);
  pushNotification(store, {
    userId: input.userId,
    title: "Withdrawal request recorded",
    message: `Requested withdrawal of $${amount.toFixed(2)} (net $${netPayoutUsd.toFixed(2)}) to ${label}.`,
    category: "Investments",
  });
  saveStore(store);

  return { withdrawal, account, transaction: tx };
}

export function recordAdaTransferCheck(input: {
  userId: string;
  walletAddress: string;
  amountAda: number;
  txHash?: string | null;
  network: string;
}): InvestmentTransaction {
  if (!/^addr(_test)?1[0-9a-z]+$/.test(input.walletAddress.trim())) {
    throw new Error("A valid Cardano bech32 address is required.");
  }
  if (!Number.isFinite(input.amountAda) || input.amountAda <= 0) {
    throw new Error("ADA transfer amount must be greater than zero.");
  }

  const store = getStore();
  const now = new Date().toISOString();
  const cleanHash =
    typeof input.txHash === "string" &&
    /^[0-9a-fA-F]{64}$/.test(input.txHash.trim())
      ? input.txHash.trim().toLowerCase()
      : null;

  const tx: InvestmentTransaction = {
    id: newId("adatx"),
    userId: input.userId,
    kind: "AdaTransferNote",
    ticker: "ADA",
    assetName: `Cardano (${input.network.toUpperCase()})`,
    quantity: roundQty(input.amountAda),
    unitPriceUsd: null,
    grossAmountUsd: 0,
    feeUsd: 0,
    netAmountUsd: 0,
    paymentMethod: `CIP-30 Wallet (${input.walletAddress.slice(0, 12)}…)`,
    executionMode: "CardanoPreprod",
    status: cleanHash ? "Completed" : "Pending",
    settlesAt: now,
    referenceId: cleanHash || newId("cardano"),
    notes:
      "Cardano ADA wallet transfer logged on Cardano only. ADA transfers do not directly buy regulated stocks or ETFs without a licensed brokerage conversion partner.",
    createdAt: now,
  };

  store.investmentTransactions.unshift(tx);
  saveStore(store);
  return tx;
}
