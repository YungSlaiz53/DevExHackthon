import { useState } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { apiRequest } from "../api";
import type {
  InvestmentAsset,
  InvestmentTransaction,
  PageId,
  PortfolioOverviewPayload,
} from "../types";
import { AssetMonogram } from "./InvestmentsDiscoveryPage";

export function AssetDetailPage({
  asset,
  hasCompanyProfile,
  portfolio,
  token,
  onPortfolioUpdated,
  onOpenCompanyResearch,
  onOpenAiAnalyst,
  onNavigate,
}: {
  asset: InvestmentAsset;
  hasCompanyProfile: boolean;
  portfolio: PortfolioOverviewPayload | null;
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
  const [amountInput, setAmountInput] = useState("250");
  const [sharesInput, setSharesInput] = useState("1");
  const [paymentMethod, setPaymentMethod] = useState("Demo Settled Cash Balance");
  const [loading, setLoading] = useState(false);
  const [fundingBusy, setFundingBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedTx, setConfirmedTx] = useState<InvestmentTransaction | null>(
    null,
  );

  const isTradable = asset.tradableStatus === "DemoBrokerageAvailable";
  const settledCash = portfolio?.summary.availableCashUsd ?? 0;

  const parsedShares =
    inputMode === "shares"
      ? Math.max(0, Number(sharesInput) || 0)
      : Math.max(0, (Number(amountInput) || 0) / asset.priceUsd);
  const roundedShares = asset.supportsFractional
    ? Math.round(parsedShares * 1_000_000) / 1_000_000
    : Math.floor(parsedShares);
  const estimatedCost = Math.round(roundedShares * asset.priceUsd * 100) / 100;
  const brokerageFee = 0;
  const totalRequired = Math.round((estimatedCost + brokerageFee) * 100) / 100;

  const existingHolding = portfolio?.holdings.find(
    (h) => h.ticker === asset.ticker,
  );

  const handleFundDemoCash = async (depositAmount: number) => {
    if (!token) {
      onNavigate("auth");
      return;
    }
    setFundingBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ portfolio: PortfolioOverviewPayload }>(
        "/api/investments/deposit-demo",
        {
          method: "POST",
          token,
          body: {
            amountUsd: depositAmount,
            fundingSourceLabel: "Demo Brokerage Cash Funding",
          },
        },
      );
      onPortfolioUpdated(res.portfolio);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add demo cash.");
    } finally {
      setFundingBusy(false);
    }
  };

  const handleConfirmOrder = async () => {
    if (!token) {
      onNavigate("auth");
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
          paymentMethod,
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
                  ${asset.priceUsd.toFixed(2)}
                </div>
                <div
                  className={`font-mono text-xs font-medium tabular-nums ${
                    asset.changePct24h >= 0
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-red-700 dark:text-red-400"
                  }`}
                >
                  {asset.changePct24h >= 0 ? "+" : ""}
                  {asset.changePct24h.toFixed(2)}% (24h reference)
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

            <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
              Source: {asset.dataSource} · Snapshot as of {asset.dataAsOfDate} ·{" "}
              {asset.priceDisclaimer}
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
                  {existingHolding.currentHoldingValueUsd.toFixed(2)}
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

        {/* Right Column: Buy Order Flow */}
        <div className="lg:col-span-5">
          <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] p-6 space-y-5">
            <div className="border-b border-slate-200 dark:border-[#8C6A22]/30 pb-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-[#D4AF37]">
                {portfolio?.brokerageStatus.label ??
                  "DEMO MODE — Simulated Brokerage"}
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
                  for brokerage order execution.
                </p>
                <p className="text-xs">
                  To test Cardano Preprod ADA escrow workflows, open the Research
                  Marketplace or Cardano Wallet.
                </p>
              </div>
            ) : !token ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 dark:text-[#A7A7A7]">
                  Sign in or create an account to fund Demo Brokerage cash and
                  simulate buying {asset.name}.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate("auth")}
                  className="w-full rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-white dark:text-[#080808]"
                >
                  Sign In to Trade (Demo Mode)
                </button>
              </div>
            ) : buyStep === "confirmed" && confirmedTx ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3 rounded-lg border border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 dark:bg-[#111111] p-4">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs">
                    <div className="font-semibold text-emerald-950 dark:text-[#F5F5F5]">
                      Order Executed ({confirmedTx.executionMode === "DemoSimulated" ? "Demo Simulation" : "Brokerage"})
                    </div>
                    <div className="text-emerald-900 dark:text-[#A7A7A7]">
                      {confirmedTx.notes}
                    </div>
                    <div className="font-mono text-emerald-800 dark:text-[#E8CD82]">
                      Order ID: {confirmedTx.id} · Settled Cash Remaining: $
                      {settledCash.toFixed(2)}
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
                <div className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-[#111111] border border-slate-200 dark:border-[#8C6A22]/30 px-4 py-3 text-xs">
                  <span className="text-slate-600 dark:text-[#A7A7A7]">
                    Available Settled Cash
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-[#E8CD82]">
                    ${settledCash.toFixed(2)} USD
                  </span>
                </div>

                {settledCash < totalRequired && (
                  <div className="rounded-lg border border-amber-300 dark:border-[#8C6A22]/60 bg-amber-50 dark:bg-[#111111] p-3.5 space-y-2.5 text-xs">
                    <div className="text-amber-950 dark:text-[#E8CD82] font-medium">
                      Insufficient demo settled cash for this order.
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[1000, 5000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          disabled={fundingBusy}
                          onClick={() => void handleFundDemoCash(amt)}
                          className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-white dark:text-[#080808] disabled:opacity-50"
                        >
                          {fundingBusy
                            ? "Adding…"
                            : `+ Add $${amt.toLocaleString()} Demo Cash`}
                        </button>
                      ))}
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

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
                        Payment Method
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 text-xs text-slate-900 dark:text-[#F5F5F5]"
                      >
                        <option value="Demo Settled Cash Balance">
                          Demo Settled Cash Balance (USD)
                        </option>
                      </select>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-[#A7A7A7]">
                        Cardano ADA wallets settle research escrow on Cardano and
                        do not directly buy regulated shares without a licensed
                        conversion partner.
                      </p>
                    </div>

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
                          Reference Snapshot Price
                        </span>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                          ${asset.priceUsd.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-[#A7A7A7]">
                          Brokerage Fee (Demo Mode)
                        </span>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                          $0.00
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-slate-200 dark:border-[#8C6A22]/25 pt-2 font-semibold">
                        <span className="text-slate-900 dark:text-[#F5F5F5]">
                          Total Estimated Cost
                        </span>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-[#E8CD82]">
                          ${totalRequired.toFixed(2)} USD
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
                        totalRequired < 1 ||
                        roundedShares <= 0 ||
                        settledCash < totalRequired
                      }
                      onClick={() => {
                        setError(null);
                        setBuyStep("review");
                      }}
                      className="w-full rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] disabled:opacity-50"
                    >
                      Review Order
                    </button>
                  </>
                )}

                {buyStep === "review" && (
                  <div className="space-y-4">
                    <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/45 bg-slate-50 dark:bg-[#111111] p-4 space-y-2 text-xs">
                      <div className="font-semibold text-slate-900 dark:text-[#E8CD82]">
                        Order Review &amp; Confirmation
                      </div>
                      <p className="text-slate-600 dark:text-[#A7A7A7]">
                        You are placing a simulated Demo Brokerage buy order for{" "}
                        <span className="font-semibold text-slate-900 dark:text-[#F5F5F5]">
                          {roundedShares} {asset.ticker}
                        </span>{" "}
                        at reference price ${asset.priceUsd.toFixed(2)} (Total{" "}
                        <span className="font-mono font-semibold text-slate-900 dark:text-[#F5F5F5]">
                          ${totalRequired.toFixed(2)}
                        </span>
                        ). Demo holdings do not represent real share custody.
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
                        {loading ? "Executing Order…" : "Confirm Demo Purchase"}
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
