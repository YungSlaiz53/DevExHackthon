import { useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, Wallet as WalletIcon } from "lucide-react";
import { apiRequest } from "../api";
import type {
  CardanoNetworkId,
  InvestmentAsset,
  InvestmentTransaction,
  MarketDataMeta,
  PageId,
  PortfolioOverviewPayload,
  WalletConnection,
} from "../types";
import { walletMatchesPlatformNetwork } from "../utils/cardanoWallet";
import { AssetMonogram } from "./InvestmentsDiscoveryPage";

export function AssetDetailPage({
  asset,
  hasCompanyProfile,
  portfolio,
  wallet,
  activeNetwork,
  adaUsdPrice,
  marketMeta,
  token,
  onPortfolioUpdated,
  onOpenCompanyResearch,
  onOpenAiAnalyst,
  onNavigate,
}: {
  asset: InvestmentAsset;
  hasCompanyProfile: boolean;
  portfolio: PortfolioOverviewPayload | null;
  wallet: WalletConnection | null;
  activeNetwork: CardanoNetworkId;
  adaUsdPrice: number;
  marketMeta: MarketDataMeta | null;
  token: string | null;
  onPortfolioUpdated: (next: PortfolioOverviewPayload) => void;
  onOpenCompanyResearch: (ticker: string) => void;
  onOpenAiAnalyst: (ticker: string) => void;
  onNavigate: (page: PageId) => void;
}) {
  const [buyStep, setBuyStep] = useState<"configure" | "review" | "confirmed">(
    "configure",
  );
  const [inputMode, setInputMode] = useState<"amount" | "shares">("amount");
  const [amountInput, setAmountInput] = useState("25");
  const [sharesInput, setSharesInput] = useState("1");
  const [depositAdaInput, setDepositAdaInput] = useState("100");
  const [loading, setLoading] = useState(false);
  const [depositBusy, setDepositBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedTx, setConfirmedTx] = useState<InvestmentTransaction | null>(
    null,
  );

  const isTradable = asset.tradableStatus === "WalletTradeAvailable";
  const walletConnectedAndValid = walletMatchesPlatformNetwork(wallet, activeNetwork);
  const effectiveAdaUsd = portfolio?.adaUsdPrice ?? adaUsdPrice;
  const settledCashUsd = portfolio?.summary.availableCashUsd ?? 0;
  const settledAda = portfolio?.summary.availableAda ?? 0;

  const parsedShares =
    inputMode === "shares"
      ? Math.max(0, Number(sharesInput) || 0)
      : Math.max(0, (Number(amountInput) || 0) / asset.priceUsd);
  const roundedShares = asset.supportsFractional
    ? Math.round(parsedShares * 1_000_000) / 1_000_000
    : Math.floor(parsedShares);
  const estimatedCostUsd = Math.round(roundedShares * asset.priceUsd * 100) / 100;
  const estimatedCostAda =
    effectiveAdaUsd > 0
      ? Math.round((estimatedCostUsd / effectiveAdaUsd) * 10000) / 10000
      : 0;
  const totalRequiredUsd = estimatedCostUsd;

  const existingHolding = portfolio?.holdings.find(
    (h) => h.ticker === asset.ticker,
  );

  const handleDepositFromWallet = async (adaAmount: number) => {
    if (!token) {
      onNavigate("auth");
      return;
    }
    if (!wallet || !walletConnectedAndValid) {
      onNavigate("wallet");
      return;
    }
    setDepositBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ portfolio: PortfolioOverviewPayload }>(
        "/api/investments/deposit-wallet",
        {
          method: "POST",
          token,
          body: {
            walletAddress: wallet.address,
            walletNetworkId: wallet.networkId,
            amountAda: adaAmount,
          },
        },
      );
      onPortfolioUpdated(res.portfolio);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to deposit from connected wallet.",
      );
    } finally {
      setDepositBusy(false);
    }
  };

  const handleConfirmOrder = async () => {
    if (!token) {
      onNavigate("auth");
      return;
    }
    if (!wallet || !walletConnectedAndValid) {
      setError(
        `Connect a ${activeNetwork.toUpperCase()} Cardano wallet before buying.`,
      );
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{
        transaction: InvestmentTransaction;
        portfolio: PortfolioOverviewPayload;
      }>("/api/investments/buy", {
        method: "POST",
        token,
        body: {
          ticker: asset.ticker,
          quantity: roundedShares,
          walletAddress: wallet.address,
          walletNetworkId: wallet.networkId,
        },
      });
      setConfirmedTx(res.transaction);
      onPortfolioUpdated(res.portfolio);
      setBuyStep("confirmed");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Order execution failed.");
      setBuyStep("configure");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate("investments")}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-[#E8CD82] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Discover Investments
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {hasCompanyProfile && (
            <button
              type="button"
              onClick={() => onOpenCompanyResearch(asset.ticker)}
              className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 px-3.5 py-1.5 text-xs font-medium text-slate-800 dark:text-[#F5F5F5] hover:bg-slate-50 dark:hover:bg-[#171717]"
            >
              Open Full Company Financials
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenAiAnalyst(asset.ticker)}
            className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 px-3.5 py-1.5 text-xs font-medium text-slate-800 dark:text-[#E8CD82] hover:bg-slate-50 dark:hover:bg-[#171717]"
          >
            Ask AI Investment Analyst
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Asset Details */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-[#8C6A22]/30 pb-5">
              <div className="flex items-center gap-3.5">
                <AssetMonogram ticker={asset.ticker} assetType={asset.assetType} />
                <div>
                  <div className="text-xs font-medium text-teal-700 dark:text-[#D4AF37]">
                    {asset.assetType} · {asset.market} · {asset.exchange}
                  </div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F5F5F5]">
                    {asset.name} ({asset.ticker})
                  </h1>
                </div>
              </div>

              <div className="text-right">
                <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                  ${asset.priceUsd < 5 ? asset.priceUsd.toFixed(4) : asset.priceUsd.toFixed(2)}
                </div>
                <div
                  className={`font-mono text-xs font-medium tabular-nums ${
                    asset.changePct24h >= 0
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-red-700 dark:text-red-400"
                  }`}
                >
                  {asset.changePct24h >= 0 ? "+" : ""}
                  {asset.changePct24h.toFixed(2)}% (24h)
                </div>
              </div>
            </div>

            <div className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-[#A7A7A7]">
              <p className="text-slate-900 dark:text-[#F5F5F5] font-medium">
                {asset.summary}
              </p>
              <p>
                <span className="font-semibold text-slate-900 dark:text-[#F5F5F5]">
                  Underlying Exposure:{" "}
                </span>
                {asset.keyHoldingsOrBusiness}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-4 rounded-lg bg-slate-50 dark:bg-[#111111] border border-slate-200 dark:border-[#8C6A22]/30 p-4 text-xs">
              <div>
                <div className="text-slate-500 dark:text-[#A7A7A7]">Risk Level</div>
                <div className="mt-1 font-semibold text-slate-900 dark:text-[#F5F5F5]">
                  {asset.riskLevel}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-[#A7A7A7]">Yield</div>
                <div className="mt-1 font-mono font-semibold tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                  {asset.dividendYieldPct.toFixed(2)}%
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-[#A7A7A7]">
                  Expense Ratio
                </div>
                <div className="mt-1 font-mono font-semibold tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                  {asset.expenseRatioPct !== null
                    ? `${asset.expenseRatioPct.toFixed(2)}%`
                    : "N/A"}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-[#A7A7A7]">
                  Fractional Units
                </div>
                <div className="mt-1 font-semibold text-slate-900 dark:text-[#F5F5F5]">
                  {asset.supportsFractional ? "Supported" : "Whole units"}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#A7A7A7]">
              <span>
                Source: {asset.dataSource} · {asset.priceDisclaimer}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-teal-700 dark:text-[#E8CD82]">
                <RefreshCw className="h-3 w-3" />
                {marketMeta?.source ?? "Live"} · 10s sync
              </span>
            </div>
          </div>

          {existingHolding && (
            <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                  Your Current Holding in {asset.ticker}
                </div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                  {existingHolding.quantity} units · Avg Cost $
                  {existingHolding.averagePurchasePriceUsd.toFixed(2)} · Value $
                  {existingHolding.currentHoldingValueUsd.toFixed(2)} (
                  {existingHolding.roiPct >= 0 ? "+" : ""}
                  {existingHolding.roiPct.toFixed(2)}% ROI)
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("portfolio")}
                className="text-xs font-semibold text-teal-700 dark:text-[#D4AF37] hover:underline"
              >
                Manage in My Investments
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Wallet-Required Buy Order Flow */}
        <div className="lg:col-span-5">
          <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] p-6 space-y-5">
            <div className="border-b border-slate-200 dark:border-[#8C6A22]/30 pb-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-[#D4AF37]">
                {activeNetwork.toUpperCase()} WALLET EXECUTION · ZERO DEMO MONEY
              </div>
              <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-[#F5F5F5]">
                Buy {asset.ticker}
              </h2>
            </div>

            {!isTradable ? (
              <div className="space-y-3 text-sm text-slate-600 dark:text-[#A7A7A7]">
                <p>
                  <span className="font-semibold text-slate-900 dark:text-[#F5F5F5]">
                    Research Only Asset:
                  </span>{" "}
                  {asset.name} is an informational benchmark and is not available
                  for order execution.
                </p>
              </div>
            ) : !token ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 dark:text-[#A7A7A7]">
                  Sign in and connect your {activeNetwork.toUpperCase()} Cardano
                  wallet to purchase {asset.name}.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate("auth")}
                  className="w-full rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-white dark:text-[#080808]"
                >
                  Sign In to Trade
                </button>
              </div>
            ) : !wallet || !walletConnectedAndValid ? (
              <div className="space-y-4 rounded-lg border border-amber-300 dark:border-[#8C6A22] bg-amber-50/50 dark:bg-[#111111] p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-950 dark:text-[#E8CD82]">
                  <WalletIcon className="h-4 w-4" />
                  Connect {activeNetwork.toUpperCase()} Cardano Wallet Required
                </div>
                <p className="text-xs leading-relaxed text-amber-900 dark:text-[#A7A7A7]">
                  Purchases require a connected Cardano CIP-30 wallet matching
                  the admin-selected network ({activeNetwork.toUpperCase()}).
                  All accounts start at $0.00 / 0.00 ADA with zero demo funds.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate("wallet")}
                  className="w-full rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82]"
                >
                  Connect Cardano Wallet ({activeNetwork.toUpperCase()})
                </button>
              </div>
            ) : buyStep === "confirmed" && confirmedTx ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3 rounded-lg border border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 dark:bg-[#111111] p-4">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs">
                    <div className="font-semibold text-emerald-950 dark:text-[#F5F5F5]">
                      Order Filled ({confirmedTx.executionMode})
                    </div>
                    <div className="text-emerald-900 dark:text-[#A7A7A7]">
                      {confirmedTx.notes}
                    </div>
                    <div className="font-mono text-emerald-800 dark:text-[#E8CD82]">
                      Order ID: {confirmedTx.id} · Remaining: ${settledCashUsd.toFixed(2)} ({settledAda.toFixed(2)} ADA)
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate("portfolio")}
                    className="flex-1 rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-white dark:text-[#080808]"
                  >
                    Open My Investments
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmedTx(null);
                      setBuyStep("configure");
                    }}
                    className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-[#E8CD82]"
                  >
                    New Order
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg bg-slate-50 dark:bg-[#111111] border border-slate-200 dark:border-[#8C6A22]/30 p-3.5 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-[#A7A7A7]">
                      Connected Wallet ({wallet.providerName})
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-[#E8CD82]">
                      {wallet.address.slice(0, 12)}…{wallet.address.slice(-6)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-[#A7A7A7]">
                      Investable Settled Balance
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-[#D4AF37]">
                      ${settledCashUsd.toFixed(2)} ({settledAda.toFixed(2)} ADA)
                    </span>
                  </div>
                </div>

                {settledCashUsd < totalRequiredUsd && (
                  <div className="rounded-lg border border-amber-300 dark:border-[#8C6A22]/60 bg-amber-50 dark:bg-[#111111] p-3.5 space-y-2.5 text-xs">
                    <div className="text-amber-950 dark:text-[#E8CD82] font-medium">
                      Deposit {activeNetwork.toUpperCase()} ADA from your connected{" "}
                      {wallet.providerName} wallet to cover ${totalRequiredUsd.toFixed(2)}.
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        step="1"
                        value={depositAdaInput}
                        onChange={(e) => setDepositAdaInput(e.target.value)}
                        className="w-24 rounded border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-[#F5F5F5]"
                      />
                      <button
                        type="button"
                        disabled={depositBusy}
                        onClick={() =>
                          void handleDepositFromWallet(Number(depositAdaInput) || 50)
                        }
                        className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-white dark:text-[#080808] disabled:opacity-50"
                      >
                        {depositBusy
                          ? "Depositing…"
                          : `Deposit ${Number(depositAdaInput) || 50} ADA ($${((Number(depositAdaInput) || 50) * effectiveAdaUsd).toFixed(2)})`}
                      </button>
                    </div>
                  </div>
                )}

                {buyStep === "configure" && (
                  <>
                    <div className="flex gap-2 rounded-md bg-slate-100 dark:bg-[#111111] p-1">
                      <button
                        type="button"
                        onClick={() => setInputMode("amount")}
                        className={`flex-1 rounded py-1.5 text-xs font-medium ${
                          inputMode === "amount"
                            ? "bg-white dark:bg-[#D4AF37] text-slate-900 dark:text-[#080808]"
                            : "text-slate-600 dark:text-[#A7A7A7]"
                        }`}
                      >
                        Buy by USD Amount
                      </button>
                      <button
                        type="button"
                        onClick={() => setInputMode("shares")}
                        className={`flex-1 rounded py-1.5 text-xs font-medium ${
                          inputMode === "shares"
                            ? "bg-white dark:bg-[#D4AF37] text-slate-900 dark:text-[#080808]"
                            : "text-slate-600 dark:text-[#A7A7A7]"
                        }`}
                      >
                        Buy by Units / Shares
                      </button>
                    </div>

                    {inputMode === "amount" ? (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
                          Investment Amount (USD)
                        </label>
                        <input
                          type="number"
                          min={1}
                          step="0.01"
                          value={amountInput}
                          onChange={(e) => setAmountInput(e.target.value)}
                          className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 font-mono text-sm text-slate-900 dark:text-[#F5F5F5]"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
                          Quantity ({asset.supportsFractional ? "Fractional supported" : "Whole units"})
                        </label>
                        <input
                          type="number"
                          min={asset.supportsFractional ? 0.01 : 1}
                          step={asset.supportsFractional ? "0.01" : "1"}
                          value={sharesInput}
                          onChange={(e) => setSharesInput(e.target.value)}
                          className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 font-mono text-sm text-slate-900 dark:text-[#F5F5F5]"
                        />
                      </div>
                    )}

                    <div className="space-y-2 rounded-lg border border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] p-4 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-[#A7A7A7]">
                          Estimated Units
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                          {roundedShares} {asset.ticker}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-[#A7A7A7]">
                          Live Quote Price
                        </span>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                          ${asset.priceUsd < 5 ? asset.priceUsd.toFixed(4) : asset.priceUsd.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-[#A7A7A7]">
                          ADA Equivalent (@ ${effectiveAdaUsd.toFixed(4)})
                        </span>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                          {estimatedCostAda.toFixed(4)} ADA
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-slate-200 dark:border-[#8C6A22]/25 pt-2 font-semibold">
                        <span className="text-slate-900 dark:text-[#F5F5F5]">
                          Total Order Value
                        </span>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-[#E8CD82]">
                          ${totalRequiredUsd.toFixed(2)} USD
                        </span>
                      </div>
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-900 dark:text-red-200"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={
                        totalRequiredUsd < 1 ||
                        roundedShares <= 0 ||
                        settledCashUsd < totalRequiredUsd
                      }
                      onClick={() => {
                        setError(null);
                        setBuyStep("review");
                      }}
                      className="w-full rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] disabled:opacity-50"
                    >
                      Review Wallet Purchase
                    </button>
                  </>
                )}

                {buyStep === "review" && (
                  <div className="space-y-4">
                    <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/45 bg-slate-50 dark:bg-[#111111] p-4 space-y-2 text-xs">
                      <div className="font-semibold text-slate-900 dark:text-[#E8CD82]">
                        Confirm {activeNetwork.toUpperCase()} Purchase
                      </div>
                      <p className="text-slate-600 dark:text-[#A7A7A7]">
                        Buying{" "}
                        <span className="font-semibold text-slate-900 dark:text-[#F5F5F5]">
                          {roundedShares} {asset.ticker}
                        </span>{" "}
                        at live quote ${asset.priceUsd < 5 ? asset.priceUsd.toFixed(4) : asset.priceUsd.toFixed(2)} (Total{" "}
                        <span className="font-mono font-semibold text-slate-900 dark:text-[#F5F5F5]">
                          ${totalRequiredUsd.toFixed(2)} / {estimatedCostAda.toFixed(4)} ADA
                        </span>
                        ) using connected wallet {wallet.address.slice(0, 14)}…
                      </p>
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-900 dark:text-red-200"
                      >
                        {error}
                      </div>
                    )}

                    <div className="flex gap-3">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => setBuyStep("configure")}
                        className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 px-4 py-2.5 text-xs font-medium text-slate-700 dark:text-[#E8CD82]"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => void handleConfirmOrder()}
                        className="flex-1 rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] disabled:opacity-50"
                      >
                        {loading ? "Executing…" : "Confirm Purchase"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
