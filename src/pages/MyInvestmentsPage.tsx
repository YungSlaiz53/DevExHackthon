import { useState } from "react";
import { apiRequest } from "../api";
import { AllocationBreakdown, PortfolioValueChart } from "../components/Charts";
import type {
  InvestmentHolding,
  PageId,
  PortfolioOverviewPayload,
} from "../types";
import { AssetMonogram } from "./InvestmentsDiscoveryPage";

export function MyInvestmentsPage({
  portfolio,
  token,
  onPortfolioUpdated,
  onSelectAsset,
  onNavigate,
}: {
  portfolio: PortfolioOverviewPayload | null;
  token: string | null;
  onPortfolioUpdated: (next: PortfolioOverviewPayload) => void;
  onSelectAsset: (ticker: string) => void;
  onNavigate: (page: PageId) => void;
}) {
  const [chartTab, setChartTab] = useState<
    "daily" | "weekly" | "monthly" | "yearly"
  >("daily");
  const [depositAmount, setDepositAmount] = useState("1000");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Sell flow modal state
  const [sellTarget, setSellTarget] = useState<InvestmentHolding | null>(null);
  const [sellQuantity, setSellQuantity] = useState("");
  const [sellStep, setSellStep] = useState<"input" | "confirm" | "done">(
    "input",
  );
  const [sellResultMsg, setSellResultMsg] = useState<string | null>(null);

  // Separate Hypothetical Scenario Calculator state (strictly isolated from portfolio stats)
  const [scenarioPrincipal, setScenarioPrincipal] = useState("1000");
  const [scenarioAnnualPct, setScenarioAnnualPct] = useState("6");
  const [scenarioYears, setScenarioYears] = useState("5");

  if (!token || !portfolio) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-8 text-center space-y-4">
        <h1 className="text-xl font-bold text-slate-900 dark:text-[#F5F5F5]">
          My Investments
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#A7A7A7] max-w-md mx-auto">
          Sign in to view your investment portfolio, track cost basis and ROI,
          simulate purchases and sales, and manage cash balances.
        </p>
        <button
          type="button"
          onClick={() => onNavigate("auth")}
          className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-white dark:text-[#080808]"
        >
          Sign In to Continue
        </button>
      </div>
    );
  }

  const { summary, holdings, allocation, snapshots, transactions, brokerageStatus } =
    portfolio;

  const handleDepositDemo = async (amountOverride?: number) => {
    const amt = amountOverride ?? Number(depositAmount);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ portfolio: PortfolioOverviewPayload }>(
        "/api/investments/deposit-demo",
        {
          method: "POST",
          token,
          body: { amountUsd: amt },
        },
      );
      onPortfolioUpdated(res.portfolio);
      setNotice(`Credited $${amt.toFixed(2)} in Demo Brokerage settled cash.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo funding failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateSettlement = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{
        settledAmountUsd: number;
        portfolio: PortfolioOverviewPayload;
      }>("/api/investments/simulate-settlement", {
        method: "POST",
        token,
      });
      onPortfolioUpdated(res.portfolio);
      setNotice(
        `Simulated T+1 settlement complete: $${res.settledAmountUsd.toFixed(2)} moved to available settled cash.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Settlement simulation failed.");
    } finally {
      setBusy(false);
    }
  };

  const openSellModal = (holding: InvestmentHolding) => {
    setSellTarget(holding);
    setSellQuantity(String(holding.quantity));
    setSellStep("input");
    setSellResultMsg(null);
    setError(null);
  };

  const handleConfirmSell = async () => {
    if (!sellTarget) return;
    setBusy(true);
    setError(null);
    try {
      const qty = Number(sellQuantity);
      const res = await apiRequest<{
        portfolio: PortfolioOverviewPayload;
        realizedProfitLossUsd: number;
        transaction: { netAmountUsd: number; settlesAt: string | null };
      }>("/api/investments/sell", {
        method: "POST",
        token,
        body: { ticker: sellTarget.ticker, quantity: qty },
      });
      onPortfolioUpdated(res.portfolio);
      setSellResultMsg(
        `Sold ${qty} ${sellTarget.ticker} for $${res.transaction.netAmountUsd.toFixed(2)} (Realized P/L: ${res.realizedProfitLossUsd >= 0 ? "+" : ""}$${res.realizedProfitLossUsd.toFixed(2)}). Proceeds entered unsettled cash for T+1 settlement.`,
      );
      setSellStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sell execution failed.");
    } finally {
      setBusy(false);
    }
  };

  // Filter recorded snapshots gently by selected range (still ONLY actual recorded events)
  const rangeMsMap = {
    daily: 24 * 60 * 60 * 1000,
    weekly: 7 * 24 * 60 * 60 * 1000,
    monthly: 30 * 24 * 60 * 60 * 1000,
    yearly: 365 * 24 * 60 * 60 * 1000,
  };
  const cutoff = Date.now() - rangeMsMap[chartTab];
  const rangedSnapshots = snapshots.filter(
    (s) => new Date(s.timestamp).getTime() >= cutoff,
  );

  // Hypothetical isolated math
  const hypP = Math.max(0, Number(scenarioPrincipal) || 0);
  const hypR = (Number(scenarioAnnualPct) || 0) / 100;
  const hypY = Math.max(1, Math.min(40, Number(scenarioYears) || 1));
  const hypOutcome = hypP * Math.pow(1 + hypR, hypY);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
            My Investments
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#A7A7A7]">
            Monitor your holdings, cost basis, settled cash, and realized or
            unrealized returns.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate("investments")}
            className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82]"
          >
            Discover Investments
          </button>
          <button
            type="button"
            onClick={() => onNavigate("wallet")}
            className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#171717] px-4 py-2 text-xs font-medium text-slate-800 dark:text-[#E8CD82]"
          >
            Withdrawals &amp; Wallet
          </button>
        </div>
      </div>

      {/* Explicit Demo Mode / Delay Banner */}
      <div className="rounded-xl border border-amber-300/70 dark:border-[#8C6A22]/55 bg-amber-50 dark:bg-[#171717] px-5 py-3.5 text-xs leading-relaxed text-amber-950 dark:text-[#A7A7A7]">
        <span className="font-semibold text-amber-950 dark:text-[#E8CD82]">
          {brokerageStatus.label}:
        </span>{" "}
        {brokerageStatus.notice}
      </div>

      {notice && (
        <div className="rounded-xl border border-teal-300 dark:border-[#8C6A22] bg-teal-50 dark:bg-[#171717] p-4 text-sm text-teal-950 dark:text-[#E8CD82]">
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-900 dark:text-red-200"
        >
          {error}
        </div>
      )}

      {/* Portfolio Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
            Total Portfolio Value
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-[#F5F5F5]">
            ${summary.totalInvestmentValueUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#A7A7A7]">
            Holdings + cash balances
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
            Invested Cost Basis
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-[#F5F5F5]">
            ${summary.totalCostBasisUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#A7A7A7]">
            Holdings Value: ${summary.totalHoldingsValueUsd.toFixed(2)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
            Available Settled Cash
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-[#E8CD82]">
            ${summary.availableCashUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#A7A7A7]">
            Unsettled: ${summary.unsettledCashUsd.toFixed(2)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
            Unrealized / Realized P/L
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              summary.unrealizedProfitLossUsd >= 0
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-red-700 dark:text-red-400"
            }`}
          >
            {summary.unrealizedProfitLossUsd >= 0 ? "+" : ""}$
            {summary.unrealizedProfitLossUsd.toFixed(2)}
          </div>
          <div className="mt-1 font-mono text-xs tabular-nums text-slate-500 dark:text-[#A7A7A7]">
            Realized: {summary.realizedProfitLossUsd >= 0 ? "+" : ""}$
            {summary.realizedProfitLossUsd.toFixed(2)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
            Holdings ROI %
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              summary.overallRoiPct >= 0
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-red-700 dark:text-red-400"
            }`}
          >
            {summary.overallRoiPct >= 0 ? "+" : ""}
            {summary.overallRoiPct.toFixed(2)}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#A7A7A7]">
            Based on active holdings cost
          </div>
        </div>
      </div>

      {/* Demo Cash Funding & Unsettled Cash Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-5">
        <div className="space-y-1">
          <div className="text-sm font-semibold text-slate-900 dark:text-[#F5F5F5]">
            Fund Demo Brokerage Cash
          </div>
          <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
            Credit simulated USD cash to test buying investments or withdrawing settled funds.
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {[500, 1000, 5000].map((amt) => (
            <button
              key={amt}
              type="button"
              disabled={busy}
              onClick={() => void handleDepositDemo(amt)}
              className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-slate-50 dark:bg-[#111111] px-3 py-1.5 font-mono text-xs font-medium text-slate-800 dark:text-[#E8CD82] hover:bg-slate-100 dark:hover:bg-[#111111]/80 disabled:opacity-50"
            >
              +${amt.toLocaleString()}
            </button>
          ))}
          <input
            type="number"
            min={10}
            max={250000}
            value={depositAmount}
            onChange={(e) => setDepositAmount(e.target.value)}
            aria-label="Custom demo deposit amount"
            className="w-28 rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-[#F5F5F5]"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDepositDemo()}
            className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-3.5 py-1.5 text-xs font-semibold text-white dark:text-[#080808] disabled:opacity-50"
          >
            Add Funds
          </button>

          {summary.unsettledCashUsd > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSimulateSettlement()}
              className="rounded-md border border-amber-400 dark:border-[#D4AF37] px-3.5 py-1.5 text-xs font-semibold text-amber-900 dark:text-[#E8CD82] hover:bg-amber-50 dark:hover:bg-[#111111]"
            >
              Simulate T+1 Settlement (${summary.unsettledCashUsd.toFixed(2)})
            </button>
          )}
        </div>
      </div>

      {/* Portfolio Chart & Allocation */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
                Recorded Portfolio Value Over Time
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                Displays actual recorded account snapshots only.
              </p>
            </div>
            <div className="flex gap-1 rounded-md bg-slate-100 dark:bg-[#111111] p-1">
              {(["daily", "weekly", "monthly", "yearly"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setChartTab(tab)}
                  className={`rounded px-2.5 py-1 text-xs font-medium capitalize ${
                    chartTab === tab
                      ? "bg-white dark:bg-[#D4AF37] text-slate-900 dark:text-[#080808]"
                      : "text-slate-600 dark:text-[#A7A7A7]"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <PortfolioValueChart snapshots={rangedSnapshots} />
        </section>

        <section className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
              Allocation Breakdown
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#A7A7A7]">
              Current weight across asset classes and cash.
            </p>
          </div>
          <AllocationBreakdown items={allocation} />
        </section>
      </div>

      {/* Holdings Table */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-[#F5F5F5]">
          Current Holdings
        </h2>
        {holdings.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-6 text-sm text-slate-600 dark:text-[#A7A7A7]">
            You have no active holdings yet. Fund Demo Cash above and explore{" "}
            <button
              type="button"
              onClick={() => onNavigate("investments")}
              className="font-semibold text-teal-700 dark:text-[#D4AF37] underline"
            >
              Discover Investments
            </button>{" "}
            to make your first simulated purchase.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
                <tr>
                  <th className="px-4 py-3">Asset</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Avg Cost</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-right">Cost Basis</th>
                  <th className="px-4 py-3 text-right">Current Value</th>
                  <th className="px-4 py-3 text-right">P/L &amp; ROI</th>
                  <th className="px-4 py-3 text-right">24h</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#8C6A22]/25">
                {holdings.map((h) => {
                  const pnlPos = h.unrealizedProfitLossUsd >= 0;
                  const dayPos = h.dailyChangePct >= 0;
                  return (
                    <tr
                      key={h.id}
                      className="hover:bg-slate-50 dark:hover:bg-[#111111]/60"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <AssetMonogram ticker={h.ticker} assetType={h.assetType} />
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-[#F5F5F5]">
                              {h.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                              {h.ticker} · {h.assetType}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                        {h.quantity}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-600 dark:text-[#A7A7A7]">
                        ${h.averagePurchasePriceUsd.toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                        ${h.currentPriceUsd.toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-600 dark:text-[#A7A7A7]">
                        ${h.totalCostUsd.toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-[#F5F5F5]">
                        ${h.currentHoldingValueUsd.toFixed(2)}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-mono tabular-nums ${
                          pnlPos
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-red-700 dark:text-red-400"
                        }`}
                      >
                        <div>
                          {pnlPos ? "+" : ""}${h.unrealizedProfitLossUsd.toFixed(2)}
                        </div>
                        <div className="text-[11px]">
                          ({pnlPos ? "+" : ""}
                          {h.roiPct.toFixed(2)}%)
                        </div>
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-mono text-xs tabular-nums ${
                          dayPos
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-red-700 dark:text-red-400"
                        }`}
                      >
                        {dayPos ? "+" : ""}
                        {h.dailyChangePct.toFixed(2)}%
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectAsset(h.ticker)}
                            className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-2.5 py-1 text-xs font-semibold text-white dark:text-[#080808]"
                          >
                            Buy More
                          </button>
                          <button
                            type="button"
                            onClick={() => openSellModal(h)}
                            className="rounded-md border border-slate-300 dark:border-[#8C6A22]/60 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-[#E8CD82]"
                          >
                            Sell
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Investment Activity + Separate Hypothetical Scenario Explorer */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
            Recent Investment Activity
          </h2>
          {transactions.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-6 text-xs text-slate-500 dark:text-[#A7A7A7]">
              No investment funding, purchase, sale, or withdrawal activity yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#8C6A22]/25 rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717]">
              {transactions.slice(0, 8).map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="text-slate-500 dark:text-[#A7A7A7]">
                      {new Date(tx.createdAt).toLocaleString()} · {tx.kind} ·{" "}
                      {tx.status}
                    </div>
                    <div className="mt-0.5 font-medium text-slate-900 dark:text-[#F5F5F5] truncate">
                      {tx.notes}
                    </div>
                  </div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-[#E8CD82] shrink-0">
                    {tx.kind === "AdaTransferNote"
                      ? `${tx.quantity} ADA`
                      : `$${tx.grossAmountUsd.toFixed(2)}`}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-6 space-y-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:text-[#D4AF37]">
              Hypothetical Scenario Explorer (Illustrative Only)
            </div>
            <h2 className="mt-1 text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
              Compound Growth Illustration
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#A7A7A7]">
              Separate from your actual portfolio. Hypothetical math does not
              predict or guarantee future returns.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-slate-600 dark:text-[#A7A7A7] mb-1">
                Amount ($)
              </label>
              <input
                type="number"
                value={scenarioPrincipal}
                onChange={(e) => setScenarioPrincipal(e.target.value)}
                className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/45 bg-white dark:bg-[#111111] px-2.5 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-600 dark:text-[#A7A7A7] mb-1">
                Assumed %/yr
              </label>
              <input
                type="number"
                value={scenarioAnnualPct}
                onChange={(e) => setScenarioAnnualPct(e.target.value)}
                className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/45 bg-white dark:bg-[#111111] px-2.5 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-600 dark:text-[#A7A7A7] mb-1">
                Years
              </label>
              <input
                type="number"
                min={1}
                max={40}
                value={scenarioYears}
                onChange={(e) => setScenarioYears(e.target.value)}
                className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/45 bg-white dark:bg-[#111111] px-2.5 py-1.5 font-mono"
              />
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-[#111111] border border-slate-200 dark:border-[#8C6A22]/30 p-4 text-xs">
            <div className="text-slate-500 dark:text-[#A7A7A7]">
              Hypothetical Illustrative Result (Not Guaranteed)
            </div>
            <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-[#E8CD82]">
              ${hypOutcome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </section>
      </div>

      {/* Sell Flow Modal */}
      {sellTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-[#8C6A22]/60 bg-white dark:bg-[#171717] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#8C6A22]/30 pb-3">
              <h3 className="text-lg font-bold text-slate-900 dark:text-[#F5F5F5]">
                Sell {sellTarget.ticker}
              </h3>
              <button
                type="button"
                onClick={() => setSellTarget(null)}
                className="text-xs font-medium text-slate-500 dark:text-[#A7A7A7] hover:underline"
              >
                Close
              </button>
            </div>

            {sellStep === "done" && sellResultMsg ? (
              <div className="space-y-4">
                <div className="rounded-lg border border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 dark:bg-[#111111] p-4 text-xs text-emerald-950 dark:text-[#F5F5F5]">
                  {sellResultMsg}
                </div>
                <button
                  type="button"
                  onClick={() => setSellTarget(null)}
                  className="w-full rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808]"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-lg bg-slate-50 dark:bg-[#111111] border border-slate-200 dark:border-[#8C6A22]/30 p-3.5 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-[#A7A7A7]">
                      Available Units
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-[#F5F5F5]">
                      {sellTarget.quantity}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-[#A7A7A7]">
                      Reference Snapshot Price
                    </span>
                    <span className="font-mono text-slate-900 dark:text-[#F5F5F5]">
                      ${sellTarget.currentPriceUsd.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-[#A7A7A7]">
                      Estimated Gross Value
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-[#E8CD82]">
                      ${((Number(sellQuantity) || 0) * sellTarget.currentPriceUsd).toFixed(2)}
                    </span>
                  </div>
                </div>

                {sellStep === "input" ? (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-[#A7A7A7] mb-1">
                        Quantity to Sell
                      </label>
                      <input
                        type="number"
                        step="0.000001"
                        max={sellTarget.quantity}
                        min={0.000001}
                        value={sellQuantity}
                        onChange={(e) => setSellQuantity(e.target.value)}
                        className="w-full rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 font-mono text-sm"
                      />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-[#A7A7A7]">
                      Fees: $0.00 (Demo Mode). Proceeds enter{" "}
                      <span className="font-semibold">unsettled cash</span> for
                      T+1 settlement (24h) before becoming eligible for
                      withdrawal.
                    </p>
                    <button
                      type="button"
                      disabled={
                        !Number(sellQuantity) ||
                        Number(sellQuantity) <= 0 ||
                        Number(sellQuantity) > sellTarget.quantity
                      }
                      onClick={() => setSellStep("confirm")}
                      className="w-full rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-white dark:text-[#080808] disabled:opacity-50"
                    >
                      Review Sale
                    </button>
                  </>
                ) : (
                  <div className="space-y-4">
                    <p className="text-xs text-slate-600 dark:text-[#A7A7A7]">
                      Confirm selling{" "}
                      <span className="font-semibold text-slate-900 dark:text-[#F5F5F5]">
                        {sellQuantity} {sellTarget.ticker}
                      </span>{" "}
                      for estimated proceeds of{" "}
                      <span className="font-mono font-semibold text-slate-900 dark:text-[#E8CD82]">
                        ${((Number(sellQuantity) || 0) * sellTarget.currentPriceUsd).toFixed(2)}
                      </span>
                      .
                    </p>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setSellStep("input")}
                        className="rounded-md border border-slate-300 dark:border-[#8C6A22]/50 px-4 py-2 text-xs"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleConfirmSell()}
                        className="flex-1 rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] disabled:opacity-50"
                      >
                        {busy ? "Executing Sale…" : "Confirm Sale"}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
