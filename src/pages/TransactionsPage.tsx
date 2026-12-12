import { useState } from "react";
import { apiRequest } from "../api";
import type {
  CardanoNetworkId,
  LedgerTx,
  PortfolioOverviewPayload,
} from "../types";

export function TransactionsPage({
  transactions,
  portfolio,
  token,
  activeNetwork,
}: {
  transactions: LedgerTx[];
  portfolio: PortfolioOverviewPayload | null;
  token: string | null;
  activeNetwork: CardanoNetworkId;
}) {
  const [activeTab, setActiveTab] = useState<"investments" | "cardano">(
    "investments",
  );
  const [lookupHash, setLookupHash] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<{
    source: string;
    tx: unknown;
  } | null>(null);

  const investmentTxs = portfolio?.transactions ?? [];

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupLoading(true);
    setLookupError(null);
    setLookupResult(null);
    try {
      const res = await apiRequest<{ source: string; tx: unknown }>(
        `/api/cardano/tx/${encodeURIComponent(lookupHash.trim())}?network=${activeNetwork}`,
      );
      setLookupResult(res);
    } catch (err) {
      setLookupError(
        err instanceof Error ? err.message : "Transaction lookup failed.",
      );
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F5]">
          Transactions &amp; Activity Ledger
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-[#A7A7A7]">
          Audit log of investment orders, cash settlements, withdrawals, report
          commitments, and live lookups on{" "}
          <span className="font-mono font-semibold text-slate-900 dark:text-[#D4AF37]">
            {activeNetwork.toUpperCase()}
          </span>
          .
        </p>
      </div>

      {/* Live On-Chain Tx Lookup */}
      <form
        onSubmit={handleLookup}
        className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
            Live Cardano Transaction Lookup ({activeNetwork.toUpperCase()})
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#A7A7A7]">
            Queries server-side Demeter Preprod Blockfrost or Yaci DevKit
            strictly for the active network.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            required
            value={lookupHash}
            onChange={(e) => setLookupHash(e.target.value)}
            placeholder="Enter 64-character Cardano txHash"
            className="min-w-[280px] flex-1 rounded-md border border-slate-300 dark:border-[#8C6A22]/50 bg-white dark:bg-[#111111] px-3 py-2 font-mono text-xs text-slate-900 dark:text-[#F5F5F5]"
          />
          <button
            type="submit"
            disabled={lookupLoading}
            className="rounded-md bg-slate-900 dark:bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-white dark:text-[#080808] hover:bg-slate-800 dark:hover:bg-[#E8CD82] disabled:opacity-50"
          >
            {lookupLoading ? "Querying…" : "Inspect On-Chain Tx"}
          </button>
        </div>

        {lookupError && (
          <div
            role="alert"
            className="rounded-lg border border-amber-300 dark:border-[#8C6A22] bg-amber-50 dark:bg-[#8C6A22]/20 p-4 text-xs text-amber-900 dark:text-[#E8CD82]"
          >
            {lookupError}
          </div>
        )}

        {lookupResult && (
          <div className="rounded-lg border border-slate-200 dark:border-[#8C6A22]/35 bg-slate-50 dark:bg-[#111111] p-4">
            <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-[#E8CD82]">
              Source: {lookupResult.source}
            </div>
            <pre className="overflow-x-auto font-mono text-xs text-slate-800 dark:text-[#F5F5F5]">
              {JSON.stringify(lookupResult.tx, null, 2)}
            </pre>
          </div>
        )}
      </form>

      {/* Account Ledger History Tabs */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-[#F5F5F5]">
            Account Activity History
          </h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("investments")}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === "investments"
                  ? "bg-slate-900 dark:bg-[#D4AF37] text-white dark:text-[#080808]"
                  : "border border-slate-300 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] text-slate-700 dark:text-[#A7A7A7]"
              }`}
            >
              Investments &amp; Cash ({investmentTxs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("cardano")}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === "cardano"
                  ? "bg-slate-900 dark:bg-[#D4AF37] text-white dark:text-[#080808]"
                  : "border border-slate-300 dark:border-[#8C6A22]/45 bg-white dark:bg-[#171717] text-slate-700 dark:text-[#A7A7A7]"
              }`}
            >
              Cardano Research &amp; Escrow ({transactions.length})
            </button>
          </div>
        </div>

        {!token ? (
          <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-6 text-sm text-slate-600 dark:text-[#A7A7A7]">
            Sign in to view your workspace transaction history.
          </div>
        ) : activeTab === "investments" ? (
          investmentTxs.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-6 text-sm text-slate-600 dark:text-[#A7A7A7]">
              No investment purchases, sales, deposits, or withdrawals recorded
              yet. Visit Discover Investments or My Investments to start.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Asset / Reference</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#8C6A22]/20">
                  {investmentTxs.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50 dark:hover:bg-[#111111]"
                    >
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-[#A7A7A7] whitespace-nowrap">
                        {new Date(tx.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-[#E8CD82]">
                        {tx.kind}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 dark:text-[#F5F5F5]">
                        <div className="font-medium">
                          {tx.ticker ? `${tx.ticker} (${tx.quantity ?? 0} units)` : tx.paymentMethod}
                        </div>
                        <div className="text-slate-500 dark:text-[#A7A7A7]">
                          {tx.notes}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-[#A7A7A7]">
                        {tx.executionMode}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#D4AF37]">
                        ${tx.grossAmountUsd.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-800 dark:text-[#F5F5F5]">
                        {tx.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : transactions.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717] p-6 text-sm text-slate-600 dark:text-[#A7A7A7]">
            No Cardano research commitment or escrow transactions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#8C6A22]/40 bg-white dark:bg-[#171717]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-[#8C6A22]/30 bg-slate-50 dark:bg-[#111111] text-xs font-medium text-slate-500 dark:text-[#A7A7A7]">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Summary</th>
                  <th className="px-4 py-3">Network</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Tx / Digest</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#8C6A22]/20">
                {transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#111111]"
                  >
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-[#A7A7A7] whitespace-nowrap">
                      {new Date(tx.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-[#E8CD82]">
                      {tx.kind}
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-[#F5F5F5]">
                      {tx.summary}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-[#A7A7A7]">
                      {tx.network.toUpperCase()}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#D4AF37]">
                      {tx.amountAda > 0 ? `${tx.amountAda} ADA` : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-800 dark:text-[#F5F5F5]">
                      {tx.status}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 dark:text-[#A7A7A7]">
                      {tx.cardanoTxHash
                        ? `${tx.cardanoTxHash.slice(0, 14)}…`
                        : tx.sha256Hex
                          ? `sha256:${tx.sha256Hex.slice(0, 10)}…`
                          : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
